"""
Procedural 3D Body, Outfit, Arms, Gloves, Hands, Legs, Socks & Platform Boots
builder for the stylized Goth Robot Girl character in Blender 5.3 (`bpy`).

Coordinate system:
  - Blender Z-up, meters, right-handed
  - Facing -Y (front), +X is character left, -X is character right
  - Floor at Z = 0.000, origin centered between feet

Public API:
  build_body(blueprint: dict, mats: dict, collection) -> list[bpy.types.Object]
"""

from __future__ import annotations

import math
from typing import Dict, List, Optional, Sequence, Tuple

import bmesh
import bpy
from mathutils import Matrix, Vector

try:
    from materials import (
        add_cartoon_outline,
        assign_material,
        link_to_collection,
        smooth_object,
    )
except ImportError:
    from src.materials import (
        add_cartoon_outline,
        assign_material,
        link_to_collection,
        smooth_object,
    )


# ---------------------------------------------------------------------------
# Math & spline utilities
# ---------------------------------------------------------------------------

def _catmull_rom(p0: float, p1: float, p2: float, p3: float, t: float) -> float:
    """Centripetal-like uniform Catmull-Rom interpolation for a scalar."""
    t2 = t * t
    t3 = t2 * t
    return 0.5 * (
        (2.0 * p1)
        + (-p0 + p2) * t
        + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
        + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
    )


def _catmull_rom_vec(p0: Vector, p1: Vector, p2: Vector, p3: Vector, t: float) -> Vector:
    t2 = t * t
    t3 = t2 * t
    return 0.5 * (
        (2.0 * p1)
        + (-p0 + p2) * t
        + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
        + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
    )


def _sample_open_spline(points: Sequence[Sequence[float]], samples_per_seg: int = 5) -> List[List[float]]:
    """Subdivide an open list of n-D tuples via Catmull-Rom with clamped endpoints."""
    pts = [list(p) for p in points]
    n = len(pts)
    if n < 2:
        return pts
    dims = len(pts[0])
    out: List[List[float]] = []
    for i in range(n - 1):
        p0 = pts[max(0, i - 1)]
        p1 = pts[i]
        p2 = pts[i + 1]
        p3 = pts[min(n - 1, i + 2)]
        steps = samples_per_seg if i < n - 2 else samples_per_seg
        for s in range(steps):
            t = s / float(steps)
            out.append([_catmull_rom(p0[d], p1[d], p2[d], p3[d], t) for d in range(dims)])
    out.append(list(pts[-1]))
    return out


def _sample_closed_2d_spline(points: Sequence[Tuple[float, float]], samples_per_seg: int = 6) -> List[Tuple[float, float]]:
    """Subdivide a closed 2D loop smoothly via periodic Catmull-Rom."""
    n = len(points)
    if n < 3:
        return list(points)
    out: List[Tuple[float, float]] = []
    for i in range(n):
        p0 = points[(i - 1) % n]
        p1 = points[i]
        p2 = points[(i + 1) % n]
        p3 = points[(i + 2) % n]
        for s in range(samples_per_seg):
            t = s / float(samples_per_seg)
            x = _catmull_rom(p0[0], p1[0], p2[0], p3[0], t)
            z = _catmull_rom(p0[1], p1[1], p2[1], p3[1], t)
            out.append((x, z))
    return out


def _eval_piecewise_monotone_z(stations: Sequence[Sequence[float]], z: float) -> List[float]:
    """
    Evaluate a station table sorted ascending by station[0] (z) at arbitrary z,
    using smooth Catmull-Rom interpolation clamped to the endpoint range.
    Returns interpolated values for indices 1..k-1.
    """
    n = len(stations)
    if z <= stations[0][0]:
        return list(stations[0][1:])
    if z >= stations[-1][0]:
        return list(stations[-1][1:])
    idx = 0
    for i in range(n - 1):
        if stations[i][0] <= z <= stations[i + 1][0]:
            idx = i
            break
    z1 = stations[idx][0]
    z2 = stations[idx + 1][0]
    t = 0.0 if abs(z2 - z1) < 1e-9 else (z - z1) / (z2 - z1)
    p0 = stations[max(0, idx - 1)]
    p1 = stations[idx]
    p2 = stations[idx + 1]
    p3 = stations[min(n - 1, idx + 2)]
    res = []
    for d in range(1, len(p1)):
        # Clamp overshoot gently against local linear interpolation for radii
        val = _catmull_rom(p0[d], p1[d], p2[d], p3[d], t)
        lin = p1[d] + (p2[d] - p1[d]) * t
        lo = min(p1[d], p2[d])
        hi = max(p1[d], p2[d])
        margin = 0.25 * (hi - lo) + 1e-4
        val = max(lo - margin, min(hi + margin, val))
        # Blend slight weight toward linear near sharp corners
        res.append(0.85 * val + 0.15 * lin)
    return res


def _superellipse_point(angle: float, rx: float, ry: float, power: float = 2.0) -> Tuple[float, float]:
    """Point on a superellipse |x/rx|^p + |y/ry|^p = 1."""
    ca = math.cos(angle)
    sa = math.sin(angle)
    exp = 2.0 / power
    sx = math.copysign(abs(ca) ** exp, ca) * rx
    sy = math.copysign(abs(sa) ** exp, sa) * ry
    return sx, sy


def _finalize_bmesh(
    bm: bmesh.types.BMesh,
    name: str,
    mat: bpy.types.Material,
    collection: bpy.types.Collection,
    outline_thickness: Optional[float] = None,
    outline_mat: Optional[bpy.types.Material] = None,
    smooth: bool = True,
    flat_z_threshold: Optional[float] = None,
) -> bpy.types.Object:
    """Convert BMesh to Object, fix normals, shade, assign material, add outline, and link."""
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    link_to_collection(obj, collection)
    assign_material(obj, mat)

    if smooth:
        smooth_object(obj)
        if flat_z_threshold is not None:
            for poly in mesh.polygons:
                if poly.center.z <= flat_z_threshold and poly.normal.z < -0.7:
                    poly.use_smooth = False
            mesh.update()

    if outline_thickness is not None and outline_thickness > 0.0:
        add_cartoon_outline(
            obj,
            thickness=outline_thickness,
            outline_mat=outline_mat,
            even_offset=True,
        )

    return obj


def _add_loft_rings(
    bm: bmesh.types.BMesh,
    rings: List[List[bmesh.types.BMVert]],
    cap_bottom: bool = True,
    cap_top: bool = True,
) -> None:
    """Bridge consecutive rings of equal length with quads, optionally closing ends cleanly."""
    if len(rings) < 2:
        return
    n_seg = len(rings[0])
    for r_i in range(len(rings) - 1):
        r0 = rings[r_i]
        r1 = rings[r_i + 1]
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            try:
                bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            except ValueError:
                pass

    if cap_bottom and n_seg >= 3:
        center = sum((v.co for v in rings[0]), Vector((0.0, 0.0, 0.0))) / float(n_seg)
        vc = bm.verts.new(center)
        r0 = rings[0]
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            try:
                bm.faces.new((vc, r0[jn], r0[j]))
            except ValueError:
                pass

    if cap_top and n_seg >= 3:
        center = sum((v.co for v in rings[-1]), Vector((0.0, 0.0, 0.0))) / float(n_seg)
        vc = bm.verts.new(center)
        rt = rings[-1]
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            try:
                bm.faces.new((vc, rt[j], rt[jn]))
            except ValueError:
                pass


def _add_capsule_tube(
    bm: bmesh.types.BMesh,
    points: Sequence[Vector],
    radii: Sequence[float],
    n_seg: int = 12,
    cap_ends: bool = True,
) -> None:
    """Add a smooth rounded tube along a 3D polyline with variable radius."""
    pts = [Vector(p) for p in points]
    rads = list(radii)
    n_pts = len(pts)
    if n_pts < 2:
        return

    # Compute parallel-transport frames along polyline
    tangents: List[Vector] = []
    for i in range(n_pts):
        if i == 0:
            t = pts[1] - pts[0]
        elif i == n_pts - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        if t.length < 1e-8:
            t = Vector((0.0, 0.0, 1.0))
        else:
            t.normalize()
        tangents.append(t)

    up_ref = Vector((0.0, 1.0, 0.0))
    if abs(tangents[0].dot(up_ref)) > 0.9:
        up_ref = Vector((1.0, 0.0, 0.0))
    normal = tangents[0].cross(up_ref).normalized()
    binormal = tangents[0].cross(normal).normalized()

    frames: List[Tuple[Vector, Vector, Vector]] = [(tangents[0], normal, binormal)]
    for i in range(1, n_pts):
        t_prev = frames[-1][0]
        t_cur = tangents[i]
        rot_axis = t_prev.cross(t_cur)
        if rot_axis.length > 1e-7:
            angle = math.acos(max(-1.0, min(1.0, t_prev.dot(t_cur))))
            rot_m = Matrix.Rotation(angle, 3, rot_axis.normalized())
            normal = (rot_m @ frames[-1][1]).normalized()
        else:
            normal = frames[-1][1]
        binormal = t_cur.cross(normal).normalized()
        frames.append((t_cur, normal, binormal))

    rings: List[List[bmesh.types.BMVert]] = []

    def _ring_at(center: Vector, u_vec: Vector, v_vec: Vector, rad: float) -> List[bmesh.types.BMVert]:
        ring = []
        for j in range(n_seg):
            ang = 2.0 * math.pi * j / float(n_seg)
            co = center + (u_vec * math.cos(ang) + v_vec * math.sin(ang)) * rad
            ring.append(bm.verts.new(co))
        return ring

    if cap_ends:
        t0, u0, v0 = frames[0]
        r0 = rads[0]
        for frac, rad_scale in ((1.0, 0.25), (0.72, 0.72), (0.35, 0.93)):
            rings.append(_ring_at(pts[0] - t0 * (r0 * frac), u0, v0, r0 * rad_scale))

    for i in range(n_pts):
        _, u, v = frames[i]
        rings.append(_ring_at(pts[i], u, v, rads[i]))

    if cap_ends:
        te, ue, ve = frames[-1]
        re = rads[-1]
        for frac, rad_scale in ((0.35, 0.93), (0.72, 0.72), (1.0, 0.25)):
            rings.append(_ring_at(pts[-1] + te * (re * frac), ue, ve, re * rad_scale))

    _add_loft_rings(bm, rings, cap_bottom=True, cap_top=True)


def _add_uv_ellipsoid(
    bm: bmesh.types.BMesh,
    center: Vector,
    radii: Tuple[float, float, float],
    rot_mat: Optional[Matrix] = None,
    u_seg: int = 16,
    v_seg: int = 10,
) -> None:
    """Create a smooth ellipsoid directly inside `bm`."""
    rx, ry, rz = radii
    mat = Matrix.Translation(center)
    if rot_mat is not None:
        mat = mat @ rot_mat.to_4x4()
    scale_m = Matrix.Diagonal((rx, ry, rz, 1.0))
    bmesh.ops.create_uvsphere(
        bm,
        u_segments=u_seg,
        v_segments=v_seg,
        radius=1.0,
        matrix=mat @ scale_m,
    )


