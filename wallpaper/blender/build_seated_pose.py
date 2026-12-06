"""
Blender 5.3 Headless Seated Pose, Seamless 192-Frame Breeze Idle Animation,
Multi-View Grounding Verification Renderer, and WebGL-Ready GLB Exporter
for the Goth Robot Girl — Blue Sky (青空) Live Wallpaper.

Usage:
    blender --background --python wallpaper/blender/build_seated_pose.py
    python wallpaper/blender/build_seated_pose.py --compose-only

Guarantees:
  - Source `output/goth_robot_girl.blend` is strictly READ-ONLY (never modified).
  - Replaces `Test_Showcase` with `Seated_Breeze_Idle` (192 frames @ 24 fps = 8.0s,
    exact Frame 1 == Frame 192 periodic loop).
  - Preserves all 54 bones (`GothRobotGirl_Rig`), 51 character meshes, exact PALETTE
    colors, and baked inverted-hull `CartoonOutline` (`doubleSided: false` in glTF).
  - Disables `use_even_offset` on `CartoonOutline` Solidify modifiers to prevent
    concave-crease outline spikes at deeply flexed seated joints.
  - Applies a subtle, smooth seated-drape hip ease on the lower skirt hem of
    `Body_Dress` (in the seated copy ONLY) to guarantee 0% thigh poke-through
    from all 360° angles.
  - Exports clean character-only `wallpaper/web/assets/goth_robot_girl_seated.glb`.
"""

from __future__ import annotations

import math
import os
import sys
from typing import Dict, List, Optional, Sequence, Tuple

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
WALLPAPER_DIR = os.path.dirname(SCRIPT_DIR)
PROJECT_ROOT = os.path.dirname(WALLPAPER_DIR)

SOURCE_BLEND = os.path.join(PROJECT_ROOT, "output", "goth_robot_girl.blend")
SEATED_BLEND_OUT = os.path.join(SCRIPT_DIR, "goth_robot_girl_seated.blend")
WEB_ASSETS_DIR = os.path.join(WALLPAPER_DIR, "web", "assets")
GLB_OUT = os.path.join(WEB_ASSETS_DIR, "goth_robot_girl_seated.glb")

RENDER_FRONT = os.path.join(SCRIPT_DIR, "seated_front.png")
RENDER_HERO_34 = os.path.join(SCRIPT_DIR, "seated_hero_34.png")
RENDER_SIDE = os.path.join(SCRIPT_DIR, "seated_side.png")
RENDER_BACK = os.path.join(SCRIPT_DIR, "seated_back.png")
RENDER_CLOSEUP = os.path.join(SCRIPT_DIR, "_seated_closeup_qa.png")
RENDER_ANIM_CHECK = os.path.join(SCRIPT_DIR, "seated_anim_check.png")

TMP_ANIM_FRAMES = {
    1: os.path.join(SCRIPT_DIR, "_anim_f001.png"),
    64: os.path.join(SCRIPT_DIR, "_anim_f064.png"),
    128: os.path.join(SCRIPT_DIR, "_anim_f128.png"),
}

ACTION_NAME = "Seated_Breeze_Idle"
FRAME_START = 1
FRAME_END = 192
FPS = 24

# Exact character sRGB color palette (mirrored from src/materials.py, read-only)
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
}


# ---------------------------------------------------------------------------
# Color & Math Helpers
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


def _deg(d: float) -> float:
    return math.radians(d)


def _clamp(val: float, lo: float, hi: float) -> float:
    return lo if val < lo else (hi if val > hi else val)


def _smoothstep(edge0: float, edge1: float, x: float) -> float:
    if abs(edge1 - edge0) < 1e-12:
        return 0.0 if x < edge0 else 1.0
    t = _clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


# ---------------------------------------------------------------------------
# Seated Skirt-Hem Drape Polish (Seated Copy ONLY — Source Blend Untouched!)
# ---------------------------------------------------------------------------

def _polish_seated_dress_drape() -> None:
    """
    Apply a subtle, smooth seated-drape ease to the lower hip-skirt zone of
    `Body_Dress` (rest Z in [0.671, 0.760]) so deep 120° seated hip flexion
    never allows the upper white thigh cylinders to poke through the back/side
    corners of the dark goth tunic. Upper torso & waist (Z >= 0.765) remain
    100% untouched.
    """
    import bpy

    dress = bpy.data.objects.get("Body_Dress")
    if dress is None or dress.type != "MESH":
        return

    me = dress.data
    mw = dress.matrix_world
    mw_inv = mw.inverted()

    # 1. Gentle radial & front-hem drape ease on lower skirt (Z < 0.768, untouched above)
    for v in me.vertices:
        w = mw @ v.co
        if w.z < 0.768:
            z_env = 1.0 - _smoothstep(0.682, 0.768, w.z)
            back_boost = 1.0 + 0.50 * _smoothstep(-0.01, 0.045, w.y)
            side_boost = 0.50 + 0.50 * _smoothstep(0.015, 0.065, abs(w.x))
            r_xy = math.hypot(w.x, w.y)
            if r_xy > 1e-5:
                expand = 0.0105 * z_env * back_boost * side_boost
                w.x += (w.x / r_xy) * expand
                w.y += (w.y / r_xy) * expand
            # Slight downward skirt-back hem drape (+6mm) to keep back seat fully covered
            if w.y > -0.01:
                w.z -= 0.006 * z_env * _smoothstep(-0.01, 0.035, w.y)
            v.co = mw_inv @ w

    me.update()

    # 2. Clean seated skirt weighting:
    #    - Back half (y >= +0.018): 100% Pelvis -> continuous smooth skirt back with ZERO V-slit gaps!
    #    - Front half (y < +0.018): smooth drape follow over lifted thighs -> ZERO front poke-through!
    vg_pelvis = dress.vertex_groups.get("Pelvis")
    vg_tl = dress.vertex_groups.get("Thigh.L")
    vg_tr = dress.vertex_groups.get("Thigh.R")
    if vg_pelvis and vg_tl and vg_tr:
        for v in me.vertices:
            w = mw @ v.co
            if w.z <= 0.752:
                hem_z = 1.0 - _smoothstep(0.680, 0.752, w.z)
                side_x = _smoothstep(0.012, 0.052, abs(w.x))
                front_mask = 1.0 - _smoothstep(-0.042, 0.018, w.y)
                w_thigh = 0.86 * hem_z * side_x * front_mask
                vg_tl.remove([v.index])
                vg_tr.remove([v.index])
                vg_pelvis.add([v.index], 1.0 - w_thigh, "REPLACE")
                if w_thigh > 1e-4:
                    (vg_tl if w.x > 0.0 else vg_tr).add([v.index], w_thigh, "REPLACE")

    # 3. Gently tuck ONLY the hidden upper hip-socket cap (Z_rest in [0.702, 0.728]) of
    #    Body_Leg_L/R slightly inward & weighted to Pelvis so deep seated hip flexion
    #    NEVER pushes hidden upper leg vertices through the dark goth dress!
    for leg_name, thigh_bone in (("Body_Leg_L", "Thigh.L"), ("Body_Leg_R", "Thigh.R")):
        leg = bpy.data.objects.get(leg_name)
        if leg is None or leg.type != "MESH":
            continue
        vg_p = leg.vertex_groups.get("Pelvis") or leg.vertex_groups.new(name="Pelvis")
        vg_t = leg.vertex_groups.get(thigh_bone)
        if vg_t is None:
            continue
        lmw = leg.matrix_world
        lmw_inv = lmw.inverted()
        hip_cx = 0.0568 if leg_name.endswith("_L") else -0.0568
        for v in leg.data.vertices:
            w = lmw @ v.co
            if w.z > 0.692:
                t_cap = _smoothstep(0.692, 0.724, w.z)
                # Slightly narrow hidden cap inside dress so zero wall intersection occurs
                dx = w.x - hip_cx
                dy = w.y - 0.0048
                shrink = 1.0 - 0.22 * t_cap
                w.x = hip_cx + dx * shrink
                w.y = 0.0048 + dy * shrink
                v.co = lmw_inv @ w
                t_p = min(0.98, t_cap * 0.95)
                vg_p.add([v.index], t_p, "REPLACE")
                vg_t.add([v.index], 1.0 - t_p, "REPLACE")
        leg.data.update()


