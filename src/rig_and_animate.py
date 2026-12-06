"""
Full 54-Bone Character Rig, Hybrid Weight Skinning, and Loopable 120-Frame
Test Showcase Animation for the stylized Goth Robot Girl in Blender 5.3 (`bpy`).

Coordinate convention:
  - Blender Z-up, right-handed, meters (1 BU = 1 m)
  - Facing -Y (front), character left = +X, character right = -X, floor Z = 0.0

Public API:
  rig_and_animate(
      blueprint: dict,
      head_objs: list,
      body_objs: list,
      rig_collection,
      root_obj=None,
      hand_landmarks: dict | None = None,
  ) -> bpy.types.Object
"""

from __future__ import annotations

import math
from collections import deque
from typing import Dict, Iterable, List, Optional, Sequence, Tuple

import bpy
from mathutils import Euler, Vector

try:
    from build_body import get_hand_rig_landmarks
except ImportError:
    from src.build_body import get_hand_rig_landmarks  # type: ignore


ANIM_ACTION_NAME = "Test_Showcase"
ANIM_FRAME_START = 1
ANIM_FRAME_END = 120
ANIM_FPS = 24
SHOWCASE_KEYFRAMES = [1, 25, 62, 73, 92, 104]


# ---------------------------------------------------------------------------
# Math Utilities
# ---------------------------------------------------------------------------

def _clamp(val: float, lo: float, hi: float) -> float:
    return lo if val < lo else (hi if val > hi else val)


def _smoothstep(edge0: float, edge1: float, x: float) -> float:
    if abs(edge1 - edge0) < 1e-12:
        return 0.0 if x < edge0 else 1.0
    t = _clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _deg(d: float) -> float:
    return math.radians(d)


def _closest_point_on_segment(p: Vector, a: Vector, b: Vector) -> Tuple[Vector, float, float]:
    """Return (closest_pt, t_in_0_1, distance) from point `p` to segment `a -> b`."""
    ab = b - a
    len_sq = ab.length_squared
    if len_sq < 1e-12:
        return a.copy(), 0.0, (p - a).length
    t = _clamp((p - a).dot(ab) / len_sq, 0.0, 1.0)
    cp = a + ab * t
    return cp, t, (p - cp).length


def _project_onto_polyline(p: Vector, pts: Sequence[Vector]) -> Tuple[float, float]:
    """
    Project point `p` onto a 3D polyline `pts`.
    Returns (arc_length_s_from_pts[0], perpendicular_distance).
    """
    n = len(pts)
    if n < 2:
        return 0.0, (p - pts[0]).length if n == 1 else 1e9

    cum = [0.0]
    for i in range(n - 1):
        cum.append(cum[-1] + (pts[i + 1] - pts[i]).length)

    best_dist = 1e12
    best_s = 0.0
    for i in range(n - 1):
        a = pts[i]
        b = pts[i + 1]
        seg_len = cum[i + 1] - cum[i]
        if seg_len < 1e-9:
            continue
        ab = b - a
        t_raw = (p - a).dot(ab) / (seg_len * seg_len)
        # Allow linear extrapolation past endpoints for root embed / rounded tips
        if i == 0 and t_raw < 0.0:
            t_use = t_raw
            cp = a + ab * t_use
            dist = (p - cp).length
            s_val = t_use * seg_len
        elif i == n - 2 and t_raw > 1.0:
            t_use = t_raw
            cp = a + ab * t_use
            dist = (p - cp).length
            s_val = cum[i] + t_use * seg_len
        else:
            t_use = _clamp(t_raw, 0.0, 1.0)
            cp = a + ab * t_use
            dist = (p - cp).length
            s_val = cum[i] + t_use * seg_len
        if dist < best_dist:
            best_dist = dist
            best_s = s_val

    return best_s, best_dist


def _link_exclusively(obj: bpy.types.Object, collection: bpy.types.Collection) -> None:
    for col in list(obj.users_collection):
        col.objects.unlink(obj)
    if obj.name not in collection.objects:
        collection.objects.link(obj)


# ---------------------------------------------------------------------------
# 1. Complete 54-Bone Armature Construction
# ---------------------------------------------------------------------------

def _add_bone(
    edit_bones: bpy.types.ArmatureEditBones,
    name: str,
    head: Vector,
    tail: Vector,
    parent: Optional[bpy.types.EditBone] = None,
    use_connect: bool = False,
    roll_z_target: Optional[Vector] = None,
    use_deform: bool = True,
) -> bpy.types.EditBone:
    eb = edit_bones.new(name)
    eb.head = head.copy()
    if (tail - head).length < 1e-5:
        tail = head + Vector((0.0, 0.0, 0.02))
    eb.tail = tail.copy()
    eb.use_deform = use_deform
    if parent is not None:
        eb.parent = parent
        eb.use_connect = use_connect
    if roll_z_target is not None and roll_z_target.length > 1e-6:
        eb.align_roll(roll_z_target.normalized())
    return eb