# ---------------------------------------------------------------------------
# Reusable Ribbon Bow sculptor (for wrist bows and boot bows)
# ---------------------------------------------------------------------------

def _build_ribbon_bow_bm(
    half_width: float,
    loop_height: float,
    tail_length: float,
    knot_radius: float,
    depth_thickness: float = 0.011,
    curve_back: float = 0.008,
    upward_tilt: float = 0.14,
) -> bmesh.types.BMesh:
    """
    Build a stylized cartoon 3D ribbon bow in local coordinates:
      - Center knot at (0, 0, 0)
      - Bow faces -Y (front), loops spread along +-X, tails hang toward -Z
      - Gently curves back toward +Y by `curve_back` so it hugs a wrist or boot cuff
    """
    bm = bmesh.new()

    # 1. Plump pillowy center knot
    _add_uv_ellipsoid(
        bm,
        center=Vector((0.0, 0.0, 0.0)),
        radii=(knot_radius * 1.08, knot_radius * 0.92, knot_radius * 1.15),
        u_seg=18,
        v_seg=12,
    )

    # 2. Left & right stylized puffy ribbon loops (pinched at knot, wide & plump at outer ear)
    for sign in (-1.0, 1.0):
        n_u = 14
        n_v = 16
        rings: List[List[bmesh.types.BMVert]] = []
        for iu in range(n_u):
            t = iu / float(n_u - 1)  # 0 at knot -> 1 at outer tip of loop
            # Smooth profile width along loop length
            # Pinches tightly at knot (t=0), flares wide around t=0.68, rounds cleanly to t=1
            x_dist = knot_radius * 0.45 + (half_width - knot_radius * 0.45) * math.sin(t * math.pi * 0.5)
            h_profile = loop_height * (0.26 + 0.92 * math.sin(t * math.pi * 0.88) ** 0.78)
            if t > 0.85:
                # Smoothly close the outer rounded tip of the loop
                tip_t = (t - 0.85) / 0.15
                h_profile *= math.sqrt(max(0.02, 1.0 - tip_t * tip_t))
            y_thick = depth_thickness * (0.55 + 0.65 * math.sin(t * math.pi))
            if t > 0.85:
                tip_t = (t - 0.85) / 0.15
                y_thick *= math.sqrt(max(0.05, 1.0 - tip_t * tip_t))

            x_pos = sign * x_dist
            z_center = upward_tilt * x_dist * (0.5 + 0.5 * t)
            y_center = curve_back * (t * t)

            ring: List[bmesh.types.BMVert] = []
            for iv in range(n_v):
                ang = 2.0 * math.pi * iv / float(n_v)
                ca = math.cos(ang)
                sa = math.sin(ang)
                # Subtle front/back pinch dimple near center of the bow loop for folded-ribbon look
                dimple = 1.0 - 0.22 * math.exp(-((t - 0.52) / 0.24) ** 2) * (ca * ca)
                ly = y_center + ca * y_thick * dimple
                lz = z_center + sa * (h_profile * 0.52)
                ring.append(bm.verts.new(Vector((x_pos, ly, lz))))
            rings.append(ring)

        _add_loft_rings(bm, rings, cap_bottom=True, cap_top=True)

    # 3. Left & right short ribbon tails hanging downward & outward from knot
    for sign in (-1.0, 1.0):
        n_u = 8
        n_v = 10
        rings = []
        for iu in range(n_u):
            t = iu / float(n_u - 1)
            x_pos = sign * (knot_radius * 0.35 + t * half_width * 0.42)
            z_pos = -knot_radius * 0.30 - t * tail_length
            y_pos = 0.002 + curve_back * 0.35 * t
            w_rad = knot_radius * (0.52 + 0.28 * t) * (1.0 - 0.28 * (t ** 3))
            y_rad = depth_thickness * 0.38 * (1.0 - 0.25 * t)

            # Tangent along tail for orientation
            dx = sign * half_width * 0.42
            dz = -tail_length
            ang_tail = math.atan2(dx, -dz)
            nx = math.cos(ang_tail)
            nz = math.sin(ang_tail)

            ring = []
            for iv in range(n_v):
                ang = 2.0 * math.pi * iv / float(n_v)
                ca = math.cos(ang)
                sa = math.sin(ang)
                co = Vector((
                    x_pos + ca * w_rad * nx,
                    y_pos + sa * y_rad,
                    z_pos + ca * w_rad * nz,
                ))
                ring.append(bm.verts.new(co))
            rings.append(ring)

        _add_loft_rings(bm, rings, cap_bottom=True, cap_top=True)

    return bm


# ---------------------------------------------------------------------------
# Individual Body Component Builders
# ---------------------------------------------------------------------------

def _build_neck(bp_body: dict, outlines: dict, mats: dict, collection) -> bpy.types.Object:
    neck_bp = bp_body["neck"]
    r = float(neck_bp["radius_m"])
    z_bot, z_top = float(neck_bp["z_range"][0]), float(neck_bp["z_range"][1])
    cx, cy = float(neck_bp["center_xy"][0]), float(neck_bp["center_xy"][1])

    bm = bmesh.new()
    n_seg = 28
    n_z = 12
    rings: List[List[bmesh.types.BMVert]] = []
    for iz in range(n_z):
        t = iz / float(n_z - 1)
        z = z_bot + (z_top - z_bot) * t
        # Very subtle organic neck taper; slight bevel inward at embedded top/bottom caps
        rad = r * (1.0 + 0.02 * math.sin(t * math.pi))
        if iz == 0:
            rad = r * 0.90
        elif iz == n_z - 1:
            rad = r * 0.78
        ring = []
        for j in range(n_seg):
            ang = 2.0 * math.pi * j / float(n_seg)
            ring.append(bm.verts.new(Vector((cx + rad * math.cos(ang), cy + rad * math.sin(ang), z))))
        rings.append(ring)

    _add_loft_rings(bm, rings, cap_bottom=True, cap_top=True)
    return _finalize_bmesh(
        bm,
        name="Body_Neck",
        mat=mats[neck_bp.get("material", "white")],
        collection=collection,
        outline_thickness=outlines.get("neck", 0.0023),
        outline_mat=mats["outline_black"],
    )


def _build_choker(bp_body: dict, outlines: dict, mats: dict, collection) -> List[bpy.types.Object]:
    ch_bp = bp_body["choker"]
    # Seat choker slightly above the lowered dress collar (Z=1.000) so a crisp white neck gap reads cleanly
    z_bot = max(1.010, float(ch_bp["z_range"][0]) + 0.005)
    z_top = max(1.035, float(ch_bp["z_range"][1]) + 0.003)
    r_outer = float(ch_bp["radius_m"])
    r_inner = max(0.025, r_outer - 0.010)
    z_mid = 0.5 * (z_bot + z_top)

    # 1. Beveled collar band (toroidal/rounded rectangular cross-section)
    bm_band = bmesh.new()
    n_theta = 36
    bevel = 0.0030
    prof = [
        (r_inner, z_bot),
        (r_outer - bevel, z_bot),
        (r_outer, z_bot + bevel),
        (r_outer, z_top - bevel),
        (r_outer - bevel, z_top),
        (r_inner, z_top),
    ]
    n_p = len(prof)
    grid: List[List[bmesh.types.BMVert]] = []
    for it in range(n_theta):
        ang = 2.0 * math.pi * it / float(n_theta)
        ca, sa = math.cos(ang), math.sin(ang)
        col = []
        for pr, pz in prof:
            col.append(bm_band.verts.new(Vector((pr * ca, pr * sa, pz))))
        grid.append(col)

    for it in range(n_theta):
        itn = (it + 1) % n_theta
        for ip in range(n_p):
            ipn = (ip + 1) % n_p
            bm_band.faces.new((grid[it][ip], grid[itn][ip], grid[itn][ipn], grid[it][ipn]))

    band_obj = _finalize_bmesh(
        bm_band,
        name="Body_Choker_Band",
        mat=mats[ch_bp.get("material", "glove_dark")],
        collection=collection,
        outline_thickness=outlines.get("choker", 0.0016),
        outline_mat=mats["outline_black"],
    )

    # 2. Prominent crisp conical spikes around the choker (~30% bolder for clear side/back/front read)
    sp_bp = ch_bp["spikes"]
    count = int(sp_bp["count"])
    sp_z = z_mid
    sp_r = float(sp_bp["base_radius_m"]) * 1.15
    sp_len = float(sp_bp["length_m"]) * 1.32

    bm_spikes = bmesh.new()
    # Offset by pi/count so spikes sit symmetrically at +Y (back), -Y (front), and near +-X
    angle_offset = math.pi / float(count)
    n_cone = 12
    for i in range(count):
        ang = angle_offset + 2.0 * math.pi * i / float(count)
        radial = Vector((math.cos(ang), math.sin(ang), 0.0))
        tang = Vector((-math.sin(ang), math.cos(ang), 0.0))
        up = Vector((0.0, 0.0, 1.0))

        base_c = radial * (r_outer - 0.0030) + Vector((0.0, 0.0, sp_z))
        tip_c = radial * (r_outer + sp_len) + Vector((0.0, 0.0, sp_z + 0.0012))

        rings = []
        for frac, r_mul in ((0.0, 1.0), (0.50, 0.48), (0.94, 0.06)):
            c = base_c.lerp(tip_c, frac)
            rad = sp_r * r_mul
            ring = []
            for j in range(n_cone):
                a = 2.0 * math.pi * j / float(n_cone)
                ring.append(bm_spikes.verts.new(c + (tang * math.cos(a) + up * math.sin(a)) * rad))
            rings.append(ring)
        _add_loft_rings(bm_spikes, rings, cap_bottom=True, cap_top=True)

    spikes_obj = _finalize_bmesh(
        bm_spikes,
        name="Body_Choker_Spikes",
        mat=mats[ch_bp.get("material", "glove_dark")],
        collection=collection,
        outline_thickness=None,  # Skip thick outline on crisp dark spikes
        outline_mat=mats["outline_black"],
    )

    return [band_obj, spikes_obj]


def _dress_station_eval(stations: List[List[float]], z: float) -> Tuple[float, float, float, float]:
    """Return (rx, ry, y_center, superellipse_power) on the dress torso at height z."""
    rx, ry, yc = _eval_piecewise_monotone_z(stations, z)
    # Subtle tailored superellipse crispness near hem and shoulders while preserving exact rx/ry
    if z < 0.72:
        p = 2.15
    elif z > 0.96:
        p = 2.0
    elif z > 0.89:
        p = 2.12
    else:
        p = 2.05
    return rx, ry, yc, p