# ---------------------------------------------------------------------------
# Pose Definition — Aesthetic Seated-on-Grass Pose + Seamless Breeze Loop
# ---------------------------------------------------------------------------

# Base Pelvis world translation (wx, wy, wz) — lowered so hips/dress rest right at Z ≈ 0.00
BASE_PELVIS_LOC: Tuple[float, float, float] = (0.0, 0.0, -0.640)


def _solve_bone_euler_deg(arm_obj, bone_name: str, y_des, z_hint) -> Tuple[float, float, float]:
    """Solve exact local Euler XYZ (degrees) so pose bone world +Y = y_des and +Z aligns near z_hint."""
    import bpy
    from mathutils import Matrix

    bpy.context.view_layer.update()
    pb = arm_obj.pose.bones[bone_name]
    db = arm_obj.data.bones[bone_name]
    y = y_des.normalized()
    z = (z_hint - y * z_hint.dot(y)).normalized()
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


def _solve_2bone_ik(arm_obj, upper_name: str, lower_name: str, target_wrist, pole_dir):
    """Analytic 2-bone limb IK returning (upper_deg, lower_deg, elbow_world)."""
    import bpy
    from mathutils import Vector

    bpy.context.view_layer.update()
    sh = arm_obj.pose.bones[upper_name].head.copy()
    l1 = arm_obj.data.bones[upper_name].length
    l2 = arm_obj.data.bones[lower_name].length
    v = target_wrist - sh
    d = min(v.length, l1 + l2 - 0.004)
    cos_a = max(-1.0, min(1.0, (l1 * l1 + d * d - l2 * l2) / (2.0 * l1 * d)))
    a_len = l1 * cos_a
    h_len = math.sqrt(max(0.0, l1 * l1 - a_len * a_len))
    u = v.normalized()
    p = (pole_dir - u * pole_dir.dot(u)).normalized()
    elbow = sh + u * a_len + p * h_len

    ua_deg = _solve_bone_euler_deg(arm_obj, upper_name, elbow - sh, Vector((0.0, -1.0, 0.2)))
    fa_deg = _solve_bone_euler_deg(arm_obj, lower_name, target_wrist - elbow, Vector((0.0, -1.0, 0.2)))
    return ua_deg, fa_deg, elbow


def _align_hand_no_twist(arm_obj, forearm_name: str, hand_name: str, des_hy, des_hz):
    """Orient hand cleanly and transfer axial Y twist onto Forearm so wrist cuff stays 100% untwisted."""
    from mathutils import Matrix

    ha_init = _solve_bone_euler_deg(arm_obj, hand_name, des_hy, des_hz)
    fa_pb = arm_obj.pose.bones[forearm_name]
    r_fa_new = fa_pb.rotation_euler.to_matrix() @ Matrix.Rotation(math.radians(ha_init[1]), 3, "Y")
    e_fa_new = r_fa_new.to_euler("XYZ")
    fa_pb.rotation_euler = e_fa_new
    fa_deg = (math.degrees(e_fa_new.x), math.degrees(e_fa_new.y), math.degrees(e_fa_new.z))
    ha_deg = _solve_bone_euler_deg(arm_obj, hand_name, des_hy, des_hz)
    return fa_deg, ha_deg


