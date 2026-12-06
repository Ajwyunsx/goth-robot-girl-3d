"""
Procedural 3D Head, Face, Hair Cap, 3-Tier Twin-Drills, Side Screws, Ahoge+Gem,
Eyes, Round Glasses & Mouth builder for the stylized Goth Robot Girl in Blender 5.3 (`bpy`).

Coordinate convention:
  - Blender Z-up, right-handed, meters (1 BU = 1 m)
  - Character faces -Y, character left = +X, character right = -X
  - Origin (0, 0, 0) at floor center between feet; total height ~1.60 m
  - Neck-head join cleanly encloses Body_Neck centered at (0, 0), Z in [1.034, 1.065], r=0.036

Exposes:
  build_head(blueprint: dict, mats: dict, collection) -> list[bpy.types.Object]
"""

from __future__ import annotations

import math
from typing import Dict, List, Optional, Sequence, Tuple

import bmesh
import bpy
from mathutils import Matrix, Vector

try:
    from src.materials import (
        add_cartoon_outline,
        assign_material,
        link_to_collection,
        smooth_object,
    )
except ImportError:
    from materials import (  # type: ignore
        add_cartoon_outline,
        assign_material,
        link_to_collection,
        smooth_object,
    )


# ---------------------------------------------------------------------------
# Math & Spline Helpers
# ---------------------------------------------------------------------------

def _clamp(val: float, lo: float, hi: float) -> float:
    return lo if val < lo else (hi if val > hi else val)


def _lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def _smoothstep(edge0: float, edge1: float, x: float) -> float:
    if abs(edge1 - edge0) < 1e-12:
        return 0.0 if x < edge0 else 1.0
    t = _clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _catmull_rom_point(
    p0: Sequence[float],
    p1: Sequence[float],
    p2: Sequence[float],
    p3: Sequence[float],
    t: float,
    tension: float = 0.5,
) -> List[float]:
    t2 = t * t
    t3 = t2 * t
    out: List[float] = []
    for i in range(len(p1)):
        m1 = tension * (p2[i] - p0[i])
        m2 = tension * (p3[i] - p1[i])
        val = (
            (2.0 * t3 - 3.0 * t2 + 1.0) * p1[i]
            + (t3 - 2.0 * t2 + t) * m1
            + (-2.0 * t3 + 3.0 * t2) * p2[i]
            + (t3 - t2) * m2
        )
        out.append(val)
    return out


def sample_catmull_rom(
    points: Sequence[Sequence[float]],
    total_samples: int,
    tension: float = 0.5,
) -> List[List[float]]:
    """Resample an open N-D polyline with Catmull-Rom cubic interpolation."""
    pts = [list(map(float, p)) for p in points]
    n = len(pts)
    if n <= 1 or total_samples <= 1:
        return pts
    if n == 2:
        return [
            [_lerp(pts[0][k], pts[1][k], i / (total_samples - 1)) for k in range(len(pts[0]))]
            for i in range(total_samples)
        ]

    sdim = min(3, len(pts[0]))
    cum = [0.0]
    for i in range(1, n):
        d = math.sqrt(sum((pts[i][k] - pts[i - 1][k]) ** 2 for k in range(sdim)))
        cum.append(cum[-1] + max(d, 1e-6))
    total_len = cum[-1]

    result: List[List[float]] = []
    for i in range(total_samples):
        target = (i / (total_samples - 1)) * total_len
        seg = 0
        while seg < n - 2 and cum[seg + 1] < target:
            seg += 1
        seg_len = max(cum[seg + 1] - cum[seg], 1e-8)
        u = _clamp((target - cum[seg]) / seg_len, 0.0, 1.0)
        p0 = pts[max(0, seg - 1)]
        p1 = pts[seg]
        p2 = pts[seg + 1]
        p3 = pts[min(n - 1, seg + 2)]
        result.append(_catmull_rom_point(p0, p1, p2, p3, u, tension=tension))
    return result


def _parallel_transport_frames(
    points: Sequence[Vector],
    init_up: Optional[Vector] = None,
) -> List[Tuple[Vector, Vector, Vector]]:
    """Compute twist-free (tangent, normal, binormal) Bishop frames along a 3D curve."""
    n = len(points)
    if n == 0:
        return []
    if n == 1:
        t = Vector((1.0, 0.0, 0.0))
        u = Vector((0.0, 0.0, 1.0))
        return [(t, u, t.cross(u).normalized())]

    tangents: List[Vector] = []
    for i in range(n):
        if i == 0:
            v = points[1] - points[0]
        elif i == n - 1:
            v = points[-1] - points[-2]
        else:
            v = points[i + 1] - points[i - 1]
        if v.length < 1e-9:
            v = tangents[-1] if tangents else Vector((0.0, 0.0, 1.0))
        tangents.append(v.normalized())

    ref = init_up.normalized() if init_up is not None else Vector((0.0, 0.0, 1.0))
    if abs(tangents[0].dot(ref)) > 0.95:
        ref = Vector((0.0, -1.0, 0.0))
        if abs(tangents[0].dot(ref)) > 0.95:
            ref = Vector((1.0, 0.0, 0.0))

    n0 = (ref - tangents[0] * tangents[0].dot(ref)).normalized()
    b0 = tangents[0].cross(n0).normalized()
    frames: List[Tuple[Vector, Vector, Vector]] = [(tangents[0], n0, b0)]

    for i in range(1, n):
        t_prev, n_prev, _ = frames[-1]
        t_curr = tangents[i]
        rot_axis = t_prev.cross(t_curr)
        if rot_axis.length > 1e-8:
            angle = math.acos(_clamp(t_prev.dot(t_curr), -1.0, 1.0))
            rot_mat = Matrix.Rotation(angle, 3, rot_axis.normalized())
            n_curr = (rot_mat @ n_prev).normalized()
        else:
            n_curr = n_prev.copy()
        n_curr = (n_curr - t_curr * t_curr.dot(n_curr)).normalized()
        b_curr = t_curr.cross(n_curr).normalized()
        frames.append((t_curr, n_curr, b_curr))
    return frames


