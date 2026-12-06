"""
Multi-view 1024x1024 EEVEE renderer and contact sheet composer for the
Goth Robot Girl 3D character (Rest views + 5-Finger Hands Macro Sheet + 6-Frame Animation Showcase).

Usage:
  1) Render all views, hand close-ups, and animation keyframes in headless Blender 5.3:
       blender --background output/goth_robot_girl.blend --python src/render_views.py
  2) Compose all contact sheets with system Python (Pillow):
       python src/render_views.py --compose-only
"""

from __future__ import annotations

import math
import os
import sys
from typing import Dict, List, Tuple

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
OUTPUT_DIR = os.path.join(PROJECT_ROOT, "output")
TMP_FRAMES_DIR = os.path.join(OUTPUT_DIR, "_frames")

VIEW_FILES = {
    "three_quarter": os.path.join(OUTPUT_DIR, "render_three_quarter.png"),
    "front": os.path.join(OUTPUT_DIR, "render_front.png"),
    "side": os.path.join(OUTPUT_DIR, "render_side.png"),
    "back": os.path.join(OUTPUT_DIR, "render_back.png"),
}

HAND_PANEL_SPECS = [
    ("hand_r_rest", "RIGHT HAND — REST POSE (5 SEPARATED FINGERS)"),
    ("hand_l_rest", "LEFT HAND — REST POSE (5 SEPARATED FINGERS)"),
    ("hands_f62_fist", "FRAME 062 — BOTH HANDS CLENCHED FISTS"),
    ("hands_f73_peace", "FRAME 073 — RIGHT PEACE (V) & LEFT 5-FINGER SPLAY"),
]

ANIM_PANEL_SPECS = [
    (1, "FRAME 001 — REST POSE (OPEN 5-FINGER HANDS)"),
    (25, "FRAME 025 — WAVE GREETING & 5-FINGER WIGGLE"),
    (62, "FRAME 062 — BOTH HANDS FIST CLENCH"),
    (73, "FRAME 073 — RIGHT PEACE (V) & LEFT SPLAY"),
    (92, "FRAME 092 — LEFT STEP / KNEE-BEND WALK"),
    (104, "FRAME 104 — RIGHT STEP / KNEE-BEND WALK"),
]

SHEET_OUT = os.path.join(OUTPUT_DIR, "render_sheet.png")
HANDS_CLOSEUP_OUT = os.path.join(OUTPUT_DIR, "render_hands_closeup.png")
ANIM_SHEET_OUT = os.path.join(OUTPUT_DIR, "render_anim_sheet.png")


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


def _compose_grid_sheet_pil(
    title: str,
    subtitle: str,
    panels: List[Tuple[str, str]],
    cols: int,
    rows: int,
    out_path: str,
    cell_size: Tuple[int, int] | None = None,
) -> str:
    from PIL import Image, ImageDraw

    loaded = []
    for label, path in panels:
        if not os.path.exists(path):
            raise FileNotFoundError(f"Missing render panel: {path}")
        im = Image.open(path).convert("RGB")
        if cell_size is not None and im.size != cell_size:
            im = im.resize(cell_size, Image.Resampling.LANCZOS)
        loaded.append((label, im))

    cell_w, cell_h = loaded[0][1].size
    header_h = 74
    label_h = 40
    pad = 24
    gap = 20

    sheet_w = pad * 2 + cell_w * cols + gap * (cols - 1)
    sheet_h = header_h + pad + (cell_h + label_h) * rows + gap * (rows - 1) + pad

    canvas = Image.new("RGB", (sheet_w, sheet_h), (242, 244, 248))
    draw = ImageDraw.Draw(canvas)

    title_font = _load_pil_font(28, bold=True)
    sub_font = _load_pil_font(16, bold=False)
    label_font = _load_pil_font(17, bold=True)

    # Top header bar
    draw.rectangle([0, 0, sheet_w, header_h], fill=(46, 41, 64))
    draw.text((pad, 14), title, fill=(250, 250, 250), font=title_font)
    draw.text((pad, 48), subtitle, fill=(126, 226, 174), font=sub_font)

    for idx, (label, im) in enumerate(loaded):
        r = idx // cols
        c = idx % cols
        x = pad + c * (cell_w + gap)
        y = header_h + pad + r * (cell_h + label_h + gap)
        draw.rectangle([x, y, x + cell_w, y + label_h], fill=(226, 230, 238))
        draw.text((x + 14, y + 10), label, fill=(36, 36, 40), font=label_font)
        canvas.paste(im, (x, y + label_h))
        draw.rectangle([x, y, x + cell_w - 1, y + label_h + cell_h - 1], outline=(180, 186, 198), width=2)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    canvas.save(out_path, "PNG")
    print(f"SAVED_SHEET: {out_path} ({sheet_w}x{sheet_h})")
    return out_path