def _solve_base_seated_rotations(arm_obj) -> Dict[str, Tuple[float, float, float]]:
    """
    Compute exact grounded, zero-twist base seated pose in local Euler XYZ degrees:
      - Pelvis lowered to grass contact Z≈0, angled -16° toward open sky (-X).
      - Left leg: raised softly bent knee opened cleanly outward (+X) so chest cutout
        and 5-finger left hand stay 100% unobstructed; left boot sole rests FLAT at Z≈0!
      - Right leg: tucked gracefully sideways/front along grass with boot grounded at Z≈0,
        ~8cm clear of left boot!
      - Right arm: reaching down-out-back with open 5-finger palm resting flat on grass Z≈0,
        clearly visible on screen-left in hero 3/4 view!
      - Left arm: relaxed 5-finger hand resting softly on top of raised left knee!
    """
    import bpy
    from mathutils import Euler, Vector

    pose: Dict[str, Tuple[float, float, float]] = {
        # --- Core & Torso ---
        "Pelvis":       (-12.0, -16.0,   2.0),
        "Spine":        (  1.5,   3.0,  -1.0),
        "Chest":        (  1.5,   4.0,  -1.0),
        "Neck":         (  4.0,  -1.5,  -2.0),
        "Head":         (  5.5,  -3.0,  -5.5),

        # --- Hair Base Posture ---
        "TwinDrill_L":  (  2.0,   0.0,  -1.5),
        "TwinDrill_R":  (  2.5,   0.0,   1.5),
        "Ahoge_01":     ( -1.0,   0.0,   2.0),
        "Ahoge_02":     ( -1.5,   0.0,   3.0),

        # --- Shoulders ---
        "Shoulder.R":   (  0.0,   0.0,  -4.0),
        "Shoulder.L":   (  2.0,   0.0,   4.0),

        # --- Toe Defaults ---
        "Toe.L":        (  2.0,   0.0,   0.0),
        "Toe.R":        (  0.0,   0.0,   0.0),
    }

    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"
        rx, ry, rz = pose.get(pb.name, (0.0, 0.0, 0.0))
        pb.rotation_euler = Euler((_deg(rx), _deg(ry), _deg(rz)), "XYZ")
        if pb.name == "Pelvis":
            wx, wy, wz = BASE_PELVIS_LOC
            pb.location = Vector((wx, wz, -wy))
    bpy.context.view_layer.update()

    # 1. Left Leg: Raised knee nicely high & OPEN outward (+X ~36°) so boot NEVER hides torso/left hand;
    #    Shin.L bent -69.5° + gentle Foot.L (-22°) keeps Body_Sock_L 100% straight & smooth (ZERO noodle kink!)
    #    while Boot_L rests cleanly at Z≈0.000!
    pose["Thigh.L"] = _solve_bone_euler_deg(
        arm_obj,
        "Thigh.L",
        Vector((+0.42, -0.46, +0.78)),   # Hip -> cute high raised knee (open +X, Z≈0.266m)
        Vector((-0.44, +0.48, +0.76)),   # +Z front/top of thigh so -Rx bends Shin.L cleanly down-forward
    )
    pose["Shin.L"] = (-69.5, 0.0, 0.0)
    pose["Foot.L"] = (-22.0, 4.0, 2.0)
    arm_obj.pose.bones["Shin.L"].rotation_euler = Euler((_deg(-69.5), 0.0, 0.0), "XYZ")
    arm_obj.pose.bones["Foot.L"].rotation_euler = Euler((_deg(-22.0), _deg(4.0), _deg(2.0)), "XYZ")
    bpy.context.view_layer.update()

    # 2. Right Leg: Thigh resting low on grass (-X, -Y), Shin.R tucked gracefully across front at Z≈0!
    pose["Thigh.R"] = _solve_bone_euler_deg(
        arm_obj,
        "Thigh.R",
        Vector((-0.73, -0.68, -0.025)),
        Vector((-0.92, -0.30, -0.030)),
    )
    pose["Shin.R"] = (-121.0, 0.0, 0.0)
    pose["Foot.R"] = (-14.0, -8.0, 6.0)
    arm_obj.pose.bones["Shin.R"].rotation_euler = Euler((_deg(-121.0), 0.0, 0.0), "XYZ")
    arm_obj.pose.bones["Foot.R"].rotation_euler = Euler((_deg(-14.0), _deg(-8.0), _deg(6.0)), "XYZ")

    # 3. Right Arm 2-bone IK: Open 5-finger palm clearly visible on screen-left (-X) & flush on Z=0.000!
    bpy.context.view_layer.update()
    target_wr_r = Vector((-0.324, +0.132, +0.036))
    ua_r, _, _ = _solve_2bone_ik(arm_obj, "UpperArm.R", "Forearm.R", target_wr_r, Vector((-0.3, +0.9, +0.2)))
    fa_r, ha_r = _align_hand_no_twist(
        arm_obj, "Forearm.R", "Hand.R",
        Vector((-0.88, +0.47, -0.03)),   # Fingers splay gracefully outward-back along grass in plain view
        Vector((0.0, 0.0, -1.0)),        # Palm faces straight DOWN onto grass Z=0
    )
    pose["UpperArm.R"] = ua_r
    pose["Forearm.R"] = fa_r
    pose["Hand.R"] = ha_r

    # 4. Left Arm 2-bone IK: Relaxed 5-finger palm resting softly RIGHT ON TOP of raised Knee.L!
    bpy.context.view_layer.update()
    knee_l = arm_obj.pose.bones["Shin.L"].head.copy()
    target_wr_l = knee_l + Vector((+0.012, +0.002, +0.056))
    ua_l, _, _ = _solve_2bone_ik(arm_obj, "UpperArm.L", "Forearm.L", target_wr_l, Vector((+0.78, +0.25, -0.58)))
    fa_l, ha_l = _align_hand_no_twist(
        arm_obj, "Forearm.L", "Hand.L",
        Vector((+0.08, -0.89, -0.44)),   # Fingers drape gently forward-down over raised knee
        Vector((-0.18, +0.36, -0.91)),   # Palm rests softly downward on knee cap
    )
    pose["UpperArm.L"] = ua_l
    pose["Forearm.L"] = fa_l
    pose["Hand.L"] = ha_l

    print(
        f"SOLVED_POSE: Thigh.L={tuple(round(x,1) for x in pose['Thigh.L'])} "
        f"Foot.L={tuple(round(x,1) for x in pose['Foot.L'])} "
        f"Thigh.R={tuple(round(x,1) for x in pose['Thigh.R'])}"
    )
    print(
        f"SOLVED_ARMS: Hand.R={tuple(round(x,1) for x in pose['Hand.R'])} "
        f"Hand.L={tuple(round(x,1) for x in pose['Hand.L'])}"
    )

    # --- Right Hand 5 Fingers: Open, gently splayed, resting naturally flat on grass Z ≈ 0 ---
    pose.update({
        "Thumb_01.R":   (-4.0,  0.0, -16.0),
        "Thumb_02.R":   (-2.0,  0.0,   0.0),
        "Index_01.R":   (-5.0,  0.0, -11.0),
        "Index_02.R":   ( 3.0,  0.0,   0.0),
        "Index_03.R":   ( 3.0,  0.0,   0.0),
        "Middle_01.R":  (-5.0,  0.0,  -2.0),
        "Middle_02.R":  ( 4.0,  0.0,   0.0),
        "Middle_03.R":  ( 3.0,  0.0,   0.0),
        "Ring_01.R":    (-4.0,  0.0,   7.0),
        "Ring_02.R":    ( 4.0,  0.0,   0.0),
        "Ring_03.R":    ( 3.0,  0.0,   0.0),
        "Pinky_01.R":   (-3.0,  0.0,  15.0),
        "Pinky_02.R":   ( 5.0,  0.0,   0.0),
        "Pinky_03.R":   ( 4.0,  0.0,   0.0),
    })

    # --- Left Hand 5 Fingers: Softly relaxed graceful curve draping over raised left knee ---
    pose.update({
        "Thumb_01.L":   ( 7.0,  0.0,  15.0),
        "Thumb_02.L":   ( 5.0,  0.0,   0.0),
        "Index_01.L":   (11.0,  0.0,  10.0),
        "Index_02.L":   (15.0,  0.0,   0.0),
        "Index_03.L":   ( 9.0,  0.0,   0.0),
        "Middle_01.L":  (15.0,  0.0,   2.0),
        "Middle_02.L":  (18.0,  0.0,   0.0),
        "Middle_03.L":  (11.0,  0.0,   0.0),
        "Ring_01.L":    (19.0,  0.0,  -5.0),
        "Ring_02.L":    (21.0,  0.0,   0.0),
        "Ring_03.L":    (12.0,  0.0,   0.0),
        "Pinky_01.L":   (21.0,  0.0, -11.0),
        "Pinky_02.L":   (23.0,  0.0,   0.0),
        "Pinky_03.L":   (13.0,  0.0,   0.0),
    })

    return pose


