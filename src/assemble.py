"""
Scene assembler for the Goth Robot Girl 3D character (Blender 5.3).
Builds head + 5-finger body + 54-bone rig & looping Test_Showcase animation,
saves master .blend and exports skinned+animated .glb.

Usage:
    blender --background --python src/assemble.py
"""

from __future__ import annotations

import json
import math
import os
import sys
from typing import Dict, List, Tuple

import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import materials  # noqa: E402
import build_head  # noqa: E402
import build_body  # noqa: E402
import rig_and_animate  # noqa: E402

BLUEPRINT_PATH = os.path.join(PROJECT_ROOT, "turnaround", "blueprint.json")
OUTPUT_DIR = os.path.join(PROJECT_ROOT, "output")
BLEND_OUT = os.path.join(OUTPUT_DIR, "goth_robot_girl.blend")
GLB_OUT = os.path.join(OUTPUT_DIR, "goth_robot_girl.glb")


def load_blueprint(path: str = BLUEPRINT_PATH) -> dict:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def configure_render_and_world(scene: bpy.types.Scene) -> None:
    """Configure Blender 5.3 EEVEE + Standard color management + neutral light-grey studio world."""
    scene.render.engine = "BLENDER_EEVEE"
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 32
    if hasattr(scene.eevee, "taa_samples"):
        scene.eevee.taa_samples = 16
    if hasattr(scene.eevee, "use_shadows"):
        scene.eevee.use_shadows = True

    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0
    scene.view_settings.gamma = 1.0

    # Neutral light-grey studio world so both crisp white face and dark navy dress pop cleanly
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    out.location = (450, 0)

    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.location = (220, 0)

    lp = nt.nodes.new("ShaderNodeLightPath")
    lp.location = (-20, 180)

    bg_cam = nt.nodes.new("ShaderNodeBackground")
    bg_cam.location = (-20, -140)
    bg_cam.inputs["Color"].default_value = materials.hex_to_linear_rgba("#EAEDF2")
    bg_cam.inputs["Strength"].default_value = 1.0

    bg_light = nt.nodes.new("ShaderNodeBackground")
    bg_light.location = (-20, 0)
    bg_light.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    bg_light.inputs["Strength"].default_value = 0.22

    nt.links.new(lp.outputs["Is Camera Ray"], mix.inputs["Fac"])
    nt.links.new(bg_light.outputs["Background"], mix.inputs[1])
    nt.links.new(bg_cam.outputs["Background"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])


def _aim_object_at(obj: bpy.types.Object, target: Tuple[float, float, float]) -> None:
    direction = Vector(target) - obj.location
    rot_quat = direction.to_track_quat("-Z", "Y")
    obj.rotation_euler = rot_quat.to_euler()


def build_studio(collection: bpy.types.Collection, target_z: float = 0.82) -> Dict[str, bpy.types.Object]:
    """Create clean 3-point cel-friendly studio lights, floor pedestal disc, and hero 3/4 camera."""
    created: Dict[str, bpy.types.Object] = {}

    # 1. Key Sun Light (normal-driven cel shading without messy cross-cast smudges)
    key_data = bpy.data.lights.new(name="Studio_KeySun", type="SUN")
    key_data.energy = 2.4
    key_data.color = (1.0, 0.99, 0.98)
    key_data.angle = math.radians(14.0)
    key_data.use_shadow = False
    key_obj = bpy.data.objects.new(name="Studio_KeySun", object_data=key_data)
    key_obj.location = (-1.2, -2.2, 3.2)
    _aim_object_at(key_obj, (0.0, 0.0, target_z))
    collection.objects.link(key_obj)
    created["key"] = key_obj

    # 2. Fill Sun Light
    fill_data = bpy.data.lights.new(name="Studio_FillSun", type="SUN")
    fill_data.energy = 0.78
    fill_data.color = (0.97, 0.99, 1.0)
    fill_data.angle = math.radians(24.0)
    fill_data.use_shadow = False
    fill_obj = bpy.data.objects.new(name="Studio_FillSun", object_data=fill_data)
    fill_obj.location = (2.0, -1.8, 1.8)
    _aim_object_at(fill_obj, (0.0, 0.0, target_z))
    collection.objects.link(fill_obj)
    created["fill"] = fill_obj

    # 3. Back/Rim Sun Light
    back_data = bpy.data.lights.new(name="Studio_BackSun", type="SUN")
    back_data.energy = 1.55
    back_data.color = (0.98, 0.99, 1.0)
    back_data.angle = math.radians(20.0)
    back_data.use_shadow = False
    back_obj = bpy.data.objects.new(name="Studio_BackSun", object_data=back_data)
    back_obj.location = (0.8, 2.4, 2.6)
    _aim_object_at(back_obj, (0.0, 0.0, target_z))
    collection.objects.link(back_obj)
    created["back"] = back_obj

    # 4. Soft overhead Area light for subtle vertical floor contact grounding
    ground_data = bpy.data.lights.new(name="Studio_GroundArea", type="AREA")
    ground_data.energy = 18.0
    ground_data.size = 1.5
    ground_data.color = (1.0, 1.0, 1.0)
    ground_data.use_shadow = True
    ground_obj = bpy.data.objects.new(name="Studio_GroundArea", object_data=ground_data)
    ground_obj.location = (0.0, -0.05, 2.8)
    _aim_object_at(ground_obj, (0.0, 0.0, 0.0))
    collection.objects.link(ground_obj)
    created["ground_light"] = ground_obj

    # 5. Subtle clean studio floor disc just below boot 4mm outline shell (top at Z = -0.0044)
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=1.25, depth=0.004, location=(0.0, 0.0, -0.0064))
    floor_obj = bpy.context.active_object
    floor_obj.name = "Studio_Floor"
    materials.link_to_collection(floor_obj, collection)
    materials.smooth_object(floor_obj)

    floor_mat = bpy.data.materials.new(name="studio_floor_mat")
    fnt = floor_mat.node_tree
    fnt.nodes.clear()
    fout = fnt.nodes.new("ShaderNodeOutputMaterial")
    fbsdf = fnt.nodes.new("ShaderNodeBsdfPrincipled")
    fbsdf.inputs["Base Color"].default_value = materials.hex_to_linear_rgba("#DCE0E8")
    fbsdf.inputs["Roughness"].default_value = 0.95
    if "Specular IOR Level" in fbsdf.inputs:
        fbsdf.inputs["Specular IOR Level"].default_value = 0.02
    fnt.links.new(fbsdf.outputs["BSDF"], fout.inputs["Surface"])
    materials.assign_material(floor_obj, floor_mat)
    created["floor"] = floor_obj

    # 6. Hero 3/4 Camera matching the reference image angle
    cam_data = bpy.data.cameras.new(name="Hero_Camera")
    cam_data.lens = 58.0
    cam_data.clip_start = 0.05
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new(name="Hero_Camera", object_data=cam_data)
    az = math.radians(34.0)
    dist = 3.35
    cam_obj.location = (-dist * math.sin(az), -dist * math.cos(az), 0.92)
    _aim_object_at(cam_obj, (0.0, 0.0, 0.84))
    collection.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj
    created["camera"] = cam_obj

    return created


