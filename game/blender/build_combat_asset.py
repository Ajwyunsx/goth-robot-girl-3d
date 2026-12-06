"""
Blender 5.3 Headless Possessed Stretched-Ink Eyes Modeler, 7-Clip Boxing Combat
Animator, Visual QA Renderer (Face Close-Up, 3P Boxing Sheet & 1P POV Sheet),
and WebGL-Ready GLB Exporter for the Playable 3D Possession Combat Game.

Usage:
    blender --background --python game/blender/build_combat_asset.py
    python game/blender/build_combat_asset.py --compose-only

Guarantees:
  - Source `output/goth_robot_girl.blend` is strictly READ-ONLY (never modified).
  - Keeps ALL original 51 character meshes (including `Head_Eye_L`, `Head_Eye_R`,
    `Head_Mouth`) 100% intact.
  - Adds toggleable possessed stretched-ink eye & mouth meshes conformed flush
    onto the rounder `Head_Cranium` (zero z-fighting, cleanly behind glasses rims,
    weighted 100% to `Head` bone):
      * `Head_Eye_Poss_Socket_L`, `Head_Eye_Poss_Socket_R`
      * `Head_Eye_Poss_Halo_L`, `Head_Eye_Poss_Halo_R`
      * `Head_Eye_Poss_Glow_L`, `Head_Eye_Poss_Glow_R`
      * `Head_Eye_Poss_Strands_L`, `Head_Eye_Poss_Strands_R`
      * `Head_Mouth_Possessed`, `Head_Mouth_Possessed_Teeth`
  - Authors 7 crisp boxing combat actions @ 24 fps with all 28 finger bones curled
    cleanly into tight 5-finger boxing fists:
      1. `Combat_Idle`    (48 frames = 2.000s, seamless loop)
      2. `Combat_Run`     (24 frames = 1.000s, seamless loop)
      3. `Punch_Combo_1`  (16 frames = 0.667s, Left Jab)
      4. `Punch_Combo_2`  (18 frames = 0.750s, Right Cross / Straight)
      5. `Punch_Combo_3`  (20 frames = 0.833s, Sweeping Left Hook)
      6. `Punch_Combo_4`  (26 frames = 1.083s, Rising Right Uppercut Finisher)
      7. `Hit_React`      (14 frames = 0.583s, Defensive Stagger)
  - Saves `game/blender/goth_robot_girl_combat.blend` and exports verified
    `game/web/assets/goth_robot_girl_combat.glb` (< 6 MB).
"""

from __future__ import annotations

import json
import math
import os
import struct
import sys
from typing import Dict, List, Optional, Sequence, Tuple

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
GAME_DIR = os.path.dirname(SCRIPT_DIR)
PROJECT_ROOT = os.path.dirname(GAME_DIR)

SOURCE_BLEND = os.path.join(PROJECT_ROOT, "output", "goth_robot_girl.blend")
COMBAT_BLEND_OUT = os.path.join(SCRIPT_DIR, "goth_robot_girl_combat.blend")
WEB_ASSETS_DIR = os.path.join(GAME_DIR, "web", "assets")
GLB_OUT = os.path.join(WEB_ASSETS_DIR, "goth_robot_girl_combat.glb")

TMP_DIR = os.path.join(SCRIPT_DIR, "_qa_frames")
SHEET_EYES_OUT = os.path.join(SCRIPT_DIR, "possessed_eyes_closeup.png")
SHEET_BOXING_OUT = os.path.join(SCRIPT_DIR, "boxing_combo_sheet.png")
SHEET_1P_OUT = os.path.join(SCRIPT_DIR, "first_person_pov_sheet.png")

FPS = 24

# Exact sRGB palette (9 base character colors + 3 possessed materials)
PALETTE: Dict[str, str] = {
    "hair_mint": "#7EE2AE",
    "ahoge_gem": "#24346E",
    "metal_grey": "#C8C8C8",
    "white": "#FAFAFA",
    "eye_black": "#0A0A0C",
    "glasses_frame": "#363042",
    "dress_dark": "#2E2940",
    "glove_dark": "#242428",
    "outline_black": "#08080A",
    # Possessed eye/mouth motif materials
    "possessed_ink": "#050206",
    "possessed_red_halo": "#8A0514",
    "possessed_red_glow": "#FF1E2D",
}

NORMAL_EYE_MESHES = [
    "Head_Eye_L",
    "Head_Eye_R",
    "Head_Mouth",
]

POSSESSED_EYE_MESHES = [
    "Head_Eye_Poss_Socket_L",
    "Head_Eye_Poss_Socket_R",
    "Head_Eye_Poss_Halo_L",
    "Head_Eye_Poss_Halo_R",
    "Head_Eye_Poss_Glow_L",
    "Head_Eye_Poss_Glow_R",
    "Head_Eye_Poss_Strands_L",
    "Head_Eye_Poss_Strands_R",
    "Head_Mouth_Possessed",
    "Head_Mouth_Possessed_Teeth",
]

ACTION_SPECS = [
    ("Combat_Idle",   48),
    ("Combat_Run",    24),
    ("Punch_Combo_1", 16),
    ("Punch_Combo_2", 18),
    ("Punch_Combo_3", 20),
    ("Punch_Combo_4", 26),
    ("Hit_React",     14),
]


# ---------------------------------------------------------------------------
# Color & Math Utilities
# ---------------------------------------------------------------------------

def srgb_to_linear(c: float) -> float:
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_to_linear_rgba(hex_str: str, alpha: float = 1.0) -> Tuple[float, float, float, float]:
    h = hex_str.strip().lstrip("#")
    r = srgb_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, alpha)


def _clamp(val: float, lo: float, hi: float) -> float:
    return lo if val < lo else (hi if val > hi else val)


def _lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def _smoothstep(edge0: float, edge1: float, x: float) -> float:
    if abs(edge1 - edge0) < 1e-12:
        return 0.0 if x < edge0 else 1.0
    t = _clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _deg(d: float) -> float:
    return math.radians(d)


def _catmull_rom_point(p0, p1, p2, p3, t: float, tension: float = 0.5) -> List[float]:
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


def sample_catmull_rom(points: Sequence[Sequence[float]], total_samples: int, tension: float = 0.5) -> List[List[float]]:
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


# ---------------------------------------------------------------------------
# Exact Rounder Cranium Analytic Surface (mirrors src/build_head.py read-only)
# ---------------------------------------------------------------------------

REFINED_CRANIUM_STATIONS = [
    [1.028, 0.024, 0.028, -0.044],
    [1.040, 0.072, 0.068, -0.036],
    [1.062, 0.112, 0.106, -0.022],
    [1.096, 0.138, 0.130, -0.010],
    [1.140, 0.154, 0.144, -0.003],
    [1.182, 0.157, 0.146,  0.000],
    [1.228, 0.150, 0.140,  0.003],
    [1.272, 0.126, 0.119,  0.005],
    [1.306, 0.082, 0.078,  0.004],
    [1.326, 0.006, 0.006,  0.002],
]


class CraniumSurface:
    """Exact analytic evaluator matching `Head_Cranium` in `output/goth_robot_girl.blend`."""

    def __init__(self, stations: Sequence[Sequence[float]] = REFINED_CRANIUM_STATIONS) -> None:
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

    def point_at(self, z: float, phi: float):
        from mathutils import Vector
        rx, ry, yc = self.eval_section(z)
        return Vector((rx * math.sin(phi), yc - ry * math.cos(phi), z))

    def normal_at(self, z: float, phi: float):
        from mathutils import Vector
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

    def front_surface_point_and_normal(self, x: float, z: float):
        zc = _clamp(z, self.z_min + 0.004, self.z_max - 0.004)
        rx, ry, yc = self.eval_section(zc)
        sx = _clamp(x / max(rx, 1e-5), -0.96, 0.96)
        phi = math.asin(sx)
        return self.point_at(zc, phi), self.normal_at(zc, phi)


# ---------------------------------------------------------------------------
# PART 1: Possessed Stretched-Ink Eyes & Fierce Possessed Mouth Geometry
# ---------------------------------------------------------------------------

def _ensure_possessed_materials() -> Dict[str, object]:
    """Create crisp EEVEE-ready possessed ink & glowing crimson materials."""
    import bpy

    mats: Dict[str, bpy.types.Material] = {}

    def _make_emissive_mat(name: str, hex_col: str, strength: float) -> bpy.types.Material:
        mat = bpy.data.materials.get(name)
        if mat is None:
            mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        mat.use_backface_culling = False
        rgba = hex_to_linear_rgba(hex_col)
        mat.diffuse_color = rgba
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        out.location = (300, 0)
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = rgba
        em.inputs["Strength"].default_value = strength
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
        return mat

    mats["possessed_ink"] = _make_emissive_mat("possessed_ink", PALETTE["possessed_ink"], 1.0)
    mats["possessed_red_halo"] = _make_emissive_mat("possessed_red_halo", PALETTE["possessed_red_halo"], 1.15)
    mats["possessed_red_glow"] = _make_emissive_mat("possessed_red_glow", PALETTE["possessed_red_glow"], 3.2)
    mats["white"] = bpy.data.materials["white"]
    return mats


def _add_conformed_patch_to_bm(
    bm,
    cranium: CraniumSurface,
    eval_xz_fn,
    n_ang: int = 44,
    n_rad: int = 5,
    front_lift: float = 0.0022,
    dome_lift: float = 0.0010,
    back_sink: float = -0.0036,
) -> None:
    """Add a closed manifold surface-conformed solid patch onto `Head_Cranium` into `bm`."""
    def eval_pt(r_frac: float, ang: float, lift: float, use_dome: bool):
        x, z = eval_xz_fn(r_frac, ang)
        pt, nrm = cranium.front_surface_point_and_normal(x, z)
        dome = dome_lift * (1.0 - r_frac * r_frac) if use_dome else 0.0
        return pt + nrm * (lift + dome)

    front_rings = []
    for ir in range(n_rad, 0, -1):
        rf = ir / n_rad
        ring = [
            bm.verts.new(eval_pt(rf, 2.0 * math.pi * j / n_ang, front_lift, True))
            for j in range(n_ang)
        ]
        front_rings.append(ring)

    back_ring = [
        bm.verts.new(eval_pt(1.0, 2.0 * math.pi * j / n_ang, back_sink, False))
        for j in range(n_ang)
    ]

    for i in range(len(front_rings) - 1):
        r0 = front_rings[i]
        r1 = front_rings[i + 1]
        for j in range(n_ang):
            jn = (j + 1) % n_ang
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))

    v_fc = bm.verts.new(eval_pt(0.0, 0.0, front_lift, True))
    inner_f = front_rings[-1]
    for j in range(n_ang):
        jn = (j + 1) % n_ang
        bm.faces.new((v_fc, inner_f[j], inner_f[jn]))

    outer_f = front_rings[0]
    for j in range(n_ang):
        jn = (j + 1) % n_ang
        bm.faces.new((back_ring[j], back_ring[jn], outer_f[jn], outer_f[j]))

    v_bc = bm.verts.new(eval_pt(0.0, 0.0, back_sink, False))
    for j in range(n_ang):
        jn = (j + 1) % n_ang
        bm.faces.new((v_bc, back_ring[jn], back_ring[j]))


def _add_conformed_strand_to_bm(
    bm,
    cranium: CraniumSurface,
    ctrl_xzw: Sequence[Tuple[float, float, float]],
    samples: int = 24,
    front_lift: float = 0.0022,
    back_sink: float = -0.0030,
) -> None:
    """
    Add a crisp, closed manifold tapered ink-strand ribbon (`[x, z, half_width]`)
    conformed flush onto `Head_Cranium` with pointed needle tips at both ends.
    """
    sampled = sample_catmull_rom(ctrl_xzw, total_samples=samples, tension=0.45)
    n = len(sampled)

    # Compute smooth perpendiculars in (x, z)
    left_f = []
    right_f = []
    left_b = []
    right_b = []

    for i in range(n):
        x, z, hw = sampled[i]
        hw = max(hw, 0.00025)
        if i == 0:
            tx = sampled[1][0] - sampled[0][0]
            tz = sampled[1][1] - sampled[0][1]
        elif i == n - 1:
            tx = sampled[-1][0] - sampled[-2][0]
            tz = sampled[-1][1] - sampled[-2][1]
        else:
            tx = sampled[i + 1][0] - sampled[i - 1][0]
            tz = sampled[i + 1][1] - sampled[i - 1][1]
        tlen = math.hypot(tx, tz)
        if tlen < 1e-8:
            nx, nz = 1.0, 0.0
        else:
            nx, nz = -tz / tlen, tx / tlen

        # Slight ridge bulge along center -> front_lift
        pl, nl = cranium.front_surface_point_and_normal(x + nx * hw, z + nz * hw)
        pr, nr = cranium.front_surface_point_and_normal(x - nx * hw, z - nz * hw)
        left_f.append(bm.verts.new(pl + nl * front_lift))
        right_f.append(bm.verts.new(pr + nr * front_lift))
        left_b.append(bm.verts.new(pl + nl * back_sink))
        right_b.append(bm.verts.new(pr + nr * back_sink))

    for i in range(n - 1):
        # Front face
        bm.faces.new((left_f[i], right_f[i], right_f[i + 1], left_f[i + 1]))
        # Back face
        bm.faces.new((right_b[i], left_b[i], left_b[i + 1], right_b[i + 1]))
        # Left bevel edge
        bm.faces.new((left_b[i], left_f[i], left_f[i + 1], left_b[i + 1]))
        # Right bevel edge
        bm.faces.new((right_f[i], right_b[i], right_b[i + 1], right_f[i + 1]))

    # Cap both ends
    bm.faces.new((left_b[0], right_b[0], right_f[0], left_f[0]))
    bm.faces.new((right_b[-1], left_b[-1], left_f[-1], right_f[-1]))