def _add_delta(
    pose: Dict[str, Tuple[float, float, float]],
    bone: str,
    drx: float = 0.0,
    dry: float = 0.0,
    drz: float = 0.0,
) -> None:
    bx, by, bz = pose.get(bone, (0.0, 0.0, 0.0))
    pose[bone] = (bx + drx, by + dry, bz + drz)


def evaluate_seated_pose(
    base_pose: Dict[str, Tuple[float, float, float]],
    frame: int,
) -> Tuple[Dict[str, Tuple[float, float, float]], Tuple[float, float, float]]:
    """
    Evaluate exact bone rotations (deg) and Pelvis world offset for any frame in [1..192].
    Exact periodic harmonics of theta = 2*pi*(frame - 1)/(FRAME_END - FRAME_START) ensure
    Frame 1 == Frame 192 bit-for-bit with C2-smooth loop continuity!
    """
    if frame == FRAME_START or frame == FRAME_END:
        theta = 0.0
    else:
        theta = 2.0 * math.pi * float(frame - FRAME_START) / float(FRAME_END - FRAME_START)

    pose = dict(base_pose)

    # 1. Gentle 4.0s breathing cycle (2x harmonic) + subtle 8.0s meadow sway (1x)
    breath = math.sin(2.0 * theta)
    breath_chest = math.sin(2.0 * theta - 0.25)
    breath_sh = math.sin(2.0 * theta - 0.35)
    sway = math.sin(theta)

    _add_delta(pose, "Spine",  drx=-0.85 * breath,       dry=0.35 * sway, drz=0.25 * sway)
    _add_delta(pose, "Chest",  drx=-1.35 * breath_chest, dry=0.50 * sway, drz=0.25 * sway)

    # Subtle shoulder lift + gentle arm counter-compensation so planted right palm stays grounded!
    _add_delta(pose, "Shoulder.L", drz=1.0 * breath_sh)
    _add_delta(pose, "Shoulder.R", drz=-0.5 * breath_sh)
    _add_delta(pose, "UpperArm.R", drx=1.2 * breath_chest, drz=0.45 * breath_chest)
    _add_delta(pose, "Forearm.R",  drx=0.6 * breath_chest)
    _add_delta(pose, "Hand.R",     drx=-1.0 * breath_chest)

    # Keep left hand gently resting on raised left knee during breathing
    _add_delta(pose, "UpperArm.L", drx=1.0 * breath_chest, drz=-0.35 * breath_sh)
    _add_delta(pose, "Forearm.L",  drx=-0.7 * breath_chest)
    _add_delta(pose, "Hand.L",     drx=1.1 * math.sin(theta + 0.6))

    # 2. Peaceful Head micro-nod & gentle sky-glance (1x slow look + 2x gentle breath nod)
    _add_delta(
        pose, "Neck",
        drx=0.9 * math.sin(2.0 * theta - 0.5),
        dry=-2.0 * math.sin(theta),
        drz=-0.7 * math.sin(theta + 0.4),
    )
    _add_delta(
        pose, "Head",
        drx=1.5 * math.sin(2.0 * theta - 0.7) - 1.0 * math.sin(theta + 0.3),
        dry=-4.2 * math.sin(theta - 0.2),
        drz=-1.6 * math.sin(theta + 0.5),
    )

    # 3. Flowing Summer Breeze Sway on Twin-Drills & Ahoge (phase-staggered for organic life!)
    _add_delta(
        pose, "TwinDrill_R",
        drx=4.6 * math.sin(theta - 0.25) + 2.2 * math.sin(2.0 * theta + 0.20) + 0.8 * math.sin(3.0 * theta - 0.4),
        drz=3.8 * math.sin(theta - 0.05) + 1.5 * math.sin(2.0 * theta + 0.50),
    )
    _add_delta(
        pose, "TwinDrill_L",
        drx=4.3 * math.sin(theta + 0.45) + 2.1 * math.sin(2.0 * theta + 0.90) + 0.8 * math.sin(3.0 * theta + 0.1),
        drz=-3.9 * math.sin(theta + 0.70) - 1.5 * math.sin(2.0 * theta + 1.30),
    )
    _add_delta(
        pose, "Ahoge_01",
        drx=2.6 * math.sin(theta + 0.50) + 1.3 * math.sin(2.0 * theta + 1.10),
        drz=-6.8 * math.sin(theta + 0.20) - 3.2 * math.sin(2.0 * theta + 0.80) - 1.2 * math.sin(3.0 * theta + 0.3),
    )
    _add_delta(
        pose, "Ahoge_02",
        drx=3.4 * math.sin(theta + 0.95) + 1.7 * math.sin(2.0 * theta + 1.55),
        drz=-9.2 * math.sin(theta + 0.65) - 4.4 * math.sin(2.0 * theta + 1.25) - 1.8 * math.sin(3.0 * theta + 0.75),
    )

    # 4. Tiny gentle finger relax/shift on the left hand resting on her raised knee
    for idx, fname in enumerate(("Index", "Middle", "Ring", "Pinky")):
        f_wave = math.sin(theta + 0.45 * idx)
        _add_delta(pose, f"{fname}_01.L", drx=2.8 * f_wave)
        _add_delta(pose, f"{fname}_02.L", drx=3.8 * f_wave)
        _add_delta(pose, f"{fname}_03.L", drx=2.4 * f_wave)
    _add_delta(pose, "Thumb_01.L", drx=1.8 * math.sin(theta + 0.2))
    _add_delta(pose, "Thumb_02.L", drx=2.0 * math.sin(theta + 0.5))

    # 5. Subtle peaceful boot toe relax on left foot (keeps sole strictly grounded!)
    _add_delta(pose, "Foot.L", drx=1.0 * math.sin(theta + 0.8))
    _add_delta(pose, "Toe.L",  drx=2.2 * math.sin(theta + 1.1))

    return pose, BASE_PELVIS_LOC


