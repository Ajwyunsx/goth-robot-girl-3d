#!/usr/bin/env python3
"""
Bridge CLI & helper module for talking to the live Blender 5.3 MCP addon TCP socket
on 127.0.0.1:9876.
"""

from __future__ import annotations

import argparse
import json
import os
import socket
import sys
from typing import Any, Dict, Optional

DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 9876


def send_command(
    cmd_type: str,
    params: Optional[Dict[str, Any]] = None,
    host: str = DEFAULT_HOST,
    port: int = DEFAULT_PORT,
    timeout: float = 30.0,
) -> Dict[str, Any]:
    """Send a JSON command to the live Blender MCP addon TCP server and return the decoded JSON response."""
    payload = {"type": cmd_type, "params": params or {}}
    raw = json.dumps(payload).encode("utf-8")

    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(timeout)
        sock.connect((host, port))
        sock.sendall(raw)

        chunks = []
        while True:
            try:
                data = sock.recv(65536)
            except socket.timeout:
                if chunks:
                    break
                raise
            if not data:
                break
            chunks.append(data)
            joined = b"".join(chunks).decode("utf-8", errors="replace")
            try:
                return json.loads(joined)
            except json.JSONDecodeError:
                continue

        joined = b"".join(chunks).decode("utf-8", errors="replace").strip()
        if not joined:
            raise RuntimeError("Empty response from Blender MCP socket")
        return json.loads(joined)


def execute_code(
    code: str,
    host: str = DEFAULT_HOST,
    port: int = DEFAULT_PORT,
    timeout: float = 60.0,
) -> Dict[str, Any]:
    """Execute Python code inside the running Blender instance."""
    return send_command("execute_code", {"code": code}, host=host, port=port, timeout=timeout)


def open_blend_live(
    blend_path: str,
    viewport_shading: str = "MATERIAL",
    frame_all: bool = True,
    host: str = DEFAULT_HOST,
    port: int = DEFAULT_PORT,
    timeout: float = 60.0,
) -> Dict[str, Any]:
    """Open a saved .blend file live inside the user's open Blender window and configure Material Preview."""
    abs_path = os.path.abspath(blend_path).replace("\\", "/")
    code = f"""
import bpy

bpy.ops.wm.open_mainfile(filepath={abs_path!r})

for window in bpy.context.window_manager.windows:
    screen = window.screen
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            for space in area.spaces:
                if space.type == 'VIEW_3D':
                    space.shading.type = {viewport_shading!r}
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
            if {frame_all!r}:
                for region in area.regions:
                    if region.type == 'WINDOW':
                        with bpy.context.temp_override(window=window, area=area, region=region):
                            try:
                                bpy.ops.view3d.view_all(center=False)
                            except Exception:
                                pass
                        break

print("LOADED_BLEND:", bpy.data.filepath)
print("OBJECTS:", len(bpy.data.objects))
print("COLLECTIONS:", [c.name for c in bpy.data.collections])
rig = bpy.data.objects.get("GothRobotGirl_Rig")
print("RIG_BONES:", len(rig.data.bones) if rig and rig.type == "ARMATURE" else 0)
print("TIMELINE:", bpy.context.scene.frame_start, bpy.context.scene.frame_end, "FPS:", bpy.context.scene.render.fps, "CUR:", bpy.context.scene.frame_current)
print("ACTION:", rig.animation_data.action.name if rig and rig.animation_data and rig.animation_data.action else None)
"""
    return execute_code(code, host=host, port=port, timeout=timeout)


def main() -> int:
    parser = argparse.ArgumentParser(description="Send commands to live Blender MCP TCP socket.")
    parser.add_argument("--host", default=DEFAULT_HOST)
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    parser.add_argument("--timeout", type=float, default=60.0)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--code", help="Inline Python code to execute in Blender")
    group.add_argument("--file", help="Path to a Python script to execute in Blender")
    group.add_argument("--open", dest="open_blend", help="Open a .blend file live in Blender")
    group.add_argument("--type", dest="cmd_type", help="Raw MCP command type (e.g. get_scene_info)")
    parser.add_argument("--params", default="{}", help="JSON params string when using --type")
    args = parser.parse_args()

    try:
        if args.code:
            resp = execute_code(args.code, host=args.host, port=args.port, timeout=args.timeout)
        elif args.file:
            with open(args.file, "r", encoding="utf-8") as f:
                resp = execute_code(f.read(), host=args.host, port=args.port, timeout=args.timeout)
        elif args.open_blend:
            resp = open_blend_live(args.open_blend, host=args.host, port=args.port, timeout=args.timeout)
        else:
            resp = send_command(
                args.cmd_type,
                json.loads(args.params),
                host=args.host,
                port=args.port,
                timeout=args.timeout,
            )
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1

    print(json.dumps(resp, indent=2, ensure_ascii=False))
    if isinstance(resp, dict) and resp.get("status") == "error":
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
