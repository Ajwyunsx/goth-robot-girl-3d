"""
Stylized cel-shaded NPR materials and Blender 5.3 mesh helpers
for the Goth Robot Girl 3D character.

Compatible with Blender 5.3 (EEVEE / Material Preview).
"""

from __future__ import annotations

from typing import Dict, Optional, Tuple
import bpy

# Exact character color palette (sRGB hex)
PALETTE: Dict[str, str] = {
    "hair_mint": "#7EE2AE",
    "hair_mint_shadow": "#5AB985",
    "ahoge_gem": "#24346E",
    "ahoge_gem_shadow": "#162048",
    "ahoge_gem_highlight": "#2C4082",
    "metal_grey": "#C8C8C8",
    "metal_grey_shadow": "#A4A7AE",
    "white": "#FAFAFA",
    "white_shadow": "#E2E5EC",
    "eye_black": "#0A0A0C",
    "glasses_frame": "#363042",
    "glasses_frame_shadow": "#241F2E",
    "dress_dark": "#2E2940",
    "dress_dark_shadow": "#1F1B2E",
    "glove_dark": "#242428",
    "glove_dark_shadow": "#151519",
    "outline_black": "#08080A",
}

MATERIAL_KEYS = (
    "hair_mint",
    "ahoge_gem",
    "metal_grey",
    "white",
    "eye_black",
    "glasses_frame",
    "dress_dark",
    "glove_dark",
    "outline_black",
)


def srgb_channel_to_linear(c: float) -> float:
    """Convert a single sRGB [0, 1] channel to linear space."""
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_to_linear_rgba(hex_str: str, alpha: float = 1.0) -> Tuple[float, float, float, float]:
    """Convert '#RRGGBB' sRGB hex string to Blender linear RGBA tuple."""
    h = hex_str.strip().lstrip("#")
    if len(h) != 6:
        raise ValueError(f"Expected 6-digit hex color, got {hex_str!r}")
    r = srgb_channel_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_channel_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_channel_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, alpha)


def _get_or_new_material(name: str) -> bpy.types.Material:
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name=name)
    if not mat.use_nodes:
        mat.use_nodes = True
    mat.node_tree.nodes.clear()
    return mat


def _build_toon_material(
    name: str,
    base_hex: str,
    shadow_hex: str,
    shadow_pos: float = 0.28,
    light_pos: float = 0.42,
    interpolation: str = "LINEAR",
    highlight_hex: Optional[str] = None,
    highlight_pos: float = 0.88,
    roughness: float = 0.85,
) -> bpy.types.Material:
    """
    Create a crisp 2-tone (or 3-tone with highlight) cel-shaded NPR material
    using Diffuse BSDF -> ShaderToRGB -> ColorRamp -> Emission.
    Renders cleanly in Blender 5.3 EEVEE and Material Preview without muddy shadows.
    """
    mat = _get_or_new_material(name)
    mat["base_hex"] = base_hex
    mat["shadow_hex"] = shadow_hex
    mat["is_toon"] = True

    base_rgba = hex_to_linear_rgba(base_hex)
    shadow_rgba = hex_to_linear_rgba(shadow_hex)
    mat.diffuse_color = base_rgba
    mat.use_backface_culling = False
    if hasattr(mat, "use_backface_culling_shadow"):
        mat.use_backface_culling_shadow = False

    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (600, 0)

    emission = nodes.new("ShaderNodeEmission")
    emission.location = (360, 0)
    emission.inputs["Strength"].default_value = 1.0

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.location = (60, 0)
    ramp.color_ramp.interpolation = interpolation

    e0 = ramp.color_ramp.elements[0]
    e0.position = shadow_pos
    e0.color = shadow_rgba

    e1 = ramp.color_ramp.elements[1]
    e1.position = light_pos
    e1.color = base_rgba

    if highlight_hex is not None:
        eh = ramp.color_ramp.elements.new(highlight_pos)
        eh.color = hex_to_linear_rgba(highlight_hex)

    s2rgb = nodes.new("ShaderNodeShaderToRGB")
    s2rgb.location = (-160, 0)

    diffuse = nodes.new("ShaderNodeBsdfDiffuse")
    diffuse.location = (-380, 0)
    diffuse.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    diffuse.inputs["Roughness"].default_value = roughness

    links.new(diffuse.outputs["BSDF"], s2rgb.inputs["Shader"])
    links.new(s2rgb.outputs["Color"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], emission.inputs["Color"])
    links.new(emission.outputs["Emission"], out.inputs["Surface"])

    return mat