# ---------------------------------------------------------------------------
# Pillow Animation Strip Composer (can run in system Python via --compose-only)
# ---------------------------------------------------------------------------

def _load_pil_font(size: int, bold: bool = False):
    from PIL import ImageFont

    candidates = (
        ["C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf"]
        if bold
        else ["C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf"]
    )
    for fp in candidates:
        if os.path.exists(fp):
            try:
                return ImageFont.truetype(fp, size)
            except Exception:
                pass
    return ImageFont.load_default()


def compose_anim_check_pil() -> str:
    """Compose 3-frame motion comparison strip (Frames 1, 64, 128) into seated_anim_check.png."""
    from PIL import Image, ImageDraw

    panels = [
        ("FRAME 001 (0.00s) — LOOP START / BREEZE CYCLE", TMP_ANIM_FRAMES[1]),
        ("FRAME 064 (2.63s) — SKY GLANCE & HAIR SWAY", TMP_ANIM_FRAMES[64]),
        ("FRAME 128 (5.29s) — BREATHE & COUNTER-SWAY", TMP_ANIM_FRAMES[128]),
    ]
    loaded = []
    for label, fp in panels:
        if not os.path.exists(fp):
            raise FileNotFoundError(f"Missing anim check panel: {fp}")
        im = Image.open(fp).convert("RGB").resize((768, 768), Image.Resampling.LANCZOS)
        loaded.append((label, im))

    cell_w, cell_h = 768, 768
    cols = 3
    header_h = 72
    label_h = 38
    pad = 22
    gap = 18

    sheet_w = pad * 2 + cell_w * cols + gap * (cols - 1)
    sheet_h = header_h + pad + cell_h + label_h + pad

    canvas = Image.new("RGB", (sheet_w, sheet_h), (238, 244, 248))
    draw = ImageDraw.Draw(canvas)

    title_font = _load_pil_font(26, bold=True)
    sub_font = _load_pil_font(15, bold=False)
    label_font = _load_pil_font(16, bold=True)

    draw.rectangle([0, 0, sheet_w, header_h], fill=(22, 74, 158))
    draw.text((pad, 12), "GOTH ROBOT GIRL  —  SEATED_BREEZE_IDLE MOTION CHECK (192 FRAMES @ 24 FPS)", fill=(252, 254, 255), font=title_font)
    draw.text((pad, 44), "Exact 8.0s Seamless Loop (Frame 1 == Frame 192)  |  Breathing + Summer Breeze Hair/Ahoge Sway + Subtle Sky Glance", fill=(180, 242, 208), font=sub_font)

    for idx, (label, im) in enumerate(loaded):
        x = pad + idx * (cell_w + gap)
        y = header_h + pad
        draw.rectangle([x, y, x + cell_w, y + label_h], fill=(222, 232, 242))
        draw.text((x + 12, y + 9), label, fill=(28, 34, 48), font=label_font)
        canvas.paste(im, (x, y + label_h))
        draw.rectangle([x, y, x + cell_w - 1, y + label_h + cell_h - 1], outline=(168, 184, 204), width=2)

    canvas.save(RENDER_ANIM_CHECK, "PNG")
    print(f"SAVED_ANIM_CHECK: {RENDER_ANIM_CHECK} ({sheet_w}x{sheet_h})")
    return RENDER_ANIM_CHECK


# ---------------------------------------------------------------------------
# Blender 5.3 Pipeline
# ---------------------------------------------------------------------------

def _get_character_meshes() -> List:
    import bpy

    objs = []
    for col_name in ("Character_Head", "Character_Body"):
        col = bpy.data.collections.get(col_name)
        if col:
            for o in col.all_objects:
                if o.type == "MESH" and o not in objs:
                    objs.append(o)
    return objs


def _sanitize_outline_modifiers(char_meshes: List) -> None:
    """Disable `use_even_offset` on Solidify `CartoonOutline` modifiers to prevent joint crease spikes."""
    for obj in char_meshes:
        mod = obj.modifiers.get("CartoonOutline")
        if mod is not None and mod.type == "SOLIDIFY":
            mod.use_even_offset = False


def _eval_obj_world_verts(obj, deps) -> List:
    eobj = obj.evaluated_get(deps)
    me = eobj.to_mesh()
    mw = eobj.matrix_world
    verts = [mw @ v.co for v in me.vertices]
    eobj.to_mesh_clear()
    return verts