def compute_character_bounds(objs: List[bpy.types.Object]) -> Tuple[Vector, Vector, int, int]:
    """Compute world-space min/max bounding box and total mesh verts/faces across character objects."""
    deps = bpy.context.evaluated_depsgraph_get()
    min_co = Vector((1e9, 1e9, 1e9))
    max_co = Vector((-1e9, -1e9, -1e9))
    total_verts = 0
    total_polys = 0

    for obj in objs:
        if obj.type != "MESH":
            continue
        eval_obj = obj.evaluated_get(deps)
        mesh = eval_obj.to_mesh()
        total_verts += len(mesh.vertices)
        total_polys += len(mesh.polygons)
        mw = eval_obj.matrix_world
        for v in mesh.vertices:
            w = mw @ v.co
            min_co.x = min(min_co.x, w.x)
            min_co.y = min(min_co.y, w.y)
            min_co.z = min(min_co.z, w.z)
            max_co.x = max(max_co.x, w.x)
            max_co.y = max(max_co.y, w.y)
            max_co.z = max(max_co.z, w.z)
        eval_obj.to_mesh_clear()

    return min_co, max_co, total_verts, total_polys


def _bake_outlines_preserving_armature_for_gltf(objs: List[bpy.types.Object]) -> None:
    """
    ONLY called AFTER saving the master .blend, right before .glb export:
    Moves each mesh's Solidify CartoonOutline ahead of RigArmature and applies ONLY
    CartoonOutline so the inverted-hull outline shell inherits all vertex groups while
    RigArmature stays live for full skeletal skinning & animation in glTF 2.0!
    """
    bpy.context.scene.frame_set(1)
    bpy.context.view_layer.update()

    for obj in objs:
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
            print(f"WARN: could not bake outline for glTF on {obj.name}: {exc}")