def _build_flat_material(
    name: str,
    base_hex: str,
    backface_culling: bool = False,
) -> bpy.types.Material:
    """Create a pure flat unlit material (for eyes and inverted-hull outlines)."""
    mat = _get_or_new_material(name)
    mat["base_hex"] = base_hex
    mat["is_toon"] = False

    base_rgba = hex_to_linear_rgba(base_hex)
    mat.diffuse_color = base_rgba
    mat.use_backface_culling = backface_culling
    if hasattr(mat, "use_backface_culling_shadow"):
        mat.use_backface_culling_shadow = backface_culling

    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (300, 0)

    emission = nodes.new("ShaderNodeEmission")
    emission.location = (60, 0)
    emission.inputs["Color"].default_value = base_rgba
    emission.inputs["Strength"].default_value = 1.0

    links.new(emission.outputs["Emission"], out.inputs["Surface"])
    return mat


def create_materials(palette_overrides: Optional[Dict[str, str]] = None) -> Dict[str, bpy.types.Material]:
    """
    Create and return the full dictionary of stylized NPR materials for the character.

    Keys:
        hair_mint, ahoge_gem, metal_grey, white, eye_black,
        glasses_frame, dress_dark, glove_dark, outline_black
    """
    pal = dict(PALETTE)
    if palette_overrides:
        for k, v in palette_overrides.items():
            if isinstance(v, str) and v.startswith("#") and len(v.strip()) == 7:
                pal[k] = v.strip()

    mats: Dict[str, bpy.types.Material] = {}

    # Mint hair: crisp 2-tone cel shading matching the reference twin-drill shading
    mats["hair_mint"] = _build_toon_material(
        "hair_mint",
        base_hex=pal["hair_mint"],
        shadow_hex=pal["hair_mint_shadow"],
        shadow_pos=0.33,
        light_pos=0.41,
        interpolation="EASE",
        roughness=0.9,
    )

    # Ahoge gem: deep rich cel-shaded navy-indigo (subtle dark highlight only at grazing peak)
    mats["ahoge_gem"] = _build_toon_material(
        "ahoge_gem",
        base_hex=pal["ahoge_gem"],
        shadow_hex=pal["ahoge_gem_shadow"],
        shadow_pos=0.26,
        light_pos=0.42,
        interpolation="LINEAR",
        highlight_hex="#2C4082",
        highlight_pos=0.94,
        roughness=0.75,
    )

    # Light grey metal (screws, arms, socks)
    mats["metal_grey"] = _build_toon_material(
        "metal_grey",
        base_hex=pal["metal_grey"],
        shadow_hex=pal["metal_grey_shadow"],
        shadow_pos=0.24,
        light_pos=0.36,
        interpolation="LINEAR",
    )

    # Crisp off-white (face, chest inset, hands, legs, laces)
    mats["white"] = _build_toon_material(
        "white",
        base_hex=pal["white"],
        shadow_hex=pal["white_shadow"],
        shadow_pos=0.20,
        light_pos=0.34,
        interpolation="LINEAR",
    )

    # Pure matte black eyes
    mats["eye_black"] = _build_flat_material(
        "eye_black",
        base_hex=pal["eye_black"],
        backface_culling=False,
    )

    # Dark charcoal-purple glasses frame
    mats["glasses_frame"] = _build_toon_material(
        "glasses_frame",
        base_hex=pal["glasses_frame"],
        shadow_hex=pal["glasses_frame_shadow"],
        shadow_pos=0.24,
        light_pos=0.38,
        interpolation="LINEAR",
    )

    # Dark purple-navy dress & boots
    mats["dress_dark"] = _build_toon_material(
        "dress_dark",
        base_hex=pal["dress_dark"],
        shadow_hex=pal["dress_dark_shadow"],
        shadow_pos=0.24,
        light_pos=0.38,
        interpolation="LINEAR",
    )

    # Dark charcoal gloves, wrist/boot bows, choker
    mats["glove_dark"] = _build_toon_material(
        "glove_dark",
        base_hex=pal["glove_dark"],
        shadow_hex=pal["glove_dark_shadow"],
        shadow_pos=0.22,
        light_pos=0.36,
        interpolation="LINEAR",
    )

    # Inverted-hull cartoon ink outline (backface culled for both view & shadows)
    mats["outline_black"] = _build_flat_material(
        "outline_black",
        base_hex=pal["outline_black"],
        backface_culling=True,
    )

    return mats