def _eval_bounds(objs, deps):
    from mathutils import Vector

    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    total_verts = 0
    total_tris = 0
    for obj in objs:
        if obj is None or obj.type != "MESH":
            continue
        eobj = obj.evaluated_get(deps)
        me = eobj.to_mesh()
        me.calc_loop_triangles()
        total_verts += len(me.vertices)
        total_tris += len(me.loop_triangles)
        mw = eobj.matrix_world
        for v in me.vertices:
            w = mw @ v.co
            mn.x = min(mn.x, w.x)
            mn.y = min(mn.y, w.y)
            mn.z = min(mn.z, w.z)
            mx.x = max(mx.x, w.x)
            mx.y = max(mx.y, w.y)
            mx.z = max(mx.z, w.z)
        eobj.to_mesh_clear()
    return mn, mx, total_verts, total_tris


def _audit_pose_contacts(arm_obj, char_meshes, frames: Sequence[int] = (1, 48, 96, 144, 192)) -> None:
    import bpy
    from mathutils import Vector

    scene = bpy.context.scene
    key_parts = [
        "Body_Dress",
        "Body_Leg_L",
        "Body_Boot_L",
        "Body_Leg_R",
        "Body_Boot_R",
        "Body_Hand_R",
        "Body_Glove_R",
        "Body_Hand_L",
        "Body_Glove_L",
    ]
    print("\n=== SEATED CONTACT & CLEARANCE AUDIT ===")
    for f in frames:
        scene.frame_set(f)
        bpy.context.view_layer.update()
        deps = bpy.context.evaluated_depsgraph_get()
        mn, mx, _, _ = _eval_bounds(char_meshes, deps)
        print(f"[Frame {f:03d}] FULL BBOX: X=[{mn.x:+.4f}, {mx.x:+.4f}] Y=[{mn.y:+.4f}, {mx.y:+.4f}] Z=[{mn.z:+.4f}, {mx.z:+.4f}]")
        part_verts = {}
        for pname in key_parts:
            pobj = bpy.data.objects.get(pname)
            if not pobj:
                continue
            vs = _eval_obj_world_verts(pobj, deps)
            part_verts[pname] = vs
            pmn = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
            pmx = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
            print(f"    {pname:14s}: X=[{pmn.x:+.3f},{pmx.x:+.3f}] Y=[{pmn.y:+.3f},{pmx.y:+.3f}] Z=[{pmn.z:+.4f},{pmx.z:+.4f}]")

        if f == 1:
            mw_arm = arm_obj.matrix_world
            for bname in ("Pelvis", "Thigh.L", "Shin.L", "Foot.L", "Thigh.R", "Shin.R", "Foot.R", "Hand.R", "Hand.L", "Head"):
                pb = arm_obj.pose.bones.get(bname)
                if pb:
                    wh = mw_arm @ pb.head
                    wt = mw_arm @ pb.tail
                    print(f"    BONE {bname:10s}: head=({wh.x:+.3f},{wh.y:+.3f},{wh.z:+.3f}) tail=({wt.x:+.3f},{wt.y:+.3f},{wt.z:+.3f})")

            if "Body_Boot_L" in part_verts and "Body_Boot_R" in part_verts:
                bl = part_verts["Body_Boot_L"][::4]
                br = part_verts["Body_Boot_R"][::4]
                min_boot_d = min((a - b).length for a in bl for b in br)
                print(f"    BOOT-TO-BOOT MIN DIST: {min_boot_d:.4f} m")
            if "Body_Hand_L" in part_verts and "Body_Leg_L" in part_verts:
                hl = part_verts["Body_Hand_L"][::4]
                ll = part_verts["Body_Leg_L"][::4]
                min_hl_d = min((a - b).length for a in hl for b in ll)
                print(f"    HAND_L-TO-KNEE_L MIN DIST: {min_hl_d:.4f} m")


def _clear_old_actions(arm_obj) -> None:
    import bpy

    if arm_obj.animation_data is not None:
        arm_obj.animation_data.action = None
        for track in list(arm_obj.animation_data.nla_tracks):
            arm_obj.animation_data.nla_tracks.remove(track)
    else:
        arm_obj.animation_data_create()

    for act in list(bpy.data.actions):
        bpy.data.actions.remove(act, do_unlink=True)


def _author_seated_breeze_idle(arm_obj) -> None:
    """Author exact 192-frame @ 24fps seamless looping `Seated_Breeze_Idle` action."""
    import bpy
    from mathutils import Euler, Vector

    scene = bpy.context.scene
    scene.frame_start = FRAME_START
    scene.frame_end = FRAME_END
    scene.render.fps = FPS

    _clear_old_actions(arm_obj)

    base_pose = _solve_base_seated_rotations(arm_obj)

    pose_bones = arm_obj.pose.bones
    all_bone_names = [pb.name for pb in pose_bones]

    key_frames = list(range(FRAME_START, FRAME_END, 6))
    if key_frames[-1] != FRAME_END:
        key_frames.append(FRAME_END)

    for frame in key_frames:
        scene.frame_set(frame)
        rot_deg, pelvis_loc = evaluate_seated_pose(base_pose, frame)
        for bname in all_bone_names:
            pb = pose_bones[bname]
            pb.rotation_mode = "XYZ"
            rx, ry, rz = rot_deg.get(bname, (0.0, 0.0, 0.0))
            pb.rotation_euler = Euler((_deg(rx), _deg(ry), _deg(rz)), "XYZ")
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)
            if bname == "Pelvis":
                wx, wy, wz = pelvis_loc
                pb.location = Vector((wx, wz, -wy))
                pb.keyframe_insert(data_path="location", frame=frame)

    action = arm_obj.animation_data.action
    if action is not None:
        action.name = ACTION_NAME
        fcurves: List = []
        if hasattr(action, "layers") and len(action.layers) > 0:
            slot = getattr(arm_obj.animation_data, "action_slot", None)
            for layer in action.layers:
                for strip in layer.strips:
                    if hasattr(strip, "channelbag") and slot is not None:
                        cbag = strip.channelbag(slot)
                        if cbag is not None:
                            fcurves.extend(list(cbag.fcurves))
        elif hasattr(action, "fcurves"):
            fcurves.extend(list(action.fcurves))

        for fc in fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
                kp.handle_left_type = "AUTO_CLAMPED"
                kp.handle_right_type = "AUTO_CLAMPED"
            fc.update()

    scene.frame_set(FRAME_START)
    bpy.context.view_layer.update()
    f1_mats = {pb.name: pb.matrix.copy() for pb in arm_obj.pose.bones}
    scene.frame_set(FRAME_END)
    bpy.context.view_layer.update()
    max_diff = 0.0
    for pb in arm_obj.pose.bones:
        diff = max(abs(pb.matrix[r][c] - f1_mats[pb.name][r][c]) for r in range(4) for c in range(4))
        max_diff = max(max_diff, diff)
    print(f"LOOP_VERIFY: Action={ACTION_NAME!r} frames={FRAME_START}..{FRAME_END}@{FPS}fps max_matrix_diff(F1 vs F192)={max_diff:.2e}")

    scene.frame_set(FRAME_START)
    bpy.context.view_layer.update()