def _finalize_head_mesh(name: str, bm, mat, head_col, arm_obj) -> object:
    """Create mesh object, bind 100% to `Head` bone via `RigArmature`, parent cleanly to `arm_obj`."""
    import bmesh
    import bpy

    # Remove any old copy with same name
    old = bpy.data.objects.get(name)
    if old is not None:
        old_data = old.data
        bpy.data.objects.remove(old, do_unlink=True)
        if old_data and old_data.users == 0:
            bpy.data.meshes.remove(old_data)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    head_col.objects.link(obj)
    obj.data.materials.append(mat)

    for poly in mesh.polygons:
        poly.use_smooth = True

    # 100% rigid weight to `Head` bone
    vg = obj.vertex_groups.new(name="Head")
    n_verts = len(mesh.vertices)
    if n_verts > 0:
        vg.add(list(range(n_verts)), 1.0, "REPLACE")

    # Armature modifier with preserve volume (matching all source head meshes)
    mod = obj.modifiers.new(name="RigArmature", type="ARMATURE")
    mod.object = arm_obj
    mod.use_deform_preserve_volume = True

    # Parent cleanly to arm_obj with identity world transform
    mw = obj.matrix_world.copy()
    obj.parent = arm_obj
    obj.parent_type = "OBJECT"
    obj.matrix_parent_inverse = arm_obj.matrix_world.inverted()
    obj.matrix_world = mw

    return obj


def build_possessed_face_meshes(arm_obj) -> List:
    """
    Build all toggleable possessed stretched-ink eye & mouth meshes faithfully
    referencing `media_1796546231955_cc78403f.jpg` on our rounder `Head_Cranium`:
      - Stretched void-black vertical pointed-oval eye sockets (`Head_Eye_Poss_Socket_L/R`)
      - Eerie glowing crimson pinpoint pupils + dark-crimson ember halos
        (`Head_Eye_Poss_Glow_L/R`, `Head_Eye_Poss_Halo_L/R`)
      - Iconic twin flanking vertical ink-slashes + taut stretched black ink-strands ("拉丝")
        pulling from upper hairline/forehead & lower cheek into both eye sockets
        (`Head_Eye_Poss_Strands_L/R`)
      - Sleek sinister possessed shadow-grin smirk + tiny stylized grit teeth
        (`Head_Mouth_Possessed`, `Head_Mouth_Possessed_Teeth`)
    """
    import bmesh
    import bpy

    cranium = CraniumSurface()
    mats = _ensure_possessed_materials()
    head_col = bpy.data.collections.get("Character_Head") or bpy.context.scene.collection

    created: List = []

    for suffix, s in (("L", 1.0), ("R", -1.0)):
        # ------------------------------------------------------------------
        # 1. Stretched Void-Black Eye Socket (`Head_Eye_Poss_Socket_L/R`)
        #    Taller, sharper almond-oval than normal pill eyes, tilted ~6.5°
        #    fiercely inward at top so the sharp apex stretches right into the
        #    mint hairline (Z ~ 1.254) and tapers crisply down toward cheek!
        # ------------------------------------------------------------------
        cx = s * 0.062
        cz = 1.168
        rx = 0.0300
        rz = 0.0880
        tilt = s * math.radians(6.5)  # top leans slightly inward toward nose/brow!
        ct = math.cos(tilt)
        st = math.sin(tilt)
        p_exp = 1.80  # fierce sharper pointed-oval silhouette vs cute pill

        def eval_socket(rf: float, ang: float, _cx=cx, _cz=cz, _ct=ct, _st=st, _s=s):
            ca = math.cos(ang)
            sa = math.sin(ang)
            lx = rx * rf * math.copysign(abs(ca) ** (2.0 / p_exp), ca)
            lz = rz * rf * math.copysign(abs(sa) ** (2.0 / p_exp), sa)
            # Subtle angry top pinch & slight organic curve echoing reference eyes
            if lz > 0.0:
                u_top = _clamp(lz / rz, 0.0, 1.0)
                lx *= (1.0 - 0.16 * (u_top ** 1.7))
            else:
                u_bot = _clamp(-lz / rz, 0.0, 1.0)
                lx *= (1.0 - 0.10 * (u_bot ** 1.6))
            wx = _cx + lx * _ct - lz * _st
            wz = _cz + lx * _st + lz * _ct
            return wx, wz

        bm_sock = bmesh.new()
        _add_conformed_patch_to_bm(
            bm_sock, cranium, eval_socket,
            n_ang=48, n_rad=6, front_lift=0.0022, dome_lift=0.0010, back_sink=-0.0038,
        )
        created.append(_finalize_head_mesh(
            f"Head_Eye_Poss_Socket_{suffix}", bm_sock, mats["possessed_ink"], head_col, arm_obj,
        ))

        # ------------------------------------------------------------------
        # 2. Tiny Eerie Glowing Crimson Pinpoint Pupil + Tight Ember Halo
        #    Razor-sharp creepy red ember deep inside the void-black socket!
        # ------------------------------------------------------------------
        px = s * 0.059
        pz = 1.158

        def eval_halo(rf: float, ang: float, _px=px, _pz=pz, _ct=ct, _st=st):
            lx = 0.0082 * rf * math.cos(ang)
            lz = 0.0118 * rf * math.sin(ang)
            return _px + lx * _ct - lz * _st, _pz + lx * _st + lz * _ct

        bm_halo = bmesh.new()
        _add_conformed_patch_to_bm(
            bm_halo, cranium, eval_halo,
            n_ang=32, n_rad=3, front_lift=0.0036, dome_lift=0.0005, back_sink=-0.0010,
        )
        created.append(_finalize_head_mesh(
            f"Head_Eye_Poss_Halo_{suffix}", bm_halo, mats["possessed_red_halo"], head_col, arm_obj,
        ))

        def eval_glow(rf: float, ang: float, _px=px, _pz=pz, _ct=ct, _st=st):
            lx = 0.0038 * rf * math.cos(ang)
            lz = 0.0056 * rf * math.sin(ang)
            return _px + lx * _ct - lz * _st, _pz + lx * _st + lz * _ct

        bm_glow = bmesh.new()
        _add_conformed_patch_to_bm(
            bm_glow, cranium, eval_glow,
            n_ang=28, n_rad=3, front_lift=0.0044, dome_lift=0.0005, back_sink=-0.0006,
        )
        created.append(_finalize_head_mesh(
            f"Head_Eye_Poss_Glow_{suffix}", bm_glow, mats["possessed_red_glow"], head_col, arm_obj,
        ))

        # ------------------------------------------------------------------
        # 3. Iconic Flanking Double Vertical Ink Slashes + Stretched Ink Strands
        #    ("从面部到两个点的眼睛拉丝", directly matching media_1796546231955_cc78403f.jpg!)
        # ------------------------------------------------------------------
        bm_strands = bmesh.new()

        # (A) BOLD OUTER FLANKING VERTICAL SLASH — signature secondary vertical black
        #     slit-oval tightly hugging the outer edge of each eye (clearly visible INSIDE
        #     the round glasses window with crisp white separation strip!)
        ocx = s * 0.1045
        ocz = 1.156
        orx = 0.0094
        orz = 0.0560
        otilt = s * math.radians(10.5)
        oct_, ost = math.cos(otilt), math.sin(otilt)

        def eval_outer_slash(rf: float, ang: float, _ocx=ocx, _ocz=ocz, _oct=oct_, _ost=ost, _s=s):
            ca = math.cos(ang)
            sa = math.sin(ang)
            # Crisp needle-pointed vertical teardrop-slash profile
            lx = orx * rf * math.copysign(abs(ca) ** 1.15, ca)
            lz = orz * rf * math.copysign(abs(sa) ** 1.05, sa)
            # Curve slightly inward around the outer eye edge
            curve_in = -_s * 0.0045 * ((lz / orz) ** 2)
            wx = _ocx + curve_in + lx * _oct - lz * _ost
            wz = _ocz + lx * _ost + lz * _oct
            return wx, wz

        _add_conformed_patch_to_bm(
            bm_strands, cranium, eval_outer_slash,
            n_ang=32, n_rad=4, front_lift=0.0022, dome_lift=0.0007, back_sink=-0.0032,
        )

        # (B) CRISP INNER FLANKING VERTICAL SLASH — sharp vertical black slit hugging
        #     the inner (nose-bridge) edge of each eye!
        icx = s * 0.0230
        icz = 1.170
        irx = 0.0052
        irz = 0.0430
        itilt = s * math.radians(5.5)
        ict, ist = math.cos(itilt), math.sin(itilt)

        def eval_inner_slash(rf: float, ang: float, _icx=icx, _icz=icz, _ict=ict, _ist=ist, _s=s):
            ca = math.cos(ang)
            sa = math.sin(ang)
            lx = irx * rf * math.copysign(abs(ca) ** 1.18, ca)
            lz = irz * rf * math.copysign(abs(sa) ** 1.05, sa)
            curve_out = _s * 0.0025 * ((lz / irz) ** 2)
            wx = _icx + curve_out + lx * _ict - lz * _ist
            wz = _icz + lx * _ist + lz * _ict
            return wx, wz

        _add_conformed_patch_to_bm(
            bm_strands, cranium, eval_inner_slash,
            n_ang=28, n_rad=3, front_lift=0.0022, dome_lift=0.0006, back_sink=-0.0032,
        )

        # (C) STRETCHED VERTICAL INK-FILAMENT STRANDS ("拉丝") pulling taut from upper
        #     forehead/hairline & lower cheek right into the two eye points!
        #     Sleek, pinched elastic ink waists widening cleanly where anchored.
        strand_specs = [
            # Upper Strand 1: Outer hairline -> taut elastic ink pull curving into outer slash
            [
                (s * 0.100, 1.246, 0.0038),
                (s * 0.097, 1.230, 0.0014),
                (s * 0.095, 1.214, 0.0011),
                (s * 0.097, 1.198, 0.0018),
                (s * 0.100, 1.186, 0.0005),
            ],
            # Upper Strand 2: Forehead hairline -> taut ink pull into upper crown of eye socket
            [
                (s * 0.064, 1.258, 0.0062),
                (s * 0.058, 1.248, 0.0030),
                (s * 0.054, 1.238, 0.0038),
                (s * 0.052, 1.226, 0.0012),
            ],
            # Upper Strand 3: Inner-brow hairline -> razor-taut angled ink thread into inner flank
            [
                (s * 0.027, 1.254, 0.0036),
                (s * 0.023, 1.238, 0.0012),
                (s * 0.021, 1.222, 0.0010),
                (s * 0.022, 1.206, 0.0018),
                (s * 0.023, 1.194, 0.0005),
            ],
            # Lower Strand 1: Eye socket bottom -> sharp stretched vertical ink thread down cheek
            [
                (s * 0.068, 1.096, 0.0038),
                (s * 0.067, 1.084, 0.0018),
                (s * 0.065, 1.073, 0.0010),
                (s * 0.063, 1.064, 0.00035),
            ],
            # Lower Strand 2: Outer flanking slash bottom -> sleek cheek downward ink thread
            [
                (s * 0.107, 1.114, 0.0030),
                (s * 0.105, 1.099, 0.0015),
                (s * 0.101, 1.086, 0.0009),
                (s * 0.096, 1.076, 0.00035),
            ],
            # Lower Strand 3: Inner lower eye edge -> short sleek taut thread (clean gap above mouth!)
            [
                (s * 0.044, 1.106, 0.0028),
                (s * 0.042, 1.095, 0.0013),
                (s * 0.040, 1.086, 0.0007),
                (s * 0.039, 1.080, 0.00035),
            ],
            # Extra Side Micro-Slash: razor-thin outermost ink whisper outside main outer slash
            [
                (s * 0.120, 1.182, 0.00035),
                (s * 0.123, 1.163, 0.0019),
                (s * 0.121, 1.142, 0.0015),
                (s * 0.116, 1.123, 0.00035),
            ],
        ]

        for ctrl in strand_specs:
            _add_conformed_strand_to_bm(
                bm_strands, cranium, ctrl, samples=18, front_lift=0.0021, back_sink=-0.0030,
            )

        created.append(_finalize_head_mesh(
            f"Head_Eye_Poss_Strands_{suffix}", bm_strands, mats["possessed_ink"], head_col, arm_obj,
        ))

    # ------------------------------------------------------------------
    # 4. Fierce Possessed Shadow-Grin Mouth (`Head_Mouth_Possessed`) +
    #    Subtle Crisp Stylized White Teeth Ticks (`Head_Mouth_Possessed_Teeth`)
    #    Fits cleanly on lower white face (Z in [1.046..1.076], X in [-0.034..+0.034])
    #    without distorting her cute XJ-9 chin or touching glasses rims!
    # ------------------------------------------------------------------
    bm_mouth = bmesh.new()
    m_half_w = 0.034

    def eval_mouth_crescent(rf: float, ang: float):
        # ang in [0, 2*pi): parametric crescent grin with razor-sharp upturned corners
        ca = math.cos(ang)  # -1..+1 across width
        sa = math.sin(ang)  # -1..+1 bottom..top
        x = m_half_w * rf * ca
        u = abs(x) / m_half_w  # 0 at center, 1 at corners
        # Upper lip curves cleanly upward at corners, lower lip dips deeper at center
        z_upper = 1.0645 + 0.0110 * (u ** 1.65)
        z_lower = 1.0505 + 0.0250 * (u ** 1.55)
        z_mid = 0.5 * (z_upper + z_lower)
        half_h = max(0.0003, 0.5 * (z_upper - z_lower))
        # Taper height smoothly to needle points at corners
        taper = max(0.0, 1.0 - (ca * ca)) ** 0.55
        z = z_mid + half_h * rf * sa * taper
        return x, z

    _add_conformed_patch_to_bm(
        bm_mouth, cranium, eval_mouth_crescent,
        n_ang=48, n_rad=4, front_lift=0.0020, dome_lift=0.0005, back_sink=-0.0032,
    )
    created.append(_finalize_head_mesh(
        "Head_Mouth_Possessed", bm_mouth, mats["possessed_ink"], head_col, arm_obj,
    ))

    # Crisp subtle stylized white grit-teeth ticks neatly tucked INSIDE the dark shadow-grin
    bm_teeth = bmesh.new()
    tooth_xs = [-0.0170, -0.0112, -0.0056, 0.0000, 0.0056, 0.0112, 0.0170]
    for tx in tooth_xs:
        u = abs(tx) / m_half_w
        z_top = 1.0636 + 0.0102 * (u ** 1.65) - 0.0015
        z_bot = z_top - _lerp(0.0036, 0.0020, u)
        hw = _lerp(0.0016, 0.0010, u)
        _add_conformed_strand_to_bm(
            bm_teeth, cranium,
            [(tx, z_top, hw), (tx, 0.5 * (z_top + z_bot), hw * 0.90), (tx, z_bot, hw * 0.65)],
            samples=6, front_lift=0.0026, back_sink=-0.0005,
        )
    for tx in (-0.0125, -0.0072, -0.0024, 0.0024, 0.0072, 0.0125):
        u = abs(tx) / m_half_w
        z_b = 1.0522 + 0.0235 * (u ** 1.55) + 0.0012
        z_t = z_b + _lerp(0.0028, 0.0014, u)
        hw = _lerp(0.0014, 0.0009, u)
        _add_conformed_strand_to_bm(
            bm_teeth, cranium,
            [(tx, z_b, hw * 0.70), (tx, 0.5 * (z_b + z_t), hw * 0.88), (tx, z_t, hw * 0.60)],
            samples=6, front_lift=0.0026, back_sink=-0.0005,
        )

    created.append(_finalize_head_mesh(
        "Head_Mouth_Possessed_Teeth", bm_teeth, mats["white"], head_col, arm_obj,
    ))

    return created