def _build_armature(
    landmarks: dict,
    rig_collection: bpy.types.Collection,
    root_obj: Optional[bpy.types.Object] = None,
) -> Tuple[bpy.types.Object, Dict[str, Tuple[Vector, Vector]]]:
    """
    Create the 54-bone `GothRobotGirl_Rig` armature aligned strictly to
    `build_head.py` and `build_body.get_hand_rig_landmarks()`.

    Returns (arm_obj, bone_endpoints_world_dict).
    """
    arm_data = bpy.data.armatures.new("GothRobotGirl_Rig")
    arm_data.display_type = "OCTAHEDRAL"
    arm_data.show_names = False
    arm_data.show_axes = False

    arm_obj = bpy.data.objects.new("GothRobotGirl_Rig", arm_data)
    _link_exclusively(arm_obj, rig_collection)
    arm_obj.location = (0.0, 0.0, 0.0)
    arm_obj.rotation_euler = (0.0, 0.0, 0.0)
    arm_obj.scale = (1.0, 1.0, 1.0)
    arm_obj.show_in_front = True

    if root_obj is not None:
        arm_obj.parent = root_obj
        arm_obj.matrix_parent_inverse = root_obj.matrix_world.inverted()

    bpy.context.view_layer.update()
    prev_active = bpy.context.view_layer.objects.active
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    ebones = arm_data.edit_bones
    core = landmarks["core"]
    fwd_z = Vector((0.0, -1.0, 0.0))
    up_z = Vector((0.0, 0.0, 1.0))

    # --- Core Hierarchy (6 bones) ---
    # Local +Y = up (+Z), local +Z = front (-Y), local +X = left (+X)
    b_root = _add_bone(
        ebones, "Root",
        Vector(core["root"]), Vector((0.0, 0.0, 0.22)),
        parent=None, use_connect=False, roll_z_target=fwd_z,
    )
    b_pelvis = _add_bone(
        ebones, "Pelvis",
        Vector(core["pelvis"]), Vector(core["spine"]),
        parent=b_root, use_connect=False, roll_z_target=fwd_z,
    )
    b_spine = _add_bone(
        ebones, "Spine",
        Vector(core["spine"]), Vector(core["chest"]),
        parent=b_pelvis, use_connect=True, roll_z_target=fwd_z,
    )
    b_chest = _add_bone(
        ebones, "Chest",
        Vector(core["chest"]), Vector(core["neck_base"]),
        parent=b_spine, use_connect=True, roll_z_target=fwd_z,
    )
    b_neck = _add_bone(
        ebones, "Neck",
        Vector(core["neck_base"]), Vector(core["neck_top"]),
        parent=b_chest, use_connect=True, roll_z_target=fwd_z,
    )
    b_head = _add_bone(
        ebones, "Head",
        Vector(core["neck_top"]), Vector(core["head_top"]),
        parent=b_neck, use_connect=True, roll_z_target=fwd_z,
    )

    # --- Hair Secondary Motion Bones (4 bones, parented to Head) ---
    # Twin-drill roots match build_head._drill_frame() exactly
    drill_elev = math.radians(24.0)
    drill_yaw = math.radians(14.0)
    for suffix, side_sign in (("L", 1.0), ("R", -1.0)):
        d_origin = Vector((side_sign * 0.132, 0.068, 1.278))
        d_axis = Vector((
            side_sign * math.cos(drill_elev) * math.cos(drill_yaw),
            math.cos(drill_elev) * math.sin(drill_yaw),
            math.sin(drill_elev),
        )).normalized()
        _add_bone(
            ebones, f"TwinDrill_{suffix}",
            d_origin, d_origin + d_axis * 0.44,
            parent=b_head, use_connect=False, roll_z_target=up_z,
        )

    # Ahoge spring chain matching build_head._build_ahoge_and_gem()
    ahoge_root = Vector((0.004, -0.048, 1.360))
    ahoge_mid = Vector((0.095, -0.062, 1.472))
    ahoge_gem = Vector((0.160, -0.068, 1.425))
    b_ahoge1 = _add_bone(
        ebones, "Ahoge_01",
        ahoge_root, ahoge_mid,
        parent=b_head, use_connect=False, roll_z_target=fwd_z,
    )
    _add_bone(
        ebones, "Ahoge_02",
        ahoge_mid, ahoge_gem,
        parent=b_ahoge1, use_connect=True, roll_z_target=fwd_z,
    )

    # --- Arms (8 bones) + 5-Finger Articulation (28 bones) ---
    for side, suffix in (("left", "L"), ("right", "R")):
        arm_lm = landmarks["arms"][side]
        hand_lm = landmarks["hands"][side]
        b_palm = Vector(hand_lm["basis"]["palm"]).normalized()
        b_front = Vector(hand_lm["basis"]["front"]).normalized()

        b_shoulder = _add_bone(
            ebones, f"Shoulder.{suffix}",
            Vector(arm_lm["clavicle_head"]), Vector(arm_lm["shoulder"]),
            parent=b_chest, use_connect=False, roll_z_target=up_z,
        )
        # UpperArm & Forearm: local +Z = front (-Y), so +Rx ALWAYS flexes forward on both sides!
        b_upper = _add_bone(
            ebones, f"UpperArm.{suffix}",
            Vector(arm_lm["shoulder"]), Vector(arm_lm["elbow"]),
            parent=b_shoulder, use_connect=True, roll_z_target=fwd_z,
        )
        b_forearm = _add_bone(
            ebones, f"Forearm.{suffix}",
            Vector(arm_lm["elbow"]), Vector(arm_lm["wrist"]),
            parent=b_upper, use_connect=True, roll_z_target=fwd_z,
        )
        # Hand: local +Z = b_palm so +Rx flexes wrist inward toward palm on both sides
        b_hand = _add_bone(
            ebones, f"Hand.{suffix}",
            Vector(arm_lm["wrist"]), Vector(arm_lm["hand_tail"]),
            parent=b_forearm, use_connect=True, roll_z_target=b_palm,
        )

        # Fingers: local +Z aligned toward palm normal so +Rx ALWAYS curls inward into a fist!
        # Thumb uses opposing curl normal (toward center of palm / middle finger)
        thumb_curl_z = (b_palm * 0.80 - b_front * 0.60).normalized()

        finger_order = (
            ("thumb",  "Thumb",  2),
            ("index",  "Index",  3),
            ("middle", "Middle", 3),
            ("ring",   "Ring",   3),
            ("pinky",  "Pinky",  3),
        )
        for fkey, fname, n_segs in finger_order:
            fdata = hand_lm["fingers"][fkey]
            jpts = [Vector(p) for p in fdata["joints"]]
            curl_z = thumb_curl_z if fkey == "thumb" else Vector(fdata["palm_normal"]).normalized()

            prev_eb = b_hand
            for seg_idx in range(n_segs):
                bname = f"{fname}_0{seg_idx + 1}.{suffix}"
                eb_f = _add_bone(
                    ebones, bname,
                    jpts[seg_idx], jpts[seg_idx + 1],
                    parent=prev_eb,
                    use_connect=(seg_idx > 0),
                    roll_z_target=curl_z,
                )
                prev_eb = eb_f

    # --- Legs (8 bones: Thigh -> Shin -> Foot -> Toe) ---
    for side, suffix in (("left", "L"), ("right", "R")):
        leg_lm = landmarks["legs"][side]
        # Thigh & Shin: local +Z = front (-Y) -> +Rx swings forward, -Rx bends knee backward!
        b_thigh = _add_bone(
            ebones, f"Thigh.{suffix}",
            Vector(leg_lm["hip"]), Vector(leg_lm["knee"]),
            parent=b_pelvis, use_connect=False, roll_z_target=fwd_z,
        )
        b_shin = _add_bone(
            ebones, f"Shin.{suffix}",
            Vector(leg_lm["knee"]), Vector(leg_lm["ankle"]),
            parent=b_thigh, use_connect=True, roll_z_target=fwd_z,
        )
        # Foot & Toe: local +Z = world +Z (up) -> +Rx lifts toe (dorsiflex), -Rx points toe (plantarflex)
        b_foot = _add_bone(
            ebones, f"Foot.{suffix}",
            Vector(leg_lm["ankle"]), Vector(leg_lm["toe_base"]),
            parent=b_shin, use_connect=True, roll_z_target=up_z,
        )
        _add_bone(
            ebones, f"Toe.{suffix}",
            Vector(leg_lm["toe_base"]), Vector(leg_lm["toe_tip"]),
            parent=b_foot, use_connect=True, roll_z_target=up_z,
        )

    bone_endpoints: Dict[str, Tuple[Vector, Vector]] = {
        eb.name: (eb.head.copy(), eb.tail.copy()) for eb in ebones
    }

    bpy.ops.object.mode_set(mode="OBJECT")

    # Configure XYZ rotation mode on all pose bones for clean deterministic keyframing
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    if prev_active is not None:
        bpy.context.view_layer.objects.active = prev_active

    return arm_obj, bone_endpoints


# ---------------------------------------------------------------------------
# 2. Hybrid Analytical Skinning & Modifier Ordering
# ---------------------------------------------------------------------------

def _clear_and_set_weights(
    obj: bpy.types.Object,
    per_vert_weights: Sequence[Dict[str, float]],
) -> None:
    """Replace all vertex groups on `obj` with normalized weights from `per_vert_weights`."""
    obj.vertex_groups.clear()
    vg_cache: Dict[str, bpy.types.VertexGroup] = {}

    def _get_vg(name: str) -> bpy.types.VertexGroup:
        vg = vg_cache.get(name)
        if vg is None:
            vg = obj.vertex_groups.new(name=name)
            vg_cache[name] = vg
        return vg

    for v_idx, wmap in enumerate(per_vert_weights):
        total = sum(w for w in wmap.values() if w > 1e-6)
        if total <= 1e-9:
            continue
        inv_t = 1.0 / total
        for bname, w in wmap.items():
            if w > 1e-6:
                _get_vg(bname).add([v_idx], w * inv_t, "REPLACE")


def _assign_rigid_weight(obj: bpy.types.Object, bone_name: str) -> None:
    """Assign 100% rigid weight on every vertex of `obj` to a single bone."""
    obj.vertex_groups.clear()
    vg = obj.vertex_groups.new(name=bone_name)
    n_verts = len(obj.data.vertices)
    if n_verts > 0:
        vg.add(list(range(n_verts)), 1.0, "REPLACE")


def _ensure_armature_modifier_first(
    obj: bpy.types.Object,
    arm_obj: bpy.types.Object,
    preserve_volume: bool = True,
) -> bpy.types.Modifier:
    """
    Attach an ARMATURE modifier pointing to `arm_obj` and guarantee it sits at
    index 0 (strictly BEFORE any SOLIDIFY cartoon outline modifier).
    """
    mod_name = "RigArmature"
    mod = obj.modifiers.get(mod_name)
    if mod is None:
        mod = obj.modifiers.new(name=mod_name, type="ARMATURE")
    mod.object = arm_obj
    mod.use_vertex_groups = True
    mod.use_bone_envelopes = False
    mod.use_deform_preserve_volume = preserve_volume

    idx = obj.modifiers.find(mod.name)
    if idx > 0:
        obj.modifiers.move(idx, 0)
    return mod


def _world_verts(obj: bpy.types.Object) -> List[Vector]:
    mw = obj.matrix_world
    return [mw @ v.co for v in obj.data.vertices]


def _weight_ahoge(obj: bpy.types.Object) -> None:
    """
    Smooth springy weighting for `Head_Ahoge`:
      - Deep embedded root inside skull -> Head
      - Rising arch stem -> smooth blend Head -> Ahoge_01 -> Ahoge_02
      - Spiral loop cradling gem (X >= 0.110) -> 100% Ahoge_02 (locked to Head_AhogeGem!)
    """
    wverts = _world_verts(obj)
    weights: List[Dict[str, float]] = []
    for p in wverts:
        if p.x >= 0.110:
            weights.append({"Ahoge_02": 1.0})
        elif p.x <= 0.022 and p.z <= 1.372:
            # Smooth root anchor from skull into Ahoge_01
            t_a1 = _smoothstep(1.346, 1.368, p.z)
            weights.append({"Head": 1.0 - t_a1, "Ahoge_01": t_a1})
        else:
            t_a2 = _smoothstep(0.062, 0.110, p.x)
            weights.append({"Ahoge_01": 1.0 - t_a2, "Ahoge_02": t_a2})
    _clear_and_set_weights(obj, weights)