def compose_all_sheets_pil() -> None:
    # 1. Rest-pose 2x2 multi-view sheet
    _compose_grid_sheet_pil(
        title="GOTH ROBOT GIRL  —  3D MULTI-VIEW RENDER SHEET (REST POSE)",
        subtitle="Blender 5.3 EEVEE  |  Stylized Cel-Shaded NPR + Inverted-Hull Outlines  |  5-Finger Hands + 54-Bone Rig",
        panels=[
            ("3/4 HERO VIEW (REFERENCE ANGLE)", VIEW_FILES["three_quarter"]),
            ("FRONT VIEW (ORTHO -Y)", VIEW_FILES["front"]),
            ("SIDE VIEW (RIGHT PROFILE -X)", VIEW_FILES["side"]),
            ("BACK VIEW (ORTHO +Y)", VIEW_FILES["back"]),
        ],
        cols=2,
        rows=2,
        out_path=SHEET_OUT,
    )

    # 2. Dedicated 5-finger hands close-up 2x2 sheet
    hand_panels = [
        (label, os.path.join(TMP_FRAMES_DIR, f"{key}.png"))
        for key, label in HAND_PANEL_SPECS
    ]
    if all(os.path.exists(p) for _, p in hand_panels):
        _compose_grid_sheet_pil(
            title="GOTH ROBOT GIRL  —  5-FINGER ARTICULATED HANDS CLOSE-UP",
            subtitle="Thumb, Index, Middle, Ring, Pinky  |  Rest Pose Separation + Clenched Fist (F62) + Peace/Splay (F73)",
            panels=hand_panels,
            cols=2,
            rows=2,
            out_path=HANDS_CLOSEUP_OUT,
            cell_size=(800, 800),
        )

    # 3. 6-frame animation showcase 3x2 sheet
    anim_panels = [
        (label, os.path.join(TMP_FRAMES_DIR, f"anim_f{f:03d}.png"))
        for f, label in ANIM_PANEL_SPECS
    ]
    if all(os.path.exists(p) for _, p in anim_panels):
        _compose_grid_sheet_pil(
            title="GOTH ROBOT GIRL  —  TEST_SHOWCASE ANIMATION SHEET (120 FRAMES @ 24 FPS)",
            subtitle="54-Bone Armature (Core + Arms + 28 Finger Bones + Legs + Bouncy Hair)  |  Seamless Looping Showcase",
            panels=anim_panels,
            cols=3,
            rows=2,
            out_path=ANIM_SHEET_OUT,
            cell_size=(768, 768),
        )


def _eval_objects_bbox(objs):
    import bpy
    from mathutils import Vector

    deps = bpy.context.evaluated_depsgraph_get()
    min_co = Vector((1e9, 1e9, 1e9))
    max_co = Vector((-1e9, -1e9, -1e9))
    found = False
    for obj in objs:
        if obj is None or obj.type != "MESH":
            continue
        found = True
        eobj = obj.evaluated_get(deps)
        me = eobj.to_mesh()
        mw = eobj.matrix_world
        for v in me.vertices:
            w = mw @ v.co
            min_co.x = min(min_co.x, w.x)
            min_co.y = min(min_co.y, w.y)
            min_co.z = min(min_co.z, w.z)
            max_co.x = max(max_co.x, w.x)
            max_co.y = max(max_co.y, w.y)
            max_co.z = max(max_co.z, w.z)
        eobj.to_mesh_clear()
    return found, min_co, max_co