def _finalize_mesh_object(
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material,
    collection: bpy.types.Collection,
    outline_thickness: float = 0.0,
    outline_mat: Optional[bpy.types.Material] = None,
    outline_clamp: float = 0.0,
    smooth: bool = True,
) -> bpy.types.Object:
    """Convert BMesh into a finalized Blender 5.3 mesh object with outward normals, material, and optional outline."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    link_to_collection(obj, collection)
    assign_material(obj, mat)
    if smooth:
        smooth_object(obj)
    if outline_thickness > 0.0:
        add_cartoon_outline(
            obj,
            thickness=outline_thickness,
            outline_mat=outline_mat,
            even_offset=True,
            clamp=outline_clamp,
        )
    return obj


def _add_loft_rings_to_bm(
    bm: bmesh.types.BMesh,
    rings: Sequence[Sequence[Vector]],
    cap_start: bool = True,
    cap_end: bool = True,
) -> None:
    """Connect concentric closed rings of equal length into a manifold closed mesh."""
    if not rings:
        return
    n_seg = len(rings[0])
    bm_rings: List[List[bmesh.types.BMVert]] = []
    for ring in rings:
        bm_rings.append([bm.verts.new(pt) for pt in ring])

    for i in range(len(bm_rings) - 1):
        r0 = bm_rings[i]
        r1 = bm_rings[i + 1]
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            try:
                bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            except ValueError:
                pass

    if cap_start:
        c0 = sum((v.co for v in bm_rings[0]), Vector((0.0, 0.0, 0.0))) / n_seg
        vc0 = bm.verts.new(c0)
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            try:
                bm.faces.new((vc0, bm_rings[0][jn], bm_rings[0][j]))
            except ValueError:
                pass

    if cap_end:
        c1 = sum((v.co for v in bm_rings[-1]), Vector((0.0, 0.0, 0.0))) / n_seg
        vc1 = bm.verts.new(c1)
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            try:
                bm.faces.new((vc1, bm_rings[-1][j], bm_rings[-1][jn]))
            except ValueError:
                pass


# ---------------------------------------------------------------------------
# Cranium Analytic Loft Surface (XJ-9 stylized cute jaw/chin + smooth dome)
# ---------------------------------------------------------------------------

class CraniumSurface:
    """Smooth piecewise-cubic evaluation of the stylized white robot head cranium."""

    def __init__(self, stations: Sequence[Sequence[float]]) -> None:
        self.raw = sorted([list(map(float, s)) for s in stations], key=lambda s: s[0])
        self.z_min = self.raw[0][0]
        self.z_max = self.raw[-1][0]
        self.z_mid = 0.5 * (self.z_min + self.z_max)

        dense = sample_catmull_rom(self.raw, total_samples=160, tension=0.45)
        self.table: List[Tuple[float, float, float, float]] = []
        for s in dense:
            z = _clamp(s[0], self.z_min, self.z_max)
            rx = max(s[1], 0.002)
            ry = max(s[2], 0.002)
            yc = s[3]
            self.table.append((z, rx, ry, yc))
        self.table.sort(key=lambda r: r[0])

    def eval_section(self, z: float) -> Tuple[float, float, float]:
        if z <= self.table[0][0]:
            _, rx, ry, yc = self.table[0]
            return (rx, ry, yc)
        if z >= self.table[-1][0]:
            _, rx, ry, yc = self.table[-1]
            return (rx, ry, yc)
        lo, hi = 0, len(self.table) - 1
        while hi - lo > 1:
            mid = (lo + hi) // 2
            if self.table[mid][0] <= z:
                lo = mid
            else:
                hi = mid
        z0, rx0, ry0, yc0 = self.table[lo]
        z1, rx1, ry1, yc1 = self.table[hi]
        t = (z - z0) / max(z1 - z0, 1e-9)
        return (_lerp(rx0, rx1, t), _lerp(ry0, ry1, t), _lerp(yc0, yc1, t))

    def point_at(self, z: float, phi: float) -> Vector:
        """
        phi = 0 -> front (-Y), phi = +pi/2 -> left (+X), phi = pi -> back (+Y), phi = -pi/2 -> right (-X).
        """
        rx, ry, yc = self.eval_section(z)
        x = rx * math.sin(phi)
        y = yc - ry * math.cos(phi)
        return Vector((x, y, z))

    def normal_at(self, z: float, phi: float) -> Vector:
        dz = 0.002
        dphi = 0.02
        za = _clamp(z - dz, self.z_min, self.z_max)
        zb = _clamp(z + dz, self.z_min, self.z_max)
        p_z = self.point_at(zb, phi) - self.point_at(za, phi)
        p_phi = self.point_at(z, phi + dphi) - self.point_at(z, phi - dphi)
        n = p_phi.cross(p_z)
        if n.length < 1e-9:
            return Vector((0.0, 0.0, 1.0 if z > self.z_mid else -1.0))
        return n.normalized()

    def front_surface_point_and_normal(self, x: float, z: float) -> Tuple[Vector, Vector]:
        zc = _clamp(z, self.z_min + 0.004, self.z_max - 0.004)
        rx, ry, yc = self.eval_section(zc)
        sx = _clamp(x / max(rx, 1e-5), -0.96, 0.96)
        phi = math.asin(sx)
        return self.point_at(zc, phi), self.normal_at(zc, phi)


def _refined_cranium_stations(bp_stations: Sequence[Sequence[float]]) -> List[List[float]]:
    """
    Plump, cute, ROUND stylized XJ-9 robot head silhouette (Height/Width ~ 0.95 — NOT a tall egg-oval!):
      - Round smooth upper dome (Z up to 1.326; with hair cap Z=1.338 -> total H=0.310m vs W=0.334m)
      - Full cute rounded cheeks (rx_max=0.157, ry_max=0.146)
      - Soft gentle forward chin (Z=1.028, Y_center=-0.044)
      - Cleanly encloses Body_Neck at (0, 0), Z=[1.034..1.065], r=0.036 with generous margin
    """
    return [
        # [z, rx, ry, y_center]
        [1.028, 0.024, 0.028, -0.044],  # soft cute rounded chin tip
        [1.040, 0.072, 0.068, -0.036],  # smooth round lower jaw
        [1.062, 0.112, 0.106, -0.022],  # jaw encloses rear neck cleanly (Y up to +0.084 >> +0.036)
        [1.096, 0.138, 0.130, -0.010],  # plump cute lower cheeks
        [1.140, 0.154, 0.144, -0.003],  # full round mid-cheeks
        [1.182, 0.157, 0.146,  0.000],  # widest round equator
        [1.228, 0.150, 0.140,  0.003],  # smooth round upper dome
        [1.272, 0.126, 0.119,  0.005],
        [1.306, 0.082, 0.078,  0.004],
        [1.326, 0.006, 0.006,  0.002],  # smooth round crown
    ]


# ---------------------------------------------------------------------------
# 1. White Cranium
# ---------------------------------------------------------------------------

def _build_cranium(
    cranium: CraniumSurface,
    mats: Dict[str, bpy.types.Material],
    collection: bpy.types.Collection,
    outline_thickness: float,
) -> bpy.types.Object:
    bm = bmesh.new()
    n_rings = 36
    n_seg = 48

    rings: List[List[Vector]] = []
    for i in range(1, n_rings):
        u = i / n_rings
        t = 0.5 * (1.0 - math.cos(math.pi * u))
        z = _lerp(cranium.z_min, cranium.z_max, t)
        rx, ry, yc = cranium.eval_section(z)
        ring: List[Vector] = []
        for j in range(n_seg):
            phi = 2.0 * math.pi * j / n_seg
            ring.append(Vector((rx * math.sin(phi), yc - ry * math.cos(phi), z)))
        rings.append(ring)

    _add_loft_rings_to_bm(bm, rings, cap_start=False, cap_end=False)

    _, _, yc_bot = cranium.eval_section(cranium.z_min)
    _, _, yc_top = cranium.eval_section(cranium.z_max)
    bm_verts = list(bm.verts)
    bot_ring = bm_verts[:n_seg]
    top_ring = bm_verts[-n_seg:]

    v_bot = bm.verts.new(Vector((0.0, yc_bot, cranium.z_min)))
    v_top = bm.verts.new(Vector((0.0, yc_top, cranium.z_max)))
    for j in range(n_seg):
        jn = (j + 1) % n_seg
        try:
            bm.faces.new((v_bot, bot_ring[jn], bot_ring[j]))
        except ValueError:
            pass
        try:
            bm.faces.new((v_top, top_ring[j], top_ring[jn]))
        except ValueError:
            pass

    return _finalize_mesh_object(
        "Head_Cranium",
        bm,
        mats["white"],
        collection,
        outline_thickness=outline_thickness,
        outline_mat=mats["outline_black"],
        outline_clamp=1.5,
    )


# ---------------------------------------------------------------------------
# 2. Unified Sleek Mint Hair Cap + Integrated Arched Bangs & Cheek Points
# ---------------------------------------------------------------------------

def _eval_unified_hairline(phi: float, nape_z: float) -> Tuple[float, float]:
    """
    Evaluate (z_rim, extra_flare_out) along the unified hair cap bottom hairline:
      - phi = 0         : front forehead center (-Y) — crisp arched bangs with subtle center-part notch
      - phi = +-1.12    : sharp, sleek integrated cheek-framing flick points just outside glasses
      - phi = +-1.55    : clean temple arch sitting comfortably ABOVE the glasses temple arms
      - phi = +-pi      : smooth rounded back nape (nape_z ~ 1.080)
    ZERO detached floating cheek-tuft meshes -> ZERO ugly double-lines on forehead/temples!
    """
    a = (phi + math.pi) % (2.0 * math.pi) - math.pi

    # Control points: (angle_rad, z_rim, extra_radial_flare_m)
    # Conformed cleanly to the rounder cranium (Z in [1.028..1.326]) with one ultra-sleek
    # continuous forehead arch sweeping smoothly into crisp pointed cheek-framing flicks.
    ctrl: List[Tuple[float, float, float]] = [
        (-math.pi, nape_z,         0.000),
        (-2.65,    nape_z + 0.015, 0.000),
        (-2.22,    1.122,          0.000),
        (-1.82,    1.186,          0.000),
        (-1.52,    1.202,          0.000),  # clears glasses temple cleanly
        (-1.26,    1.170,          0.011),  # sharp right cheek-framing point
        (-1.02,    1.214,          0.002),
        (-0.65,    1.242,          0.000),  # silky continuous brow arch
        ( 0.00,    1.250,          0.000),  # smooth apex across forehead
        ( 0.65,    1.240,          0.000),  # silky continuous brow arch
        ( 1.02,    1.208,          0.003),
        ( 1.24,    1.164,          0.014),  # iconic left pointed cheek-flick
        ( 1.50,    1.200,          0.000),  # clears glasses temple cleanly
        ( 1.82,    1.186,          0.000),
        ( 2.22,    1.122,          0.000),
        ( 2.65,    nape_z + 0.015, 0.000),
        ( math.pi, nape_z,         0.000),
    ]

    if a <= ctrl[0][0]:
        return ctrl[0][1], ctrl[0][2]
    if a >= ctrl[-1][0]:
        return ctrl[-1][1], ctrl[-1][2]

    for i in range(len(ctrl) - 1):
        a0, z0, f0 = ctrl[i]
        a1, z1, f1 = ctrl[i + 1]
        if a0 <= a <= a1:
            u = (a - a0) / max(a1 - a0, 1e-8)
            # Keep cheek point peaks slightly crisper (less over-smoothed)
            is_point = (f0 > 0.008 or f1 > 0.008)
            us = u if is_point else (u * u * (3.0 - 2.0 * u))
            return _lerp(z0, z1, us), _lerp(f0, f1, us)
    return 1.24, 0.0


def _build_hair_cap(
    cranium: CraniumSurface,
    head_bp: dict,
    mats: Dict[str, bpy.types.Material],
    collection: bpy.types.Collection,
    outline_thickness: float,
) -> bpy.types.Object:
    """
    Build ONE sleek, unified, closed manifold mint-green hair cap with integrated arched bangs
    and pointed cheek-framing flicks. Uses a clean horizontal flat underside rim ledge so
    Solidify automatically draws a crisp continuous cartoon black ink hairline across the bangs!
    """
    hair_bp = head_bp["hair_cap"]
    # Hug the rounder cranium crown cleanly (+12mm thick cap dome -> Z_top = 1.338)
    top_z = cranium.z_max + 0.012
    nape_z = float(hair_bp.get("nape_z", 1.076))

    n_phi = 96
    n_lat = 20
    shell_outer = 0.0095
    shell_inner = -0.0055

    phis = [2.0 * math.pi * j / n_phi for j in range(n_phi)]
    rim_data = [_eval_unified_hairline(phi, nape_z) for phi in phis]
    z_rims = [r[0] for r in rim_data]
    flares = [r[1] for r in rim_data]

    def eval_cap_point(phi: float, z_bot: float, flare: float, v_frac: float, radial_offset: float) -> Vector:
        z = _lerp(z_bot, cranium.z_max - 0.004, v_frac)
        base = cranium.point_at(z, phi)
        nrm = cranium.normal_at(z, phi)
        crown_lift = (top_z - cranium.z_max) * (v_frac ** 1.6)
        back_factor = 0.5 * (1.0 - math.cos(phi))
        extra_thick = 0.0022 * back_factor * math.sin(math.pi * v_frac)
        # Cheek-flick radial flare fades out smoothly as we go up the temple
        local_flare = flare * ((1.0 - v_frac) ** 2.6) if radial_offset > 0.0 else 0.0
        pt = base + nrm * (radial_offset + extra_thick + local_flare)
        pt.z += crown_lift if radial_offset > 0.0 else crown_lift * 0.25
        return pt

    rings: List[List[Vector]] = []

    # Inner shell (tucked cleanly inside white cranium)
    for k in range(n_lat - 1, -1, -1):
        vf = k / n_lat
        if k > 2 and k % 3 != 0 and k != n_lat - 1:
            continue
        rings.append([eval_cap_point(phis[j], z_rims[j], 0.0, vf, shell_inner) for j in range(n_phi)])

    # Flat horizontal bottom rim ledge (pointing straight -Z -> Solidify renders crisp black ink hairline!)
    lip_in: List[Vector] = []
    lip_mid: List[Vector] = []
    lip_bevel: List[Vector] = []
    lip_out: List[Vector] = []
    for j in range(n_phi):
        phi = phis[j]
        zb = z_rims[j]
        fl = flares[j]
        lip_in.append(eval_cap_point(phi, zb, 0.0, 0.0, shell_inner * 0.35))
        lip_mid.append(eval_cap_point(phi, zb, fl * 0.70, 0.0, shell_outer * 0.65))
        p_bev = eval_cap_point(phi, zb + 0.0005, fl * 0.96, 0.0, shell_outer * 0.96)
        lip_bevel.append(p_bev)
        p_out = eval_cap_point(phi, zb + 0.0028, fl, 0.0, shell_outer)
        lip_out.append(p_out)
    rings.extend([lip_in, lip_mid, lip_bevel, lip_out])

    # Outer sleek dome from bottom rim up to crown
    for k in range(1, n_lat):
        vf = k / n_lat
        rings.append([eval_cap_point(phis[j], z_rims[j] + 0.0028, flares[j], vf, shell_outer) for j in range(n_phi)])

    bm = bmesh.new()
    _add_loft_rings_to_bm(bm, rings, cap_start=False, cap_end=False)

    bm_verts = list(bm.verts)
    inner_top_ring = bm_verts[:n_phi]
    outer_top_ring = bm_verts[-n_phi:]

    v_in_top = bm.verts.new(Vector((0.0, 0.003, cranium.z_max - 0.005)))
    v_out_top = bm.verts.new(Vector((0.0, 0.002, top_z)))
    for j in range(n_phi):
        jn = (j + 1) % n_phi
        try:
            bm.faces.new((v_in_top, inner_top_ring[jn], inner_top_ring[j]))
        except ValueError:
            pass
        try:
            bm.faces.new((v_out_top, outer_top_ring[j], outer_top_ring[jn]))
        except ValueError:
            pass

    hair_obj = _finalize_mesh_object(
        "Head_HairCap",
        bm,
        mats["hair_mint"],
        collection,
        outline_thickness=outline_thickness,
        outline_mat=mats["outline_black"],
        outline_clamp=1.4,
    )

    # Crisp thin dark cartoon hairline ink edge along the front forehead bangs & cheek flicks
    # Smoothed with a gentle 1-pass filter for silky hand-inked vector curve quality!
    raw_ink_pts: List[Vector] = []
    n_ink = 64
    for i in range(n_ink):
        phi = _lerp(-1.38, 1.38, i / (n_ink - 1))
        zb, fl = _eval_unified_hairline(phi, nape_z)
        pt = eval_cap_point(phi, zb - 0.0005, fl * 0.92, 0.0, shell_outer * 0.90)
        raw_ink_pts.append(pt)

    ink_pts: List[Vector] = [raw_ink_pts[0]]
    for i in range(1, n_ink - 1):
        ink_pts.append(raw_ink_pts[i - 1] * 0.2 + raw_ink_pts[i] * 0.6 + raw_ink_pts[i + 1] * 0.2)
    ink_pts.append(raw_ink_pts[-1])

    ink_obj = _build_tube_along_points(
        "Head_Hairline_Ink",
        ink_pts,
        radius=0.0021,
        mat=mats["eye_black"],
        collection=collection,
        closed=False,
        n_seg=10,
        taper_ends=True,
    )

    return [hair_obj, ink_obj]


# ---------------------------------------------------------------------------
# 3. Bold Curved Ahoge + Co-planar Deeply Nestled Dark-Blue Gem
# ---------------------------------------------------------------------------

def _build_ahoge_and_gem(
    head_bp: dict,
    mats: Dict[str, bpy.types.Material],
    collection: bpy.types.Collection,
    outline_thickness: float,
) -> List[bpy.types.Object]:
    """
    Build one bold, gracefully arched mint curl springing from top-center of the skull and
    curling into a tight spiral pocket cradling the dark-blue gem co-planarly inside the loop
    (matching both Front/3-4 reference AND clean centered Side profile!).
    """
    # Ribbon-oval spline stations: [x, y, z, r_in_plane, r_depth_y]
    # Rooted solidly inside the rounder crown (Z=1.338) and arching gracefully around the gem!
    stations = [
        [-0.002, -0.042, 1.312, 0.009, 0.008],  # rooted solidly inside rounder hair cap crown
        [ 0.004, -0.048, 1.340, 0.009, 0.008],  # crisp stem emergence
        [ 0.028, -0.055, 1.390, 0.014, 0.011],  # graceful upward arch
        [ 0.072, -0.060, 1.438, 0.018, 0.013],  # bold upper arch
        [ 0.128, -0.064, 1.458, 0.019, 0.013],  # peak crest (top edge ~1.477)
        [ 0.178, -0.067, 1.442, 0.018, 0.013],  # curling down outer side of gem
        [ 0.198, -0.069, 1.404, 0.016, 0.012],  # outer curve wrapping gem
        [ 0.184, -0.069, 1.368, 0.015, 0.011],  # bottom cradle beneath gem
        [ 0.148, -0.068, 1.360, 0.014, 0.011],  # hooking inward under gem
        [ 0.124, -0.067, 1.380, 0.012, 0.010],  # rising inward around gem
        [ 0.126, -0.067, 1.404, 0.008, 0.007],  # spiral tip tucking snugly against gem!
    ]

    samples = sample_catmull_rom(stations, total_samples=64, tension=0.45)
    pts = [Vector((s[0], s[1], s[2])) for s in samples]
    frames = _parallel_transport_frames(pts, init_up=Vector((0.0, -1.0, 0.0)))

    n_seg = 22
    rings: List[List[Vector]] = []
    for idx, (pt, (tang, nrm, brm)) in enumerate(zip(pts, frames)):
        r_plane = max(samples[idx][3], 0.004)
        r_depth = max(samples[idx][4], 0.004)
        # Smoothly round the final tip
        if idx >= len(pts) - 5:
            u = (idx - (len(pts) - 5)) / 4.0
            scale = 1.0 - 0.55 * u * u
            r_plane = max(r_plane * scale, 0.0035)
            r_depth = max(r_depth * scale, 0.0035)

        # Align depth axis along world Y (perpendicular to curl plane) and in-plane radial normal
        y_axis = Vector((0.0, -1.0, 0.0))
        d_vec = (y_axis - tang * tang.dot(y_axis))
        if d_vec.length < 1e-6:
            d_vec = nrm
        else:
            d_vec.normalize()
        p_vec = tang.cross(d_vec).normalized()

        ring: List[Vector] = []
        for j in range(n_seg):
            a = 2.0 * math.pi * j / n_seg
            ring.append(pt + p_vec * (r_plane * math.cos(a)) + d_vec * (r_depth * math.sin(a)))
        rings.append(ring)

    bm_ahoge = bmesh.new()
    _add_loft_rings_to_bm(bm_ahoge, rings, cap_start=True, cap_end=True)
    ahoge_obj = _finalize_mesh_object(
        "Head_Ahoge",
        bm_ahoge,
        mats["hair_mint"],
        collection,
        outline_thickness=max(outline_thickness, 0.0030),
        outline_mat=mats["outline_black"],
        outline_clamp=1.4,
    )

    # Dark-blue gem nestled DEAD-CENTER and CO-PLANAR inside the spiral pocket!
    g_center = Vector((0.156, -0.068, 1.401))
    g_radii = Vector((0.025, 0.019, 0.027))

    bm_gem = bmesh.new()
    bmesh.ops.create_uvsphere(bm_gem, u_segments=28, v_segments=18, radius=1.0)
    for v in bm_gem.verts:
        v.co = Vector((
            g_center.x + v.co.x * g_radii.x,
            g_center.y + v.co.y * g_radii.y,
            g_center.z + v.co.z * g_radii.z,
        ))

    gem_obj = _finalize_mesh_object(
        "Head_AhogeGem",
        bm_gem,
        mats["ahoge_gem"],
        collection,
        outline_thickness=0.0024,
        outline_mat=mats["outline_black"],
        outline_clamp=1.5,
    )

    return [ahoge_obj, gem_obj]


# ---------------------------------------------------------------------------
# 4. Prominent Unobstructed Circular Slotted Silver Side Screw Bolts
# ---------------------------------------------------------------------------

def _build_side_screws(
    head_bp: dict,
    mats: Dict[str, bpy.types.Material],
    collection: bpy.types.Collection,
    outline_thickness: float,
) -> List[bpy.types.Object]:
    """
    Seat bold, completely unobstructed circular silver-grey beveled discs cleanly at the
    hair-cap / Tier-1 junction, facing front-outward-upward so the full circular rim and
    diagonal black slot read crisply in Front, 3/4, and Side views (zero hair clipping!).
    """
    objs: List[bpy.types.Object] = []

    # Slim rounded-coin button profile (~5mm flatter axially than Pass 1) seated ~8mm further back
    # so BOTH near and far screws hug the upper temples cleanly without pegging out in 3/4 view!
    radius = 0.052
    thickness = 0.0115
    bevel = 0.0042
    slot_angle_rad = math.radians(37.0)
    slot_width = 0.0072
    slot_length = 0.096

    for side_key, suffix, side_sign in (("left", "L", 1.0), ("right", "R", -1.0)):
        # Seated seamlessly on the rounder upper-temple junction
        center = Vector((side_sign * 0.156, -0.036, 1.262))
        axis = Vector((side_sign * 0.76, -0.62, 0.20)).normalized()

        world_up = Vector((0.0, 0.0, 1.0))
        t_up = (world_up - axis * axis.dot(world_up)).normalized()
        t_fwd = axis.cross(t_up).normalized()
        if t_fwd.y > 0.0:
            t_fwd = -t_fwd

        # Low-profile rounded coin disc (zero thick square barrel!)
        back_embed = -0.020
        face_ax = thickness
        profile: List[Tuple[float, float]] = [
            (back_embed, radius * 0.62),
            (0.000, radius * 0.90),
            (face_ax - bevel * 1.10, radius),
            (face_ax - bevel * 0.50, radius - bevel * 0.25),
            (face_ax - bevel * 0.14, radius - bevel * 0.68),
            (face_ax, radius - bevel),
        ]

        n_seg = 44
        rings: List[List[Vector]] = []
        for ax, rad in profile:
            ring: List[Vector] = []
            for j in range(n_seg):
                a = 2.0 * math.pi * j / n_seg
                pt = center + axis * ax + (t_fwd * math.cos(a) + t_up * math.sin(a)) * rad
                ring.append(pt)
            rings.append(ring)

        bm = bmesh.new()
        _add_loft_rings_to_bm(bm, rings, cap_start=True, cap_end=True)
        screw_obj = _finalize_mesh_object(
            f"Head_Screw_{suffix}",
            bm,
            mats["metal_grey"],
            collection,
            outline_thickness=max(outline_thickness, 0.0028),
            outline_mat=mats["outline_black"],
            outline_clamp=1.5,
        )
        objs.append(screw_obj)

        # Bold matte-black diagonal screw slot running cleanly rim-to-rim across the circular face
        slot_dir = (t_fwd * math.cos(slot_angle_rad) + t_up * math.sin(slot_angle_rad)).normalized()
        slot_perp = axis.cross(slot_dir).normalized()

        half_len = min(0.5 * slot_length, radius - bevel * 0.15)
        half_w = 0.5 * slot_width
        depth_in = face_ax - 0.0025
        depth_out = face_ax + 0.0022

        bm_slot = bmesh.new()
        corners_base = [
            (-half_len, -half_w),
            ( half_len, -half_w),
            ( half_len,  half_w),
            (-half_len,  half_w),
        ]
        corners_top = [
            (-(half_len - 0.0012), -(half_w * 0.90)),
            ( (half_len - 0.0012), -(half_w * 0.90)),
            ( (half_len - 0.0012),  (half_w * 0.90)),
            (-(half_len - 0.0012),  (half_w * 0.90)),
        ]
        v_bot = [
            bm_slot.verts.new(center + axis * depth_in + slot_dir * u + slot_perp * v)
            for (u, v) in corners_base
        ]
        v_top = [
            bm_slot.verts.new(center + axis * depth_out + slot_dir * u + slot_perp * v)
            for (u, v) in corners_top
        ]
        bm_slot.faces.new((v_bot[3], v_bot[2], v_bot[1], v_bot[0]))
        bm_slot.faces.new((v_top[0], v_top[1], v_top[2], v_top[3]))
        for i in range(4):
            inext = (i + 1) % 4
            bm_slot.faces.new((v_bot[i], v_bot[inext], v_top[inext], v_top[i]))

        slot_obj = _finalize_mesh_object(
            f"Head_ScrewSlot_{suffix}",
            bm_slot,
            mats["eye_black"],
            collection,
            outline_thickness=0.0,
            smooth=False,
        )
        objs.append(slot_obj)

    return objs


# ---------------------------------------------------------------------------
# 5. HUGE Plump 3-Tier Flared Bell/Drum Twin-Drills (True Volumetric 3D)
# ---------------------------------------------------------------------------

def _drill_frame(side_sign: float) -> Tuple[Vector, Vector, Vector, Vector]:
    """
    Unified 3D twin-drill anchor & orthonormal basis (origin, A, U, F):
      - Origin strictly BEHIND the circular side screw bolt so screw & ahoge are 100% unobstructed
        in Front, 3/4, AND Side views!
      - Axis A: outward (+-X), elevated +24 deg (+Z), gentle rear sweep +14 deg (+Y)
      - U: upward-inward perpendicular axis
      - F: front-to-back perpendicular axis
    """
    elev = math.radians(24.0)
    yaw = math.radians(14.0)
    origin = Vector((side_sign * 0.142, 0.072, 1.262))
    a_vec = Vector((
        side_sign * math.cos(elev) * math.cos(yaw),
        math.cos(elev) * math.sin(yaw),
        math.sin(elev),
    )).normalized()
    world_z = Vector((0.0, 0.0, 1.0))
    u_vec = (world_z - a_vec * a_vec.dot(world_z)).normalized()
    f_vec = a_vec.cross(u_vec).normalized()
    if f_vec.y < 0.0:
        f_vec = -f_vec
    return origin, a_vec, u_vec, f_vec


def _build_lathed_bell_tier(
    name: str,
    origin: Vector,
    a_vec: Vector,
    u_vec: Vector,
    f_vec: Vector,
    profile_s_ru_rf: Sequence[Tuple[float, float, float, float]],
    mats: Dict[str, bpy.types.Material],
    collection: bpy.types.Collection,
    outline_thickness: float,
    n_seg: int = 52,
) -> bpy.types.Object:
    """
    Build a smooth, plump, near-circular revolved bell/drum tier along (origin, a_vec, u_vec, f_vec).
    profile_s_ru_rf entries: (s_along_axis, r_u, r_f, u_offset)
    """
    # Use piecewise Hermite/Catmull-Rom only on smooth body; preserve crisp rim overhang via dense stations
    rings: List[List[Vector]] = []
    for s, ru, rf, u_off in profile_s_ru_rf:
        c = origin + a_vec * s + u_vec * u_off
        ring: List[Vector] = []
        for j in range(n_seg):
            ang = 2.0 * math.pi * j / n_seg
            ring.append(c + u_vec * (ru * math.sin(ang)) + f_vec * (rf * math.cos(ang)))
        rings.append(ring)

    bm = bmesh.new()
    _add_loft_rings_to_bm(bm, rings, cap_start=True, cap_end=True)
    return _finalize_mesh_object(
        name,
        bm,
        mats["hair_mint"],
        collection,
        outline_thickness=outline_thickness,
        outline_mat=mats["outline_black"],
        outline_clamp=1.5,
    )


def _build_twin_drills(
    head_bp: dict,
    mats: Dict[str, bpy.types.Material],
    collection: bpy.types.Collection,
    outline_thickness: float,
) -> List[bpy.types.Object]:
    """
    Build the iconic HUGE plump 3-tier flared bell/drum mint twin-drills:
      - Tier 1: Monotonic convex flared bell/drum (near-circular 1.00:0.92 cross-section,
                NO top bulge-then-dip!) with crisp 360-deg overhanging rim lip stepping into a
                recessed socket so Solidify renders an UNBROKEN 360-deg black dividing arc!
      - Tier 2: Bold plump convex nested cone/bell stepping clearly smaller than Tier 1 rim
                (r_start = 0.78 * R1), holding full curved volume to a second crisp overhanging
                rim lip stepping into a recessed socket for Tier 3!
      - Tier 3: Broad-based upturned curved shark-fin/horn tip (r_base = 0.068m) emerging
                cleanly from Tier 2 and sweeping gracefully upward to a crisp cartoon point!
    """
    objs: List[bpy.types.Object] = []

    for side_key, suffix, side_sign in (("left", "L", 1.0), ("right", "R", -1.0)):
        origin, a_vec, u_vec, f_vec = _drill_frame(side_sign)

        # ---- TIER 1: Massive monotonic convex flared bell/drum ----
        # Smooth analytical convex flare s in [0.000 .. 0.260], then crisp 12mm beveled rim
        # turning cleanly inward into a deep recessed socket (unbroken 360-deg black seam line!).
        t1_stations: List[Tuple[float, float, float, float]] = []
        r0 = 0.052
        r_max = 0.184
        aspect = 0.86  # plump volumetric cross-section while keeping screws & ahoge clear in Side View
        n_body = 18
        for i in range(n_body + 1):
            u = i / n_body
            s = _lerp(0.000, 0.258, u)
            r = r0 + (r_max - r0) * (math.sin(0.5 * math.pi * u) ** 0.72)
            u_off = -0.006 * math.sin(math.pi * u)
            t1_stations.append((s, r, r * aspect, u_off))

        # Crisp 12mm rounded overhanging rim lip stepping back inward into recessed socket
        t1_stations.extend([
            (0.266, r_max * 0.990, r_max * aspect * 0.990, 0.0),
            (0.272, r_max * 0.955, r_max * aspect * 0.955, 0.0),
            (0.274, r_max * 0.900, r_max * aspect * 0.900, 0.0),
            (0.268, r_max * 0.800, r_max * aspect * 0.800, 0.0),
            (0.246, r_max * 0.680, r_max * aspect * 0.680, 0.0),
            (0.215, 0.055,         0.048,                  0.0),
        ])

        objs.append(
            _build_lathed_bell_tier(
                f"Head_Drill_{suffix}_Tier1",
                origin,
                a_vec,
                u_vec,
                f_vec,
                t1_stations,
                mats,
                collection,
                outline_thickness=outline_thickness,
                n_seg=52,
            )
        )

        # ---- TIER 2: Bold plump convex nested cone/bell tapering to crisp outer cone point ----
        # Emerges cleanly from Tier 1's recessed socket at r = 0.78 * r_max (clear 40mm radial step!)
        # and tapers smoothly outward along a luscious convex bell-cone curve to a crisp rounded
        # outer point at X ~ +-0.585 (matching the bold outer silhouette of the reference!).
        t2_stations: List[Tuple[float, float, float, float]] = [
            (0.220, 0.114, 0.114 * aspect, 0.0),
            (0.252, 0.136, 0.136 * aspect, 0.0),
        ]
        n_t2 = 18
        for i in range(n_t2 + 1):
            u = i / n_t2
            s = _lerp(0.270, 0.495, u)
            r_start = 0.144
            r_tip = 0.008
            # Plump convex dome-cone curve: stays wide and full through middle, tapers crisply to outer tip!
            r = r_tip + (r_start - r_tip) * (math.cos(0.5 * math.pi * u) ** 0.74)
            # Gentle downward sweep toward the outer point so silhouette matches reference perfectly
            u_off = -0.048 * (u ** 1.45)
            t2_stations.append((s, r, r * aspect, u_off))

        objs.append(
            _build_lathed_bell_tier(
                f"Head_Drill_{suffix}_Tier2",
                origin,
                a_vec,
                u_vec,
                f_vec,
                t2_stations,
                mats,
                collection,
                outline_thickness=outline_thickness,
                n_seg=48,
            )
        )

        # ---- TIER 3: Sleek compact upturned curved shark-fin / horn + crisp Tier 2->3 ink seam ----
        # ~14% sleeker & more compact than Pass 1, emerging cleanly from Tier 2's upper-outer curve
        # with a crisp snug dark separation collar along the Tier-2/Tier-3 junction so the 3rd tier
        # reads as a distinct overlapping hair layer in Front, 3/4, Side, AND Back!
        p_sock = origin + a_vec * 0.348 + u_vec * (0.044)
        p_base = origin + a_vec * 0.378 + u_vec * (0.064)
        p_mid1 = origin + a_vec * 0.412 + u_vec * (0.084)
        p_mid2 = origin + a_vec * 0.440 + u_vec * (0.102)
        p_near = origin + a_vec * 0.460 + u_vec * (0.118)
        p_tip  = origin + a_vec * 0.472 + u_vec * (0.132)

        t3_ctrl = [
            [p_sock.x, p_sock.y, p_sock.z, 0.048, 0.044],
            [p_base.x, p_base.y, p_base.z, 0.052, 0.047],  # sleek broad curved base
            [p_mid1.x, p_mid1.y, p_mid1.z, 0.036, 0.033],
            [p_mid2.x, p_mid2.y, p_mid2.z, 0.021, 0.019],
            [p_near.x, p_near.y, p_near.z, 0.009, 0.008],
            [p_tip.x,  p_tip.y,  p_tip.z,  0.0028, 0.0028],  # crisp compact upturned point ~Z=1.595!
        ]

        dense_t3 = sample_catmull_rom(t3_ctrl, total_samples=28, tension=0.45)
        pts_t3 = [Vector((s[0], s[1], s[2])) for s in dense_t3]
        frames_t3 = _parallel_transport_frames(pts_t3, init_up=f_vec)

        n_seg_t3 = 32
        rings_t3: List[List[Vector]] = []
        for idx, (pt, (tang, nrm, brm)) in enumerate(zip(pts_t3, frames_t3)):
            r1 = max(dense_t3[idx][3], 0.0026)
            r2 = max(dense_t3[idx][4], 0.0026)
            ring = [
                pt + nrm * (r1 * math.cos(2.0 * math.pi * j / n_seg_t3)) + brm * (r2 * math.sin(2.0 * math.pi * j / n_seg_t3))
                for j in range(n_seg_t3)
            ]
            rings_t3.append(ring)

        bm_t3 = bmesh.new()
        _add_loft_rings_to_bm(bm_t3, rings_t3, cap_start=True, cap_end=True)
        objs.append(
            _finalize_mesh_object(
                f"Head_Drill_{suffix}_Tier3",
                bm_t3,
                mats["hair_mint"],
                collection,
                outline_thickness=outline_thickness,
                outline_mat=mats["outline_black"],
                outline_clamp=1.2,
            )
        )

        # Snug crisp black separation seam collar right along the Tier-2 / Tier-3 intersection
        # (computed analytically on Tier 2's outer surface along Tier 3's emergence ring!)
        seam_pts: List[Vector] = []
        for j in range(n_seg_t3):
            ang = 2.0 * math.pi * j / n_seg_t3
            # Sample around the Tier 3 emergence curve and project onto Tier 2's surface
            p_raw = (
                p_base
                + a_vec * (0.044 * math.cos(ang))
                + f_vec * (0.046 * math.sin(ang))
            )
            # Project s along Tier 2 axis to evaluate exact Tier 2 radius & u_off
            rel = p_raw - origin
            s_val = _clamp(rel.dot(a_vec), 0.275, 0.488)
            u_t2 = _clamp((s_val - 0.270) / (0.495 - 0.270), 0.0, 1.0)
            r_t2 = 0.008 + (0.144 - 0.008) * (math.cos(0.5 * math.pi * u_t2) ** 0.74)
            u_off_t2 = -0.048 * (u_t2 ** 1.45)
            f_coord = rel.dot(f_vec)
            rf_t2 = max(r_t2 * aspect, 0.010)
            f_clamped = _clamp(f_coord, -rf_t2 * 0.96, rf_t2 * 0.96)
            u_on_t2 = u_off_t2 + r_t2 * math.sqrt(max(0.0, 1.0 - (f_clamped / rf_t2) ** 2))
            # Sit +2.2mm proud of Tier 2's outer surface right at the crease with Tier 3!
            seam_pt = origin + a_vec * s_val + u_vec * (u_on_t2 + 0.0022) + f_vec * f_clamped
            seam_pts.append(seam_pt)

        objs.append(
            _build_tube_along_points(
                f"Head_Drill_{suffix}_Tier3Seam",
                seam_pts,
                radius=0.0030,
                mat=mats["eye_black"],
                collection=collection,
                closed=True,
                n_seg=10,
            )
        )

    return objs


# ---------------------------------------------------------------------------
# 6. Sleek Tall Vertical Pill Black Eyes (Upper ~25% Rising Above Glasses Rim)
# ---------------------------------------------------------------------------

def _build_eyes(
    cranium: CraniumSurface,
    head_bp: dict,
    mats: Dict[str, bpy.types.Material],
    collection: bpy.types.Collection,
) -> List[bpy.types.Object]:
    """
    Build sleek, tall vertical pill/oval black eyes (~20% slimmer horizontally, ~10% taller
    upward than initial draft) conformed flush onto the curved white cranium surface so their
    upper ~25% clearly rises above the top rim of the round glasses (matching reference!).
    """
    objs: List[bpy.types.Object] = []

    eye_specs = [
        ("L",  0.064, 1.164),
        ("R", -0.064, 1.164),
    ]
    rx = 0.028  # sleek vertical pill width balanced for rounder face
    rz = 0.078  # tall vertical pill height (top Z=1.242, ~33mm above glasses top rim 1.209!)

    for suffix, cx, cz in eye_specs:
        p_exp = 2.4
        n_ang = 44
        n_rad = 6
        front_lift = 0.0020
        back_sink = -0.0035

        bm = bmesh.new()

        def eval_eye_pt(r_frac: float, ang: float, lift: float) -> Vector:
            ca = math.cos(ang)
            sa = math.sin(ang)
            dx = rx * r_frac * math.copysign(abs(ca) ** (2.0 / p_exp), ca)
            dz = rz * r_frac * math.copysign(abs(sa) ** (2.0 / p_exp), sa)
            surf_pt, surf_nrm = cranium.front_surface_point_and_normal(cx + dx, cz + dz)
            dome = 0.0012 * (1.0 - r_frac * r_frac) if lift > 0.0 else 0.0
            return surf_pt + surf_nrm * (lift + dome)

        front_rings: List[List[bmesh.types.BMVert]] = []
        for ir in range(n_rad, 0, -1):
            rf = ir / n_rad
            ring = [
                bm.verts.new(eval_eye_pt(rf, 2.0 * math.pi * j / n_ang, front_lift))
                for j in range(n_ang)
            ]
            front_rings.append(ring)

        back_ring = [
            bm.verts.new(eval_eye_pt(1.0, 2.0 * math.pi * j / n_ang, back_sink))
            for j in range(n_ang)
        ]

        for i in range(len(front_rings) - 1):
            r0 = front_rings[i]
            r1 = front_rings[i + 1]
            for j in range(n_ang):
                jn = (j + 1) % n_ang
                bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))

        v_fc = bm.verts.new(eval_eye_pt(0.0, 0.0, front_lift))
        inner_f = front_rings[-1]
        for j in range(n_ang):
            jn = (j + 1) % n_ang
            bm.faces.new((v_fc, inner_f[j], inner_f[jn]))

        outer_f = front_rings[0]
        for j in range(n_ang):
            jn = (j + 1) % n_ang
            bm.faces.new((back_ring[j], back_ring[jn], outer_f[jn], outer_f[j]))

        v_bc = bm.verts.new(eval_eye_pt(0.0, 0.0, back_sink))
        for j in range(n_ang):
            jn = (j + 1) % n_ang
            bm.faces.new((v_bc, back_ring[jn], back_ring[j]))

        objs.append(
            _finalize_mesh_object(
                f"Head_Eye_{suffix}",
                bm,
                mats["eye_black"],
                collection,
                outline_thickness=0.0,
            )
        )
    return objs


# ---------------------------------------------------------------------------
# 7. Close-Fitting Curved Round Dark-Purple Glasses (Rims + Low Bridge + Temples)
# ---------------------------------------------------------------------------

def _build_tube_along_points(
    name: str,
    points: Sequence[Vector],
    radius: float,
    mat: bpy.types.Material,
    collection: bpy.types.Collection,
    closed: bool = False,
    n_seg: int = 16,
    taper_ends: bool = False,
) -> bpy.types.Object:
    pts = list(points)
    bm = bmesh.new()

    if closed:
        n = len(pts)
        center = sum(pts, Vector((0.0, 0.0, 0.0))) / n
        plane_n = (pts[0] - center).cross(pts[n // 4] - center).normalized()
        rings: List[List[Vector]] = []
        for i in range(n):
            radial = (pts[i] - center).normalized()
            ring = [
                pts[i] + (radial * math.cos(2.0 * math.pi * j / n_seg) + plane_n * math.sin(2.0 * math.pi * j / n_seg)) * radius
                for j in range(n_seg)
            ]
            rings.append(ring)

        bm_rings = [[bm.verts.new(p) for p in r] for r in rings]
        for i in range(n):
            inext = (i + 1) % n
            r0 = bm_rings[i]
            r1 = bm_rings[inext]
            for j in range(n_seg):
                jn = (j + 1) % n_seg
                bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    else:
        frames = _parallel_transport_frames(pts)
        rings = []
        n = len(pts)
        for i, (pt, (tang, nrm, brm)) in enumerate(zip(pts, frames)):
            r = radius
            if taper_ends and n > 2:
                u = i / (n - 1)
                end_fac = min(u, 1.0 - u)
                r = radius * _lerp(0.40, 1.0, _smoothstep(0.0, 0.22, end_fac))
            ring = [
                pt + (nrm * math.cos(2.0 * math.pi * j / n_seg) + brm * math.sin(2.0 * math.pi * j / n_seg)) * r
                for j in range(n_seg)
            ]
            rings.append(ring)
        _add_loft_rings_to_bm(bm, rings, cap_start=True, cap_end=True)

    return _finalize_mesh_object(
        name,
        bm,
        mat,
        collection,
        outline_thickness=0.0,
    )


def _build_glasses(
    cranium: CraniumSurface,
    head_bp: dict,
    mats: Dict[str, bpy.types.Material],
    collection: bpy.types.Collection,
) -> List[bpy.types.Object]:
    """
    Build sleek, close-fitting round dark-purple glasses:
      - Pulled ~18mm closer to face than initial draft (clean tight side profile, zero floating!)
      - Gently wrapped (~16 deg) along cheek curvature so far lens never sticks out in 3/4 view
      - Lowered slightly (center Z=1.153, radius=0.068) so tall black eyes rise ~25% above top rim
      - Curved lower-mid nose bridge + tidy temples tucking cleanly into head sides
    """
    ring_r = 0.066
    tube_r = 0.0046
    center_x = 0.074
    center_y = -0.144  # snug 15mm clearance in front of rounder face (Y_face ~ -0.129 at eyes)
    center_z = 1.143

    wrap_rad = math.radians(18.0)  # gentle natural wrap around rounder curved face

    objs: List[bpy.types.Object] = []
    rim_info: Dict[str, Tuple[Vector, Vector, Vector, Vector]] = {}

    for side_key, suffix, side_sign in (("left", "L", 1.0), ("right", "R", -1.0)):
        center = Vector((side_sign * center_x, center_y, center_z))
        nrm = Vector((side_sign * math.sin(wrap_rad), -math.cos(wrap_rad), 0.0)).normalized()

        t_up = Vector((0.0, 0.0, 1.0))
        t_out = t_up.cross(nrm).normalized()
        if t_out.x * side_sign < 0.0:
            t_out = -t_out
        rim_info[side_key] = (center, nrm, t_out, t_up)

        n_ring = 48
        ring_pts = [
            center + (t_out * math.cos(2.0 * math.pi * i / n_ring) + t_up * math.sin(2.0 * math.pi * i / n_ring)) * ring_r
            for i in range(n_ring)
        ]
        objs.append(
            _build_tube_along_points(
                f"Head_Glasses_Rim_{suffix}",
                ring_pts,
                radius=tube_r,
                mat=mats["glasses_frame"],
                collection=collection,
                closed=True,
                n_seg=16,
            )
        )

    def rim_point(side_key: str, inward: bool, z_target: float) -> Vector:
        center, _, t_out, t_up = rim_info[side_key]
        sin_a = _clamp((z_target - center.z) / ring_r, -0.95, 0.95)
        cos_a = math.sqrt(max(0.0, 1.0 - sin_a * sin_a))
        horiz = -t_out if inward else t_out
        return center + (horiz * cos_a + t_up * sin_a) * ring_r

    # Lower-mid curved arched nose bridge (matching reference's low bridge position!)
    z_bridge_attach = 1.124
    p_br_r = rim_point("right", inward=True, z_target=z_bridge_attach)
    p_br_l = rim_point("left", inward=True, z_target=z_bridge_attach)
    p_br_mid = Vector((0.0, 0.5 * (p_br_r.y + p_br_l.y) - 0.005, z_bridge_attach + 0.011))

    bridge_ctrl = [
        [p_br_r.x, p_br_r.y, p_br_r.z],
        [_lerp(p_br_r.x, p_br_mid.x, 0.55), _lerp(p_br_r.y, p_br_mid.y, 0.65), _lerp(p_br_r.z, p_br_mid.z, 0.80)],
        [p_br_mid.x, p_br_mid.y, p_br_mid.z],
        [_lerp(p_br_l.x, p_br_mid.x, 0.55), _lerp(p_br_l.y, p_br_mid.y, 0.65), _lerp(p_br_l.z, p_br_mid.z, 0.80)],
        [p_br_l.x, p_br_l.y, p_br_l.z],
    ]
    bridge_samples = sample_catmull_rom(bridge_ctrl, total_samples=18, tension=0.45)
    objs.append(
        _build_tube_along_points(
            "Head_Glasses_Bridge",
            [Vector(p) for p in bridge_samples],
            radius=tube_r * 0.90,
            mat=mats["glasses_frame"],
            collection=collection,
            closed=False,
            n_seg=14,
        )
    )

    # Tidy side temples clearing the rounder cheeks cleanly and tucking INSIDE rear/side mint hair cap
    for side_key, suffix, side_sign in (("left", "L", 1.0), ("right", "R", -1.0)):
        p_hinge = rim_point(side_key, inward=False, z_target=1.158)
        t_ctrl = [
            [p_hinge.x, p_hinge.y, p_hinge.z],
            [side_sign * 0.160, -0.072, 1.164],
            [side_sign * 0.164, -0.006, 1.168],
            [side_sign * 0.156,  0.044, 1.163],
            [side_sign * 0.136,  0.076, 1.152],  # tucked cleanly inside back/side mint hair cap!
        ]
        t_samples = sample_catmull_rom(t_ctrl, total_samples=22, tension=0.45)
        objs.append(
            _build_tube_along_points(
                f"Head_Glasses_Temple_{suffix}",
                [Vector(p) for p in t_samples],
                radius=tube_r * 0.82,
                mat=mats["glasses_frame"],
                collection=collection,
                closed=False,
                n_seg=12,
            )
        )

    return objs


# ---------------------------------------------------------------------------
# 8. Minimalist Deadpan/Shy Closed-Mouth Mark (Conforming Flush to Lower Face)
# ---------------------------------------------------------------------------

def _build_mouth(
    cranium: CraniumSurface,
    head_bp: dict,
    mats: Dict[str, bpy.types.Material],
    collection: bpy.types.Collection,
) -> bpy.types.Object:
    """
    Tiny, crisp, understated goth robot-girl deadpan/shy closed-mouth mark (~15mm wide,
    centered cleanly on the lower face, flush onto the cranium surface).
    """
    ctrl = [
        [-0.0075, 0.0, 1.062],
        [-0.0025, 0.0, 1.0605],
        [ 0.0025, 0.0, 1.0605],
        [ 0.0075, 0.0, 1.0625],
    ]
    sampled = sample_catmull_rom(ctrl, total_samples=14, tension=0.45)

    pts: List[Vector] = []
    for p in sampled:
        surf_pt, surf_nrm = cranium.front_surface_point_and_normal(p[0], p[2])
        pts.append(surf_pt + surf_nrm * 0.0011)

    return _build_tube_along_points(
        "Head_Mouth",
        pts,
        radius=0.0018,
        mat=mats["glasses_frame"],
        collection=collection,
        closed=False,
        n_seg=12,
        taper_ends=True,
    )


# ---------------------------------------------------------------------------
# Public Entry Point
# ---------------------------------------------------------------------------

def build_head(
    blueprint: dict,
    mats: Dict[str, bpy.types.Material],
    collection: bpy.types.Collection,
) -> List[bpy.types.Object]:
    """
    Build all head, face, hair, twin-drill, screw, ahoge+gem, eye, glasses, and mouth meshes
    in `collection`, returning the list of created objects.
    """
    head_bp = blueprint["head"]
    outlines = blueprint.get("outline_guidance", {}).get("thickness_m", {})

    th_head = float(outlines.get("head", 0.0036))
    th_cap = float(outlines.get("hair_cap", 0.0037))
    th_ahoge = float(outlines.get("ahoge", 0.0030))
    th_screws = float(outlines.get("screws", 0.0028))
    th_drills = float(outlines.get("drill_tiers", 0.0042))

    cranium = CraniumSurface(_refined_cranium_stations(head_bp["cranium"]["stations"]))

    created: List[bpy.types.Object] = []

    # 1. White robot cranium (refined XJ-9 cute jaw/chin silhouette)
    created.append(_build_cranium(cranium, mats, collection, th_head))

    # 2. Unified sleek mint hair cap with integrated arched bangs, sharp cheek flicks & crisp hairline ink
    created.extend(_build_hair_cap(cranium, head_bp, mats, collection, th_cap))

    # 3. Bold curved ahoge + co-planar deeply nestled dark-blue gem
    created.extend(_build_ahoge_and_gem(head_bp, mats, collection, th_ahoge))

    # 4. Prominent unobstructed circular silver side screw bolts + bold diagonal slots
    created.extend(_build_side_screws(head_bp, mats, collection, th_screws))

    # 5. Huge plump 3-tier flared bell/drum mint twin-drills with unbroken 360-deg rim seams
    created.extend(_build_twin_drills(head_bp, mats, collection, th_drills))

    # 6. Sleek tall vertical pill black eyes (upper ~25% rising above glasses rims)
    created.extend(_build_eyes(cranium, head_bp, mats, collection))

    # 7. Close-fitting gently wrapped round dark-purple glasses + low bridge + tidy temples
    created.extend(_build_glasses(cranium, head_bp, mats, collection))

    # 8. Minimalist subtle deadpan/shy closed-mouth mark
    created.append(_build_mouth(cranium, head_bp, mats, collection))

    return created