def _dress_front_y(stations: List[List[float]], x: float, z: float) -> float:
    """Exact front (-Y) surface coordinate of the dress loft at (x, z)."""
    rx, ry, yc, p = _dress_station_eval(stations, z)
    u = min(0.995, abs(x) / max(rx, 1e-6))
    # |x/rx|^p + |dy/ry|^p = 1 => dy = ry * (1 - u^p)^(1/p)
    dy = ry * ((max(0.0, 1.0 - (u ** p))) ** (1.0 / p))
    return yc - dy


def _build_dress_and_cutout(
    bp_body: dict,
    outlines: dict,
    mats: dict,
    collection,
) -> List[bpy.types.Object]:
    dress_bp = bp_body["dress_torso"]
    stations = sorted([list(map(float, st)) for st in dress_bp["stations"]], key=lambda s: s[0])
    # End dress collar cleanly at Z=1.000 (within neck_torso overlap 0.980..1.015) so a crisp
    # white neck stripe separates the dark dress neckline from the spiked choker (Z=1.010..1.035)
    if stations[-1][0] > 1.001:
        stations[-1][0] = 1.000
        stations[-1][1] = max(stations[-1][1], 0.040)
        stations[-1][2] = max(stations[-1][2], 0.040)
    z_min = stations[0][0]
    z_max = stations[-1][0]

    # 1. Main Dress / Bodysuit Loft
    bm_dress = bmesh.new()
    n_seg = 48
    n_z = 42

    # Build smooth Z sample list including exact key heights
    z_samples = [z_min + (z_max - z_min) * (i / float(n_z - 1)) for i in range(n_z)]

    rings: List[List[bmesh.types.BMVert]] = []

    # Subtle rounded bottom hem tuck (inside bottom hem, hidden under skirt)
    rx0, ry0, yc0, p0 = _dress_station_eval(stations, z_min)
    for z_tuck, scale_r in ((z_min + 0.012, 0.84), (z_min + 0.002, 0.94), (z_min, 0.985)):
        ring = []
        for j in range(n_seg):
            ang = 2.0 * math.pi * j / float(n_seg)
            sx, sy = _superellipse_point(ang, rx0 * scale_r, ry0 * scale_r, p0)
            ring.append(bm_dress.verts.new(Vector((sx, yc0 + sy, z_tuck))))
        rings.append(ring)

    # Outer dress surface from hem (z_min) to collar (z_max)
    for z in z_samples:
        rx, ry, yc, p = _dress_station_eval(stations, z)
        ring = []
        for j in range(n_seg):
            ang = 2.0 * math.pi * j / float(n_seg)
            sx, sy = _superellipse_point(ang, rx, ry, p)
            ring.append(bm_dress.verts.new(Vector((sx, yc + sy, z))))
        rings.append(ring)

    # Clean beveled top collar lip tucking inward against the neck
    rxt, ryt, yct, pt = _dress_station_eval(stations, z_max)
    for z_lip, scale_r in ((z_max + 0.001, 0.93), (z_max - 0.003, 0.84)):
        ring = []
        for j in range(n_seg):
            ang = 2.0 * math.pi * j / float(n_seg)
            sx, sy = _superellipse_point(ang, rxt * scale_r, ryt * scale_r, pt)
            ring.append(bm_dress.verts.new(Vector((sx, yct + sy, z_lip))))
        rings.append(ring)

    _add_loft_rings(bm_dress, rings, cap_bottom=True, cap_top=True)
    dress_obj = _finalize_bmesh(
        bm_dress,
        name="Body_Dress",
        mat=mats[dress_bp.get("material", "dress_dark")],
        collection=collection,
        outline_thickness=outlines.get("dress", 0.0035),
        outline_mat=mats["outline_black"],
    )

    objs = [dress_obj]

    # 2. White Chest Cutout (clean symmetric rounded inverted-teardrop/triangle on front chest)
    cut_bp = bp_body["chest_cutout"]
    z_cut_bot, z_cut_top = float(cut_bp["z_range"][0]), float(cut_bp["z_range"][1])
    # Symmetric sleek inverted-teardrop / rounded triangle matching the reference artwork
    raw_cut = [
        (0.000, z_cut_top),          # Top apex
        (0.022, z_cut_top - 0.013),
        (0.044, z_cut_top - 0.039),
        (0.053, z_cut_bot + 0.014),
        (0.030, z_cut_bot + 0.003),
        (0.000, z_cut_bot),          # Bottom center curve
        (-0.030, z_cut_bot + 0.003),
        (-0.053, z_cut_bot + 0.014),
        (-0.044, z_cut_top - 0.039),
        (-0.022, z_cut_top - 0.013),
    ]
    loop_xz = _sample_closed_2d_spline(raw_cut, samples_per_seg=6)
    cx = sum(p[0] for p in loop_xz) / float(len(loop_xz))
    cz = sum(p[1] for p in loop_xz) / float(len(loop_xz))

    bm_cut = bmesh.new()
    n_p = len(loop_xz)
    front_offset = 0.0034  # Proud of dress surface to prevent z-fighting
    edge_tuck = -0.0030    # Perimeter bevel tucks slightly into dress
    back_embed = -0.0090   # Back face embedded cleanly inside torso

    front_scales = [0.22, 0.52, 0.80, 0.96, 1.00]
    cut_rings: List[List[bmesh.types.BMVert]] = []

    y_center_front = _dress_front_y(stations, cx, cz) - front_offset
    v_front_center = bm_cut.verts.new(Vector((cx, y_center_front, cz)))

    for s in front_scales:
        y_off = front_offset if s <= 0.96 else front_offset * 0.45
        ring = []
        for x0, z0 in loop_xz:
            x = cx + (x0 - cx) * s
            z = cz + (z0 - cz) * s
            yf = _dress_front_y(stations, x, z) - y_off
            ring.append(bm_cut.verts.new(Vector((x, yf, z))))
        cut_rings.append(ring)

    for s, y_off in ((0.97, edge_tuck), (0.65, back_embed)):
        ring = []
        for x0, z0 in loop_xz:
            x = cx + (x0 - cx) * s
            z = cz + (z0 - cz) * s
            yf = _dress_front_y(stations, x, z) - y_off
            ring.append(bm_cut.verts.new(Vector((x, yf, z))))
        cut_rings.append(ring)

    r_first = cut_rings[0]
    for j in range(n_p):
        jn = (j + 1) % n_p
        bm_cut.faces.new((v_front_center, r_first[j], r_first[jn]))

    _add_loft_rings(bm_cut, cut_rings, cap_bottom=False, cap_top=True)

    cutout_obj = _finalize_bmesh(
        bm_cut,
        name="Body_Chest_Cutout",
        mat=mats[cut_bp.get("material", "white")],
        collection=collection,
        outline_thickness=outlines.get("cutout", 0.0018),
        outline_mat=mats["outline_black"],
    )
    objs.append(cutout_obj)

    # 3. Neat centered plump teardrop ribbon tab hanging from top apex of chest cutout
    tie_bp = cut_bp.get("tie")
    if tie_bp:
        # Anchored seamlessly into the dress neckline above the cutout apex, draping gently downward
        raw_tie = [
            (0.000, z_cut_top + 0.005),  # Top stem anchored into dark dress apex
            (0.008, z_cut_top - 0.006),
            (0.014, z_cut_top - 0.022),  # Plump teardrop belly right
            (0.011, z_cut_top - 0.039),
            (0.002, z_cut_top - 0.046),  # Gently draped rounded-pointed bottom tip
            (-0.009, z_cut_top - 0.038),
            (-0.013, z_cut_top - 0.022), # Plump teardrop belly left
            (-0.007, z_cut_top - 0.006),
        ]
        tie_loop = _sample_closed_2d_spline(raw_tie, samples_per_seg=5)
        tcx = sum(p[0] for p in tie_loop) / float(len(tie_loop))
        tcz = sum(p[1] for p in tie_loop) / float(len(tie_loop))

        bm_tie = bmesh.new()
        nt = len(tie_loop)
        tie_front_off = front_offset + 0.0060
        tie_mid_off = front_offset + 0.0036
        tie_back_off = front_offset - 0.0025  # Embeds cleanly into the white cutout

        v_tc = bm_tie.verts.new(Vector((tcx, _dress_front_y(stations, tcx, tcz) - tie_front_off, tcz)))
        tie_rings: List[List[bmesh.types.BMVert]] = []
        for s, y_off in ((0.42, tie_front_off), (0.80, tie_mid_off), (1.00, front_offset + 0.0010), (0.78, tie_back_off)):
            ring = []
            for x0, z0 in tie_loop:
                x = tcx + (x0 - tcx) * s
                z = tcz + (z0 - tcz) * s
                yf = _dress_front_y(stations, x, z) - y_off
                ring.append(bm_tie.verts.new(Vector((x, yf, z))))
            tie_rings.append(ring)

        for j in range(nt):
            jn = (j + 1) % nt
            bm_tie.faces.new((v_tc, tie_rings[0][j], tie_rings[0][jn]))
        _add_loft_rings(bm_tie, tie_rings, cap_bottom=False, cap_top=True)

        tie_obj = _finalize_bmesh(
            bm_tie,
            name="Body_Chest_Tie",
            mat=mats[dress_bp.get("material", "dress_dark")],
            collection=collection,
            outline_thickness=0.0015,  # Crisp dark outline framing the dress-colored hanging ribbon tab
            outline_mat=mats["outline_black"],
        )
        objs.append(tie_obj)

    return objs