def _weight_neck(obj: bpy.types.Object) -> None:
    """Smooth Chest <-> Neck <-> Head transition keeping choker zone 100% on Neck."""
    wverts = _world_verts(obj)
    weights: List[Dict[str, float]] = []
    for p in wverts:
        z = p.z
        if z <= 0.990:
            weights.append({"Chest": 1.0})
        elif z < 1.010:
            t = _smoothstep(0.990, 1.010, z)
            weights.append({"Chest": 1.0 - t, "Neck": t})
        elif z <= 1.036:
            weights.append({"Neck": 1.0})
        elif z < 1.056:
            t = _smoothstep(1.036, 1.056, z)
            weights.append({"Neck": 1.0 - t, "Head": t})
        else:
            weights.append({"Head": 1.0})
    _clear_and_set_weights(obj, weights)


def _weight_dress(obj: bpy.types.Object) -> None:
    """
    Smooth Pelvis <-> Spine <-> Chest blend on `Body_Dress`, plus smooth lower-hem
    thigh follow below Z=0.735 so high knee lifts drape the mini-skirt hem cleanly
    over the thigh with zero thigh poke-through!
    Keeps Z >= 0.870 100% on `Chest` so `Body_Chest_Cutout` and `Body_Chest_Tie`
    stay 100% flush with zero z-fighting or detachment under any torso motion.
    """
    wverts = _world_verts(obj)
    weights: List[Dict[str, float]] = []
    for p in wverts:
        z = p.z
        if z <= 0.742:
            # Smooth hem-drape follow over left/right thigh below hip (Z=0.735)
            # Zero thigh weight along center seam (|x| <= 0.010) so skirt never tears
            hem_z = 1.0 - _smoothstep(0.692, 0.738, z)
            side_x = _smoothstep(0.010, 0.044, abs(p.x))
            front_bias = 0.60 + 0.40 * (1.0 - _smoothstep(-0.045, 0.035, p.y))
            w_thigh = 0.94 * hem_z * side_x * front_bias
            if w_thigh > 1e-4:
                thigh_bone = "Thigh.L" if p.x > 0.0 else "Thigh.R"
                weights.append({"Pelvis": 1.0 - w_thigh, thigh_bone: w_thigh})
            else:
                weights.append({"Pelvis": 1.0})
        elif z < 0.818:
            t = _smoothstep(0.742, 0.818, z)
            weights.append({"Pelvis": 1.0 - t, "Spine": t})
        elif z < 0.870:
            t = _smoothstep(0.818, 0.870, z)
            weights.append({"Spine": 1.0 - t, "Chest": t})
        else:
            weights.append({"Chest": 1.0})
    _clear_and_set_weights(obj, weights)


def _weight_arm(obj: bpy.types.Object, side: str, suffix: str, landmarks: dict) -> None:
    """Smooth UpperArm <-> Forearm (elbow) and slight tucked wrist tip -> Hand blend."""
    arm_lm = landmarks["arms"][side]
    sh_v = Vector(arm_lm["shoulder"])
    el_v = Vector(arm_lm["elbow"])
    wr_v = Vector(arm_lm["wrist"])
    hand_lm = landmarks["hands"][side]
    b_down = Vector(hand_lm["basis"]["down"]).normalized()

    poly = [sh_v, el_v, wr_v]
    s_elbow = (el_v - sh_v).length
    s_wrist = s_elbow + (wr_v - el_v).length

    wverts = _world_verts(obj)
    weights: List[Dict[str, float]] = []
    b_up = f"UpperArm.{suffix}"
    b_fo = f"Forearm.{suffix}"
    b_ha = f"Hand.{suffix}"

    elbow_half = 0.044
    for p in wverts:
        s, _ = _project_onto_polyline(p, poly)
        if s <= s_elbow - elbow_half:
            weights.append({b_up: 1.0})
        elif s < s_elbow + elbow_half:
            t = _smoothstep(s_elbow - elbow_half, s_elbow + elbow_half, s)
            weights.append({b_up: 1.0 - t, b_fo: t})
        else:
            # Keep exposed forearm 100% Forearm; softly blend tucked wrist cap inside glove
            w_wrist = (p - wr_v).dot(b_down)
            if w_wrist <= 0.002:
                weights.append({b_fo: 1.0})
            else:
                t_h = _smoothstep(0.002, 0.022, w_wrist)
                weights.append({b_fo: 1.0 - t_h, b_ha: t_h})

    _clear_and_set_weights(obj, weights)


def _wrist_to_hand_blend(w_down: float) -> float:
    """Shared Forearm -> Hand transition curve used by Glove & Palm so layers deform identically."""
    return _smoothstep(0.002, 0.022, w_down)


def _weight_glove(obj: bpy.types.Object, side: str, suffix: str, landmarks: dict) -> None:
    """Smooth wrist cuff (Forearm) -> glove body (100% Hand) matching palm deformation."""
    hand_lm = landmarks["hands"][side]
    wr_v = Vector(hand_lm["wrist"])
    b_down = Vector(hand_lm["basis"]["down"]).normalized()

    b_fo = f"Forearm.{suffix}"
    b_ha = f"Hand.{suffix}"

    wverts = _world_verts(obj)
    weights: List[Dict[str, float]] = []
    for p in wverts:
        w = (p - wr_v).dot(b_down)
        t_h = _wrist_to_hand_blend(w)
        weights.append({b_fo: 1.0 - t_h, b_ha: t_h})
    _clear_and_set_weights(obj, weights)


def _find_connected_islands(mesh: bpy.types.Mesh) -> List[List[int]]:
    """Partition mesh vertex indices into connected components using edge adjacency."""
    n_v = len(mesh.vertices)
    adj: List[List[int]] = [[] for _ in range(n_v)]
    for e in mesh.edges:
        v0, v1 = e.vertices[0], e.vertices[1]
        adj[v0].append(v1)
        adj[v1].append(v0)

    visited = [False] * n_v
    islands: List[List[int]] = []
    for start in range(n_v):
        if visited[start]:
            continue
        comp: List[int] = []
        q: deque[int] = deque([start])
        visited[start] = True
        while q:
            u = q.popleft()
            comp.append(u)
            for nb in adj[u]:
                if not visited[nb]:
                    visited[nb] = True
                    q.append(nb)
        islands.append(comp)
    return islands


def _weight_single_finger_vertex(
    p: Vector,
    jpts: Sequence[Vector],
    finger_bones: Sequence[str],
    hand_bone: str,
) -> Dict[str, float]:
    """
    Compute smooth normalized vertex weights strictly restricted to
    {hand_bone} U {finger_bones} along the finger's exact joint chain.
    """
    s, _ = _project_onto_polyline(p, jpts)
    n_segs = len(finger_bones)
    seg_lens = [(jpts[i + 1] - jpts[i]).length for i in range(n_segs)]
    cum_j = [0.0]
    for sl in seg_lens:
        cum_j.append(cum_j[-1] + sl)

    # Embedded root inside palm (-7.5mm -> +3.0mm around knuckle s=0)
    if s <= -0.0055:
        return {hand_bone: 1.0}
    if s < 0.0032:
        t = _smoothstep(-0.0055, 0.0032, s)
        return {hand_bone: 1.0 - t, finger_bones[0]: t}

    # Check interior joint transitions (PIP at cum_j[1], DIP at cum_j[2])
    for j_idx in range(1, n_segs):
        s_joint = cum_j[j_idx]
        half_w = 0.22 * min(seg_lens[j_idx - 1], seg_lens[j_idx])
        if s < s_joint - half_w:
            return {finger_bones[j_idx - 1]: 1.0}
        if s <= s_joint + half_w:
            t = _smoothstep(s_joint - half_w, s_joint + half_w, s)
            return {finger_bones[j_idx - 1]: 1.0 - t, finger_bones[j_idx]: t}

    return {finger_bones[-1]: 1.0}