def render_all_views_blender() -> None:
    import bpy
    from mathutils import Vector

    os.makedirs(OUTPUT_DIR, exist_ok=True)
    os.makedirs(TMP_FRAMES_DIR, exist_ok=True)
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

    # Dedicated render camera
    cam_data = bpy.data.cameras.new(name="_RenderCam")
    cam_data.clip_start = 0.01
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new(name="_RenderCam", object_data=cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    def aim_at(pos: Tuple[float, float, float], tgt: Vector) -> None:
        cam_obj.location = Vector(pos)
        direction = tgt - cam_obj.location
        cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    # =========================================================================
    # PART 1: REST-POSE MULTI-VIEW RENDERS (Frame 1, 1024x1024)
    # =========================================================================
    scene.frame_set(1)
    bpy.context.view_layer.update()

    char_objs = []
    for col_name in ("Character_Head", "Character_Body"):
        col = bpy.data.collections.get(col_name)
        if col:
            char_objs.extend(col.all_objects)

    found, min_co, max_co = _eval_objects_bbox(char_objs)
    if found:
        center = 0.5 * (min_co + max_co)
        span_x = max_co.x - min_co.x
        span_y = max_co.y - min_co.y
        span_z = max_co.z - min_co.z
    else:
        center = Vector((0.0, 0.0, 0.80))
        span_x, span_y, span_z = 1.18, 0.45, 1.60

    scene.render.resolution_x = 1024
    scene.render.resolution_y = 1024
    ortho_scale = max(span_x, span_y, span_z) * 1.16

    # Front (-Y)
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = ortho_scale
    aim_at((center.x, center.y - 4.0, center.z), center)
    scene.render.filepath = VIEW_FILES["front"]
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED: {VIEW_FILES['front']}")

    # Side (Right profile -X)
    aim_at((center.x - 4.0, center.y, center.z), center)
    scene.render.filepath = VIEW_FILES["side"]
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED: {VIEW_FILES['side']}")

    # Back (+Y)
    aim_at((center.x, center.y + 4.0, center.z), center)
    scene.render.filepath = VIEW_FILES["back"]
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED: {VIEW_FILES['back']}")

    # 3/4 Hero Perspective (matching original reference angle)
    cam_data.type = "PERSP"
    cam_data.lens = 58.0
    half_fov = math.atan(18.0 / cam_data.lens)
    max_half_extent = 0.5 * max(span_z, span_x * 0.96)
    dist = (max_half_extent / math.tan(half_fov)) * 1.18
    az = math.radians(34.0)
    aim_at(
        (center.x - dist * math.sin(az), center.y - dist * math.cos(az), center.z + 0.08),
        center,
    )
    scene.render.filepath = VIEW_FILES["three_quarter"]
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED: {VIEW_FILES['three_quarter']}")

    # =========================================================================
    # PART 2: DEDICATED 5-FINGER HANDS MACRO CLOSE-UPS (800x800 per panel)
    # =========================================================================
    scene.render.resolution_x = 800
    scene.render.resolution_y = 800
    cam_data.type = "PERSP"
    cam_data.lens = 85.0
    hand_half_fov = math.atan(18.0 / cam_data.lens)

    hand_r_objs = [bpy.data.objects.get(n) for n in ("Body_Hand_R", "Body_Glove_R", "Body_WristBow_R")]
    hand_l_objs = [bpy.data.objects.get(n) for n in ("Body_Hand_L", "Body_Glove_L", "Body_WristBow_L")]

    # Panel 1: Right Hand Rest Pose (angled slightly front-inner so thumb + 4 fingers separate crisply)
    scene.frame_set(1)
    bpy.context.view_layer.update()
    ok_r, r_min, r_max = _eval_objects_bbox(hand_r_objs)
    if ok_r:
        r_ctr = 0.5 * (r_min + r_max)
        r_span = max(r_max.x - r_min.x, r_max.y - r_min.y, r_max.z - r_min.z)
        r_dist = (0.5 * r_span / math.tan(hand_half_fov)) * 1.45
        # Look from front-inner-below slightly so all 5 fingers & palm read clearly
        dir_r = Vector((0.42, -0.88, -0.10)).normalized()
        aim_at(tuple(r_ctr + dir_r * r_dist), r_ctr)
        out_p = os.path.join(TMP_FRAMES_DIR, "hand_r_rest.png")
        scene.render.filepath = out_p
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED_HAND: {out_p}")

    # Panel 2: Left Hand Rest Pose (mirror view)
    ok_l, l_min, l_max = _eval_objects_bbox(hand_l_objs)
    if ok_l:
        l_ctr = 0.5 * (l_min + l_max)
        l_span = max(l_max.x - l_min.x, l_max.y - l_min.y, l_max.z - l_min.z)
        l_dist = (0.5 * l_span / math.tan(hand_half_fov)) * 1.45
        dir_l = Vector((-0.42, -0.88, -0.10)).normalized()
        aim_at(tuple(l_ctr + dir_l * l_dist), l_ctr)
        out_p = os.path.join(TMP_FRAMES_DIR, "hand_l_rest.png")
        scene.render.filepath = out_p
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED_HAND: {out_p}")

    # Panel 3: Frame 62 — Both Hands Clenched Fists Close-up
    scene.frame_set(62)
    bpy.context.view_layer.update()
    ok_62, b62_min, b62_max = _eval_objects_bbox(hand_r_objs + hand_l_objs)
    if ok_62:
        c62 = 0.5 * (b62_min + b62_max)
        s62 = max(b62_max.x - b62_min.x, b62_max.z - b62_min.z, 0.24)
        d62 = (0.5 * s62 / math.tan(hand_half_fov)) * 1.38
        dir_62 = Vector((-0.24, -0.95, 0.16)).normalized()
        aim_at(tuple(c62 + dir_62 * d62), c62)
        out_p = os.path.join(TMP_FRAMES_DIR, "hands_f62_fist.png")
        scene.render.filepath = out_p
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED_HAND: {out_p}")

    # Panel 4: Frame 73 — Right Peace Sign (V) & Left 5-Finger Splay Close-up
    scene.frame_set(73)
    bpy.context.view_layer.update()
    ok_73, b73_min, b73_max = _eval_objects_bbox(hand_r_objs + hand_l_objs)
    if ok_73:
        c73 = 0.5 * (b73_min + b73_max)
        s73 = max(b73_max.x - b73_min.x, b73_max.z - b73_min.z, 0.26)
        d73 = (0.5 * s73 / math.tan(hand_half_fov)) * 1.35
        dir_73 = Vector((-0.12, -0.99, 0.08)).normalized()
        aim_at(tuple(c73 + dir_73 * d73), c73)
        out_p = os.path.join(TMP_FRAMES_DIR, "hands_f73_peace.png")
        scene.render.filepath = out_p
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED_HAND: {out_p}")

    # =========================================================================
    # PART 3: 6-FRAME TEST_SHOWCASE ANIMATION SHEET PANELS (768x768 per frame)
    # =========================================================================
    scene.render.resolution_x = 768
    scene.render.resolution_y = 768
    cam_data.type = "PERSP"
    cam_data.lens = 55.0
    anim_half_fov = math.atan(18.0 / cam_data.lens)
    # Slightly wider hero framing so waving hand & stepping boots never crop
    anim_dist = (0.5 * max(span_z + 0.12, span_x * 1.05) / math.tan(anim_half_fov)) * 1.18
    anim_az = math.radians(24.0)
    anim_target = Vector((center.x, center.y, center.z + 0.02))
    aim_at(
        (
            anim_target.x - anim_dist * math.sin(anim_az),
            anim_target.y - anim_dist * math.cos(anim_az),
            anim_target.z + 0.08,
        ),
        anim_target,
    )

    for frame_num, _label in ANIM_PANEL_SPECS:
        scene.frame_set(frame_num)
        bpy.context.view_layer.update()
        out_p = os.path.join(TMP_FRAMES_DIR, f"anim_f{frame_num:03d}.png")
        scene.render.filepath = out_p
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED_ANIM: frame={frame_num} -> {out_p}")

    # Restore Frame 1 and remove temporary camera
    scene.frame_set(1)
    bpy.data.objects.remove(cam_obj, do_unlink=True)
    bpy.data.cameras.remove(cam_data, do_unlink=True)

    try:
        compose_all_sheets_pil()
    except ImportError:
        print("NOTE: PIL not present in Blender Python; run `python src/render_views.py --compose-only` to generate contact sheets")


if __name__ == "__main__":
    if "--compose-only" in sys.argv:
        compose_all_sheets_pil()
    else:
        render_all_views_blender()