def _build_arms(bp_body: dict, outlines: dict, mats: dict, collection) -> List[bpy.types.Object]:
    arms_bp = bp_body["arms"]
    mat = mats[arms_bp.get("material", "metal_grey")]
    thick = outlines.get("arms", 0.0033)
    objs: List[bpy.types.Object] = []

    for side, suffix in (("left", "L"), ("right", "R")):
        stations = sorted(
            [list(map(float, st)) for st in arms_bp["stations_z_x_y_rx_ry"][side]],
            key=lambda s: s[0],
        )
        z_wrist = stations[0][0]
        z_sh_top = stations[-1][0]

        bm = bmesh.new()
        n_seg = 30
        n_z = 32
        rings: List[List[bmesh.types.BMVert]] = []

        # Tuck bottom end slightly inside fingerless glove (Z = z_wrist - 0.012)
        wx, wy, wrx, wry = stations[0][1], stations[0][2], stations[0][3], stations[0][4]
        for z_tuck, r_scale in ((z_wrist - 0.014, 0.80), (z_wrist - 0.003, 0.94)):
            ring = []
            for j in range(n_seg):
                ang = 2.0 * math.pi * j / float(n_seg)
                ring.append(bm.verts.new(Vector((
                    wx + wrx * r_scale * math.cos(ang),
                    wy + wry * r_scale * math.sin(ang),
                    z_tuck,
                ))))
            rings.append(ring)

        # Smooth main arm loft from wrist flare up to rounded shoulder dome
        z_sh_dome_start = z_sh_top - 0.014
        for iz in range(n_z):
            t = iz / float(n_z - 1)
            z = z_wrist + (z_sh_dome_start - z_wrist) * t
            x, y, rx, ry = _eval_piecewise_monotone_z(stations, z)
            ring = []
            for j in range(n_seg):
                ang = 2.0 * math.pi * j / float(n_seg)
                ring.append(bm.verts.new(Vector((
                    x + rx * math.cos(ang),
                    y + ry * math.sin(ang),
                    z,
                ))))
            rings.append(ring)

        # Smooth rounded dome cap at shoulder joint (embedded cleanly into sleeveless armhole)
        sx0, sy0, srx0, sry0 = _eval_piecewise_monotone_z(stations, z_sh_dome_start)
        sx1, sy1 = stations[-1][1], stations[-1][2]
        for frac, rad_sc in ((0.30, 0.92), (0.62, 0.72), (0.86, 0.44), (1.00, 0.18)):
            z = z_sh_dome_start + (z_sh_top - z_sh_dome_start) * frac
            x = sx0 + (sx1 - sx0) * frac
            y = sy0 + (sy1 - sy0) * frac
            ring = []
            for j in range(n_seg):
                ang = 2.0 * math.pi * j / float(n_seg)
                ring.append(bm.verts.new(Vector((
                    x + srx0 * rad_sc * math.cos(ang),
                    y + sry0 * rad_sc * math.sin(ang),
                    z,
                ))))
            rings.append(ring)

        _add_loft_rings(bm, rings, cap_bottom=True, cap_top=True)
        objs.append(
            _finalize_bmesh(
                bm,
                name=f"Body_Arm_{suffix}",
                mat=mat,
                collection=collection,
                outline_thickness=thick,
                outline_mat=mats["outline_black"],
            )
        )

    return objs


def _add_articulated_finger_tube(
    bm: bmesh.types.BMesh,
    joint_pts: Sequence[Vector],
    joint_radii: Sequence[float],
    n_seg: int = 14,
) -> None:
    """
    Build a smooth, watertight cartoon finger tube along `joint_pts` ([base, pip, (dip,) tip])
    with dense triple edge-loops clustered around every interior joint so skeletal bending
    into a clenched fist, wave, or peace sign deforms cleanly with zero pinching.
    """
    jpts = [Vector(p) for p in joint_pts]
    jrads = [float(r) for r in joint_radii]
    n_j = len(jpts)
    if n_j < 2:
        return

    # Embed finger root slightly inside palm/knuckle so extreme curls never expose a gap
    root_dir = (jpts[1] - jpts[0]).normalized()
    root_embed = jpts[0] - root_dir * 0.0075

    pts: List[Vector] = [root_embed]
    rads: List[float] = [jrads[0] * 0.92]

    # Sample each phalanx with clustered joint-support loops (0.0, 0.14, 0.50, 0.86)
    for seg_i in range(n_j - 1):
        p_a = jpts[seg_i]
        p_b = jpts[seg_i + 1]
        r_a = jrads[seg_i]
        r_b = jrads[seg_i + 1]
        fracs = (0.0, 0.14, 0.50, 0.86) if seg_i < n_j - 2 else (0.0, 0.16, 0.52, 0.84, 1.0)
        for f in fracs:
            pts.append(p_a.lerp(p_b, f))
            # Subtle realistic knuckle fullness right at interior joints (f==0)
            knuckle_boost = 1.035 if (f == 0.0 and seg_i > 0) else 1.0
            rads.append((r_a + (r_b - r_a) * f) * knuckle_boost)

    _add_capsule_tube(bm, pts, rads, n_seg=n_seg, cap_ends=True)


def get_hand_rig_landmarks(blueprint: dict) -> dict:
    """
    Single source of truth for exact 3D joint coordinates (Blender Z-up meters, facing -Y,
    left +X, floor Z=0) used BOTH to build the 5-finger hands/gloves in `build_body()`
    AND by `rig_and_animate.py` to place every skeleton bone to the exact millimeter.

    Returned structure:
      {
        "core": {"root", "pelvis", "spine", "chest", "neck_base", "neck_top", "head_center", "head_top"},
        "arms": {"left": {...}, "right": {...}},
        "legs": {"left": {...}, "right": {...}},
        "hands": {
          "left": {
            "wrist": [x,y,z], "palm_center": [x,y,z], "hand_tail": [x,y,z],
            "basis": {"front": [...], "back": [...], "palm": [...], "down": [...]},
            "fingers": {
              "thumb":  {"base": [...], "pip": [...], "tip": [...], "joints": [...], "radii": [...], "palm_normal": [...], "bend_axis": [...]},
              "index":  {"base": [...], "pip": [...], "dip": [...], "tip": [...], "joints": [...], "radii": [...], "palm_normal": [...], "bend_axis": [...]},
              "middle": {...}, "ring": {...}, "pinky": {...}
            }
          },
          "right": { ... }
        }
      }
    """
    bp_body = blueprint["body"]
    arms_bp = bp_body["arms"]["stations_z_x_y_rx_ry"]
    legs_bp = bp_body["legs"]["stations_z_x_y_rx_ry"]
    boot_bp = bp_body["platform_boots"]

    def _vlist(v: Vector) -> List[float]:
        return [round(float(v.x), 6), round(float(v.y), 6), round(float(v.z), 6)]

    # Core spine & head landmarks
    neck_z0, neck_z1 = float(bp_body["neck"]["z_range"][0]), float(bp_body["neck"]["z_range"][1])
    core = {
        "root": [0.0, 0.0, 0.0],
        "pelvis": [0.0, 0.004, 0.725],
        "spine": [0.0, 0.004, 0.805],
        "chest": [0.0, -0.002, 0.900],
        "neck_base": [0.0, 0.0, 1.000],
        "neck_top": [0.0, 0.0, 1.050],
        "head_center": [0.0, 0.0, 1.185],
        "head_top": [0.0, 0.0, 1.365],
        "neck_z_range": [neck_z0, neck_z1],
    }

    arms_out: Dict[str, dict] = {}
    legs_out: Dict[str, dict] = {}
    hands_out: Dict[str, dict] = {}

    for side in ("left", "right"):
        sign = 1.0 if side == "left" else -1.0

        # Arm stations sorted ascending by Z
        a_st = sorted([list(map(float, st)) for st in arms_bp[side]], key=lambda s: s[0])
        z_wrist = a_st[0][0]
        wx, wy, wrx, wry = a_st[0][1], a_st[0][2], a_st[0][3], a_st[0][4]
        wrist_v = Vector((wx, wy, z_wrist))

        ex, ey, _, _ = _eval_piecewise_monotone_z(a_st, 0.780)
        elbow_v = Vector((ex, ey, 0.780))
        sh_x, sh_y, _, _ = _eval_piecewise_monotone_z(a_st, 0.945)
        shoulder_v = Vector((sh_x, sh_y, 0.945))
        clavicle_v = Vector((sign * 0.032, 0.002, 0.950))

        # Orthonormal mirror-symmetric hand frame at wrist:
        #   b_down: wrist -> fingertips (natural relaxed A-pose continuation)
        #   b_back: back of hand (outward +-X and slightly backward +Y)
        #   b_palm: -b_back (palm faces inward toward thigh & ~25 deg forward -Y)
        #   b_front: pinky -> index/thumb (points forward -Y & slightly outward +-X)
        b_down = Vector((sign * 0.16, 0.012, -0.987)).normalized()
        back_hint = Vector((sign * 0.90, 0.43, 0.0))
        b_back = (back_hint - b_down * back_hint.dot(b_down)).normalized()
        b_palm = -b_back
        b_front = (b_down.cross(b_back) * sign).normalized()

        def _hand_pt(u_front: float, v_palm: float, w_down: float) -> Vector:
            return wrist_v + b_front * u_front + b_palm * v_palm + b_down * w_down

        palm_center_v = _hand_pt(0.0, 0.0, 0.032)
        hand_tail_v = _hand_pt(0.0, 0.0, 0.056)

        # Build exact 5-finger joint chains in relaxed slightly-open rest pose
        # Each finger has clear separation gaps (4.6mm at base -> 10-16mm at tips) and gentle curl toward b_palm
        fingers_out: Dict[str, dict] = {}

        # 4 main fingers: (name, u_base, v_base, w_base, splay_deg, curl_degs, seg_lens, radii)
        four_specs = [
            ("index",  +0.0285,  0.000, 0.0555, +11.5, (5.0,  9.0, 12.0), (0.026, 0.019, 0.016), (0.0070, 0.0064, 0.0056, 0.0049)),
            ("middle", +0.0095, -0.001, 0.0575,  +3.0, (6.0, 10.0, 13.0), (0.028, 0.021, 0.017), (0.0072, 0.0066, 0.0058, 0.0050)),
            ("ring",   -0.0095, -0.001, 0.0565,  -5.5, (7.0, 11.0, 14.0), (0.026, 0.019, 0.016), (0.0068, 0.0062, 0.0054, 0.0048)),
            ("pinky",  -0.0275,  0.000, 0.0535, -14.5, (8.0, 12.0, 15.0), (0.021, 0.016, 0.014), (0.0060, 0.0055, 0.0049, 0.0043)),
        ]

        for fname, ub, vb, wb, splay_deg, curls, lens, rads in four_specs:
            p0 = _hand_pt(ub, vb, wb)
            splay = math.radians(splay_deg)
            # Base axis along splayed finger plane (in b_down / b_front plane)
            base_dir = (b_down * math.cos(splay) + b_front * math.sin(splay)).normalized()
            # Bend axis perpendicular to finger plane & palm normal (curls toward b_palm)
            bend_axis = base_dir.cross(b_palm).normalized()

            pts = [p0]
            cur_p = p0
            cum_curl = 0.0
            for seg_len, c_deg in zip(lens, curls):
                cum_curl += math.radians(c_deg)
                seg_dir = (base_dir * math.cos(cum_curl) + b_palm * math.sin(cum_curl)).normalized()
                cur_p = cur_p + seg_dir * seg_len
                pts.append(cur_p)

            fingers_out[fname] = {
                "base": _vlist(pts[0]),
                "pip": _vlist(pts[1]),
                "dip": _vlist(pts[2]),
                "tip": _vlist(pts[3]),
                "joints": [_vlist(p) for p in pts],
                "radii": list(rads),
                "palm_normal": _vlist(b_palm),
                "bend_axis": _vlist(bend_axis),
            }

        # Thumb: 2 articulated phalanx segments (Thumb_01 -> Thumb_02) emerging cleanly on front-palm side
        t0 = _hand_pt(+0.030, +0.008, 0.030)
        t_dir1 = (b_down * 0.74 + b_front * 0.62 + b_palm * 0.26).normalized()
        t1 = t0 + t_dir1 * 0.025
        t_dir2 = (b_down * 0.78 + b_front * 0.44 + b_palm * 0.44).normalized()
        t2 = t1 + t_dir2 * 0.022
        t_bend_axis = t_dir1.cross(b_palm).normalized()

        fingers_out["thumb"] = {
            "base": _vlist(t0),
            "pip": _vlist(t1),
            "tip": _vlist(t2),
            "joints": [_vlist(t0), _vlist(t1), _vlist(t2)],
            "radii": [0.0084, 0.0074, 0.0060],
            "palm_normal": _vlist(b_palm),
            "bend_axis": _vlist(t_bend_axis),
        }

        arms_out[side] = {
            "clavicle_head": _vlist(clavicle_v),
            "shoulder": _vlist(shoulder_v),
            "elbow": _vlist(elbow_v),
            "wrist": _vlist(wrist_v),
            "hand_tail": _vlist(hand_tail_v),
        }

        hands_out[side] = {
            "wrist": _vlist(wrist_v),
            "wrist_radii_xy": [wrx, wry],
            "palm_center": _vlist(palm_center_v),
            "hand_tail": _vlist(hand_tail_v),
            "basis": {
                "front": _vlist(b_front),
                "back": _vlist(b_back),
                "palm": _vlist(b_palm),
                "down": _vlist(b_down),
            },
            "fingers": fingers_out,
        }

        # Leg & boot landmarks
        l_st = sorted([list(map(float, st)) for st in legs_bp[side]], key=lambda s: s[0])
        hip_x, hip_y, _, _ = _eval_piecewise_monotone_z(l_st, 0.715)
        knee_x, knee_y, _, _ = _eval_piecewise_monotone_z(l_st, 0.475)
        ank_x, ank_y, _, _ = _eval_piecewise_monotone_z(l_st, 0.165)
        boot_cx = float(boot_bp["centers_x"][side])
        legs_out[side] = {
            "hip": [round(hip_x, 6), round(hip_y, 6), 0.715],
            "knee": [round(knee_x, 6), round(knee_y, 6), 0.475],
            "ankle": [round(boot_cx, 6), 0.016, 0.130],
            "foot_mid": [round(boot_cx, 6), -0.050, 0.032],
            "toe_base": [round(boot_cx, 6), -0.075, 0.025],
            "toe_tip": [round(boot_cx, 6), -0.130, 0.020],
        }

    return {
        "core": core,
        "arms": arms_out,
        "legs": legs_out,
        "hands": hands_out,
    }