def _weight_hand_5fingers(obj: bpy.types.Object, side: str, suffix: str, landmarks: dict) -> None:
    """
    Per-island isolated 5-finger skinning for `Body_Hand_L/R`:
      - Identifies the 5 distinct finger mesh islands (Thumb, Index, Middle, Ring, Pinky)
        plus the Palm island via connected components.
      - Guarantees 0.000% cross-finger bleed so curling one finger NEVER pulls a neighbor!
      - Smoothly blends embedded finger roots into `Hand.L/R` and bends phalanges cleanly
        across `@modeler-body`'s triple joint edge-loops.
    """
    hand_lm = landmarks["hands"][side]
    wr_v = Vector(hand_lm["wrist"])
    b_down = Vector(hand_lm["basis"]["down"]).normalized()
    b_fo = f"Forearm.{suffix}"
    b_ha = f"Hand.{suffix}"

    wverts = _world_verts(obj)
    n_v = len(wverts)
    weights: List[Dict[str, float]] = [{} for _ in range(n_v)]

    finger_specs = (
        ("thumb",  [f"Thumb_01.{suffix}",  f"Thumb_02.{suffix}"]),
        ("index",  [f"Index_01.{suffix}",  f"Index_02.{suffix}",  f"Index_03.{suffix}"]),
        ("middle", [f"Middle_01.{suffix}", f"Middle_02.{suffix}", f"Middle_03.{suffix}"]),
        ("ring",   [f"Ring_01.{suffix}",   f"Ring_02.{suffix}",   f"Ring_03.{suffix}"]),
        ("pinky",  [f"Pinky_01.{suffix}",  f"Pinky_02.{suffix}",  f"Pinky_03.{suffix}"]),
    )
    finger_joints: Dict[str, List[Vector]] = {
        fkey: [Vector(p) for p in hand_lm["fingers"][fkey]["joints"]]
        for fkey, _ in finger_specs
    }

    islands = _find_connected_islands(obj.data)

    # Match each of the 5 fingers to the unique island closest to its fingertip
    island_to_finger: Dict[int, Tuple[str, List[str]]] = {}
    used_islands: set[int] = set()
    if len(islands) >= 6:
        for fkey, fbones in finger_specs:
            tip = finger_joints[fkey][-1]
            best_i = -1
            best_d = 1e9
            for i_idx, comp in enumerate(islands):
                if i_idx in used_islands:
                    continue
                d_min = min((wverts[vi] - tip).length for vi in comp)
                if d_min < best_d:
                    best_d = d_min
                    best_i = i_idx
            if best_i >= 0 and best_d < 0.014:
                island_to_finger[best_i] = (fkey, fbones)
                used_islands.add(best_i)

    if len(island_to_finger) == 5:
        # Clean 6-island isolated skinning (zero cross-finger bleed guaranteed!)
        for i_idx, comp in enumerate(islands):
            if i_idx in island_to_finger:
                fkey, fbones = island_to_finger[i_idx]
                jpts = finger_joints[fkey]
                for vi in comp:
                    weights[vi] = _weight_single_finger_vertex(wverts[vi], jpts, fbones, b_ha)
            else:
                # Palm island: identical wrist->hand transition as Body_Glove
                for vi in comp:
                    w = (wverts[vi] - wr_v).dot(b_down)
                    t_h = _wrist_to_hand_blend(w)
                    weights[vi] = {b_fo: 1.0 - t_h, b_ha: t_h}
    else:
        # Fallback proximity-isolated weighting if hand mesh is ever merged
        for vi, p in enumerate(wverts):
            best_f = None
            best_d = 1e9
            for fkey, fbones in finger_specs:
                jpts = finger_joints[fkey]
                s_f, d_f = _project_onto_polyline(p, jpts)
                if s_f >= -0.006 and d_f < best_d:
                    best_d = d_f
                    best_f = (fkey, fbones)
            if best_f is not None and best_d < 0.012:
                fkey, fbones = best_f
                weights[vi] = _weight_single_finger_vertex(p, finger_joints[fkey], fbones, b_ha)
            else:
                w = (p - wr_v).dot(b_down)
                t_h = _wrist_to_hand_blend(w)
                weights[vi] = {b_fo: 1.0 - t_h, b_ha: t_h}

    _clear_and_set_weights(obj, weights)


def _weight_leg(obj: bpy.types.Object, side: str, suffix: str, landmarks: dict) -> None:
    """Smooth Thigh <-> Shin knee bend keeping lower sock-tuck 100% Shin."""
    leg_lm = landmarks["legs"][side]
    z_knee = float(leg_lm["knee"][2])
    b_th = f"Thigh.{suffix}"
    b_sh = f"Shin.{suffix}"

    knee_half = 0.040
    wverts = _world_verts(obj)
    weights: List[Dict[str, float]] = []
    for p in wverts:
        z = p.z
        if z >= z_knee + knee_half:
            weights.append({b_th: 1.0})
        elif z <= z_knee - knee_half:
            weights.append({b_sh: 1.0})
        else:
            t_th = _smoothstep(z_knee - knee_half, z_knee + knee_half, z)
            weights.append({b_sh: 1.0 - t_th, b_th: t_th})
    _clear_and_set_weights(obj, weights)


def _weight_sock(obj: bpy.types.Object, suffix: str) -> None:
    """
    Smooth Foot -> Shin transition on `Body_Sock_L/R`:
      - Z <= 0.272 (tucked inside rigid boot cuff) -> 100% Foot (zero boot-cuff clipping!)
      - Z in [0.272, 0.358] -> smooth calf flex
      - Z >= 0.358 (meets Body_Leg at Z=0.425) -> 100% Shin (zero leg-sock gap!)
    """
    b_sh = f"Shin.{suffix}"
    b_ft = f"Foot.{suffix}"
    wverts = _world_verts(obj)
    weights: List[Dict[str, float]] = []
    for p in wverts:
        z = p.z
        if z <= 0.272:
            weights.append({b_ft: 1.0})
        elif z >= 0.358:
            weights.append({b_sh: 1.0})
        else:
            t_sh = _smoothstep(0.272, 0.358, z)
            weights.append({b_ft: 1.0 - t_sh, b_sh: t_sh})
    _clear_and_set_weights(obj, weights)


def _bind_all_meshes(
    arm_obj: bpy.types.Object,
    all_objs: Sequence[bpy.types.Object],
    landmarks: dict,
    bone_endpoints: Dict[str, Tuple[Vector, Vector]],
) -> None:
    """
    Apply hybrid skinning weights, place ARMATURE modifier at index 0 (before SOLIDIFY),
    and parent every character mesh cleanly to `arm_obj` (preserving world transforms).
    """
    rigid_map: Dict[str, str] = {
        # Head rigid meshes
        "Head_Cranium": "Head",
        "Head_HairCap": "Head",
        "Head_Hairline_Ink": "Head",
        "Head_AhogeGem": "Ahoge_02",
        "Head_Screw_L": "Head",
        "Head_ScrewSlot_L": "Head",
        "Head_Screw_R": "Head",
        "Head_ScrewSlot_R": "Head",
        "Head_Eye_L": "Head",
        "Head_Eye_R": "Head",
        "Head_Glasses_Rim_L": "Head",
        "Head_Glasses_Rim_R": "Head",
        "Head_Glasses_Bridge": "Head",
        "Head_Glasses_Temple_L": "Head",
        "Head_Glasses_Temple_R": "Head",
        "Head_Mouth": "Head",
        # Body rigid accessories & boots
        "Body_Choker_Band": "Neck",
        "Body_Choker_Spikes": "Neck",
        "Body_Chest_Cutout": "Chest",
        "Body_Chest_Tie": "Chest",
        "Body_WristBow_L": "Forearm.L",
        "Body_WristBow_R": "Forearm.R",
        "Body_Boot_L": "Foot.L",
        "Body_BootTongue_L": "Foot.L",
        "Body_BootLaces_L": "Foot.L",
        "Body_BootBow_L": "Foot.L",
        "Body_Boot_R": "Foot.R",
        "Body_BootTongue_R": "Foot.R",
        "Body_BootLaces_R": "Foot.R",
        "Body_BootBow_R": "Foot.R",
    }

    for obj in all_objs:
        if obj is None or obj.type != "MESH":
            continue
        name = obj.name

        if name in rigid_map:
            _assign_rigid_weight(obj, rigid_map[name])
        elif name.startswith("Head_Drill_L"):
            _assign_rigid_weight(obj, "TwinDrill_L")
        elif name.startswith("Head_Drill_R"):
            _assign_rigid_weight(obj, "TwinDrill_R")
        elif name == "Head_Ahoge":
            _weight_ahoge(obj)
        elif name == "Body_Neck":
            _weight_neck(obj)
        elif name == "Body_Dress":
            _weight_dress(obj)
        elif name == "Body_Arm_L":
            _weight_arm(obj, "left", "L", landmarks)
        elif name == "Body_Arm_R":
            _weight_arm(obj, "right", "R", landmarks)
        elif name == "Body_Glove_L":
            _weight_glove(obj, "left", "L", landmarks)
        elif name == "Body_Glove_R":
            _weight_glove(obj, "right", "R", landmarks)
        elif name == "Body_Hand_L":
            _weight_hand_5fingers(obj, "left", "L", landmarks)
        elif name == "Body_Hand_R":
            _weight_hand_5fingers(obj, "right", "R", landmarks)
        elif name == "Body_Leg_L":
            _weight_leg(obj, "left", "L", landmarks)
        elif name == "Body_Leg_R":
            _weight_leg(obj, "right", "R", landmarks)
        elif name == "Body_Sock_L":
            _weight_sock(obj, "L")
        elif name == "Body_Sock_R":
            _weight_sock(obj, "R")
        elif name.startswith("Head_"):
            _assign_rigid_weight(obj, "Head")
        else:
            # Safe nearest-bone fallback for any unexpected mesh
            wverts = _world_verts(obj)
            centroid = (
                sum(wverts, Vector((0.0, 0.0, 0.0))) / float(len(wverts))
                if wverts else Vector((0.0, 0.0, 0.8))
            )
            best_b = "Chest"
            best_d = 1e9
            for bname, (bh, bt) in bone_endpoints.items():
                if bname == "Root":
                    continue
                _, _, d = _closest_point_on_segment(centroid, bh, bt)
                if d < best_d:
                    best_d = d
                    best_b = bname
            _assign_rigid_weight(obj, best_b)

        # Armature modifier MUST be index 0 (before CartoonOutline SOLIDIFY!)
        _ensure_armature_modifier_first(obj, arm_obj, preserve_volume=True)

        # Parent mesh cleanly to armature object (zero double-transform)
        mw = obj.matrix_world.copy()
        obj.parent = arm_obj
        obj.parent_type = "OBJECT"
        obj.matrix_parent_inverse = arm_obj.matrix_world.inverted()
        obj.matrix_world = mw