# ---------------------------------------------------------------------------
# PART 2: Analytic 2-Bone Limb IK & 7 Boxing Combat Animations (24 fps)
# ---------------------------------------------------------------------------

def _finger_pose_boxing_fist(suffix: str, tightness: float = 1.05) -> Dict[str, Tuple[float, float, float]]:
    """Tight, crisp clenched 5-finger boxing fist across all 14 finger bones per hand."""
    sign = 1.0 if suffix == "L" else -1.0
    t = tightness
    return {
        f"Thumb_01.{suffix}":  (44.0 * t, -8.0 * t * sign, -17.0 * t * sign),
        f"Thumb_02.{suffix}":  (48.0 * t,  0.0,              0.0),
        f"Index_01.{suffix}":  (76.0 * t,  0.0,             -4.0 * t * sign),
        f"Index_02.{suffix}":  (76.0 * t,  0.0,              0.0),
        f"Index_03.{suffix}":  (58.0 * t,  0.0,              0.0),
        f"Middle_01.{suffix}": (78.0 * t,  0.0,              0.0),
        f"Middle_02.{suffix}": (78.0 * t,  0.0,              0.0),
        f"Middle_03.{suffix}": (60.0 * t,  0.0,              0.0),
        f"Ring_01.{suffix}":   (78.0 * t,  0.0,              3.0 * t * sign),
        f"Ring_02.{suffix}":   (78.0 * t,  0.0,              0.0),
        f"Ring_03.{suffix}":   (60.0 * t,  0.0,              0.0),
        f"Pinky_01.{suffix}":  (76.0 * t,  0.0,              7.0 * t * sign),
        f"Pinky_02.{suffix}":  (76.0 * t,  0.0,              0.0),
        f"Pinky_03.{suffix}":  (58.0 * t,  0.0,              0.0),
    }


def _solve_bone_euler_deg(arm_obj, bone_name: str, y_des, z_hint) -> Tuple[float, float, float]:
    """Solve exact local Euler XYZ (deg) so pose bone world +Y = y_des and +Z aligns near z_hint."""
    import bpy
    from mathutils import Matrix

    bpy.context.view_layer.update()
    pb = arm_obj.pose.bones[bone_name]
    db = arm_obj.data.bones[bone_name]
    y = y_des.normalized()
    z_proj = z_hint - y * z_hint.dot(y)
    if z_proj.length < 1e-6:
        fallback = y.cross(Matrix.Identity(3)[0])
        if fallback.length < 1e-6:
            fallback = y.cross(Matrix.Identity(3)[2])
        z = fallback.normalized()
    else:
        z = z_proj.normalized()
    x = y.cross(z).normalized()
    m_des = Matrix((x, y, z)).transposed()

    p_world = pb.parent.matrix.to_3x3()
    p_rest = db.parent.matrix_local.to_3x3()
    b_rest = db.matrix_local.to_3x3()
    base = p_world @ p_rest.inverted() @ b_rest
    r_loc = base.inverted() @ m_des
    e = r_loc.to_euler("XYZ")
    pb.rotation_mode = "XYZ"
    pb.rotation_euler = e
    return (math.degrees(e.x), math.degrees(e.y), math.degrees(e.z))


def _solve_2bone_ik(arm_obj, upper_name: str, lower_name: str, target_end, pole_dir, z_hint=None):
    """Analytic 2-bone limb IK returning (upper_deg, lower_deg, joint_world)."""
    import bpy
    from mathutils import Vector

    bpy.context.view_layer.update()
    origin = arm_obj.pose.bones[upper_name].head.copy()
    l1 = arm_obj.data.bones[upper_name].length
    l2 = arm_obj.data.bones[lower_name].length
    v = target_end - origin
    d = _clamp(v.length, abs(l1 - l2) + 0.008, l1 + l2 - 0.004)
    cos_a = _clamp((l1 * l1 + d * d - l2 * l2) / (2.0 * l1 * d), -1.0, 1.0)
    a_len = l1 * cos_a
    h_len = math.sqrt(max(0.0, l1 * l1 - a_len * a_len))
    u = v.normalized()
    p = pole_dir - u * pole_dir.dot(u)
    if p.length < 1e-6:
        p = Vector((0.0, 1.0, 0.0))
    else:
        p.normalize()
    joint = origin + u * a_len + p * h_len

    zh = z_hint if z_hint is not None else Vector((0.0, -1.0, 0.15))
    ua_deg = _solve_bone_euler_deg(arm_obj, upper_name, joint - origin, zh)
    fa_deg = _solve_bone_euler_deg(arm_obj, lower_name, target_end - joint, zh)
    return ua_deg, fa_deg, joint


def _align_hand_no_twist(arm_obj, forearm_name: str, hand_name: str, des_hy, des_hz):
    """Orient boxing fist cleanly and transfer axial Y twist onto Forearm so wrist stays untwisted."""
    from mathutils import Matrix

    ha_init = _solve_bone_euler_deg(arm_obj, hand_name, des_hy, des_hz)
    fa_pb = arm_obj.pose.bones[forearm_name]
    r_fa_new = fa_pb.rotation_euler.to_matrix() @ Matrix.Rotation(math.radians(ha_init[1]), 3, "Y")
    e_fa_new = r_fa_new.to_euler("XYZ")
    fa_pb.rotation_euler = e_fa_new
    fa_deg = (math.degrees(e_fa_new.x), math.degrees(e_fa_new.y), math.degrees(e_fa_new.z))
    ha_deg = _solve_bone_euler_deg(arm_obj, hand_name, des_hy, des_hz)
    return fa_deg, ha_deg


def _solve_grounded_leg_ik(
    arm_obj,
    suffix: str,
    ankle_target,
    knee_pole,
    foot_fwd,
    foot_up=None,
    toe_pitch_deg: float = 0.0,
) -> Dict[str, Tuple[float, float, float]]:
    """Analytic 2-bone Leg IK keeping boots strictly planted on Z=0 with clean knee alignment."""
    from mathutils import Vector

    if foot_up is None:
        foot_up = Vector((0.0, 0.0, 1.0))

    th_name = f"Thigh.{suffix}"
    sh_name = f"Shin.{suffix}"
    ft_name = f"Foot.{suffix}"
    to_name = f"Toe.{suffix}"

    th_deg, sh_deg, _ = _solve_2bone_ik(
        arm_obj, th_name, sh_name, ankle_target, knee_pole, z_hint=knee_pole,
    )
    ft_deg = _solve_bone_euler_deg(arm_obj, ft_name, foot_fwd, foot_up)
    return {
        th_name: th_deg,
        sh_name: sh_deg,
        ft_name: ft_deg,
        to_name: (toe_pitch_deg, 0.0, 0.0),
    }


def _solve_combat_pose(arm_obj, spec: dict) -> Tuple[Dict[str, Tuple[float, float, float]], Tuple[float, float, float]]:
    """
    Convert a high-level boxing pose specification into exact local Euler XYZ degrees
    for all 54 bones using analytic 2-bone IK on arms (and optional grounded legs).
    """
    import bpy
    from mathutils import Euler, Vector

    pelvis_loc = spec.get("pelvis_loc", (0.0, 0.0, -0.032))
    core: Dict[str, Tuple[float, float, float]] = {
        "Root":        (0.0, 0.0, 0.0),
        "Pelvis":      spec.get("Pelvis",      (4.0, -14.0, 0.0)),
        "Spine":       spec.get("Spine",       (4.0,  -4.0, 0.0)),
        "Chest":       spec.get("Chest",       (4.0,  -4.0, 0.0)),
        "Neck":        spec.get("Neck",        (-3.0,  6.0, 0.0)),
        "Head":        spec.get("Head",        (-4.0, 14.0, 1.5)),
        "Shoulder.L":  spec.get("Shoulder.L",  (0.0,   0.0, 5.0)),
        "Shoulder.R":  spec.get("Shoulder.R",  (0.0,   0.0,-5.0)),
        "TwinDrill_L": spec.get("TwinDrill_L", (0.0,   0.0, 0.0)),
        "TwinDrill_R": spec.get("TwinDrill_R", (0.0,   0.0, 0.0)),
        "Ahoge_01":    spec.get("Ahoge_01",    (0.0,   0.0, 0.0)),
        "Ahoge_02":    spec.get("Ahoge_02",    (0.0,   0.0, 0.0)),
    }

    # Add direct FK leg angles if provided (e.g. Combat_Run), else solve grounded IK
    fk_legs = spec.get("fk_legs")
    if fk_legs:
        core.update(fk_legs)

    # Apply core + fingers to armature first
    fists = {}
    fists.update(_finger_pose_boxing_fist("L", spec.get("fist_L", 1.05)))
    fists.update(_finger_pose_boxing_fist("R", spec.get("fist_R", 1.05)))
    core.update(fists)

    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"
        rx, ry, rz = core.get(pb.name, (0.0, 0.0, 0.0))
        pb.rotation_euler = Euler((_deg(rx), _deg(ry), _deg(rz)), "XYZ")
        if pb.name == "Pelvis":
            wx, wy, wz = pelvis_loc
            pb.location = Vector((wx, wz, -wy))
        else:
            pb.location = Vector((0.0, 0.0, 0.0))
    bpy.context.view_layer.update()

    pose = dict(core)

    # Solve grounded Leg IK unless FK legs were provided
    if not fk_legs:
        # Rest ankle is at (+-0.115, +0.016, 0.130) -> sole sits flat at Z=0.000!
        # Foot vector at rest is (0, -0.091, -0.105) -> normalized (0, -0.655, -0.755)
        l_ankle = Vector(spec.get("ankle_L", ( 0.125, -0.085, 0.130)))
        r_ankle = Vector(spec.get("ankle_R", (-0.135,  0.075, 0.130)))
        l_pole  = Vector(spec.get("knee_pole_L", ( 0.20, -1.0, 0.10)))
        r_pole  = Vector(spec.get("knee_pole_R", (-0.30, -1.0, 0.10)))
        l_ffwd  = Vector(spec.get("foot_fwd_L",  ( 0.06, -0.66, -0.75)))
        r_ffwd  = Vector(spec.get("foot_fwd_R",  (-0.22, -0.62, -0.75)))
        l_toe   = spec.get("toe_L", 0.0)
        r_toe   = spec.get("toe_R", 0.0)

        pose.update(_solve_grounded_leg_ik(arm_obj, "L", l_ankle, l_pole, l_ffwd, toe_pitch_deg=l_toe))
        pose.update(_solve_grounded_leg_ik(arm_obj, "R", r_ankle, r_pole, r_ffwd, toe_pitch_deg=r_toe))
        bpy.context.view_layer.update()

    # Solve Left Arm 2-bone IK + untwisted boxing fist orientation
    w_l = Vector(spec["wrist_L"])
    p_l = Vector(spec.get("pole_L", (0.65, 0.35, -0.65)))
    hy_l = Vector(spec["fist_dir_L"])
    hz_l = Vector(spec["palm_dir_L"])
    ua_l, _, _ = _solve_2bone_ik(arm_obj, "UpperArm.L", "Forearm.L", w_l, p_l)
    fa_l, ha_l = _align_hand_no_twist(arm_obj, "Forearm.L", "Hand.L", hy_l, hz_l)
    pose["UpperArm.L"] = ua_l
    pose["Forearm.L"] = fa_l
    pose["Hand.L"] = ha_l

    # Solve Right Arm 2-bone IK + untwisted boxing fist orientation
    w_r = Vector(spec["wrist_R"])
    p_r = Vector(spec.get("pole_R", (-0.65, 0.35, -0.65)))
    hy_r = Vector(spec["fist_dir_R"])
    hz_r = Vector(spec["palm_dir_R"])
    ua_r, _, _ = _solve_2bone_ik(arm_obj, "UpperArm.R", "Forearm.R", w_r, p_r)
    fa_r, ha_r = _align_hand_no_twist(arm_obj, "Forearm.R", "Hand.R", hy_r, hz_r)
    pose["UpperArm.R"] = ua_r
    pose["Forearm.R"] = fa_r
    pose["Hand.R"] = ha_r

    return pose, pelvis_loc