def _build_gloves_hands_wristbows(
    blueprint: dict,
    outlines: dict,
    mats: dict,
    collection,
) -> List[bpy.types.Object]:
    bp_body = blueprint["body"]
    glv_bp = bp_body["fingerless_gloves"]
    hnd_bp = bp_body["white_inner_hands"]
    bow_bp = bp_body["wrist_bows"]
    landmarks = get_hand_rig_landmarks(blueprint)

    mat_glove = mats[glv_bp.get("material", "glove_dark")]
    mat_hand = mats[hnd_bp.get("material", "white")]
    mat_bow = mats[bow_bp.get("material", "glove_dark")]

    objs: List[bpy.types.Object] = []

    for side, suffix in (("left", "L"), ("right", "R")):
        sign = 1.0 if side == "left" else -1.0
        h_lm = landmarks["hands"][side]
        wrist_c = Vector(h_lm["wrist"])
        wrx, wry = float(h_lm["wrist_radii_xy"][0]), float(h_lm["wrist_radii_xy"][1])
        b_front = Vector(h_lm["basis"]["front"])
        b_back = Vector(h_lm["basis"]["back"])
        b_palm = Vector(h_lm["basis"]["palm"])
        b_down = Vector(h_lm["basis"]["down"])

        def _hpt(u: float, v: float, w: float) -> Vector:
            return wrist_c + b_front * u + b_palm * v + b_down * w

        # ---------------------------------------------------------------
        # 1. Fitted Dark Charcoal Fingerless Glove (watertight hollow cuff!)
        #    Covers wrist + full back of hand + outer palm up to knuckles,
        #    with clean rounded openings so all 5 white fingers & inner palm
        #    emerge cleanly and bend freely with zero clipping!
        # ---------------------------------------------------------------
        bm_glv = bmesh.new()
        n_seg = 36
        # Stations along w (distance down from wrist): (w, u_rad, v_back_rad, v_palm_rad)
        # Roomy tailored fingerless glove fit clearing the white palm cleanly with zero poke-through
        glv_prof = [
            ( 0.002, 0.0418, 0.0390, 0.0390),
            ( 0.010, 0.0425, 0.0378, 0.0355),
            ( 0.020, 0.0425, 0.0320, 0.0275),
            ( 0.032, 0.0420, 0.0255, 0.0215),
            ( 0.044, 0.0418, 0.0225, 0.0205),
            ( 0.054, 0.0412, 0.0210, 0.0195),
        ]

        def _glove_ring_point(ang: float, w_base: float, ru: float, r_back: float, r_palm: float, inset: float = 0.0) -> Vector:
            ca = math.cos(ang)  # +1 = front (thumb/index), -1 = back (pinky)
            sa = math.sin(ang)  # +1 = palm (+b_palm), -1 = back of hand (+b_back)

            # Superellipse rounding for sleek tailored glove fit
            p = 2.4
            exp = 2.0 / p
            su = math.copysign(abs(ca) ** exp, ca)
            sv = math.copysign(abs(sa) ** exp, sa)

            u_val = su * max(0.008, ru - inset)
            if sv >= 0.0:
                v_val = sv * max(0.005, r_palm - inset)
            else:
                v_val = sv * max(0.005, r_back - inset)

            # Smooth fingerless cutout arch on front-palm & thumb opening (zero jagged intersection)
            thumb_u = max(0.0, (ca - 0.10) / 0.90)
            thumb_v = max(0.0, (sa + 0.25) / 1.25)
            thumb_mask = (thumb_u * thumb_u * (3.0 - 2.0 * thumb_u)) * (thumb_v * thumb_v * (3.0 - 2.0 * thumb_v))
            palm_v = max(0.0, sa)
            palm_mask = palm_v * palm_v * (3.0 - 2.0 * palm_v)
            w_eff = w_base
            if w_base > 0.016:
                t_w = (w_base - 0.016) / (0.054 - 0.016)
                w_cut = (0.023 * thumb_mask + 0.015 * palm_mask) * t_w
                w_eff = max(0.014, w_base - w_cut)

            # Subtle 4-knuckle contour wave along the back-of-hand cuff edge (sa < -0.15)
            if w_base > 0.044 and sa < -0.15:
                w_eff += 0.0018 * (-sa) * (0.5 + 0.5 * math.cos(4.0 * ang))

            return _hpt(u_val, v_val, w_eff)

        rings_glv: List[List[bmesh.types.BMVert]] = []

        # Top wrist cuff inner tuck -> outer lip
        w0, ru0, rb0, rp0 = glv_prof[0]
        for inset_top, dw_top in ((0.0055, 0.0015), (0.0015, -0.0005)):
            ring = [bm_glv.verts.new(_glove_ring_point(2.0 * math.pi * j / n_seg, w0 + dw_top, ru0, rb0, rp0, inset=inset_top)) for j in range(n_seg)]
            rings_glv.append(ring)

        # Outer glove wall from wrist to knuckle rim
        for w_s, ru_s, rb_s, rp_s in glv_prof:
            ring = [bm_glv.verts.new(_glove_ring_point(2.0 * math.pi * j / n_seg, w_s, ru_s, rb_s, rp_s, inset=0.0)) for j in range(n_seg)]
            rings_glv.append(ring)

        # Smooth rounded bevel rolling inward at the open fingerless knuckle rim -> inner wall returning to wrist
        we, rue, rbe, rpe = glv_prof[-1]
        for inset_lip, dw_lip in ((0.0022, 0.0018), (0.0052, 0.0002)):
            ring = [bm_glv.verts.new(_glove_ring_point(2.0 * math.pi * j / n_seg, we + dw_lip, rue, rbe, rpe, inset=inset_lip)) for j in range(n_seg)]
            rings_glv.append(ring)

        # Inner glove lining returning up toward wrist so the cuff is 100% hollow-ended & watertight
        for w_s, ru_s, rb_s, rp_s in reversed(glv_prof[:-1]):
            ring = [bm_glv.verts.new(_glove_ring_point(2.0 * math.pi * j / n_seg, w_s, ru_s, rb_s, rp_s, inset=0.0060)) for j in range(n_seg)]
            rings_glv.append(ring)

        # Close loop cleanly from last inner ring back to first top-inner ring (closed torus-like cuff!)
        _add_loft_rings(bm_glv, rings_glv + [rings_glv[0]], cap_bottom=False, cap_top=False)

        objs.append(
            _finalize_bmesh(
                bm_glv,
                name=f"Body_Glove_{suffix}",
                mat=mat_glove,
                collection=collection,
                outline_thickness=outlines.get("gloves", 0.0026),
                outline_mat=mats["outline_black"],
            )
        )

        # ---------------------------------------------------------------
        # 2. White Stylized Cartoon 5-Finger Articulated Hand
        #    (Sculpted palm + Thumb, Index, Middle, Ring, Pinky)
        # ---------------------------------------------------------------
        bm_hand = bmesh.new()

        # 2a. Sculpted closed white palm lofted cleanly inside the fingerless glove up to the base knuckles
        #     Smooth fuller knuckle bridge so finger roots merge seamlessly with zero harsh palm crease line
        palm_stations = [
            (0.010, 0.024, 0.0115, 0.0115),
            (0.020, 0.029, 0.0125, 0.0145),
            (0.032, 0.033, 0.0135, 0.0160),
            (0.044, 0.0345, 0.0128, 0.0148),
            (0.053, 0.0335, 0.0105, 0.0115),
            (0.058, 0.0300, 0.0068, 0.0072),
        ]
        n_pseg = 28
        palm_rings: List[List[bmesh.types.BMVert]] = []
        for wp, rup, rbp, rpp in palm_stations:
            ring = []
            for j in range(n_pseg):
                ang = 2.0 * math.pi * j / float(n_pseg)
                ca, sa = math.cos(ang), math.sin(ang)
                p_exp = 2.0 / 2.4
                su = math.copysign(abs(ca) ** p_exp, ca)
                sv = math.copysign(abs(sa) ** p_exp, sa)
                u_v = su * rup
                v_v = sv * (rpp if sv >= 0.0 else rbp)
                # Subtle thumb-pad fullness (thenar eminence) on front-palm corner
                if ca > 0.15 and sa > 0.15 and 0.018 <= wp <= 0.046:
                    v_v += 0.0030 * ca * sa
                ring.append(bm_hand.verts.new(_hpt(u_v, v_v, wp)))
            palm_rings.append(ring)
        _add_loft_rings(bm_hand, palm_rings, cap_bottom=True, cap_top=True)

        # 2b. All 5 articulated separated white fingers built directly from exact rig landmarks
        for fname in ("thumb", "index", "middle", "ring", "pinky"):
            fdata = h_lm["fingers"][fname]
            j_vecs = [Vector(p) for p in fdata["joints"]]
            j_rads = [float(r) for r in fdata["radii"]]
            _add_articulated_finger_tube(bm_hand, j_vecs, j_rads, n_seg=14)

        objs.append(
            _finalize_bmesh(
                bm_hand,
                name=f"Body_Hand_{suffix}",
                mat=mat_hand,
                collection=collection,
                outline_thickness=min(0.0020, outlines.get("hands", 0.0025)),
                outline_mat=mats["outline_black"],
            )
        )

        # ---------------------------------------------------------------
        # 3. Sculpted Black Wrist Ribbon Bow + Wrist Ribbon Band
        # ---------------------------------------------------------------
        bc = Vector(bow_bp["centers"][side]["center"])
        half_w = float(bow_bp["half_width_m"])
        loop_h = float(bow_bp["loop_height_m"])
        tail_l = float(bow_bp["tail_length_m"])
        knot_r = float(bow_bp["knot_radius_m"])

        bm_bow = bmesh.new()

        # Snug ribbon strap wrapping cleanly around the wrist cuff at Z=0.590
        n_ring = 32
        band_h = 0.0065
        band_rx = wrx + 0.0038
        band_ry = wry + 0.0038
        band_in_rx = wrx - 0.002
        band_in_ry = wry - 0.002
        prof_b = [
            (band_in_rx, band_in_ry, -band_h),
            (band_rx, band_ry, -band_h),
            (band_rx, band_ry, +band_h),
            (band_in_rx, band_in_ry, +band_h),
        ]
        bgrid = []
        for it in range(n_ring):
            ang = 2.0 * math.pi * it / float(n_ring)
            ca, sa = math.cos(ang), math.sin(ang)
            col = []
            for rx_p, ry_p, dz_p in prof_b:
                col.append(bm_bow.verts.new(Vector((wrist_c.x + rx_p * ca, wrist_c.y + ry_p * sa, wrist_c.z + dz_p))))
            bgrid.append(col)
        for it in range(n_ring):
            itn = (it + 1) % n_ring
            for ip in range(4):
                ipn = (ip + 1) % 4
                bm_bow.faces.new((bgrid[it][ip], bgrid[itn][ip], bgrid[itn][ipn], bgrid[it][ipn]))

        # Sculpted front/outer bow (~32% bolder & plumper so loops & tails read clearly in Front, 3/4, Side & Back)
        bm_front_bow = _build_ribbon_bow_bm(
            half_width=half_w * 1.32,
            loop_height=loop_h * 1.34,
            tail_length=tail_l * 1.30,
            knot_radius=knot_r * 1.20,
            depth_thickness=0.0145,
            curve_back=0.025,
            upward_tilt=0.16,
        )
        yaw = sign * math.radians(18.0)
        bow_pos = Vector((
            wrist_c.x + sign * (wrx * 0.22),
            wrist_c.y - wry * 0.94,
            bc.z,
        ))
        bow_xform = Matrix.Translation(bow_pos) @ Matrix.Rotation(yaw, 4, "Z")
        bmesh.ops.transform(bm_front_bow, matrix=bow_xform, verts=bm_front_bow.verts[:])

        tmp_mesh = bpy.data.meshes.new("_tmp_bow")
        bm_front_bow.to_mesh(tmp_mesh)
        bm_front_bow.free()
        bm_bow.from_mesh(tmp_mesh)
        bpy.data.meshes.remove(tmp_mesh)

        objs.append(
            _finalize_bmesh(
                bm_bow,
                name=f"Body_WristBow_{suffix}",
                mat=mat_bow,
                collection=collection,
                outline_thickness=max(0.0020, outlines.get("wrist_bows", 0.0018)),
                outline_mat=mats["outline_black"],
            )
        )

    return objs