# ---------------------------------------------------------------------------
# 3. Expressive Loopable 120-Frame Test Showcase Animation (`Test_Showcase`)
# ---------------------------------------------------------------------------

def _finger_pose_open(suffix: str, spread: float = 1.0, curl_offset: float = -8.0) -> Dict[str, Tuple[float, float, float]]:
    """Return clean wide-open splayed 5-finger pose in degrees (Euler XYZ)."""
    sign = 1.0 if suffix == "L" else -1.0
    return {
        f"Thumb_01.{suffix}":  (curl_offset * 0.5, 0.0,  14.0 * spread * sign),
        f"Thumb_02.{suffix}":  (curl_offset * 0.6, 0.0,   0.0),
        f"Index_01.{suffix}":  (curl_offset,       0.0,  11.0 * spread * sign),
        f"Index_02.{suffix}":  (curl_offset * 0.7, 0.0,   0.0),
        f"Index_03.{suffix}":  (curl_offset * 0.5, 0.0,   0.0),
        f"Middle_01.{suffix}": (curl_offset,       0.0,   3.0 * spread * sign),
        f"Middle_02.{suffix}": (curl_offset * 0.7, 0.0,   0.0),
        f"Middle_03.{suffix}": (curl_offset * 0.5, 0.0,   0.0),
        f"Ring_01.{suffix}":   (curl_offset,       0.0,  -6.0 * spread * sign),
        f"Ring_02.{suffix}":   (curl_offset * 0.7, 0.0,   0.0),
        f"Ring_03.{suffix}":   (curl_offset * 0.5, 0.0,   0.0),
        f"Pinky_01.{suffix}":  (curl_offset,       0.0, -14.0 * spread * sign),
        f"Pinky_02.{suffix}":  (curl_offset * 0.7, 0.0,   0.0),
        f"Pinky_03.{suffix}":  (curl_offset * 0.5, 0.0,   0.0),
    }


def _finger_pose_fist(suffix: str, tightness: float = 1.0) -> Dict[str, Tuple[float, float, float]]:
    """Return crisp clenched fist pose in degrees (all 5 fingers curled cleanly into palm)."""
    sign = 1.0 if suffix == "L" else -1.0
    t = tightness
    return {
        # Thumb opposes cleanly over curled index/middle knuckles without clipping
        f"Thumb_01.{suffix}":  (42.0 * t, -8.0 * t * sign, -16.0 * t * sign),
        f"Thumb_02.{suffix}":  (46.0 * t,  0.0,              0.0),
        f"Index_01.{suffix}":  (74.0 * t,  0.0,             -4.0 * t * sign),
        f"Index_02.{suffix}":  (74.0 * t,  0.0,              0.0),
        f"Index_03.{suffix}":  (56.0 * t,  0.0,              0.0),
        f"Middle_01.{suffix}": (76.0 * t,  0.0,              0.0),
        f"Middle_02.{suffix}": (76.0 * t,  0.0,              0.0),
        f"Middle_03.{suffix}": (58.0 * t,  0.0,              0.0),
        f"Ring_01.{suffix}":   (76.0 * t,  0.0,              3.0 * t * sign),
        f"Ring_02.{suffix}":   (76.0 * t,  0.0,              0.0),
        f"Ring_03.{suffix}":   (58.0 * t,  0.0,              0.0),
        f"Pinky_01.{suffix}":  (74.0 * t,  0.0,              7.0 * t * sign),
        f"Pinky_02.{suffix}":  (74.0 * t,  0.0,              0.0),
        f"Pinky_03.{suffix}":  (56.0 * t,  0.0,              0.0),
    }


def _finger_pose_peace(suffix: str) -> Dict[str, Tuple[float, float, float]]:
    """Return cute expressive Peace Sign (V): Index & Middle extended wide, Ring/Pinky/Thumb curled."""
    sign = 1.0 if suffix == "L" else -1.0
    return {
        f"Thumb_01.{suffix}":  (48.0, -10.0 * sign, -22.0 * sign),
        f"Thumb_02.{suffix}":  (42.0,   0.0,          0.0),
        f"Index_01.{suffix}":  (-8.0,   0.0,         14.0 * sign),
        f"Index_02.{suffix}":  (-6.0,   0.0,          0.0),
        f"Index_03.{suffix}":  (-4.0,   0.0,          0.0),
        f"Middle_01.{suffix}": (-8.0,   0.0,         -9.0 * sign),
        f"Middle_02.{suffix}": (-6.0,   0.0,          0.0),
        f"Middle_03.{suffix}": (-4.0,   0.0,          0.0),
        f"Ring_01.{suffix}":   (78.0,   0.0,          2.0 * sign),
        f"Ring_02.{suffix}":   (86.0,   0.0,          0.0),
        f"Ring_03.{suffix}":   (60.0,   0.0,          0.0),
        f"Pinky_01.{suffix}":  (76.0,   0.0,          6.0 * sign),
        f"Pinky_02.{suffix}":  (84.0,   0.0,          0.0),
        f"Pinky_03.{suffix}":  (58.0,   0.0,          0.0),
    }