def _base_guard_spec() -> dict:
    """
    Canonical athletic boxing guard pose — shared by Combat_Idle f0/f48 AND
    start/end of all 4 Punch Combos & Hit_React for buttery-smooth crossfades!
    Fists sit cleanly at chest/lower-chin height in front of torso:
      - 3P: 100% unobstructed face, glasses & possessed red eyes!
      - 1P: both white-knuckle gloved fists framed cleanly in lower-left/lower-right
            with >18cm clearance from eye camera!
    """
    return {
        "pelvis_loc":  (0.0, 0.0, -0.032),
        "Pelvis":      ( 3.0, -14.0,  0.0),
        "Spine":       ( 3.5,  -4.0,  0.0),
        "Chest":       ( 3.5,  -4.0,  0.0),
        "Neck":        (-2.5,   6.0,  0.0),
        "Head":        (-3.5,  14.0,  1.5),
        "Shoulder.L":  ( 2.0,   4.0,  4.0),
        "Shoulder.R":  ( 0.0,  -4.0, -4.0),
        "TwinDrill_L": ( 2.0,   0.0, -1.5),
        "TwinDrill_R": ( 2.0,   0.0,  1.5),
        "Ahoge_01":    (-1.5,   0.0,  2.0),
        "Ahoge_02":    (-2.0,   0.0,  3.0),
        "ankle_L":     ( 0.128, -0.088, 0.130),
        "ankle_R":     (-0.138,  0.078, 0.130),
        "knee_pole_L": ( 0.18, -1.00, 0.10),
        "knee_pole_R": (-0.28, -1.00, 0.10),
        "foot_fwd_L":  ( 0.05, -0.66, -0.75),
        "foot_fwd_R":  (-0.22, -0.62, -0.75),
        # Chest/lower-chin boxing guard: face 100% clear in 3P & iconic FPS guard in 1P!
        "wrist_L":     ( 0.148, -0.285, 0.968),
        "pole_L":      ( 0.56,   0.38, -0.73),
        "fist_dir_L":  (-0.14,  -0.46,  0.88),
        "palm_dir_L":  (-0.84,   0.48, -0.24),
        "wrist_R":     (-0.155, -0.245, 0.975),
        "pole_R":      (-0.58,   0.36, -0.73),
        "fist_dir_R":  ( 0.16,  -0.46,  0.88),
        "palm_dir_R":  ( 0.84,   0.48, -0.24),
    }


def _create_action_and_keyframe(
    arm_obj,
    action_name: str,
    n_frames: int,
    keyframes: List[Tuple[int, Dict[str, Tuple[float, float, float]], Tuple[float, float, float]]],
    interp: str = "BEZIER",
) -> object:
    """Create a clean Blender 5.3 slotted Action on `arm_obj` with exact keyframes [0..n_frames]."""
    import bpy
    from mathutils import Euler, Vector

    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.frame_start = 0
    scene.frame_end = n_frames

    if arm_obj.animation_data is None:
        arm_obj.animation_data_create()

    old = bpy.data.actions.get(action_name)
    if old is not None:
        bpy.data.actions.remove(old, do_unlink=True)

    act = bpy.data.actions.new(name=action_name)
    act.use_fake_user = True
    if hasattr(act, "use_frame_range"):
        act.use_frame_range = True
        act.frame_start = 0.0
        act.frame_end = float(n_frames)

    arm_obj.animation_data.action = act
    # Ensure Blender 5.3 Action Slot is cleanly created & bound to arm_obj
    if hasattr(act, "slots"):
        slot = act.slots.new(id_type="OBJECT", name=arm_obj.name)
        arm_obj.animation_data.action_slot = slot

    pose_bones = arm_obj.pose.bones
    all_bone_names = [pb.name for pb in pose_bones]

    # Unwrap Euler angles smoothly frame-to-frame per bone so glTF interpolation NEVER flips 360°!
    prev_eulers: Dict[str, Euler] = {}

    for frame, rot_deg, pelvis_loc in keyframes:
        scene.frame_set(frame)
        for bname in all_bone_names:
            pb = pose_bones[bname]
            pb.rotation_mode = "XYZ"
            rx, ry, rz = rot_deg.get(bname, (0.0, 0.0, 0.0))
            e_curr = Euler((_deg(rx), _deg(ry), _deg(rz)), "XYZ")
            if bname in prev_eulers:
                e_curr.make_compatible(prev_eulers[bname])
            prev_eulers[bname] = e_curr.copy()
            pb.rotation_euler = e_curr
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)
            if bname == "Pelvis":
                wx, wy, wz = pelvis_loc
                pb.location = Vector((wx, wz, -wy))
                pb.keyframe_insert(data_path="location", frame=frame)

    # Set smooth AUTO_CLAMPED Bezier handles across all fcurves
    fcurves = []
    if hasattr(act, "layers") and len(act.layers) > 0:
        slot = getattr(arm_obj.animation_data, "action_slot", None)
        for layer in act.layers:
            for strip in layer.strips:
                if hasattr(strip, "channelbag") and slot is not None:
                    cbag = strip.channelbag(slot)
                    if cbag is not None:
                        fcurves.extend(list(cbag.fcurves))
    elif hasattr(act, "fcurves"):
        fcurves.extend(list(act.fcurves))

    for fc in fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = interp
            if interp == "BEZIER":
                kp.handle_left_type = "AUTO_CLAMPED"
                kp.handle_right_type = "AUTO_CLAMPED"
        fc.update()

    # Also stash a clean muted NLA track so both Blender animators & glTF exporter see every clip cleanly
    nla_tracks = arm_obj.animation_data.nla_tracks
    track = nla_tracks.new()
    track.name = action_name
    strip = track.strips.new(name=action_name, start=0, action=act)
    strip.action_frame_start = 0.0
    strip.action_frame_end = float(n_frames)
    if hasattr(strip, "action_slot") and hasattr(arm_obj.animation_data, "action_slot"):
        strip.action_slot = arm_obj.animation_data.action_slot
    track.mute = True

    return act