def assign_material(obj: bpy.types.Object, mat: bpy.types.Material) -> None:
    """Assign `mat` as the primary material (slot 0) on a mesh object."""
    if obj.type != "MESH" or obj.data is None:
        return
    if len(obj.data.materials) == 0:
        obj.data.materials.append(mat)
    else:
        obj.data.materials[0] = mat


def smooth_object(obj: bpy.types.Object) -> None:
    """
    Apply smooth shading safely in Blender 5.3 (without deprecated use_auto_smooth
    and without requiring active/selected object context).
    """
    if obj.type != "MESH" or obj.data is None:
        return
    mesh = obj.data
    n_polys = len(mesh.polygons)
    if n_polys > 0:
        mesh.polygons.foreach_set("use_smooth", [True] * n_polys)
    mesh.update()


def add_cartoon_outline(
    obj: bpy.types.Object,
    thickness: float = 0.0045,
    outline_mat: Optional[bpy.types.Material] = None,
    even_offset: bool = True,
    clamp: float = 0.0,
) -> Optional[bpy.types.Modifier]:
    """
    Add a Blender 5.3 inverted-hull cartoon ink outline via Solidify modifier.

    Verified empirically on Blender 5.3:
      offset = +1.0, thickness = +abs(thickness), use_flip_normals = True, use_rim = False
    expands the outline shell OUTWARD by `thickness` with flipped (inward) normals so
    `outline_black` (use_backface_culling=True) renders a crisp black silhouette outline.
    """
    if obj.type != "MESH" or obj.data is None:
        return None

    if outline_mat is None:
        outline_mat = bpy.data.materials.get("outline_black")
        if outline_mat is None:
            outline_mat = _build_flat_material(
                "outline_black",
                base_hex=PALETTE["outline_black"],
                backface_culling=True,
            )

    # Ensure there is at least one base material slot before appending outline_mat
    mats_slots = obj.data.materials
    if len(mats_slots) == 0:
        mats_slots.append(outline_mat)
    if mats_slots[-1] != outline_mat:
        mats_slots.append(outline_mat)

    outline_slot_index = len(mats_slots) - 1

    # Remove previous outline modifier if re-applying
    mod_name = "CartoonOutline"
    existing = obj.modifiers.get(mod_name)
    if existing is not None:
        obj.modifiers.remove(existing)

    mod = obj.modifiers.new(name=mod_name, type="SOLIDIFY")
    mod.offset = 1.0
    mod.thickness = abs(float(thickness))
    mod.use_flip_normals = True
    mod.use_rim = False
    mod.use_even_offset = even_offset
    if clamp > 0.0:
        mod.thickness_clamp = clamp
    mod.material_offset = outline_slot_index
    return mod


def link_to_collection(obj: bpy.types.Object, collection: bpy.types.Collection) -> bpy.types.Object:
    """Link an object exclusively into `collection`, unlinking from any other collections."""
    for col in list(obj.users_collection):
        col.objects.unlink(obj)
    if obj.name not in collection.objects:
        collection.objects.link(obj)
    return obj


def set_materials_gltf_friendly(mats: Dict[str, bpy.types.Material]) -> None:
    """
    Replace ShaderToRGB toon graphs with clean Principled BSDF graphs carrying
    the exact base colors (matte, zero specular washout) so glTF/GLB viewers
    display faithful colors. Call ONLY on a copy/post-save pass right before GLB export.
    """
    for name, mat in mats.items():
        if mat is None or not mat.use_nodes:
            continue
        base_hex = mat.get("base_hex", PALETTE.get(name, "#CCCCCC"))
        rgba = hex_to_linear_rgba(base_hex)
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        out.location = (300, 0)
        if name in ("outline_black", "eye_black"):
            em = nt.nodes.new("ShaderNodeEmission")
            em.inputs["Color"].default_value = rgba
            em.inputs["Strength"].default_value = 1.0
            nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
        else:
            bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
            bsdf.inputs["Base Color"].default_value = rgba
            bsdf.inputs["Roughness"].default_value = 0.85 if name != "ahoge_gem" else 0.25
            if "Specular IOR Level" in bsdf.inputs:
                bsdf.inputs["Specular IOR Level"].default_value = 0.1 if name != "ahoge_gem" else 0.6
            nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