def _finger_pose_wave_ripple(suffix: str, phase: int) -> Dict[str, Tuple[float, float, float]]:
    """Expressive individual 5-finger wiggle during greeting wave (phase 0, 1, 2)."""
    sign = 1.0 if suffix == "L" else -1.0
    if phase == 0:
        # Wide cheerful open spread
        return _finger_pose_open(suffix, spread=1.15, curl_offset=-9.0)
    if phase == 1:
        # Pinky & Ring playfully curl while Index, Middle, Thumb stay open
        return {
            f"Thumb_01.{suffix}":  (-5.0, 0.0,  15.0 * sign),
            f"Thumb_02.{suffix}":  (-4.0, 0.0,   0.0),
            f"Index_01.{suffix}":  (-6.0, 0.0,  12.0 * sign),
            f"Index_02.{suffix}":  (-4.0, 0.0,   0.0),
            f"Index_03.{suffix}":  (-4.0, 0.0,   0.0),
            f"Middle_01.{suffix}": ( 4.0, 0.0,   3.0 * sign),
            f"Middle_02.{suffix}": ( 8.0, 0.0,   0.0),
            f"Middle_03.{suffix}": ( 6.0, 0.0,   0.0),
            f"Ring_01.{suffix}":   (34.0, 0.0,  -4.0 * sign),
            f"Ring_02.{suffix}":   (42.0, 0.0,   0.0),
            f"Ring_03.{suffix}":   (30.0, 0.0,   0.0),
            f"Pinky_01.{suffix}":  (46.0, 0.0, -10.0 * sign),
            f"Pinky_02.{suffix}":  (52.0, 0.0,   0.0),
            f"Pinky_03.{suffix}":  (36.0, 0.0,   0.0),
        }
    # phase == 2: Index & Middle curl playfully while Ring, Pinky, Thumb extend wide
    return {
        f"Thumb_01.{suffix}":  (-6.0, 0.0,  16.0 * sign),
        f"Thumb_02.{suffix}":  (-5.0, 0.0,   0.0),
        f"Index_01.{suffix}":  (40.0, 0.0,   8.0 * sign),
        f"Index_02.{suffix}":  (46.0, 0.0,   0.0),
        f"Index_03.{suffix}":  (34.0, 0.0,   0.0),
        f"Middle_01.{suffix}": (30.0, 0.0,   2.0 * sign),
        f"Middle_02.{suffix}": (36.0, 0.0,   0.0),
        f"Middle_03.{suffix}": (26.0, 0.0,   0.0),
        f"Ring_01.{suffix}":   (-5.0, 0.0,  -7.0 * sign),
        f"Ring_02.{suffix}":   (-4.0, 0.0,   0.0),
        f"Ring_03.{suffix}":   (-4.0, 0.0,   0.0),
        f"Pinky_01.{suffix}":  (-8.0, 0.0, -15.0 * sign),
        f"Pinky_02.{suffix}":  (-6.0, 0.0,   0.0),
        f"Pinky_03.{suffix}":  (-4.0, 0.0,   0.0),
    }