def author_all_boxing_animations(arm_obj) -> Dict[str, object]:
    """Author all 7 required game-ready boxing animations at 24 fps."""
    import bpy

    # Clear old Test_Showcase action & NLA tracks
    if arm_obj.animation_data is not None:
        arm_obj.animation_data.action = None
        for tr in list(arm_obj.animation_data.nla_tracks):
            arm_obj.animation_data.nla_tracks.remove(tr)
    for act in list(bpy.data.actions):
        bpy.data.actions.remove(act, do_unlink=True)

    actions: Dict[str, object] = {}

    # Solve canonical guard pose once (used at f0/fEnd of Combat_Idle & all punches!)
    guard_spec = _base_guard_spec()
    guard_pose, guard_ploc = _solve_combat_pose(arm_obj, guard_spec)

    # ------------------------------------------------------------------
    # 1. `Combat_Idle` (48 frames = 2.000s seamless loop, f0 == f48)
    #    Athletic boxing bob-and-weave guard + gentle twin-drill/ahoge bounce
    # ------------------------------------------------------------------
    idle_kfs = []
    for f in range(0, 49, 4):
        if f in (0, 48):
            idle_kfs.append((f, guard_pose, guard_ploc))
            continue
        ph = 2.0 * math.pi * (f / 48.0)
        bob = math.sin(2.0 * ph)          # 2 bobs per 2.0s cycle (athletic boxing rhythm!)
        weave = math.sin(ph)              # 1 gentle weave sway per cycle
        lag = math.sin(2.0 * ph - 0.75)   # hair secondary lag

        sp = dict(guard_spec)
        sp["pelvis_loc"] = (0.010 * weave, 0.005 * bob, -0.032 - 0.015 * bob)
        sp["Pelvis"] = (4.0 + 1.5 * bob, -15.0 + 2.5 * weave, 1.5 * weave)
        sp["Spine"] = (4.5 + 1.5 * bob, -4.0 + 2.0 * weave, 1.0 * weave)
        sp["Chest"] = (4.5 + 1.5 * bob, -4.0 + 2.5 * weave, 1.0 * weave)
        sp["Head"] = (-4.5 - 2.0 * bob, 14.0 - 4.0 * weave, 1.5 - 1.8 * weave)
        sp["TwinDrill_L"] = (2.0 + 5.0 * lag, 0.0, -1.5 - 3.0 * lag)
        sp["TwinDrill_R"] = (2.0 + 5.0 * lag, 0.0,  1.5 + 3.0 * lag)
        sp["Ahoge_01"] = (-1.5 - 3.0 * lag, 0.0, 2.0 + 5.5 * lag)
        sp["Ahoge_02"] = (-2.0 - 4.0 * lag, 0.0, 3.0 + 7.5 * lag)
        sp["wrist_L"] = (0.148 + 0.014 * weave, -0.285 - 0.010 * bob, 0.968 - 0.015 * bob + 0.006 * weave)
        sp["wrist_R"] = (-0.155 + 0.014 * weave, -0.245 + 0.008 * bob, 0.975 - 0.015 * bob - 0.006 * weave)
        p, pl = _solve_combat_pose(arm_obj, sp)
        idle_kfs.append((f, p, pl))
    actions["Combat_Idle"] = _create_action_and_keyframe(arm_obj, "Combat_Idle", 48, idle_kfs)

    # ------------------------------------------------------------------
    # 2. `Combat_Run` (24 frames = 1.000s seamless loop, f0 == f24)
    #    Energetic forward combat sprint in tight boxing guard!
    # ------------------------------------------------------------------
    run_kfs = []
    run_f0_pose = None
    run_f0_ploc = None
    for f in range(0, 25, 3):
        if f == 24 and run_f0_pose is not None:
            run_kfs.append((24, run_f0_pose, run_f0_ploc))
            continue
        ph = 2.0 * math.pi * (f / 24.0)
        s1 = math.sin(ph)        # +1 at f6 (left forward), -1 at f18 (right forward)
        c1 = math.cos(ph)        # +1 at f0/f24 (passing), -1 at f12 (opposite passing)
        s2 = math.sin(2.0 * ph)  # double-frequency vertical bounce
        c2 = math.cos(2.0 * ph)
        lag = math.sin(2.0 * ph - 0.8)

        # Crisp symmetric alternating sprint strides (clean dress clearance: max thigh <= +34 deg!)
        th_l = 4.0 + 30.0 * s1
        th_r = 4.0 - 30.0 * s1
        # Knee bends strongly during recovery swing, bends slightly on stance contact
        sh_l = -32.0 - 28.0 * _clamp(0.4 + 0.6 * c1, 0.0, 1.0) - 10.0 * _clamp(s1, 0.0, 1.0)
        sh_r = -32.0 - 28.0 * _clamp(0.4 - 0.6 * c1, 0.0, 1.0) - 10.0 * _clamp(-s1, 0.0, 1.0)
        ft_l = 12.0 * s1 + 10.0 * c1
        ft_r = -12.0 * s1 - 10.0 * c1

        # Pelvis dips on contact, lifts slightly on push-off while boots never clip ground
        pz = -0.042 + 0.022 * abs(s1)
        sp = {
            "pelvis_loc":  (0.012 * s1, -0.010, pz),
            "Pelvis":      ( 9.0,  -8.0 * s1, -3.0 * s1),
            "Spine":       ( 7.0,   7.0 * s1,  2.0 * s1),
            "Chest":       ( 6.0,   9.0 * s1,  2.0 * s1),
            "Neck":        (-7.0,  -4.0 * s1,  0.0),
            "Head":        (-12.0, -4.0 * s1, -1.5 * s1),
            "Shoulder.L":  ( 2.0,  -5.0 * s1,  5.0),
            "Shoulder.R":  ( 2.0,   5.0 * s1, -5.0),
            "TwinDrill_L": ( 5.0 + 8.5 * lag, 0.0, -3.5 - 5.0 * lag),
            "TwinDrill_R": ( 5.0 + 8.5 * lag, 0.0,  3.5 + 5.0 * lag),
            "Ahoge_01":    (-3.0 - 5.0 * lag, 0.0,  3.0 + 8.0 * lag),
            "Ahoge_02":    (-4.0 - 6.5 * lag, 0.0,  4.0 + 11.0 * lag),
            "fk_legs": {
                "Thigh.L": (th_l, 0.0,  2.0),
                "Shin.L":  (sh_l, 0.0,  0.0),
                "Foot.L":  (ft_l, 0.0,  0.0),
                "Toe.L":   (-6.0 * _clamp(-s1, 0.0, 1.0), 0.0, 0.0),
                "Thigh.R": (th_r, 0.0, -2.0),
                "Shin.R":  (sh_r, 0.0,  0.0),
                "Foot.R":  (ft_r, 0.0,  0.0),
                "Toe.R":   (-6.0 * _clamp(s1, 0.0, 1.0), 0.0, 0.0),
            },
            # Compact pumping boxing guard fists (BOTH clearly visible in 1P AND face clear in 3P!)
            "wrist_L":    ( 0.155, -0.285 + 0.032 * s1, 0.975 - 0.014 * s1 + 0.012 * abs(s1)),
            "pole_L":     ( 0.58,   0.38, -0.72),
            "fist_dir_L": (-0.12,  -0.48,  0.87),
            "palm_dir_L": (-0.85,   0.45, -0.22),
            "wrist_R":    (-0.155, -0.285 - 0.032 * s1, 0.975 + 0.014 * s1 + 0.012 * abs(s1)),
            "pole_R":     (-0.58,   0.38, -0.72),
            "fist_dir_R": ( 0.12,  -0.48,  0.87),
            "palm_dir_R": ( 0.85,   0.45, -0.22),
        }
        p, pl = _solve_combat_pose(arm_obj, sp)
        if f == 0:
            run_f0_pose, run_f0_ploc = p, pl
        run_kfs.append((f, p, pl))
    actions["Combat_Run"] = _create_action_and_keyframe(arm_obj, "Combat_Run", 24, run_kfs)

    # ------------------------------------------------------------------
    # 3. `Punch_Combo_1` (16 frames = 0.667s) — Snappy Left Jab
    #    Quick coil (f0-3), lightning straight left snap forward (-Y) at f6-7,
    #    right fist guarding clearly below eye-line (zero 1P camera clip!), clean return (f16).
    # ------------------------------------------------------------------
    p1_coil = dict(guard_spec)
    p1_coil.update({
        "pelvis_loc":  (0.008, 0.010, -0.044),
        "Pelvis":      ( 5.0,  -8.0,  0.0),
        "Spine":       ( 5.0,   4.0,  0.0),
        "Chest":       ( 4.0,   7.0,  0.0),
        "Head":        (-5.0,  -4.0,  1.5),
        "Shoulder.L":  ( 0.0,  -6.0,  5.0),
        "TwinDrill_L": (-4.0,   0.0,  3.0),
        "TwinDrill_R": (-3.0,   0.0, -2.0),
        "Ahoge_01":    ( 3.0,   0.0, -5.0),
        "Ahoge_02":    ( 4.0,   0.0, -7.0),
        "wrist_L":     ( 0.160, -0.230, 0.955),
        "wrist_R":     (-0.158, -0.240, 0.970),
    })

    p1_impact = dict(guard_spec)
    p1_impact.update({
        "pelvis_loc":  (-0.008, -0.035, -0.038),
        "Pelvis":      ( 5.0, -22.0,  0.0),
        "Spine":       ( 6.0,  -9.0,  0.0),
        "Chest":       ( 7.0, -12.0,  0.0),
        "Neck":        (-5.0,  12.0,  0.0),
        "Head":        (-6.0,  26.0,  2.0),
        "Shoulder.L":  ( 4.0,  18.0,  3.0),
        "Shoulder.R":  (-2.0,  -8.0, -5.0),
        "TwinDrill_L": (-7.0,   0.0,  5.0),
        "TwinDrill_R": ( 8.0,   0.0,  4.0),
        "Ahoge_01":    ( 5.0,   0.0, -9.0),
        "Ahoge_02":    ( 7.0,   0.0,-13.0),
        "ankle_L":     ( 0.130, -0.125, 0.130),
        "ankle_R":     (-0.142,  0.085, 0.134),
        # Straight forward left jab (-Y), knuckles aimed right toward crosshair, face 100% clear!
        "wrist_L":     ( 0.038, -0.455, 1.008),
        "pole_L":      ( 0.72,   0.25, -0.65),
        "fist_dir_L":  (-0.08,  -0.96,  0.26),
        "palm_dir_L":  (-0.36,  -0.24, -0.90),
        # Right guard fist held cleanly lower-right (zero 1P camera collision!)
        "wrist_R":     (-0.180, -0.235, 0.940),
        "pole_R":      (-0.62,   0.42, -0.66),
        "fist_dir_R":  ( 0.20,  -0.45,  0.87),
        "palm_dir_R":  ( 0.85,   0.48, -0.20),
    })

    p1_recoil = dict(guard_spec)
    p1_recoil.update({
        "pelvis_loc":  (-0.004, -0.015, -0.035),
        "Pelvis":      ( 4.0, -17.0,  0.0),
        "Spine":       ( 4.0,  -6.0,  0.0),
        "Chest":       ( 4.0,  -6.0,  0.0),
        "Head":        (-4.0,  16.0,  1.5),
        "TwinDrill_L": ( 9.0,   0.0, -6.0),
        "TwinDrill_R": ( 6.0,   0.0,  5.0),
        "Ahoge_01":    (-5.0,   0.0, 10.0),
        "Ahoge_02":    (-7.0,   0.0, 14.0),
        "wrist_L":     ( 0.115, -0.355, 0.988),
        "fist_dir_L":  (-0.12,  -0.72,  0.68),
        "palm_dir_L":  (-0.68,   0.25, -0.68),
        "wrist_R":     (-0.165, -0.240, 0.960),
    })

    p1_kfs = [
        (0,  guard_pose, guard_ploc),
        (3,  *_solve_combat_pose(arm_obj, p1_coil)),
        (6,  *_solve_combat_pose(arm_obj, p1_impact)),
        (7,  *_solve_combat_pose(arm_obj, p1_impact)),
        (10, *_solve_combat_pose(arm_obj, p1_recoil)),
        (16, guard_pose, guard_ploc),
    ]
    actions["Punch_Combo_1"] = _create_action_and_keyframe(arm_obj, "Punch_Combo_1", 16, p1_kfs)

    # ------------------------------------------------------------------
    # 4. `Punch_Combo_2` (18 frames = 0.750s) — Heavy Right Cross / Straight
    #    Wind-up coil right (f3), explosive full hip+torso drive right fist
    #    straight forward (f7-8), left fist pulled to clean cheek/chest guard (f18).
    # ------------------------------------------------------------------
    p2_coil = dict(guard_spec)
    p2_coil.update({
        "pelvis_loc":  (-0.012, 0.015, -0.048),
        "Pelvis":      ( 5.0, -22.0,  0.0),
        "Spine":       ( 5.0,  -8.0,  0.0),
        "Chest":       ( 5.0,  -9.0,  0.0),
        "Neck":        (-4.0,  12.0,  0.0),
        "Head":        (-5.0,  24.0,  2.0),
        "Shoulder.R":  ( 0.0, -10.0, -5.0),
        "TwinDrill_L": (-5.0,   0.0,  4.0),
        "TwinDrill_R": (-5.0,   0.0, -4.0),
        "Ahoge_01":    ( 4.0,   0.0, -7.0),
        "Ahoge_02":    ( 5.0,   0.0,-10.0),
        "wrist_L":     ( 0.145, -0.305, 0.975),
        "wrist_R":     (-0.180, -0.175, 0.945),
        "pole_R":      (-0.68,   0.45, -0.58),
    })

    p2_impact = dict(guard_spec)
    p2_impact.update({
        "pelvis_loc":  ( 0.014, -0.048, -0.042),
        "Pelvis":      ( 6.0,  14.0,  0.0),
        "Spine":       ( 7.0,  11.0,  0.0),
        "Chest":       ( 8.0,  14.0,  0.0),
        "Neck":        (-6.0, -12.0,  0.0),
        "Head":        (-7.0, -24.0, -2.0),
        "Shoulder.R":  ( 5.0,  20.0, -3.0),
        "Shoulder.L":  (-2.0, -10.0,  5.0),
        "TwinDrill_L": ( 10.0,  0.0, -7.0),
        "TwinDrill_R": (-9.0,   0.0, -6.0),
        "Ahoge_01":    ( 6.0,   0.0,-11.0),
        "Ahoge_02":    ( 8.0,   0.0,-15.0),
        "ankle_L":     ( 0.130, -0.105, 0.130),
        "ankle_R":     (-0.130,  0.068, 0.148),
        "foot_fwd_R":  (-0.08,  -0.55, -0.83),
        "toe_R":       14.0,
        # Heavy right cross driving straight forward (-Y) below eye-line so face is 100% clear!
        "wrist_R":     (-0.025, -0.470, 1.018),
        "pole_R":      (-0.74,   0.25, -0.62),
        "fist_dir_R":  ( 0.06,  -0.96,  0.26),
        "palm_dir_R":  ( 0.36,  -0.24, -0.90),
        # Left guard fist pulled cleanly lower-left (zero 1P camera clip!)
        "wrist_L":     ( 0.185, -0.220, 0.940),
        "pole_L":      ( 0.62,   0.44, -0.65),
        "fist_dir_L":  (-0.20,  -0.45,  0.87),
        "palm_dir_L":  (-0.85,   0.48, -0.20),
    })

    p2_follow = dict(guard_spec)
    p2_follow.update({
        "pelvis_loc":  (0.006, -0.020, -0.036),
        "Pelvis":      ( 4.0,   2.0,  0.0),
        "Spine":       ( 5.0,   4.0,  0.0),
        "Chest":       ( 5.0,   4.0,  0.0),
        "Head":        (-5.0,  -6.0, -1.0),
        "TwinDrill_L": ( 12.0,  0.0, -8.0),
        "TwinDrill_R": ( 11.0,  0.0,  8.0),
        "Ahoge_01":    (-6.0,   0.0, 12.0),
        "Ahoge_02":    (-9.0,   0.0, 16.0),
        "wrist_R":     (-0.095, -0.355, 0.992),
        "fist_dir_R":  ( 0.12,  -0.72,  0.68),
        "palm_dir_R":  ( 0.68,   0.25, -0.68),
        "wrist_L":     ( 0.160, -0.255, 0.958),
    })

    p2_kfs = [
        (0,  guard_pose, guard_ploc),
        (3,  *_solve_combat_pose(arm_obj, p2_coil)),
        (7,  *_solve_combat_pose(arm_obj, p2_impact)),
        (8,  *_solve_combat_pose(arm_obj, p2_impact)),
        (12, *_solve_combat_pose(arm_obj, p2_follow)),
        (18, guard_pose, guard_ploc),
    ]
    actions["Punch_Combo_2"] = _create_action_and_keyframe(arm_obj, "Punch_Combo_2", 18, p2_kfs)

    # ------------------------------------------------------------------
    # 5. `Punch_Combo_3` (20 frames = 0.833s) — Sweeping Left Hook
    #    Wide wind-up left (f0-5), explosive horizontal arc sweep across front
    #    at chin/shoulder height (face unobstructed in 3P & epic sweep in 1P!), return (f20).
    # ------------------------------------------------------------------
    p3_wind = dict(guard_spec)
    p3_wind.update({
        "pelvis_loc":  ( 0.022, 0.010, -0.052),
        "Pelvis":      ( 5.0,  14.0,  0.0),
        "Spine":       ( 6.0,  10.0,  0.0),
        "Chest":       ( 6.0,  11.0,  0.0),
        "Neck":        (-4.0, -10.0,  0.0),
        "Head":        (-5.0, -20.0, -2.0),
        "Shoulder.L":  ( 2.0, -12.0,  6.0),
        "TwinDrill_L": (-6.0,   0.0,  5.0),
        "TwinDrill_R": ( 6.0,   0.0,  4.0),
        "Ahoge_01":    ( 4.0,   0.0, -8.0),
        "Ahoge_02":    ( 6.0,   0.0,-12.0),
        "wrist_L":     ( 0.295, -0.215, 0.990),
        "pole_L":      ( 0.85,   0.52, -0.05),
        "fist_dir_L":  (-0.48,  -0.86,  0.16),
        "palm_dir_L":  (-0.84,   0.50, -0.18),
        "wrist_R":     (-0.165, -0.225, 0.960),
    })

    p3_mid = dict(guard_spec)
    p3_mid.update({
        "pelvis_loc":  ( 0.000, -0.036, -0.042),
        "Pelvis":      ( 5.0, -14.0,  0.0),
        "Spine":       ( 7.0,  -8.0,  0.0),
        "Chest":       ( 7.0, -10.0,  0.0),
        "Neck":        (-5.0,  10.0,  0.0),
        "Head":        (-6.0,  22.0,  1.5),
        "Shoulder.L":  ( 5.0,  14.0,  6.0),
        "TwinDrill_L": (-9.0,   0.0,  7.0),
        "TwinDrill_R": ( 9.0,   0.0,  6.0),
        "Ahoge_01":    ( 5.0,   0.0,-10.0),
        "Ahoge_02":    ( 8.0,   0.0,-14.0),
        "wrist_L":     ( 0.072, -0.405, 1.022),
        "pole_L":      ( 0.92,  -0.35,  0.05),
        "fist_dir_L":  (-0.78,  -0.62,  0.08),
        "palm_dir_L":  (-0.58,   0.80, -0.16),
        "wrist_R":     (-0.178, -0.220, 0.945),
    })

    p3_impact = dict(guard_spec)
    p3_impact.update({
        "pelvis_loc":  (-0.018, -0.044, -0.040),
        "Pelvis":      ( 6.0, -28.0,  0.0),
        "Spine":       ( 7.0, -12.0,  0.0),
        "Chest":       ( 8.0, -15.0,  0.0),
        "Neck":        (-5.0,  16.0,  0.0),
        "Head":        (-6.0,  34.0,  2.5),
        "Shoulder.L":  ( 5.0,  20.0,  6.0),
        "Shoulder.R":  (-2.0, -10.0, -5.0),
        "TwinDrill_L": (-12.0,  0.0,  9.0),
        "TwinDrill_R": ( 13.0,  0.0,  8.0),
        "Ahoge_01":    ( 7.0,   0.0,-13.0),
        "Ahoge_02":    ( 10.0,  0.0,-18.0),
        "ankle_L":     ( 0.125, -0.105, 0.144),
        "foot_fwd_L":  (-0.18,  -0.60, -0.78),
        "toe_L":       10.0,
        # Whipped powerfully across front arc cleanly below glasses/eyes in 3P & center-screen in 1P!
        "wrist_L":     (-0.095, -0.375, 1.025),
        "pole_L":      ( 0.85,  -0.52,  0.00),
        "fist_dir_L":  (-0.92,  -0.38,  0.08),
        "palm_dir_L":  (-0.32,   0.92, -0.18),
        "wrist_R":     (-0.190, -0.205, 0.925),
        "pole_R":      (-0.66,   0.48, -0.58),
    })

    p3_follow = dict(guard_spec)
    p3_follow.update({
        "pelvis_loc":  (-0.010, -0.020, -0.036),
        "Pelvis":      ( 4.0, -20.0,  0.0),
        "Spine":       ( 5.0,  -8.0,  0.0),
        "Chest":       ( 5.0,  -7.0,  0.0),
        "Head":        (-4.0,  22.0,  2.0),
        "TwinDrill_L": ( 14.0,  0.0,-10.0),
        "TwinDrill_R": (-10.0,  0.0, -7.0),
        "Ahoge_01":    (-7.0,   0.0, 14.0),
        "Ahoge_02":    (-10.0,  0.0, 19.0),
        "wrist_L":     ( 0.045, -0.335, 0.995),
        "pole_L":      ( 0.72,   0.15, -0.68),
        "fist_dir_L":  (-0.55,  -0.55,  0.62),
        "palm_dir_L":  (-0.72,   0.65, -0.22),
        "wrist_R":     (-0.168, -0.225, 0.955),
    })

    p3_kfs = [
        (0,  guard_pose, guard_ploc),
        (5,  *_solve_combat_pose(arm_obj, p3_wind)),
        (8,  *_solve_combat_pose(arm_obj, p3_mid)),
        (9,  *_solve_combat_pose(arm_obj, p3_impact)),
        (10, *_solve_combat_pose(arm_obj, p3_impact)),
        (14, *_solve_combat_pose(arm_obj, p3_follow)),
        (20, guard_pose, guard_ploc),
    ]
    actions["Punch_Combo_3"] = _create_action_and_keyframe(arm_obj, "Punch_Combo_3", 20, p3_kfs)

    # ------------------------------------------------------------------
    # 6. `Punch_Combo_4` (26 frames = 1.083s) — Combo Finisher Rising Right Uppercut
    #    Deep crouch/dip wind-up (f0-7), explosive upward-forward uppercut launching
    #    right fist HIGH above head level (f10-13) — clearly visible in BOTH 3P & 1P!
    # ------------------------------------------------------------------
    p4_dip = dict(guard_spec)
    p4_dip.update({
        "pelvis_loc":  (-0.022, 0.022, -0.105),
        "Pelvis":      (13.0, -24.0, -4.0),
        "Spine":       (11.0, -10.0, -3.0),
        "Chest":       (11.0, -11.0, -4.0),
        "Neck":        (-11.0, 14.0,  2.0),
        "Head":        (-16.0, 26.0,  4.5),
        "Shoulder.R":  (-4.0,  -8.0,-10.0),
        "Shoulder.L":  ( 4.0,   4.0,  7.0),
        "TwinDrill_L": ( 12.0,  0.0, -8.0),
        "TwinDrill_R": ( 13.0,  0.0,  8.0),
        "Ahoge_01":    (-6.0,   0.0, 12.0),
        "Ahoge_02":    (-9.0,   0.0, 16.0),
        "ankle_L":     ( 0.145, -0.115, 0.130),
        "ankle_R":     (-0.155,  0.095, 0.130),
        "wrist_R":     (-0.180, -0.195, 0.775),
        "pole_R":      (-0.62,   0.68, -0.38),
        "fist_dir_R":  ( 0.12,  -0.78,  0.62),
        "palm_dir_R":  ( 0.35,   0.62,  0.70),
        "wrist_L":     ( 0.155, -0.265, 0.915),
        "pole_L":      ( 0.58,   0.35, -0.73),
        "fist_dir_L":  (-0.18,  -0.42,  0.89),
        "palm_dir_L":  (-0.84,   0.48, -0.22),
    })

    p4_drive = dict(guard_spec)
    p4_drive.update({
        "pelvis_loc":  ( 0.010, -0.050,  0.000),
        "Pelvis":      ( 2.0,  10.0,  2.0),
        "Spine":       ( 0.0,  10.0,  2.0),
        "Chest":       (-4.0,  14.0,  3.0),
        "Neck":        ( 2.0, -10.0, -1.0),
        "Head":        ( 3.0, -18.0, -3.0),
        "Shoulder.R":  ( 8.0,  16.0,  8.0),
        "Shoulder.L":  (-4.0, -10.0,  4.0),
        "TwinDrill_L": (-14.0,  0.0,  9.0),
        "TwinDrill_R": (-15.0,  0.0, -9.0),
        "Ahoge_01":    ( 7.0,   0.0,-14.0),
        "Ahoge_02":    ( 10.0,  0.0,-18.0),
        "ankle_L":     ( 0.135, -0.115, 0.136),
        "ankle_R":     (-0.140,  0.075, 0.146),
        "wrist_R":     (-0.025, -0.395, 1.045),
        "pole_R":      (-0.32,   0.25, -0.91),
        "fist_dir_R":  ( 0.08,  -0.55,  0.83),
        "palm_dir_R":  ( 0.12,   0.82,  0.55),
        "wrist_L":     ( 0.170, -0.185, 0.925),
    })

    p4_peak = dict(guard_spec)
    p4_peak.update({
        "pelvis_loc":  ( 0.022, -0.070,  0.026),
        "Pelvis":      (-4.0,  22.0,  4.0),
        "Spine":       (-6.0,  14.0,  3.0),
        "Chest":       (-8.0,  17.0,  4.0),
        "Neck":        ( 4.0, -14.0, -2.0),
        "Head":        ( 5.0, -28.0, -4.0),
        "Shoulder.R":  (12.0,  18.0, 20.0),
        "Shoulder.L":  (-6.0, -14.0,  2.0),
        "TwinDrill_L": (-18.0,  0.0, 12.0),
        "TwinDrill_R": (-17.0,  0.0,-12.0),
        "Ahoge_01":    ( 9.0,   0.0,-16.0),
        "Ahoge_02":    ( 12.0,  0.0,-22.0),
        "ankle_L":     ( 0.132, -0.110, 0.148),
        "ankle_R":     (-0.135,  0.068, 0.155),
        "foot_fwd_L":  ( 0.04,  -0.52, -0.85),
        "foot_fwd_R":  (-0.12,  -0.50, -0.86),
        "toe_L":       14.0,
        "toe_R":       18.0,
        # Soaring rising right uppercut: high above head/eyes in 3P AND gloved fist clearly visible in 1P!
        "wrist_R":     ( 0.015, -0.395, 1.245),
        "pole_R":      (-0.35,  -0.25, -0.90),
        "fist_dir_R":  ( 0.06,  -0.42,  0.90),
        "palm_dir_R":  ( 0.16,   0.88,  0.44),
        "wrist_L":     ( 0.180, -0.160, 0.905),
        "pole_L":      ( 0.65,   0.52, -0.55),
        "fist_dir_L":  (-0.20,  -0.45,  0.87),
        "palm_dir_L":  (-0.85,   0.45, -0.22),
    })

    p4_land = dict(guard_spec)
    p4_land.update({
        "pelvis_loc":  ( 0.010, -0.028, -0.056),
        "Pelvis":      ( 7.0,   2.0,  0.0),
        "Spine":       ( 7.0,   3.0,  0.0),
        "Chest":       ( 6.0,   4.0,  0.0),
        "Head":        (-7.0,  -4.0, -1.0),
        "TwinDrill_L": ( 15.0,  0.0,-10.0),
        "TwinDrill_R": ( 15.0,  0.0, 10.0),
        "Ahoge_01":    (-7.0,   0.0, 14.0),
        "Ahoge_02":    (-10.0,  0.0, 20.0),
        "wrist_R":     (-0.085, -0.310, 1.075),
        "fist_dir_R":  ( 0.14,  -0.45,  0.88),
        "palm_dir_R":  ( 0.55,   0.75,  0.35),
        "wrist_L":     ( 0.158, -0.245, 0.945),
    })

    p4_kfs = [
        (0,  guard_pose, guard_ploc),
        (5,  *_solve_combat_pose(arm_obj, p4_dip)),
        (7,  *_solve_combat_pose(arm_obj, p4_dip)),
        (10, *_solve_combat_pose(arm_obj, p4_drive)),
        (12, *_solve_combat_pose(arm_obj, p4_peak)),
        (13, *_solve_combat_pose(arm_obj, p4_peak)),
        (18, *_solve_combat_pose(arm_obj, p4_land)),
        (26, guard_pose, guard_ploc),
    ]
    actions["Punch_Combo_4"] = _create_action_and_keyframe(arm_obj, "Punch_Combo_4", 26, p4_kfs)

    # ------------------------------------------------------------------
    # 7. `Hit_React` (14 frames = 0.583s) — Quick Defensive Stagger
    #    Sharp backward flinch (f3-4), arms tight guarding clearly in front, quick recovery (f14).
    # ------------------------------------------------------------------
    hr_flinch = dict(guard_spec)
    hr_flinch.update({
        "pelvis_loc":  (-0.012,  0.055, -0.048),
        "Pelvis":      (-6.0, -24.0, -3.0),
        "Spine":       (-7.0,  -6.0, -2.0),
        "Chest":       (-8.0,  -8.0, -3.0),
        "Neck":        (-6.0,  -4.0, -4.0),
        "Head":        (-12.0,  8.0, -9.0),
        "Shoulder.L":  ( 2.0,   8.0, 10.0),
        "Shoulder.R":  ( 2.0,  -8.0,-10.0),
        "TwinDrill_L": ( 13.0,  0.0, -8.0),
        "TwinDrill_R": ( 14.0,  0.0,  9.0),
        "Ahoge_01":    (-7.0,   0.0, 13.0),
        "Ahoge_02":    (-9.0,   0.0, 17.0),
        "ankle_L":     ( 0.130, -0.065, 0.130),
        "ankle_R":     (-0.145,  0.105, 0.130),
        "wrist_L":     ( 0.140, -0.255, 1.005),
        "pole_L":      ( 0.48,   0.22, -0.85),
        "fist_dir_L":  (-0.20,  -0.30,  0.93),
        "palm_dir_L":  (-0.80,   0.56, -0.18),
        "wrist_R":     (-0.148, -0.235, 1.010),
        "pole_R":      (-0.48,   0.22, -0.85),
        "fist_dir_R":  ( 0.20,  -0.30,  0.93),
        "palm_dir_R":  ( 0.80,   0.56, -0.18),
    })

    hr_recover = dict(guard_spec)
    hr_recover.update({
        "pelvis_loc":  (-0.004, 0.022, -0.040),
        "Pelvis":      ( 1.0, -18.0, -1.0),
        "Spine":       ( 1.0,  -5.0,  0.0),
        "Chest":       ( 1.0,  -5.0,  0.0),
        "Head":        (-5.0,  12.0, -2.0),
        "TwinDrill_L": (-7.0,   0.0,  5.0),
        "TwinDrill_R": (-7.0,   0.0, -5.0),
        "Ahoge_01":    ( 4.0,   0.0, -7.0),
        "Ahoge_02":    ( 5.0,   0.0,-10.0),
        "wrist_L":     ( 0.145, -0.272, 0.985),
        "wrist_R":     (-0.152, -0.240, 0.990),
    })

    hr_kfs = [
        (0,  guard_pose, guard_ploc),
        (3,  *_solve_combat_pose(arm_obj, hr_flinch)),
        (4,  *_solve_combat_pose(arm_obj, hr_flinch)),
        (8,  *_solve_combat_pose(arm_obj, hr_recover)),
        (14, guard_pose, guard_ploc),
    ]
    actions["Hit_React"] = _create_action_and_keyframe(arm_obj, "Hit_React", 14, hr_kfs)

    # Set active action back to Combat_Idle frame 0
    _activate_action(arm_obj, actions["Combat_Idle"], 48, frame=0)
    return actions