def _build_legs_and_socks(
    bp_body: dict,
    outlines: dict,
    mats: dict,
    collection,
) -> List[bpy.types.Object]:
    legs_bp = bp_body["legs"]
    socks_bp = bp_body["calf_socks"]
    boot_bp = bp_body["platform_boots"]

    mat_leg = mats[legs_bp.get("material", "white")]
    mat_sock = mats[socks_bp.get("material", "metal_grey")]

    z_sock_bot, z_sock_top = float(socks_bp["z_range"][0]), float(socks_bp["z_range"][1])
    cuff_dip = float(socks_bp.get("projected_cuff_dip_m", 0.009))

    objs: List[bpy.types.Object] = []

    for side, suffix in (("left", "L"), ("right", "R")):
        sign = 1.0 if side == "left" else -1.0
        leg_stations = sorted(
            [list(map(float, st)) for st in legs_bp["stations_z_x_y_rx_ry"][side]],
            key=lambda s: s[0],
        )
        z_hip_top = leg_stations[-1][0]

        # ---------------------------------------------------------------
        # 1. White Upper Leg / Thigh (from tucked inside sock at Z=0.408 up to hip inside dress)
        # ---------------------------------------------------------------
        bm_leg = bmesh.new()
        n_seg = 32
        n_z = 26
        z_leg_start = z_sock_top - 0.018  # Tucked safely inside top of sock
        rings: List[List[bmesh.types.BMVert]] = []

        for iz in range(n_z):
            t = iz / float(n_z - 1)
            z = z_leg_start + (z_hip_top - z_leg_start) * t
            x, y, rx, ry = _eval_piecewise_monotone_z(leg_stations, z)

            # Tuck the hidden bottom end slightly inward so it never pokes through the sock
            if z < z_sock_top - 0.002:
                rx *= 0.94
                ry *= 0.94

            # Tuck the hidden upper hip inside the dress (above dress hem Z=0.675) so it never clips
            # the dress side wall (dress rx=0.091 at Z=0.725)
            if z > 0.680:
                u_hip = (z - 0.680) / max(1e-5, z_hip_top - 0.680)
                x = x - sign * (0.008 * u_hip)
                rx *= (1.0 - 0.16 * u_hip)
                ry *= (1.0 - 0.12 * u_hip)

            ring = []
            for j in range(n_seg):
                ang = 2.0 * math.pi * j / float(n_seg)
                ring.append(bm_leg.verts.new(Vector((
                    x + rx * math.cos(ang),
                    y + ry * math.sin(ang),
                    z,
                ))))
            rings.append(ring)

        _add_loft_rings(bm_leg, rings, cap_bottom=True, cap_top=True)
        objs.append(
            _finalize_bmesh(
                bm_leg,
                name=f"Body_Leg_{suffix}",
                mat=mat_leg,
                collection=collection,
                outline_thickness=outlines.get("legs", 0.0033),
                outline_mat=mats["outline_black"],
            )
        )

        # ---------------------------------------------------------------
        # 2. Light-Grey Calf Sock (from tucked inside boot cuff Z=0.240 up to curved cuff Z=0.425)
        # ---------------------------------------------------------------
        bm_sock = bmesh.new()
        n_z_sock = 20
        rings_s: List[List[bmesh.types.BMVert]] = []
        boot_cx = float(boot_bp["centers_x"][side])
        boot_cy = float(boot_bp["cuff_center_y"])

        for iz in range(n_z_sock):
            t = iz / float(n_z_sock - 1)
            z_base = z_sock_bot + (z_sock_top - z_sock_bot) * t
            x, y, rx, ry = _eval_piecewise_monotone_z(leg_stations, z_base)

            # Very crisp 1.4mm sock thickness above leg surface for clean stepped cuff line
            radial_add = 0.0014

            # Tuck the lower end cleanly inside the boot cuff (~6mm radially narrower at Z<=0.275)
            # to guarantee zero rear cuff outline wiggle in Back view
            if z_base < 0.286:
                u_in = (0.286 - z_base) / max(1e-5, 0.286 - z_sock_bot)
                u_smooth = u_in * u_in * (3.0 - 2.0 * u_in)
                x = x * (1.0 - u_smooth) + boot_cx * u_smooth
                y = y * (1.0 - u_smooth) + boot_cy * u_smooth
                rx = max(0.025, rx - 0.010 * u_smooth)
                ry = max(0.025, ry - 0.010 * u_smooth)
                radial_add = 0.0014 * (1.0 - u_smooth)

            # Smooth gentle cuff dip near top of sock (matches projected_cuff_dip_m = 0.009)
            dip_blend = max(0.0, (t - 0.45) / 0.55) ** 2

            ring = []
            for j in range(n_seg):
                ang = 2.0 * math.pi * j / float(n_seg)
                ca, sa = math.cos(ang), math.sin(ang)
                # Gentle curved U-dip across front/back centerline (lowest at sin=+-1, highest on sides)
                dz = -cuff_dip * dip_blend * (0.5 * (sa * sa))
                ring.append(bm_sock.verts.new(Vector((
                    x + (rx + radial_add) * ca,
                    y + (ry + radial_add) * sa,
                    z_base + dz,
                ))))
            rings_s.append(ring)

        # Clean beveled top cuff rim tucking inward onto the white leg
        xt, yt, rxt, ryt = _eval_piecewise_monotone_z(leg_stations, z_sock_top)
        for z_off, rad_off in ((0.0015, 0.0006), (-0.0010, -0.0020)):
            ring = []
            for j in range(n_seg):
                ang = 2.0 * math.pi * j / float(n_seg)
                ca, sa = math.cos(ang), math.sin(ang)
                dz = -cuff_dip * (0.5 * (sa * sa))
                ring.append(bm_sock.verts.new(Vector((
                    xt + (rxt + rad_off) * ca,
                    yt + (ryt + rad_off) * sa,
                    z_sock_top + dz + z_off,
                ))))
            rings_s.append(ring)

        _add_loft_rings(bm_sock, rings_s, cap_bottom=True, cap_top=True)
        objs.append(
            _finalize_bmesh(
                bm_sock,
                name=f"Body_Sock_{suffix}",
                mat=mat_sock,
                collection=collection,
                outline_thickness=outlines.get("socks", 0.0030),
                outline_mat=mats["outline_black"],
            )
        )

    return objs


# ---------------------------------------------------------------------------
# Chunky Stylized Platform Boots (Unified Watertight Mesh + Tongue + X-Laces + Bow)
# ---------------------------------------------------------------------------