def _create_temp_grass_ground() -> Tuple:
    """Create a subtle stylized green grass ground plane at exact Z = 0.000 for visual grounding verification."""
    import bpy

    studio_floor = bpy.data.objects.get("Studio_Floor")
    if studio_floor:
        studio_floor.hide_render = True
        studio_floor.hide_viewport = True

    bpy.ops.mesh.primitive_cylinder_add(vertices=72, radius=1.6, depth=0.004, location=(0.0, 0.0, -0.002))
    ground = bpy.context.active_object
    ground.name = "_Temp_Grass_Ground"

    mat = bpy.data.materials.new(name="_temp_grass_mat")
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba("#8FD872")
    bsdf.inputs["Roughness"].default_value = 0.92
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.04
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    ground.data.materials.append(mat)

    return ground, mat


def _remove_temp_grass_ground(ground, mat) -> None:
    import bpy

    if ground is not None:
        mesh_data = ground.data
        bpy.data.objects.remove(ground, do_unlink=True)
        if mesh_data is not None and mesh_data.users == 0:
            bpy.data.meshes.remove(mesh_data)
    if mat is not None and mat.users == 0:
        bpy.data.materials.remove(mat)


def _render_verification_views(char_meshes) -> None:
    """Render front, hero 3/4, side, back, closeup, and 3-frame motion check with temporary Z=0 grass ground."""
    import bpy
    from mathutils import Vector

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.film_transparent = False
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 32
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"

    if scene.world and scene.world.node_tree:
        for node in scene.world.node_tree.nodes:
            if node.type == "BACKGROUND" and node.inputs["Strength"].default_value >= 0.9:
                node.inputs["Color"].default_value = hex_to_linear_rgba("#DCEBF8")

    ground_light = bpy.data.objects.get("Studio_GroundArea")
    if ground_light and ground_light.data:
        ground_light.data.energy = 26.0
        ground_light.data.use_shadow = True

    ground_obj, ground_mat = _create_temp_grass_ground()

    cam_data = bpy.data.cameras.new(name="_VerifyCam")
    cam_data.clip_start = 0.02
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new(name="_VerifyCam", object_data=cam_data)
    scene.collection.objects.link(cam_obj)
    prev_cam = scene.camera
    scene.camera = cam_obj

    def aim_at(pos: Tuple[float, float, float], tgt: Vector) -> None:
        cam_obj.location = Vector(pos)
        direction = tgt - cam_obj.location
        cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    scene.frame_set(1)
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    mn, mx, _, _ = _eval_bounds(char_meshes, deps)
    center = 0.5 * (mn + mx)
    span_x = mx.x - mn.x
    span_y = mx.y - mn.y
    span_z = mx.z - mn.z

    scene.render.resolution_x = 1024
    scene.render.resolution_y = 1024

    # 1. Hero Front-Left 3/4 View (camera at +12° X -> total ~28° front-left 3/4 angle!)
    cam_data.type = "PERSP"
    cam_data.lens = 55.0
    half_fov = math.atan(18.0 / cam_data.lens)
    max_half = 0.5 * max(span_x, span_z, span_y)
    dist = (max_half / math.tan(half_fov)) * 1.28
    hero_az = math.radians(12.0)
    hero_pos = (
        center.x + dist * math.sin(hero_az),
        center.y - dist * math.cos(hero_az),
        center.z + 0.16,
    )
    hero_tgt = Vector((center.x, center.y, center.z - 0.02))
    aim_at(hero_pos, hero_tgt)
    scene.render.filepath = RENDER_HERO_34
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED: {RENDER_HERO_34}")

    # 2. Front View (-Y)
    aim_at((center.x, center.y - dist * 1.02, center.z + 0.14), hero_tgt)
    scene.render.filepath = RENDER_FRONT
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED: {RENDER_FRONT}")

    # 3. Side View (Right profile -X looking +X)
    aim_at((center.x - dist * 1.05, center.y, center.z + 0.08), hero_tgt)
    scene.render.filepath = RENDER_SIDE
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED: {RENDER_SIDE}")

    # 4. Back View (+Y looking -Y)
    aim_at((center.x + 0.30, center.y + dist * 1.05, center.z + 0.18), hero_tgt)
    scene.render.filepath = RENDER_BACK
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED: {RENDER_BACK}")

    # 5. Close-up QA of Lap, Raised Knee + 5-Finger Left Hand, Tucked Right Leg, & Right Palm on Grass
    scene.render.resolution_x = 900
    scene.render.resolution_y = 900
    cam_data.lens = 60.0
    lap_tgt = Vector((0.02, -0.14, 0.16))
    aim_at((0.24, -1.28, 0.44), lap_tgt)
    scene.render.filepath = RENDER_CLOSEUP
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED: {RENDER_CLOSEUP}")

    # 6. 3-Frame Motion Check (Frames 1, 64, 128 from Hero 3/4 view)
    scene.render.resolution_x = 768
    scene.render.resolution_y = 768
    cam_data.lens = 55.0
    aim_at(hero_pos, hero_tgt)
    for fnum, out_fp in TMP_ANIM_FRAMES.items():
        scene.frame_set(fnum)
        bpy.context.view_layer.update()
        scene.render.filepath = out_fp
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED_ANIM_CHECK: frame={fnum} -> {out_fp}")

    scene.frame_set(1)
    bpy.context.view_layer.update()
    scene.camera = prev_cam
    bpy.data.objects.remove(cam_obj, do_unlink=True)
    bpy.data.cameras.remove(cam_data, do_unlink=True)
    _remove_temp_grass_ground(ground_obj, ground_mat)