def assemble_scene() -> None:
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    # Clean slate
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    configure_render_and_world(scene)

    blueprint = load_blueprint()

    # Collections
    col_head = bpy.data.collections.new("Character_Head")
    col_body = bpy.data.collections.new("Character_Body")
    col_rig = bpy.data.collections.new("Character_Rig")
    col_studio = bpy.data.collections.new("Studio")
    scene.collection.children.link(col_head)
    scene.collection.children.link(col_body)
    scene.collection.children.link(col_rig)
    scene.collection.children.link(col_studio)

    # Materials
    mats = materials.create_materials()

    # Build character parts
    head_objs = build_head.build_head(blueprint, mats, col_head) or []
    body_objs = build_body.build_body(blueprint, mats, col_body) or []

    all_char_objs = list(
        dict.fromkeys(
            list(head_objs)
            + list(body_objs)
            + list(col_head.all_objects)
            + list(col_body.all_objects)
        )
    )

    # Root empty controller at origin (0, 0, 0)
    root = bpy.data.objects.new("GothRobotGirl_Root", None)
    root.empty_display_type = "PLAIN_AXES"
    root.empty_display_size = 0.25
    root.location = (0.0, 0.0, 0.0)
    scene.collection.objects.link(root)

    # Build 54-bone rig, hybrid skinning (ARMATURE before SOLIDIFY), and 120-frame Test_Showcase animation
    hand_landmarks = build_body.get_hand_rig_landmarks(blueprint)
    rig_obj = rig_and_animate.rig_and_animate(
        blueprint=blueprint,
        head_objs=head_objs,
        body_objs=body_objs,
        rig_collection=col_rig,
        root_obj=root,
        hand_landmarks=hand_landmarks,
    )

    # Ensure any remaining unparented character meshes attach under root
    for obj in all_char_objs:
        if obj.parent is None and obj != root:
            mw = obj.matrix_world.copy()
            obj.parent = root
            obj.matrix_parent_inverse = root.matrix_world.inverted()
            obj.matrix_world = mw

    # Studio lighting, floor, hero camera
    build_studio(col_studio, target_z=0.82)

    # Hide EVERYTHING unrelated to the character model in the viewport (keep lights active!)
    if rig_obj is not None:
        rig_obj.show_in_front = False
        rig_obj.hide_set(True)
    root.hide_set(True)
    for obj in bpy.data.objects:
        if obj.name == "Studio_Floor" or obj.type == "CAMERA":
            obj.hide_set(True)
            if obj.name == "Studio_Floor":
                obj.hide_viewport = True

    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                for space in area.spaces:
                    if space.type == "VIEW_3D":
                        space.shading.type = "MATERIAL"
                        try:
                            space.shading.use_scene_lights = True
                            space.shading.use_scene_world = True
                        except Exception:
                            pass
                        try:
                            space.overlay.show_extras = False
                            space.overlay.show_relationship_lines = False
                            space.overlay.show_bones = False
                            space.overlay.show_cursor = False
                            space.overlay.show_object_origins = False
                            space.overlay.show_floor = False
                            space.overlay.show_axis_x = False
                            space.overlay.show_axis_y = False
                            space.overlay.show_axis_z = False
                            space.overlay.show_ortho_grid = False
                            space.overlay.show_outline_selected = False
                        except Exception:
                            pass

    # Timeline configured cleanly for immediate Spacebar playback
    scene.frame_start = getattr(rig_and_animate, "ANIM_FRAME_START", 1)
    scene.frame_end = getattr(rig_and_animate, "ANIM_FRAME_END", 120)
    scene.render.fps = getattr(rig_and_animate, "ANIM_FPS", 24)
    scene.frame_set(1)
    bpy.context.view_layer.update()

    # Audit bounds & modifier order
    min_co, max_co, n_verts, n_polys = compute_character_bounds(all_char_objs)
    size = max_co - min_co
    bad_mod_order = []
    for obj in all_char_objs:
        if obj.type != "MESH":
            continue
        mod_types = [m.type for m in obj.modifiers]
        if "ARMATURE" in mod_types and "SOLIDIFY" in mod_types:
            if mod_types.index("ARMATURE") > mod_types.index("SOLIDIFY"):
                bad_mod_order.append(obj.name)

    print("=== ASSEMBLE AUDIT ===")
    print(f"Head objects: {len(col_head.all_objects)} | Body objects: {len(col_body.all_objects)} | Rig bones: {len(rig_obj.data.bones)}")
    print(f"Evaluated mesh totals: {n_verts} verts, {n_polys} polys | Bad mod order: {bad_mod_order}")
    print(f"Bounds MIN: ({min_co.x:.4f}, {min_co.y:.4f}, {min_co.z:.4f})")
    print(f"Bounds MAX: ({max_co.x:.4f}, {max_co.y:.4f}, {max_co.z:.4f})")
    print(f"Dimensions: W(X)={size.x:.4f}m  D(Y)={size.y:.4f}m  H(Z)={size.z:.4f}m")
    print(f"Timeline: {scene.frame_start}-{scene.frame_end} @ {scene.render.fps}fps | Action: {rig_obj.animation_data.action.name if rig_obj.animation_data and rig_obj.animation_data.action else None}")

    # 1. Save master .blend with full EEVEE cel-shaded materials & non-destructive Armature->Solidify stack
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    print(f"SAVED_BLEND: {BLEND_OUT}")

    # 2. Export rigged + animated .glb (character + rig only, baked outlines with inherited bone weights, live Armature skinning + Test_Showcase animation!)
    # Unhide root & rig strictly for selection during glTF export (.blend already saved cleanly hidden above!)
    root.hide_set(False)
    if rig_obj is not None:
        rig_obj.hide_set(False)
    materials.set_materials_gltf_friendly(mats)
    _bake_outlines_preserving_armature_for_gltf(all_char_objs)

    bpy.ops.object.select_all(action="DESELECT")
    root.select_set(True)
    rig_obj.select_set(True)
    for obj in all_char_objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = rig_obj

    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_skins=True,
        export_animations=True,
        export_materials="EXPORT",
    )
    print(f"EXPORTED_GLB: {GLB_OUT} ({os.path.getsize(GLB_OUT)} bytes)")


if __name__ == "__main__":
    assemble_scene()