def _boot_profile_bounds(z: float, boot_bp: dict) -> Tuple[float, float, float]:
    """
    Return (y_front, y_back, half_width_x) of the chunky platform boot shell at height z >= 0.028,
    faithfully matching blueprint.json `right_profile_yz` and `shaft_xz_relative`.
    """
    # Front (-Y) contour control points (z, y_front) from blueprint right_profile_yz
    front_pts = [
        (0.017, -0.135),
        (0.028, -0.134),
        (0.050, -0.132),
        (0.075, -0.110),
        (0.098, -0.068),
        (0.138, -0.047),
        (0.175, -0.046),
        (0.213, -0.045),
        (0.250, -0.041),
        (0.267, -0.039),
        (0.275, -0.038),
    ]
    # Back (+Y) contour control points (z, y_back) from blueprint right_profile_yz
    back_pts = [
        (0.013, 0.085),
        (0.028, 0.085),
        (0.066, 0.085),
        (0.109, 0.074),
        (0.150, 0.0725),
        (0.188, 0.071),
        (0.230, 0.070),
        (0.260, 0.069),
        (0.275, 0.068),
    ]
    # Half-width X control points (z, rx) from blueprint shaft_xz_relative (roomy cuff rim around sock)
    width_pts = [
        (0.010, 0.057),
        (0.028, 0.058),
        (0.055, 0.058),
        (0.085, 0.0575),
        (0.115, 0.0555),
        (0.150, 0.0555),
        (0.195, 0.0565),
        (0.250, 0.058),
        (0.268, 0.0585),
        (0.275, 0.0585),
    ]

    def _lerp_table(tbl: List[Tuple[float, float]], zv: float) -> float:
        if zv <= tbl[0][0]:
            return tbl[0][1]
        if zv >= tbl[-1][0]:
            return tbl[-1][1]
        for i in range(len(tbl) - 1):
            z0, v0 = tbl[i]
            z1, v1 = tbl[i + 1]
            if z0 <= zv <= z1:
                t = (zv - z0) / max(1e-9, z1 - z0)
                # Smoothstep blend for organic curvature except very sharp transitions
                return v0 + (v1 - v0) * t
        return tbl[-1][1]

    yf = _lerp_table(front_pts, z)
    yb = _lerp_table(back_pts, z)
    rx = _lerp_table(width_pts, z)
    return yf, yb, rx


def _boot_ring_xy(
    u_frac: float,
    side_sign: float,
    y_front: float,
    y_back: float,
    rx: float,
    z: float,
) -> Tuple[float, float]:
    """
    Compute (x_rel, y) on the boot horizontal cross-section at parameter u_frac in [0, 1]
    (0 = front centerline y_front, 1 = back centerline y_back) on left/right side_sign (+1/-1).
    Uses a stylized chunky rounded-box / superellipse so forefoot & heel look solid and cute.
    """
    y = y_front + (y_back - y_front) * u_frac
    # Normalized coordinate s in [-1, 1] along Y
    s = 2.0 * u_frac - 1.0
    # Chunkier superellipse power in the foot/platform zone, sleeker oval in the ankle shaft
    if z <= 0.060:
        p = 3.2  # Chunky stylized goth platform block!
    elif z <= 0.115:
        t = (z - 0.060) / 0.055
        p = 3.2 * (1.0 - t) + 2.3 * t
    else:
        p = 2.25

    val = max(0.0, 1.0 - (abs(s) ** p))
    x_mag = rx * (val ** (1.0 / p))
    return side_sign * x_mag, y


def _build_single_boot_mesh(
    cx: float,
    side_sign: float,
    boot_bp: dict,
) -> bmesh.types.BMesh:
    """
    Build ONE completely watertight, all-quad manifold BMesh for a chunky platform boot:
      - Upper shaft + vamp + chunky toe box lofted cleanly from Z = 0.028 (arch roof) to Z = 0.275 (cuff)
      - Contoured top cuff rim dipping slightly at front & hollowed inward around the sock
      - Exact ladder-quad underside at Z = 0.028 with the Forefoot Platform Block (Y in [-0.129, -0.020])
        and Heel Block (Y in [+0.033, +0.080]) extruded cleanly down to flat Z = 0.000,
        leaving a crisp open daylight arch notch (Y in [-0.020, +0.033], Z = 0.000..0.028)!
    """
    sole_bp = boot_bp["sole"]
    z_floor = float(sole_bp["floor_z"])       # 0.000
    z_arch = float(sole_bp["arch_roof_z"])    # 0.028
    ff_y0, ff_y1 = float(sole_bp["forefoot_contact_y"][0]), float(sole_bp["forefoot_contact_y"][1])  # -0.129, -0.020
    hl_y0, hl_y1 = float(sole_bp["heel_contact_y"][0]), float(sole_bp["heel_contact_y"][1])          # +0.033, +0.080

    # Define Y-fractions along [0, 1] at Z = z_arch so exact arch boundaries (ff_y1, hl_y0) are grid edges!
    yf_a, yb_a, rx_a = _boot_profile_bounds(z_arch, boot_bp)
    span_a = yb_a - yf_a
    u_ff_end = (ff_y1 - yf_a) / span_a   # exact u for Y = -0.020
    u_hl_start = (hl_y0 - yf_a) / span_a # exact u for Y = +0.033

    # Build ordered list of u stations from 0.0 (front tip) to 1.0 (back heel), hitting arch edges exactly
    u_list: List[float] = []
    # Forefoot region: 0 -> u_ff_end (10 intervals, finer near toe nose)
    ff_steps = [0.0, 0.03, 0.08, 0.16, 0.28, 0.42, 0.56, 0.70, 0.84, 0.94, 1.0]
    for f in ff_steps:
        u_list.append(u_ff_end * f)
    # Arch gap region: u_ff_end -> u_hl_start (3 intervals)
    for k in (1, 2, 3):
        u_list.append(u_ff_end + (u_hl_start - u_ff_end) * (k / 3.0))
    # Heel region: u_hl_start -> 1.0 (6 intervals)
    hl_steps = [0.15, 0.35, 0.58, 0.78, 0.92, 1.0]
    for f in hl_steps:
        u_list.append(u_hl_start + (1.0 - u_hl_start) * f)

    idx_ff_end = len(ff_steps) - 1           # exact index of u_ff_end
    idx_hl_start = idx_ff_end + 3            # exact index of u_hl_start
    n_u = len(u_list)

    # Ring vertex order around perimeter (counter-clockwise from top):
    #   index 0: front center (u=0)
    #   indices 1 .. n_u-2: +X side (u_list[1..n_u-2])
    #   index n_u-1: back center (u=1)
    #   indices n_u .. 2*n_u-3: -X side descending (u_list[n_u-2..1])
    def _create_perimeter_ring(bm: bmesh.types.BMesh, z_val: float, cuff_contour: bool = False) -> List[bmesh.types.BMVert]:
        yf, yb, rx = _boot_profile_bounds(z_val, boot_bp)
        verts: List[bmesh.types.BMVert] = []

        def _z_at(u_f: float) -> float:
            if not cuff_contour:
                return z_val
            # Clean contoured cuff: dips gently at front lace opening; smooth & level across back rim
            dip_front = -0.011 * ((1.0 - min(1.0, u_f / 0.35)) ** 2)
            return z_val + dip_front

        # Front tip
        verts.append(bm.verts.new(Vector((cx, yf, _z_at(0.0)))))
        # +X side
        for iu in range(1, n_u - 1):
            xr, yv = _boot_ring_xy(u_list[iu], +1.0, yf, yb, rx, z_val)
            verts.append(bm.verts.new(Vector((cx + xr, yv, _z_at(u_list[iu])))))
        # Back center
        verts.append(bm.verts.new(Vector((cx, yb, _z_at(1.0)))))
        # -X side descending
        for iu in range(n_u - 2, 0, -1):
            xr, yv = _boot_ring_xy(u_list[iu], -1.0, yf, yb, rx, z_val)
            verts.append(bm.verts.new(Vector((cx + xr, yv, _z_at(u_list[iu])))))
        return verts

    bm = bmesh.new()

    # Z slices from arch roof (0.028) up to top cuff (0.275)
    z_slices = [
        0.028, 0.036, 0.048, 0.060, 0.072, 0.084, 0.096, 0.110,
        0.126, 0.144, 0.164, 0.186, 0.210, 0.232, 0.252, 0.266, 0.275,
    ]
    rings: List[List[bmesh.types.BMVert]] = []
    for zv in z_slices:
        use_contour = zv >= 0.250
        rings.append(_create_perimeter_ring(bm, zv, cuff_contour=use_contour))

    # Top cuff inner bevel & recessed collar interior (so cuff looks thick and hugs the grey sock cleanly)
    yf_t, yb_t, rx_t = _boot_profile_bounds(0.275, boot_bp)
    yc_t = 0.5 * (yf_t + yb_t)
    ry_t = 0.5 * (yb_t - yf_t)
    for scale_xy, z_target in ((0.92, 0.275), (0.84, 0.268), (0.80, 0.242)):
        ring_in: List[bmesh.types.BMVert] = []
        yf_i = yc_t - ry_t * scale_xy
        yb_i = yc_t + ry_t * scale_xy
        rx_i = rx_t * scale_xy
        ring_in.append(bm.verts.new(Vector((cx, yf_i, z_target - 0.008))))
        for iu in range(1, n_u - 1):
            xr, yv = _boot_ring_xy(u_list[iu], +1.0, yf_i, yb_i, rx_i, 0.275)
            dip_f = -0.008 * ((1.0 - min(1.0, u_list[iu] / 0.35)) ** 2)
            ring_in.append(bm.verts.new(Vector((cx + xr, yv, z_target + dip_f))))
        ring_in.append(bm.verts.new(Vector((cx, yb_i, z_target - 0.005))))
        for iu in range(n_u - 2, 0, -1):
            xr, yv = _boot_ring_xy(u_list[iu], -1.0, yf_i, yb_i, rx_i, 0.275)
            dip_f = -0.008 * ((1.0 - min(1.0, u_list[iu] / 0.35)) ** 2)
            ring_in.append(bm.verts.new(Vector((cx + xr, yv, z_target + dip_f))))
        rings.append(ring_in)

    # Loft all upper rings (cap top inside boot cuff; bottom at Z=0.028 will be stitched below!)
    _add_loft_rings(bm, rings, cap_bottom=False, cap_top=True)

    # -------------------------------------------------------------------
    # Stitch the bottom ring at Z = 0.028 into ladder quads and extrude
    # the Forefoot Block and Heel Block cleanly down to flat Z = 0.000!
    # -------------------------------------------------------------------
    bot_ring = rings[0]
    n_perim = len(bot_ring)

    def _right_idx(iu: int) -> int:
        # iu in [0..n_u-1] -> vertex on +X side (or tip/back)
        return iu

    def _left_idx(iu: int) -> int:
        # iu in [0..n_u-1] -> vertex on -X side (or tip/back)
        if iu == 0:
            return 0
        if iu == n_u - 1:
            return n_u - 1
        return n_perim - iu

    # Create arch roof quads directly (iu from idx_ff_end to idx_hl_start - 1)
    for iu in range(idx_ff_end, idx_hl_start):
        v_r0 = bot_ring[_right_idx(iu)]
        v_r1 = bot_ring[_right_idx(iu + 1)]
        v_l1 = bot_ring[_left_idx(iu + 1)]
        v_l0 = bot_ring[_left_idx(iu)]
        bm.faces.new((v_r0, v_l0, v_l1, v_r1))

    # Helper to extrude a contiguous [iu_start .. iu_end] sole block cleanly down to Z = 0.000
    def _build_sole_block(iu_start: int, iu_end: int, y_min_floor: float, y_max_floor: float) -> None:
        # Collect ordered closed loop of boundary verts at Z = z_arch for this block
        # Loop goes: +X side from iu_start..iu_end, then -X side from iu_end..iu_start
        top_loop: List[bmesh.types.BMVert] = []
        for iu in range(iu_start, iu_end + 1):
            top_loop.append(bot_ring[_right_idx(iu)])
        for iu in range(iu_end, iu_start - 1, -1):
            v = bot_ring[_left_idx(iu)]
            if v != top_loop[-1] and v != top_loop[0]:
                top_loop.append(v)

        # Extrude downward in 4 clean steps to Z=0.000 (sleek vertical platform wall + subtle bottom bevel)
        levels = [
            (z_arch * 0.72, 1.00, 0.12),
            (z_arch * 0.36, 0.996, 0.45),
            (0.004, 0.990, 0.85),
            (z_floor, 0.972, 1.00),
        ]
        block_rings = [top_loop]
        for z_lv, x_sc, y_bl in levels:
            new_ring: List[bmesh.types.BMVert] = []
            for v in top_loop:
                x_rel = (v.co.x - cx) * x_sc
                y_clamped = max(y_min_floor, min(y_max_floor, v.co.y))
                yv = v.co.y * (1.0 - y_bl) + y_clamped * y_bl
                new_ring.append(bm.verts.new(Vector((cx + x_rel, yv, z_lv))))
            block_rings.append(new_ring)

        # Bridge side walls of the sole block and cap flat bottom at exact Z = 0.000
        _add_loft_rings(bm, block_rings, cap_bottom=False, cap_top=True)

    # Forefoot platform block (u from 0 to idx_ff_end -> Y in [-0.129, -0.020], Z = 0.000)
    _build_sole_block(0, idx_ff_end, ff_y0, ff_y1)
    # Rear block heel (u from idx_hl_start to n_u-1 -> Y in [+0.033, +0.080], Z = 0.000)
    _build_sole_block(idx_hl_start, n_u - 1, hl_y0, hl_y1)

    return bm