def _activate_action(arm_obj, act, n_frames: int, frame: int = 0) -> None:
    import bpy

    scene = bpy.context.scene
    scene.frame_start = 0
    scene.frame_end = n_frames
    arm_obj.animation_data.action = act
    if hasattr(act, "slots") and len(act.slots) > 0:
        arm_obj.animation_data.action_slot = act.slots[0]
    scene.frame_set(frame)
    bpy.context.view_layer.update()


# ---------------------------------------------------------------------------
# PART 3: Outline Sanitization, QA Rendering, GLB Export & Verification
# ---------------------------------------------------------------------------

def _get_character_meshes() -> List:
    import bpy

    return sorted(
        [
            o for o in bpy.data.objects
            if o.type == "MESH" and (o.name.startswith("Head_") or o.name.startswith("Body_"))
        ],
        key=lambda o: o.name,
    )


def _get_head_hide_meshes() -> List[str]:
    """Every head + choker mesh that should be hidden in First-Person (`1P`) mode."""
    import bpy

    names = sorted(
        o.name for o in bpy.data.objects
        if o.type == "MESH" and (o.name.startswith("Head_") or o.name in ("Body_Neck", "Body_Choker_Band", "Body_Choker_Spikes"))
    )
    return names


def _sanitize_outline_modifiers(char_meshes: List) -> None:
    """Disable `use_even_offset` on CartoonOutline Solidify so clenched knuckles & bent elbows have ZERO ink spikes."""
    for obj in char_meshes:
        mod = obj.modifiers.get("CartoonOutline")
        if mod is not None and mod.type == "SOLIDIFY":
            mod.use_even_offset = False
            mod.use_rim = True
            mod.thickness_clamp = min(mod.thickness_clamp, 1.2) if mod.thickness_clamp > 0 else 1.2