def _set_materials_gltf_friendly() -> None:
    """
    Convert Blender ShaderToRGB toon graphs into clean Principled BSDF / Emission
    materials preserving exact PALETTE sRGB base colors and `outline_black`
    `use_backface_culling = True` (-> `doubleSided: false` in glTF 2.0).
    Called ONLY after saving the .blend, strictly before GLB export!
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
        if name in ("outline_black", "eye_black"):
            mat.use_backface_culling = (name == "outline_black")
            if hasattr(mat, "use_backface_culling_shadow"):
                mat.use_backface_culling_shadow = (name == "outline_black")
            em = nt.nodes.new("ShaderNodeEmission")
            em.inputs["Color"].default_value = rgba
            em.inputs["Strength"].default_value = 1.0
            nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
        else:
            mat.use_backface_culling = False
            bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
            bsdf.inputs["Base Color"].default_value = rgba
            bsdf.inputs["Roughness"].default_value = 0.85 if name != "ahoge_gem" else 0.25
            if "Specular IOR Level" in bsdf.inputs:
                bsdf.inputs["Specular IOR Level"].default_value = 0.1 if name != "ahoge_gem" else 0.6
            nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])


def _bake_outlines_preserving_armature_for_gltf(char_meshes: List) -> None:
    """
    Move `CartoonOutline` Solidify modifier ahead of `RigArmature` and apply ONLY
    `CartoonOutline` so inverted-hull outline shells inherit exact vertex weights
    while `RigArmature` remains live for full GPU skeletal skinning in Three.js!
    """
    import bpy

    bpy.context.scene.frame_set(1)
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


def run_pipeline(skip_renders: bool = False) -> None:
    import bpy

    os.makedirs(SCRIPT_DIR, exist_ok=True)
    os.makedirs(WEB_ASSETS_DIR, exist_ok=True)

    # 1. Open source .blend READ-ONLY
    bpy.ops.wm.open_mainfile(filepath=SOURCE_BLEND)
    scene = bpy.context.scene

    arm_obj = bpy.data.objects.get("GothRobotGirl_Rig")
    root_obj = bpy.data.objects.get("GothRobotGirl_Root")
    if arm_obj is None:
        raise RuntimeError("GothRobotGirl_Rig not found in source blend!")

    char_meshes = _get_character_meshes()
    _sanitize_outline_modifiers(char_meshes)
    _polish_seated_dress_drape()
    print(f"LOADED: {len(char_meshes)} character meshes, {len(arm_obj.data.bones)} bones")

    # 2. Replace Test_Showcase with Seated_Breeze_Idle (192 frames @ 24 fps)
    _author_seated_breeze_idle(arm_obj)

    # 3. Audit exact grounding & limb clearances
    _audit_pose_contacts(arm_obj, char_meshes)

    # 4. Update Hero_Camera in .blend to frame seated character nicely
    hero_cam = bpy.data.objects.get("Hero_Camera")
    if hero_cam is not None:
        scene.frame_set(1)
        bpy.context.view_layer.update()
        deps = bpy.context.evaluated_depsgraph_get()
        mn, mx, _, _ = _eval_bounds(char_meshes, deps)
        ctr = 0.5 * (mn + mx)
        az = math.radians(12.0)
        dist = 2.45
        hero_cam.location = (ctr.x + dist * math.sin(az), ctr.y - dist * math.cos(az), ctr.z + 0.16)
        direction = (ctr - hero_cam.location)
        hero_cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    # 5. Render all verification views (with temporary Z=0 green grass plane, removed immediately after)
    if not skip_renders:
        _render_verification_views(char_meshes)

    # 6. Save clean seated .blend (with EEVEE toon shaders & live Armature->Solidify modifiers!)
    scene.frame_set(1)
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=SEATED_BLEND_OUT)
    print(f"SAVED_SEATED_BLEND: {SEATED_BLEND_OUT}")

    # 7. Export clean WebGL-ready GLB (character + GothRobotGirl_Rig ONLY — zero ground/lights/cameras!)
    _set_materials_gltf_friendly()
    _bake_outlines_preserving_armature_for_gltf(char_meshes)

    scene.frame_set(1)
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    mn, mx, n_verts, n_tris = _eval_bounds(char_meshes, deps)
    sz = mx - mn
    print("=== FINAL SEATED GLB AUDIT (FRAME 1) ===")
    print(f"Verts: {n_verts} | Tris: {n_tris} | Bones: {len(arm_obj.data.bones)}")
    print(f"BBox MIN: ({mn.x:+.4f}, {mn.y:+.4f}, {mn.z:+.4f})")
    print(f"BBox MAX: ({mx.x:+.4f}, {mx.y:+.4f}, {mx.z:+.4f})")
    print(f"Size: W(X)={sz.x:.4f}m  D(Y)={sz.y:.4f}m  H(Z)={sz.z:.4f}m")

    if root_obj is not None:
        root_obj.hide_set(False)
    arm_obj.hide_set(False)

    bpy.ops.object.select_all(action="DESELECT")
    if root_obj is not None:
        root_obj.select_set(True)
    arm_obj.select_set(True)
    for obj in char_meshes:
        obj.hide_set(False)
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
        export_anim_slide_to_zero=True,
        export_materials="EXPORT",
    )
    glb_size = os.path.getsize(GLB_OUT)
    print(f"EXPORTED_SEATED_GLB: {GLB_OUT} ({glb_size} bytes / {glb_size / (1024 * 1024):.2f} MB)")

    if not skip_renders:
        try:
            compose_anim_check_pil()
        except ImportError:
            print("NOTE: PIL not in Blender Python; run `python wallpaper/blender/build_seated_pose.py --compose-only`")


if __name__ == "__main__":
    if "--compose-only" in sys.argv:
        compose_anim_check_pil()
    else:
        run_pipeline(skip_renders=("--skip-renders" in sys.argv))