def _boot_front_surface_y(x_rel: float, z: float, boot_bp: dict) -> float:
    """Front (-Y) surface coordinate of the boot shaft/instep at (x_rel, z)."""
    yf, yb, rx = _boot_profile_bounds(z, boot_bp)
    yc = 0.5 * (yf + yb)
    ry = 0.5 * (yb - yf)
    p = 2.25 if z > 0.115 else 2.6
    u = min(0.98, abs(x_rel) / max(rx, 1e-6))
    dy = ry * ((max(0.0, 1.0 - (u ** p))) ** (1.0 / p))
    return yc - dy


def _build_platform_boots(
    bp_body: dict,
    outlines: dict,
    mats: dict,
    collection,
) -> List[bpy.types.Object]:
    boot_bp = bp_body["platform_boots"]
    tongue_bp = boot_bp["tongue"]
    laces_bp = boot_bp["x_laces"]
    bbow_bp = boot_bp["boot_bows"]

    mat_boot = mats[boot_bp.get("material", "dress_dark")]
    mat_tongue = mats[tongue_bp.get("material", "white")]
    mat_lace = mats[laces_bp.get("material", "glove_dark")]
    mat_bow = mats[bbow_bp.get("material", "glove_dark")]

    objs: List[bpy.types.Object] = []

    for side, suffix in (("left", "L"), ("right", "R")):
        sign = 1.0 if side == "left" else -1.0
        cx = float(boot_bp["centers_x"][side])

        # ---------------------------------------------------------------
        # 1. Unified Platform Boot Shell (flat Z=0 forefoot + heel, open arch!)
        # ---------------------------------------------------------------
        bm_boot = _build_single_boot_mesh(cx, sign, boot_bp)
        objs.append(
            _finalize_bmesh(
                bm_boot,
                name=f"Body_Boot_{suffix}",
                mat=mat_boot,
                collection=collection,
                outline_thickness=outlines.get("boots", 0.0040),
                outline_mat=mats["outline_black"],
                smooth=True,
                flat_z_threshold=0.003,
            )
        )

        # ---------------------------------------------------------------
        # 2. Recessed/Curved White Front Tongue Panel
        # ---------------------------------------------------------------
        zt_bot, zt_top = float(tongue_bp["z_range"][0]), float(tongue_bp["z_range"][1])
        t_hw = 0.5 * float(tongue_bp["width_m"])
        zt_mid = 0.5 * (zt_bot + zt_top)
        zt_hr = 0.5 * (zt_top - zt_bot)

        # Build smooth rounded oval contour in (x_rel, z)
        n_tp = 36
        tongue_xz: List[Tuple[float, float]] = []
        for j in range(n_tp):
            ang = 2.0 * math.pi * j / float(n_tp)
            # Slightly narrower at bottom near instep, rounded oval top/bottom
            sx, sz = _superellipse_point(ang, t_hw, zt_hr, power=2.2)
            taper = 0.90 + 0.14 * ((sz / zt_hr) * 0.5 + 0.5)
            tongue_xz.append((sx * taper, zt_mid + sz))

        bm_tongue = bmesh.new()
        front_off = 0.0020
        back_off = -0.0090
        v_tc = bm_tongue.verts.new(Vector((cx, _boot_front_surface_y(0.0, zt_mid, boot_bp) - front_off, zt_mid)))

        t_rings: List[List[bmesh.types.BMVert]] = []
        for s, y_off in (
            (0.28, front_off),
            (0.62, front_off),
            (0.90, front_off * 0.92),
            (1.00, front_off * 0.35),
            (0.96, -0.0025),
            (0.65, back_off),
        ):
            ring = []
            for x0, z0 in tongue_xz:
                xr = x0 * s
                z = zt_mid + (z0 - zt_mid) * s
                yf = _boot_front_surface_y(xr, z, boot_bp) - y_off
                ring.append(bm_tongue.verts.new(Vector((cx + xr, yf, z))))
            t_rings.append(ring)

        for j in range(n_tp):
            jn = (j + 1) % n_tp
            bm_tongue.faces.new((v_tc, t_rings[0][j], t_rings[0][jn]))
        _add_loft_rings(bm_tongue, t_rings, cap_bottom=False, cap_top=True)

        objs.append(
            _finalize_bmesh(
                bm_tongue,
                name=f"Body_BootTongue_{suffix}",
                mat=mat_tongue,
                collection=collection,
                outline_thickness=outlines.get("tongue", 0.0018),
                outline_mat=mats["outline_black"],
            )
        )

        # ---------------------------------------------------------------
        # 3. 3D Criss-Cross X-Laces (4 stacked X crosses hugging white tongue cleanly)
        # ---------------------------------------------------------------
        z_centers = [float(z) for z in laces_bp["z_centers"]]
        band_h = float(laces_bp["band_height_m"])
        lace_r = max(0.0019, 0.48 * float(laces_bp.get("stroke_m", 0.004)))

        bm_laces = bmesh.new()
        half_span_x = t_hw * 0.92
        half_span_z = band_h * 0.52

        for zc in z_centers:
            # Two crossing diagonals per X; snugly conformed to tongue for sleek side profile
            for strand_idx, dir_x in enumerate((-1.0, 1.0)):
                n_pts = 9
                pts: List[Vector] = []
                rads: List[float] = []
                for k in range(n_pts):
                    u = k / float(n_pts - 1)  # 0..1
                    xr = dir_x * (-half_span_x + 2.0 * half_span_x * u)
                    zv = (zc - half_span_z) + 2.0 * half_span_z * u
                    edge_tuck = 0.0038 * ((2.0 * u - 1.0) ** 4)
                    cross_bump = (0.0007 if strand_idx == 1 else 0.0) * math.sin(u * math.pi)
                    yf = _boot_front_surface_y(xr, zv, boot_bp) - (front_off + 0.0008 + cross_bump - edge_tuck)
                    pts.append(Vector((cx + xr, yf, zv)))
                    rads.append(lace_r)
                _add_capsule_tube(bm_laces, pts, rads, n_seg=10, cap_ends=True)

        objs.append(
            _finalize_bmesh(
                bm_laces,
                name=f"Body_BootLaces_{suffix}",
                mat=mat_lace,
                collection=collection,
                outline_thickness=None,  # Skip thick outline on crisp dark X-laces per blueprint
                outline_mat=mats["outline_black"],
            )
        )

        # ---------------------------------------------------------------
        # 4. Bold Cute Black Ribbon Bow at Top of Laces (~30% plumper & wider)
        # ---------------------------------------------------------------
        bow_z = float(bbow_bp["z"])
        bow_y = min(float(bbow_bp["y"]), _boot_front_surface_y(0.0, bow_z, boot_bp) - 0.007)
        bm_bbow = _build_ribbon_bow_bm(
            half_width=float(bbow_bp["half_width_m"]) * 1.30,
            loop_height=float(bbow_bp["loop_height_m"]) * 1.32,
            tail_length=float(bbow_bp["tail_length_m"]) * 1.28,
            knot_radius=float(bbow_bp["knot_radius_m"]) * 1.22,
            depth_thickness=0.013,
            curve_back=0.022,
            upward_tilt=0.22,
        )
        bmesh.ops.transform(
            bm_bbow,
            matrix=Matrix.Translation(Vector((cx, bow_y, bow_z))),
            verts=bm_bbow.verts[:],
        )
        objs.append(
            _finalize_bmesh(
                bm_bbow,
                name=f"Body_BootBow_{suffix}",
                mat=mat_bow,
                collection=collection,
                outline_thickness=max(0.0020, outlines.get("boot_bows", 0.0018)),
                outline_mat=mats["outline_black"],
            )
        )

    return objs


# ---------------------------------------------------------------------------
# Public Entry Point
# ---------------------------------------------------------------------------

def build_body(
    blueprint: dict,
    mats: Dict[str, bpy.types.Material],
    collection: bpy.types.Collection,
) -> List[bpy.types.Object]:
    """
    Build all body, outfit, arm, glove/hand, leg/sock, and platform boot meshes
    for the stylized Goth Robot Girl character and link them into `collection`.

    Returns the list of created Blender mesh objects.
    """
    bp_body = blueprint["body"]
    outlines = blueprint.get("outline_guidance", {}).get("thickness_m", {})

    created: List[bpy.types.Object] = []
    created.append(_build_neck(bp_body, outlines, mats, collection))
    created.extend(_build_choker(bp_body, outlines, mats, collection))
    created.extend(_build_dress_and_cutout(bp_body, outlines, mats, collection))
    created.extend(_build_arms(bp_body, outlines, mats, collection))
    created.extend(_build_gloves_hands_wristbows(blueprint, outlines, mats, collection))
    created.extend(_build_legs_and_socks(bp_body, outlines, mats, collection))
    created.extend(_build_platform_boots(bp_body, outlines, mats, collection))

    return created