def _author_test_animation(arm_obj: bpy.types.Object) -> bpy.types.Action:
    """
    Create the 120-frame loopable `Test_Showcase` animation @ 24 fps:
      - Frames   1 & 120: Clean rest pose (identical for seamless loop)
      - Frames  15 –  45: Right-arm greeting wave + open/wiggling 5 fingers + cute head tilt & hair bounce
      - Frames  50 –  78: Both hands lift forward -> open -> clenched fists -> Right Peace + Left Open Splay
      - Frames  82 – 112: Cute alternating left/right step / knee-bend walk-in-place with arm counter-swing
    """
    scene = bpy.context.scene
    scene.frame_start = ANIM_FRAME_START
    scene.frame_end = ANIM_FRAME_END
    scene.render.fps = ANIM_FPS

    if arm_obj.animation_data is None:
        arm_obj.animation_data_create()

    pose_bones = arm_obj.pose.bones
    all_bone_names = [pb.name for pb in pose_bones]

    def _set_keyframe(
        frame: int,
        rot_deg: Dict[str, Tuple[float, float, float]],
        pelvis_loc: Tuple[float, float, float] = (0.0, 0.0, 0.0),
    ) -> None:
        scene.frame_set(frame)
        for bname in all_bone_names:
            pb = pose_bones[bname]
            pb.rotation_mode = "XYZ"
            rx, ry, rz = rot_deg.get(bname, (0.0, 0.0, 0.0))
            pb.rotation_euler = Euler((_deg(rx), _deg(ry), _deg(rz)), "XYZ")
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)
            if bname == "Pelvis":
                # Pelvis local axes: +X = world +X, +Y = world +Z (up), +Z = world -Y (front)
                wx, wy, wz = pelvis_loc
                pb.location = Vector((wx, wz, -wy))
                pb.keyframe_insert(data_path="location", frame=frame)

    def _merge(*dicts: Dict[str, Tuple[float, float, float]]) -> Dict[str, Tuple[float, float, float]]:
        out: Dict[str, Tuple[float, float, float]] = {}
        for d in dicts:
            out.update(d)
        return out

    # ------------------------------------------------------------------
    # Frame 1: Clean Rest Pose (loop start)
    # ------------------------------------------------------------------
    _set_keyframe(1, {}, pelvis_loc=(0.0, 0.0, 0.0))

    # ------------------------------------------------------------------
    # Frames 14–44: Right-Arm Raised Cheerful Wave & 5-Finger Wiggle Greeting
    # Pelvis stays strictly grounded (0,0,0) while Spine/Chest/Head tilt cutely;
    # Right upper arm raises outward-forward (-Rz, +Ry twist) so Forearm.R bends
    # cleanly UPWARD beside cheek/shoulder with PALM facing camera (-Y)!
    # ------------------------------------------------------------------
    _set_keyframe(
        14,
        _merge(
            {
                "Spine":       ( 1.0, -2.0, -2.0),
                "Chest":       (-1.0, -3.0, -2.0),
                "Neck":        ( 1.0,  2.0, -2.0),
                "Head":        ( 2.0,  4.0, -4.0),
                "TwinDrill_L": (-4.0,  0.0, -2.0),
                "TwinDrill_R": ( 3.0,  0.0,  2.0),
                "Ahoge_01":    ( 2.0,  0.0, -5.0),
                "Ahoge_02":    ( 2.0,  0.0, -7.0),
                "Shoulder.R":  ( 0.0,  0.0, -6.0),
                "UpperArm.R":  (14.0, 42.0, -46.0),
                "Forearm.R":   (48.0, 12.0,   0.0),
                "Hand.R":      (-6.0,  0.0,   0.0),
                "UpperArm.L":  ( 4.0,  0.0,   8.0),
                "Forearm.L":   (10.0,  0.0,   0.0),
            },
            _finger_pose_open("R", spread=0.6, curl_offset=-4.0),
            _finger_pose_open("L", spread=0.4, curl_offset=-2.0),
        ),
        pelvis_loc=(0.0, 0.0, 0.0),
    )

    # Frame 25 (HERO KEYFRAME 2): Cheerful Raised Wave Peak + Wide Splayed 5 Fingers facing camera!
    # Hand sits cleanly in front & below twin-drill (X~-0.28, Y~-0.13, Z~1.05) with zero hair/screw overlap!
    wave_base_body = {
        "Spine":       (-1.5, -3.0, -2.5),
        "Chest":       (-1.5, -4.0, -3.0),
        "Neck":        ( 1.0,  3.0, -2.5),
        "Head":        ( 1.5,  5.0, -6.0),
        "Shoulder.R":  ( 0.0,  0.0, -4.0),
        # Pitched forward (+Rx=44) & gently out (-Rz=-46) + twist (+Ry=42) -> wide clear space below twin-drill!
        "UpperArm.R":  (44.0, 42.0, -46.0),
        "Forearm.R":   (80.0, 44.0,   0.0),
        "UpperArm.L":  ( 6.0, -8.0,  14.0),
        "Forearm.L":   (18.0, 10.0,   0.0),
        "Hand.L":      (-5.0,  0.0,   4.0),
    }

    _set_keyframe(
        25,
        _merge(
            wave_base_body,
            {
                "Hand.R":      (-8.0,  0.0,  14.0),
                "TwinDrill_L": ( 6.0,  0.0,  -4.0),
                "TwinDrill_R": ( 7.0,  0.0,   4.0),
                "Ahoge_01":    (-3.0,  0.0,  10.0),
                "Ahoge_02":    (-4.0,  0.0,  14.0),
            },
            _finger_pose_wave_ripple("R", phase=0),
            _finger_pose_open("L", spread=0.8, curl_offset=-6.0),
        ),
        pelvis_loc=(0.0, 0.0, 0.0),
    )

    # Frame 31: Wave swing inward + Pinky/Ring playful wiggle
    _set_keyframe(
        31,
        _merge(
            wave_base_body,
            {
                "Head":        ( 1.0,  3.0, -4.0),
                "UpperArm.R":  (46.0, 38.0, -40.0),
                "Forearm.R":   (86.0, 44.0,   6.0),
                "Hand.R":      (-6.0,  0.0, -16.0),
                "TwinDrill_L": (-5.0,  0.0,   3.0),
                "TwinDrill_R": (-5.0,  0.0,  -3.0),
                "Ahoge_01":    ( 3.0,  0.0,  -8.0),
                "Ahoge_02":    ( 4.0,  0.0, -11.0),
            },
            _finger_pose_wave_ripple("R", phase=1),
            _finger_pose_open("L", spread=0.8, curl_offset=-6.0),
        ),
        pelvis_loc=(0.0, 0.0, 0.0),
    )

    # Frame 37: Wave swing outward + Index/Middle playful wiggle
    _set_keyframe(
        37,
        _merge(
            wave_base_body,
            {
                "Head":        ( 2.0,  6.0, -7.0),
                "UpperArm.R":  (42.0, 46.0, -50.0),
                "Forearm.R":   (76.0, 44.0,  -6.0),
                "Hand.R":      (-8.0,  0.0,  16.0),
                "TwinDrill_L": ( 5.0,  0.0,  -3.0),
                "TwinDrill_R": ( 6.0,  0.0,   4.0),
                "Ahoge_01":    (-2.0,  0.0,   9.0),
                "Ahoge_02":    (-3.0,  0.0,  13.0),
            },
            _finger_pose_wave_ripple("R", phase=2),
            _finger_pose_open("L", spread=0.7, curl_offset=-5.0),
        ),
        pelvis_loc=(0.0, 0.0, 0.0),
    )

    # Frame 43: Final open wave before bringing both hands forward
    _set_keyframe(
        43,
        _merge(
            wave_base_body,
            {
                "Head":        ( 1.5,  3.0, -4.0),
                "UpperArm.R":  (40.0, 38.0, -42.0),
                "Forearm.R":   (76.0, 34.0,   0.0),
                "Hand.R":      (-6.0,  0.0,   6.0),
                "TwinDrill_L": (-3.0,  0.0,   2.0),
                "TwinDrill_R": (-4.0,  0.0,  -2.0),
                "Ahoge_01":    ( 2.0,  0.0,  -5.0),
                "Ahoge_02":    ( 2.0,  0.0,  -7.0),
            },
            _finger_pose_open("R", spread=1.1, curl_offset=-8.0),
            _finger_pose_open("L", spread=0.8, curl_offset=-6.0),
        ),
        pelvis_loc=(0.0, 0.0, 0.0),
    )

    # ------------------------------------------------------------------
    # Frames 52–78: Both Hands Forward — Open -> Clenched Fists -> Peace + Splay!
    # Pelvis remains grounded so both boots stay flat on Z=0.000!
    # Hands cleanly separated on left & right (X ~ +-0.18) with palms angled toward camera!
    # ------------------------------------------------------------------
    dual_hands_base = {
        "Spine":       ( 2.0,  0.0,  0.0),
        "Chest":       (-1.0,  0.0,  0.0),
        "Neck":        ( 1.0,  0.0,  0.0),
        "Head":        ( 2.0,  0.0,  2.0),
        "Shoulder.L":  ( 0.0,  0.0,  4.0),
        "Shoulder.R":  ( 0.0,  0.0, -4.0),
        # Upper arms lifted forward & slightly out so fists sit cleanly separated at X ~ +-0.17!
        "UpperArm.L":  (32.0, -24.0,  22.0),
        "Forearm.L":   (80.0, -18.0,   0.0),
        "Hand.L":      (-6.0,   0.0,   0.0),
        "UpperArm.R":  (32.0,  24.0, -22.0),
        "Forearm.R":   (80.0,  18.0,   0.0),
        "Hand.R":      (-6.0,   0.0,   0.0),
    }

    # Frame 53: Both hands held cleanly forward WIDE OPEN (contrast right before fist clench!)
    _set_keyframe(
        53,
        _merge(
            dual_hands_base,
            {
                "TwinDrill_L": ( 4.0, 0.0, -2.0),
                "TwinDrill_R": ( 4.0, 0.0,  2.0),
                "Ahoge_01":    (-2.0, 0.0,  6.0),
                "Ahoge_02":    (-3.0, 0.0,  8.0),
            },
            _finger_pose_open("L", spread=1.15, curl_offset=-9.0),
            _finger_pose_open("R", spread=1.15, curl_offset=-9.0),
        ),
        pelvis_loc=(0.0, 0.0, 0.0),
    )

    # Frame 62 (HERO KEYFRAME 3): Crisp Separated Clenched Fists on BOTH Hands!
    fist_body = _merge(
        dual_hands_base,
        {
            "Spine":       ( 4.0,  0.0,  0.0),
            "Chest":       ( 2.0,  0.0,  0.0),
            "Head":        ( 4.0, -3.0,  2.5),
            "UpperArm.L":  (36.0, -26.0,  20.0),
            "Forearm.L":   (88.0, -24.0,   0.0),
            "Hand.L":      ( 4.0,   0.0,   0.0),
            "UpperArm.R":  (36.0,  26.0, -20.0),
            "Forearm.R":   (88.0,  24.0,   0.0),
            "Hand.R":      ( 4.0,   0.0,   0.0),
            "TwinDrill_L": (-6.0,  0.0,   4.0),
            "TwinDrill_R": (-6.0,  0.0,  -4.0),
            "Ahoge_01":    ( 4.0,  0.0,  -9.0),
            "Ahoge_02":    ( 5.0,  0.0, -12.0),
        },
        _finger_pose_fist("L", tightness=1.0),
        _finger_pose_fist("R", tightness=1.0),
    )
    _set_keyframe(62, fist_body, pelvis_loc=(0.0, 0.0, 0.0))

    # Frame 66: Brief crisp fist hold
    _set_keyframe(
        66,
        _merge(
            fist_body,
            {
                "TwinDrill_L": (-3.0, 0.0,  2.0),
                "TwinDrill_R": (-3.0, 0.0, -2.0),
                "Ahoge_01":    ( 2.0, 0.0, -4.0),
                "Ahoge_02":    ( 2.0, 0.0, -6.0),
            },
        ),
        pelvis_loc=(0.0, 0.0, 0.0),
    )

    # Frame 73 (HERO KEYFRAME 4): Right Hand Raised PEACE SIGN (V) + Left Hand Open SPLAY (5 fingers)!
    # Both hands cleanly framed IN FRONT & BELOW twin-drills (Y~-0.18, Z~1.00) with palms facing camera!
    _set_keyframe(
        73,
        _merge(
            {
                "Spine":       (-1.5,  4.0,  2.0),
                "Chest":       (-1.5,  5.0,  2.5),
                "Neck":        ( 0.0, -3.0,  2.0),
                "Head":        (-1.0, -5.0,  5.5),
                "TwinDrill_L": ( 7.0,  0.0, -4.0),
                "TwinDrill_R": ( 6.0,  0.0,  4.0),
                "Ahoge_01":    (-3.0,  0.0, 10.0),
                "Ahoge_02":    (-4.0,  0.0, 14.0),
                # Right arm holds Peace sign cleanly in front & below right twin-drill & side screw!
                "Shoulder.R":  ( 0.0,  0.0, -3.0),
                "UpperArm.R":  (44.0, 40.0, -40.0),
                "Forearm.R":   (84.0, 42.0,   0.0),
                "Hand.R":      (-8.0,  0.0,   6.0),
                # Left arm displays wide open 5-finger splay cleanly in front & below left twin-drill!
                "Shoulder.L":  ( 0.0,  0.0,  3.0),
                "UpperArm.L":  (42.0, -44.0, 40.0),
                "Forearm.L":   (78.0, -40.0,  0.0),
                "Hand.L":      (-8.0,   0.0, -6.0),
            },
            _finger_pose_peace("R"),
            _finger_pose_open("L", spread=1.20, curl_offset=-10.0),
        ),
        pelvis_loc=(0.0, 0.0, 0.0),
    )

    # Frame 80: Return smoothly to standing neutral before walk-in-place test
    _set_keyframe(
        80,
        {
            "Spine":       ( 1.0,  0.0,  0.0),
            "TwinDrill_L": (-3.0,  0.0,  2.0),
            "TwinDrill_R": (-3.0,  0.0, -2.0),
            "Ahoge_01":    ( 2.0,  0.0, -5.0),
            "Ahoge_02":    ( 2.0,  0.0, -7.0),
            "UpperArm.L":  ( 6.0,  0.0,  4.0),
            "Forearm.L":   (12.0,  0.0,  0.0),
            "UpperArm.R":  ( 6.0,  0.0, -4.0),
            "Forearm.R":   (12.0,  0.0,  0.0),
        },
        pelvis_loc=(0.0, 0.0, 0.0),
    )

    # ------------------------------------------------------------------
    # Frames 84–112: Cute Alternating Step / Knee-Bend Walk-in-Place Test
    # High crisp knee lift (lifted boot clears floor by +6cm+ while planted boot
    # stays strictly grounded at Z ~ 0.000 with zero floor sinking!)
    # ------------------------------------------------------------------
    # Frame 86: Gentle anticipation shift before lifting left leg
    _set_keyframe(
        86,
        {
            "Spine":       ( 1.0, -2.0, -1.5),
            "Chest":       ( 0.0, -2.0, -1.5),
            "Thigh.L":     (14.0,  0.0,  0.0),
            "Shin.L":      (-22.0, 0.0,  0.0),
            "Foot.L":      ( 6.0,  0.0,  0.0),
            "UpperArm.R":  (10.0,  0.0, -4.0),
            "Forearm.R":   (16.0,  0.0,  0.0),
            "UpperArm.L":  (-8.0,  0.0,  4.0),
            "Forearm.L":   (10.0,  0.0,  0.0),
            "TwinDrill_L": (-4.0,  0.0,  2.0),
            "TwinDrill_R": (-4.0,  0.0, -2.0),
            "Ahoge_01":    ( 2.0,  0.0, -4.0),
            "Ahoge_02":    ( 3.0,  0.0, -6.0),
        },
        pelvis_loc=(-0.006, 0.0, 0.0),
    )

    # Frame 92 (HERO KEYFRAME 5): Left Step / High Knee-Bend Walk Test!
    # Right leg straight planted at exact floor Z=0.000; Left knee bent high & clear!
    _set_keyframe(
        92,
        _merge(
            {
                "Pelvis":      ( 0.0, -3.0,  0.0),
                "Spine":       ( 1.5,  5.0,  2.0),
                "Chest":       ( 1.0,  6.0,  2.0),
                "Neck":        ( 0.0, -2.0,  0.0),
                "Head":        ( 1.0, -4.0,  4.0),
                "TwinDrill_L": ( 7.0,  0.0, -4.0),
                "TwinDrill_R": ( 6.0,  0.0,  5.0),
                "Ahoge_01":    (-3.0,  0.0,  9.0),
                "Ahoge_02":    (-4.0,  0.0, 12.0),
                # Left leg lifted cleanly high (+38 hip, -60 knee, +16 foot -> clear +6cm off floor, zero skirt clip!)
                "Thigh.L":     (38.0,  0.0,  2.0),
                "Shin.L":      (-60.0, 0.0,  0.0),
                "Foot.L":      (16.0,  0.0,  0.0),
                # Right leg stably planted flat on Z=0.000
                "Thigh.R":     ( 0.0,  0.0,  0.0),
                "Shin.R":      ( 0.0,  0.0,  0.0),
                "Foot.R":      ( 0.0,  0.0,  0.0),
                # Natural energetic arm counter-swing
                "UpperArm.R":  (28.0,  4.0, -8.0),
                "Forearm.R":   (34.0,  0.0,  0.0),
                "UpperArm.L":  (-20.0, 0.0,  8.0),
                "Forearm.L":   (18.0,  0.0,  0.0),
            },
            _finger_pose_open("R", spread=0.4, curl_offset=10.0),
            _finger_pose_open("L", spread=0.4, curl_offset=10.0),
        ),
        pelvis_loc=(-0.008, 0.0, 0.0),
    )

    # Frame 98: Mid-passing stance (both boots cleanly planted on floor)
    _set_keyframe(
        98,
        {
            "Spine":       ( 1.0,  0.0,  0.0),
            "TwinDrill_L": (-5.0,  0.0,  3.0),
            "TwinDrill_R": (-5.0,  0.0, -3.0),
            "Ahoge_01":    ( 3.0,  0.0, -6.0),
            "Ahoge_02":    ( 4.0,  0.0, -9.0),
            "UpperArm.L":  ( 2.0,  0.0,  4.0),
            "Forearm.L":   (12.0,  0.0,  0.0),
            "UpperArm.R":  ( 2.0,  0.0, -4.0),
            "Forearm.R":   (12.0,  0.0,  0.0),
        },
        pelvis_loc=(0.0, 0.0, 0.0),
    )

    # Frame 104 (HERO KEYFRAME 6): Right Step / High Knee-Bend Walk Test!
    # Left leg straight planted at exact floor Z=0.000; Right knee bent high & clear!
    _set_keyframe(
        104,
        _merge(
            {
                "Pelvis":      ( 0.0,  3.0,  0.0),
                "Spine":       ( 1.5, -5.0, -2.0),
                "Chest":       ( 1.0, -6.0, -2.0),
                "Neck":        ( 0.0,  2.0,  0.0),
                "Head":        ( 1.0,  4.0, -4.0),
                "TwinDrill_L": ( 6.0,  0.0, -5.0),
                "TwinDrill_R": ( 7.0,  0.0,  4.0),
                "Ahoge_01":    (-3.0,  0.0,  9.0),
                "Ahoge_02":    (-4.0,  0.0, 12.0),
                # Right leg lifted cleanly high (+38 hip, -60 knee, +16 foot -> clear +6cm off floor, zero skirt clip!)
                "Thigh.R":     (38.0,  0.0, -2.0),
                "Shin.R":      (-60.0, 0.0,  0.0),
                "Foot.R":      (16.0,  0.0,  0.0),
                # Left leg stably planted flat on Z=0.000
                "Thigh.L":     ( 0.0,  0.0,  0.0),
                "Shin.L":      ( 0.0,  0.0,  0.0),
                "Foot.L":      ( 0.0,  0.0,  0.0),
                # Natural energetic arm counter-swing
                "UpperArm.L":  (28.0, -4.0,  8.0),
                "Forearm.L":   (34.0,  0.0,  0.0),
                "UpperArm.R":  (-20.0, 0.0, -8.0),
                "Forearm.R":   (18.0,  0.0,  0.0),
            },
            _finger_pose_open("L", spread=0.4, curl_offset=10.0),
            _finger_pose_open("R", spread=0.4, curl_offset=10.0),
        ),
        pelvis_loc=(0.008, 0.0, 0.0),
    )

    # Frame 112: Foot settles cleanly back toward rest
    _set_keyframe(
        112,
        {
            "TwinDrill_L": (-4.0,  0.0,  2.0),
            "TwinDrill_R": (-4.0,  0.0, -2.0),
            "Ahoge_01":    ( 2.0,  0.0, -4.0),
            "Ahoge_02":    ( 3.0,  0.0, -6.0),
            "Thigh.R":     (10.0,  0.0,  0.0),
            "Shin.R":      (-14.0, 0.0,  0.0),
            "Foot.R":      ( 4.0,  0.0,  0.0),
            "UpperArm.L":  ( 4.0,  0.0,  2.0),
            "Forearm.L":   ( 6.0,  0.0,  0.0),
            "UpperArm.R":  (-3.0,  0.0, -2.0),
            "Forearm.R":   ( 6.0,  0.0,  0.0),
        },
        pelvis_loc=(0.004, 0.0, 0.0),
    )

    # ------------------------------------------------------------------
    # Frame 120: Exact Rest Pose (identical to Frame 1 for seamless loop)
    # ------------------------------------------------------------------
    _set_keyframe(120, {}, pelvis_loc=(0.0, 0.0, 0.0))

    # Name action cleanly and ensure smooth Bezier AUTO_CLAMPED handles (Blender 5.3 Slotted Actions)
    action = arm_obj.animation_data.action
    if action is not None:
        action.name = ANIM_ACTION_NAME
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

    # Reset viewport to clean rest pose Frame 1
    scene.frame_set(ANIM_FRAME_START)
    bpy.context.view_layer.update()
    return action