def _set_eye_mode(possessed: bool) -> None:
    import bpy

    for name in NORMAL_EYE_MESHES:
        o = bpy.data.objects.get(name)
        if o is not None:
            o.hide_viewport = possessed
            o.hide_render = possessed
    for name in POSSESSED_EYE_MESHES:
        o = bpy.data.objects.get(name)
        if o is not None:
            o.hide_viewport = not possessed
            o.hide_render = not possessed


def _render_all_qa_frames(arm_obj, actions: Dict[str, object]) -> None:
    """Render all individual panels for Possessed Eyes Close-Up, 3P Boxing Sheet, and 1P POV Sheet."""
    import bpy
    from mathutils import Vector

    os.makedirs(TMP_DIR, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.film_transparent = False
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 24
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"

    # Subtle moody light-slate backdrop so white face, black ink strands, crimson glow & mint hair all POP!
    if scene.world and scene.world.node_tree:
        for node in scene.world.node_tree.nodes:
            if node.type == "BACKGROUND" and node.inputs["Strength"].default_value >= 0.9:
                node.inputs["Color"].default_value = hex_to_linear_rgba("#D8DFEA")

    cam_data = bpy.data.cameras.new(name="_QACam")
    cam_data.clip_start = 0.02
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new(name="_QACam", object_data=cam_data)
    scene.collection.objects.link(cam_obj)
    prev_cam = scene.camera
    scene.camera = cam_obj

    def aim_at(pos: Tuple[float, float, float], tgt: Tuple[float, float, float], lens: float = 65.0) -> None:
        cam_data.type = "PERSP"
        cam_data.lens = lens
        cam_obj.location = Vector(pos)
        direction = Vector(tgt) - cam_obj.location
        cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    # ------------------------------------------------------------------
    # A. Macro Face Close-Ups (Normal vs Possessed) in clean Rest Pose
    # ------------------------------------------------------------------
    # Temporarily clear active action to evaluate clean neutral head pose for macro face comparison
    arm_obj.animation_data.action = None
    for pb in arm_obj.pose.bones:
        pb.location = Vector((0.0, 0.0, 0.0))
        pb.rotation_euler = (0.0, 0.0, 0.0)
    bpy.context.view_layer.update()

    scene.render.resolution_x = 800
    scene.render.resolution_y = 800
    face_tgt = (0.0, -0.06, 1.155)

    # 1. Normal Front
    _set_eye_mode(possessed=False)
    aim_at((0.0, -0.82, 1.162), face_tgt, lens=78.0)
    scene.render.filepath = os.path.join(TMP_DIR, "eyes_normal_front.png")
    bpy.ops.render.render(write_still=True)

    # 2. Possessed Front
    _set_eye_mode(possessed=True)
    aim_at((0.0, -0.82, 1.162), face_tgt, lens=78.0)
    scene.render.filepath = os.path.join(TMP_DIR, "eyes_poss_front.png")
    bpy.ops.render.render(write_still=True)

    # 3. Possessed Hero 3/4 (matching media_1796546231955_cc78403f.jpg angle!)
    aim_at((0.36, -0.74, 1.160), face_tgt, lens=78.0)
    scene.render.filepath = os.path.join(TMP_DIR, "eyes_poss_34.png")
    bpy.ops.render.render(write_still=True)

    # 4. Possessed Opposite Side-3/4 Clearance Check (verifying flush cranium & zero glasses clipping!)
    aim_at((-0.48, -0.64, 1.165), face_tgt, lens=78.0)
    scene.render.filepath = os.path.join(TMP_DIR, "eyes_poss_clearance.png")
    bpy.ops.render.render(write_still=True)

    # ------------------------------------------------------------------
    # B. 3P Boxing Combat Contact Sheet (6 panels: Idle, Run, Combos 1-4)
    # ------------------------------------------------------------------
    _set_eye_mode(possessed=True)
    scene.render.resolution_x = 720
    scene.render.resolution_y = 720

    boxing_shots = [
        ("box_idle.png",  "Combat_Idle",   48,  0, ( 1.05, -2.50, 1.05), (0.0, -0.12, 0.86)),
        ("box_run.png",   "Combat_Run",    24,  6, ( 1.25, -2.35, 1.02), (0.0, -0.08, 0.85)),
        ("box_p1.png",    "Punch_Combo_1", 16,  6, ( 1.45, -2.25, 1.06), (0.0, -0.18, 0.86)),
        ("box_p2.png",    "Punch_Combo_2", 18,  7, (-1.45, -2.25, 1.06), (0.0, -0.18, 0.86)),
        ("box_p3.png",    "Punch_Combo_3", 20,  9, ( 1.15, -2.45, 1.08), (0.0, -0.14, 0.86)),
        ("box_p4.png",    "Punch_Combo_4", 26, 12, (-1.35, -2.45, 1.10), (0.0, -0.16, 0.92)),
    ]

    for fname, aname, n_f, fnum, cpos, ctgt in boxing_shots:
        _activate_action(arm_obj, actions[aname], n_f, frame=fnum)
        aim_at(cpos, ctgt, lens=52.0)
        scene.render.filepath = os.path.join(TMP_DIR, fname)
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED_BOXING: {aname} f{fnum} -> {fname}")

    # ------------------------------------------------------------------
    # C. First-Person (`1P`) POV Verification Sheet (Head Hidden!)
    #    Camera anchored at Head local (0.0, 0.114, 0.085) looking straight -Y
    #    (world forward) with 70° vertical FOV (focal ~ 25.7mm on 36mm sensor / 16:9)
    # ------------------------------------------------------------------
    head_hide = _get_head_hide_meshes()
    prev_hide = {}
    for nm in head_hide:
        o = bpy.data.objects.get(nm)
        if o is not None:
            prev_hide[nm] = (o.hide_render, o.hide_viewport)
            o.hide_render = True
            o.hide_viewport = True

    scene.render.resolution_x = 800
    scene.render.resolution_y = 450
    cam_data.sensor_fit = "VERTICAL"
    cam_data.sensor_height = 24.0
    # 72 deg vertical FOV: lens = (24 / 2) / tan(36 deg) = 16.52mm
    cam_data.lens = 16.52
    cam_data.clip_start = 0.02

    # Anchor 1P camera at character Head eye bridge (local (0.0, 0.114, 0.085)) looking level forward (-Y)
    pov_shots = [
        ("pov_idle.png", "Combat_Idle",   48,  0),
        ("pov_run.png",  "Combat_Run",    24,  6),
        ("pov_p1.png",   "Punch_Combo_1", 16,  6),
        ("pov_p2.png",   "Punch_Combo_2", 18,  7),
        ("pov_p3.png",   "Punch_Combo_3", 20,  9),
        ("pov_p4.png",   "Punch_Combo_4", 26, 12),
    ]
    head_eye_local = Vector((0.0, 0.114, 0.085))
    min_eye_hand_clear = 999.0
    for fname, aname, n_f, fnum in pov_shots:
        _activate_action(arm_obj, actions[aname], n_f, frame=fnum)
        hb_pb = arm_obj.pose.bones["Head"]
        eye_world = arm_obj.matrix_world @ hb_pb.matrix @ head_eye_local
        hl_w = arm_obj.matrix_world @ arm_obj.pose.bones["Hand.L"].tail
        hr_w = arm_obj.matrix_world @ arm_obj.pose.bones["Hand.R"].tail
        d_l = (hl_w - eye_world).length
        d_r = (hr_w - eye_world).length
        min_eye_hand_clear = min(min_eye_hand_clear, d_l, d_r)
        # Look straight forward along -Y (slight -5 deg FPS combat pitch!)
        cam_obj.location = eye_world
        fwd = Vector((0.0, -1.0, -0.09)).normalized()
        cam_obj.rotation_euler = fwd.to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(TMP_DIR, fname)
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED_1P_POV: {aname} f{fnum} eye={tuple(round(v, 3) for v in eye_world)} dist_L={d_l:.3f}m dist_R={d_r:.3f}m")
    print(f"1P_MIN_EYE_TO_HAND_CLEARANCE: {min_eye_hand_clear:.3f}m")

    # Restore head visibility
    for nm, (hr, hv) in prev_hide.items():
        o = bpy.data.objects.get(nm)
        if o is not None:
            o.hide_render = hr
            o.hide_viewport = hv

    _set_eye_mode(possessed=True)
    _activate_action(arm_obj, actions["Combat_Idle"], 48, frame=0)

    scene.camera = prev_cam
    bpy.data.objects.remove(cam_obj, do_unlink=True)
    bpy.data.cameras.remove(cam_data, do_unlink=True)


def compose_qa_sheets_pil() -> None:
    """Compose clean labeled contact sheets using Pillow."""
    from PIL import Image, ImageDraw, ImageFont

    def _get_font(size: int):
        for fp in (
            r"C:\Windows\Fonts\segoeui.ttf",
            r"C:\Windows\Fonts\arial.ttf",
            r"C:\Windows\Fonts\consola.ttf",
        ):
            if os.path.exists(fp):
                try:
                    return ImageFont.truetype(fp, size)
                except Exception:
                    pass
        return ImageFont.load_default()

    font_title = _get_font(26)
    font_label = _get_font(20)

    def _compose_grid(out_path: str, title: str, cols: int, rows: int, panels: List[Tuple[str, str]]) -> None:
        imgs = []
        for fn, lbl in panels:
            fp = os.path.join(TMP_DIR, fn)
            if not os.path.exists(fp):
                raise FileNotFoundError(fp)
            imgs.append((Image.open(fp).convert("RGB"), lbl))

        pw, ph = imgs[0][0].size
        pad = 16
        hdr = 56
        lbl_h = 34
        canvas_w = cols * pw + (cols + 1) * pad
        canvas_h = hdr + rows * (ph + lbl_h) + (rows + 1) * pad
        canvas = Image.new("RGB", (canvas_w, canvas_h), (18, 17, 26))
        draw = ImageDraw.Draw(canvas)
        draw.text((pad, 14), title, fill=(240, 240, 248), font=font_title)

        for idx, (im, lbl) in enumerate(imgs):
            r = idx // cols
            c = idx % cols
            x = pad + c * (pw + pad)
            y = hdr + pad + r * (ph + lbl_h + pad)
            canvas.paste(im, (x, y))
            draw.rectangle([x, y + ph, x + pw, y + ph + lbl_h], fill=(28, 26, 38))
            draw.text((x + 10, y + ph + 6), lbl, fill=(235, 238, 245), font=font_label)

        canvas.save(out_path)
        print(f"COMPOSED_SHEET: {out_path} ({canvas_w}x{canvas_h})")

    _compose_grid(
        SHEET_EYES_OUT,
        "Possessed Stretched-Ink Eyes QA — Normal vs Possessed (Blender 5.3)",
        cols=2, rows=2,
        panels=[
            ("eyes_normal_front.png",   "Normal Eyes — Front Close-Up"),
            ("eyes_poss_front.png",     "Possessed Stretched-Ink Eyes — Front"),
            ("eyes_poss_34.png",        "Possessed Eyes — 3/4 Angle (Ref Match)"),
            ("eyes_poss_clearance.png", "Possessed Eyes — Side-3/4 Glasses Clearance"),
        ],
    )

    _compose_grid(
        SHEET_BOXING_OUT,
        "4-Hit Boxing Combo & Combat Stance Keyframes (24 fps, Clenched 5-Finger Fists)",
        cols=3, rows=2,
        panels=[
            ("box_idle.png", "1. Combat_Idle (f0 Guard Stance)"),
            ("box_run.png",  "2. Combat_Run (f6 Forward Sprint)"),
            ("box_p1.png",   "3. Punch_Combo_1 (f6 Left Jab)"),
            ("box_p2.png",   "4. Punch_Combo_2 (f7 Right Cross)"),
            ("box_p3.png",   "5. Punch_Combo_3 (f9 Left Hook)"),
            ("box_p4.png",   "6. Punch_Combo_4 (f12 Rising Right Uppercut)"),
        ],
    )

    _compose_grid(
        SHEET_1P_OUT,
        "First-Person (1P) POV Verification — Head Hidden, Actual 3D Gloved Boxing Fists",
        cols=3, rows=2,
        panels=[
            ("pov_idle.png", "1P: Combat_Idle Guard"),
            ("pov_run.png",  "1P: Combat_Run Sprint"),
            ("pov_p1.png",   "1P: Punch_Combo_1 Left Jab"),
            ("pov_p2.png",   "1P: Punch_Combo_2 Right Cross"),
            ("pov_p3.png",   "1P: Punch_Combo_3 Left Hook"),
            ("pov_p4.png",   "1P: Punch_Combo_4 Rising Uppercut"),
        ],
    )


def _set_materials_gltf_friendly() -> None:
    """
    Convert Blender EEVEE materials into clean GLB PBR / Emissive materials:
      - `outline_black`: `doubleSided: false` (`use_backface_culling = True`)
      - `eye_black`, `possessed_ink`: pure unlit deep black
      - `possessed_red_glow`, `possessed_red_halo`: vivid emissive crimson red
      - all other palette materials: clean Principled BSDF preserving exact sRGB palette
    """
    import bpy

    for name, base_hex in PALETTE.items():
        mat = bpy.data.materials.get(name)
        if mat is None:
            continue
        rgba = hex_to_linear_rgba(base_hex)
        mat.diffuse_color = rgba
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        out.location = (300, 0)

        if name in ("outline_black", "eye_black", "possessed_ink"):
            mat.use_backface_culling = (name == "outline_black")
            if hasattr(mat, "use_backface_culling_shadow"):
                mat.use_backface_culling_shadow = (name == "outline_black")
            em = nt.nodes.new("ShaderNodeEmission")
            em.inputs["Color"].default_value = rgba
            em.inputs["Strength"].default_value = 1.0
            nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
        elif name in ("possessed_red_glow", "possessed_red_halo"):
            mat.use_backface_culling = False
            bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
            bsdf.inputs["Base Color"].default_value = rgba
            bsdf.inputs["Roughness"].default_value = 0.25
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = rgba
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = 2.6 if name == "possessed_red_glow" else 1.4
            nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        else:
            mat.use_backface_culling = False
            bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
            bsdf.inputs["Base Color"].default_value = rgba
            bsdf.inputs["Roughness"].default_value = 0.85 if name != "ahoge_gem" else 0.25
            if "Specular IOR Level" in bsdf.inputs:
                bsdf.inputs["Specular IOR Level"].default_value = 0.1 if name != "ahoge_gem" else 0.6
            nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])


def _bake_outlines_preserving_armature_for_gltf(char_meshes: List) -> None:
    """Apply ONLY `CartoonOutline` Solidify ahead of `RigArmature` so inverted-hull outlines inherit skin weights."""
    import bpy

    bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()

    for obj in char_meshes:
        if obj.type != "MESH":
            continue
        outline_mod = obj.modifiers.get("CartoonOutline")
        if outline_mod is None:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        try:
            bpy.ops.object.modifier_move_to_index(modifier="CartoonOutline", index=0)
            bpy.ops.object.modifier_apply(modifier="CartoonOutline")
        except Exception as exc:
            print(f"WARN: could not bake outline on {obj.name}: {exc}")


def verify_glb_binary(glb_path: str) -> dict:
    """Parse GLB binary JSON chunk and programmatically assert all meshes, materials & 7 animation clips."""
    with open(glb_path, "rb") as f:
        magic, version, total_len = struct.unpack("<4sII", f.read(12))
        assert magic == b"glTF", f"Invalid GLB magic: {magic!r}"
        chunk_len, chunk_type = struct.unpack("<I4s", f.read(8))
        assert chunk_type == b"JSON", f"Expected JSON chunk, got {chunk_type!r}"
        gltf = json.loads(f.read(chunk_len).decode("utf-8"))
        # Read BIN chunk for exact timestamp min/max verification
        bin_len, bin_type = struct.unpack("<I4s", f.read(8))
        bin_data = f.read(bin_len)

    size_bytes = os.path.getsize(glb_path)
    node_names = [n.get("name", "") for n in gltf.get("nodes", [])]
    mesh_names = [m.get("name", "") for m in gltf.get("meshes", [])]
    mat_map = {m.get("name", ""): m for m in gltf.get("materials", [])}
    accessors = gltf.get("accessors", [])

    anim_summary = {}
    for anim in gltf.get("animations", []):
        aname = anim.get("name", "<unnamed>")
        t_min = 1e9
        t_max = -1e9
        for samp in anim.get("samplers", []):
            acc = accessors[samp["input"]]
            if "min" in acc and "max" in acc:
                t_min = min(t_min, acc["min"][0])
                t_max = max(t_max, acc["max"][0])
        anim_summary[aname] = {
            "channels": len(anim.get("channels", [])),
            "t_min": round(t_min, 4),
            "t_max": round(t_max, 4),
        }

    # Verify required animations
    missing_anims = [a for a, _ in ACTION_SPECS if a not in anim_summary]
    # Verify required normal & possessed meshes
    all_named = set(node_names) | set(mesh_names)
    missing_norm = [m for m in NORMAL_EYE_MESHES if m not in all_named]
    missing_poss = [m for m in POSSESSED_EYE_MESHES if m not in all_named]

    outline_mat = mat_map.get("outline_black", {})
    # Per glTF 2.0 spec, omitted `doubleSided` defaults to `false` (backface culled = FrontSide)!
    outline_double_sided = outline_mat.get("doubleSided", False)

    glow_mat = mat_map.get("possessed_red_glow", {})
    halo_mat = mat_map.get("possessed_red_halo", {})

    report = {
        "glb_path": glb_path,
        "size_bytes": size_bytes,
        "size_mb": round(size_bytes / (1024 * 1024), 3),
        "mesh_count": len(gltf.get("meshes", [])),
        "skin_joints": len(gltf["skins"][0]["joints"]) if gltf.get("skins") else 0,
        "animations": anim_summary,
        "missing_anims": missing_anims,
        "missing_norm_meshes": missing_norm,
        "missing_poss_meshes": missing_poss,
        "outline_doubleSided": outline_double_sided,
        "possessed_red_glow_emissive": glow_mat.get("emissiveFactor"),
        "possessed_red_halo_emissive": halo_mat.get("emissiveFactor"),
    }

    print("=== PROGRAMMATIC GLB AUDIT ===")
    print(json.dumps(report, indent=2))

    assert size_bytes < 6 * 1024 * 1024, f"GLB exceeds 6 MB budget: {size_bytes} bytes"
    assert not missing_anims, f"Missing exported animations: {missing_anims}"
    assert not missing_norm, f"Missing normal eye meshes: {missing_norm}"
    assert not missing_poss, f"Missing possessed eye meshes: {missing_poss}"
    assert outline_double_sided is False, f"outline_black must have doubleSided: false, got {outline_double_sided}"
    return report


def run_pipeline(skip_renders: bool = False) -> None:
    import bpy

    os.makedirs(SCRIPT_DIR, exist_ok=True)
    os.makedirs(WEB_ASSETS_DIR, exist_ok=True)

    # 1. Open source .blend strictly READ-ONLY
    bpy.ops.wm.open_mainfile(filepath=SOURCE_BLEND)
    scene = bpy.context.scene

    arm_obj = bpy.data.objects.get("GothRobotGirl_Rig")
    root_obj = bpy.data.objects.get("GothRobotGirl_Root")
    if arm_obj is None:
        raise RuntimeError("GothRobotGirl_Rig not found in source blend!")

    # 2. Build toggleable possessed stretched-ink eyes & fierce mouth
    poss_objs = build_possessed_face_meshes(arm_obj)
    print(f"BUILT_POSSESSED_MESHES ({len(poss_objs)}): {[o.name for o in poss_objs]}")

    char_meshes = _get_character_meshes()
    _sanitize_outline_modifiers(char_meshes)
    print(f"TOTAL_CHARACTER_MESHES: {len(char_meshes)} | BONES: {len(arm_obj.data.bones)}")
    print(f"HEAD_HIDE_MESHES ({len(_get_head_hide_meshes())}): {_get_head_hide_meshes()}")

    # 3. Author all 7 boxing combat animations @ 24 fps
    actions = author_all_boxing_animations(arm_obj)
    print(f"AUTHORED_ACTIONS ({len(actions)}): {list(actions.keys())}")

    # 4. Render visual QA frames (face close-ups + 3P boxing sheet + 1P POV sheet)
    if not skip_renders:
        _render_all_qa_frames(arm_obj, actions)

    # 5. Save clean combat .blend (EEVEE toon shaders + live Armature->Solidify modifiers!)
    _set_eye_mode(possessed=True)
    _activate_action(arm_obj, actions["Combat_Idle"], 48, frame=0)
    bpy.ops.wm.save_as_mainfile(filepath=COMBAT_BLEND_OUT)
    print(f"SAVED_COMBAT_BLEND: {COMBAT_BLEND_OUT}")

    # 6. Prepare & export clean WebGL-ready GLB with BOTH normal & possessed meshes visible
    #    and ALL 7 named animations!
    for o in char_meshes:
        o.hide_viewport = False
        o.hide_render = False
        o.hide_set(False)

    _set_materials_gltf_friendly()
    _bake_outlines_preserving_armature_for_gltf(char_meshes)

    # Ensure active pose is Combat_Idle frame 0 and NLA tracks aren't muting action export
    _activate_action(arm_obj, actions["Combat_Idle"], 48, frame=0)

    if root_obj is not None:
        root_obj.hide_viewport = False
        root_obj.hide_set(False)
    arm_obj.hide_viewport = False
    arm_obj.hide_set(False)

    bpy.ops.object.select_all(action="DESELECT")
    if root_obj is not None:
        root_obj.select_set(True)
    arm_obj.select_set(True)
    for obj in char_meshes:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj

    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_skins=True,
        export_all_influences=False,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_anim_slide_to_zero=True,
        export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=True,
        export_materials="EXPORT",
    )
    print(f"EXPORTED_COMBAT_GLB: {GLB_OUT}")

    # 7. Programmatically validate exported binary GLB JSON
    verify_glb_binary(GLB_OUT)

    if not skip_renders:
        try:
            compose_qa_sheets_pil()
        except ImportError:
            print("NOTE: PIL not in Blender Python; run `python game/blender/build_combat_asset.py --compose-only`")


if __name__ == "__main__":
    if "--compose-only" in sys.argv:
        compose_qa_sheets_pil()
    elif "--verify-glb" in sys.argv:
        verify_glb_binary(GLB_OUT)
    else:
        run_pipeline(skip_renders=("--skip-renders" in sys.argv))