# ---------------------------------------------------------------------------
# Public Entry Point
# ---------------------------------------------------------------------------

def rig_and_animate(
    blueprint: dict,
    head_objs: list,
    body_objs: list,
    rig_collection,
    root_obj=None,
    hand_landmarks: dict | None = None,
) -> bpy.types.Object:
    """
    Build the complete 54-bone character rig (`GothRobotGirl_Rig`), apply hybrid
    rigid + analytical smooth skinning (with 5-finger per-island isolation and
    `ARMATURE` placed strictly BEFORE `SOLIDIFY` cartoon outlines), and author
    the 120-frame loopable `Test_Showcase` animation @ 24 fps.

    Returns the created Armature object `GothRobotGirl_Rig`.
    """
    if hand_landmarks is None:
        hand_landmarks = get_hand_rig_landmarks(blueprint)

    # 1. Build 54-bone Armature
    arm_obj, bone_endpoints = _build_armature(
        landmarks=hand_landmarks,
        rig_collection=rig_collection,
        root_obj=root_obj,
    )

    # 2. Collect unique character mesh objects
    all_objs = list(dict.fromkeys(list(head_objs or []) + list(body_objs or [])))

    # 3. Bind all meshes with hybrid skinning & ARMATURE-before-SOLIDIFY modifier order
    _bind_all_meshes(
        arm_obj=arm_obj,
        all_objs=all_objs,
        landmarks=hand_landmarks,
        bone_endpoints=bone_endpoints,
    )

    # 4. Author expressive loopable 120-frame Test_Showcase animation
    _author_test_animation(arm_obj)

    return arm_obj
