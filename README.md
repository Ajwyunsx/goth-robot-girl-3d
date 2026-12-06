# Goth Robot Girl 3D / 哥特机器少女 3D 全栈项目

> **Procedural Blender 5.3 Cel-Shaded Character · Interactive *Blue Sky (青空)* Wallpaper Engine Live 3D Wallpaper · Playable 1P/3P Possession Boxing Combat Game**
>
> **Blender 5.3 程序化三渲二角色建模与骨骼绑定 · 《青空 / Blue Sky》Wallpaper Engine 交互式 3D 动态壁纸 · 可游玩的第一/第三人称附身拳击格斗游戏**

---

## Visual Showcase / 视觉展示

### 1. Three-View Metric Turnaround & 3D Cel-Shaded Character / 三视图设计蓝图与 3D 渲染

| Metric 3-View Turnaround (`turnaround/turnaround_3view.png`) | Blender 5.3 EEVEE Multi-View Render (`output/render_sheet.png`) |
| :---: | :---: |
| ![Goth Robot Girl 3-View Turnaround](turnaround/turnaround_3view.png) | ![Goth Robot Girl 3D Render Sheet](output/render_sheet.png) |

### 2. *Blue Sky (青空)* Live 3D Wallpaper / 交互式 3D 动态壁纸 (`2560 × 1440`)

![Goth Robot Girl Blue Sky Live Wallpaper](wallpaper/static/goth_robot_girl_blue_sky_2560x1440.png)

### 3. *POSSESSION* — Playable 1P/3P 3D Boxing Combat Game / 可游玩 3D 附身拳击格斗游戏

![Goth Robot Girl Possession 3D Combat Showcase](game/qa_showcase.png)

<details>
<summary><strong>More Character, Hand Rig &amp; Combat Close-Ups / 更多动画、五指特写与附身战斗展示</strong></summary>

| 5-Finger Hand Rig Close-Up (`output/render_hands_closeup.png`) | 120-Frame `Test_Showcase` Animation (`output/render_anim_sheet.png`) |
| :---: | :---: |
| ![5-Finger Hand Rig Close-Up](output/render_hands_closeup.png) | ![120-Frame Test Showcase Animation](output/render_anim_sheet.png) |

| Possessed Stretched-Ink Eyes (`game/blender/possessed_eyes_closeup.png`) | 4-Hit Boxing Combo Sheet (`game/blender/boxing_combo_sheet.png`) |
| :---: | :---: |
| ![Possessed Stretched-Ink Eyes](game/blender/possessed_eyes_closeup.png) | ![4-Hit Boxing Combo Sheet](game/blender/boxing_combo_sheet.png) |

</details>

---

## Three Project Pillars / 三大核心模块

### 1. Procedural 3D Character (`src/`, `turnaround/`, `output/`)
- **Blueprint-Driven Design**: Metric 3-view orthographic turnaround (`turnaround/turnaround_3view.png`, `turnaround/blueprint.json`, `turnaround/blueprint.md`) generated via Codex CLI + Python/Pillow (`550 px/m`, Blender Z-up meters).
- **Pure-Python Blender 5.3 Geometry & Cel Shading**: Programmatically builds 51 modular meshes—sculpted mint twin-drills, ahoge curl with navy gem, temple screws, round glasses, spiked choker, sleeveless gothic dress, flared gloves, articulated 5-finger hands, socks, and platform lace-up boots—shaded with crisp cel ramps and tuned inverted-hull `CartoonOutline` shells.
- **Full 54-Bone Rig & Animation**: Hybrid-weighted 54-bone armature (`GothRobotGirl_Rig`) with 28 dedicated finger bones, twin-drill secondary motion, and a seamless 120-frame (`24 fps`) `Test_Showcase` loop exported to `output/goth_robot_girl.blend` and `output/goth_robot_girl.glb`.

### 2. Interactive *Blue Sky (青空)* Live 3D Wallpaper (`wallpaper/`)
- **Offline-Ready Wallpaper Engine Web Project**: Self-contained Three.js + custom GLSL shaders (`wallpaper/web/`) with zero CDN dependencies, tuned for smooth 60 FPS on integrated GPUs (Intel Iris Xe).
- **Seated Meadow Character Asset**: Dedicated Blender pipeline (`wallpaper/blender/build_seated_pose.py`) authoring a seamless 192-frame (`8.0s @ 24 fps`) `Seated_Breeze_Idle` animation with zero skirt poke-through and grounded lakeside contact (`wallpaper/web/assets/goth_robot_girl_seated.glb`).
- **Makoto Shinkai-Inspired Lakeside Scene**: Towering cumulus sky shader, rotating wind turbines reflected on rippling mirror water, **3,200 GPU-instanced wind-swaying grass blades** + sunlit foreground framing grass, floating fireflies/petals, cursor depth parallax & head tracking, audio reactivity, and Wallpaper Engine user sliders (`wallpaper/web/project.json`).
- **2K Static Wallpaper Included**: Ready-to-use `2560 × 1440` PNG at [`wallpaper/static/goth_robot_girl_blue_sky_2560x1440.png`](wallpaper/static/goth_robot_girl_blue_sky_2560x1440.png).

### 3. Playable 3D Possession Boxing Combat Game (`game/`)
- **Dual-State Possessed Character Model**: Dedicated combat rig & exporter (`game/blender/build_combat_asset.py`) preserving all original meshes while adding toggleable stretched-ink glowing-red possessed eyes & grin plus 7 boxing clips (`Combat_Idle`, `Combat_Run`, `Punch_Combo_1`–`4`, `Hit_React`) with curled 5-finger boxing fists (`game/web/assets/goth_robot_girl_combat.glb`).
- **Seamless Camera Switching**: Instant switch between **Third-Person (`3P`)** action camera, **First-Person (`1P`)** POV with glasses rim overlay & live gloved fists, and **Face Inspect (`C`)** close-up view.
- **Possession Atmosphere & Boxing Feel**: Toggleable (`E`) breathing pitch-black possession screen aura + glowing red stretched-ink eyes, responsive 4-hit boxing combo (**Left Jab → Right Cross → Sweeping Left Hook → Rising Right Uppercut Finisher**), Shadow-Bot mech enemies with telegraphed attacks and HP bars, hit-stop, screen shake, particle/shockwave VFX, and 100% procedural Web Audio API sound effects.

---

## Quick Start / 快速开始

### Play the 3D Possession Combat Game / 运行 3D 附身拳击格斗游戏

**Windows (One-Click):**
Double-click [`game/start_game.bat`](game/start_game.bat) — it starts a local Python HTTP server on `http://127.0.0.1:8799` and opens your browser automatically.

**Any OS (CLI):**
```bash
cd game/web
python -m http.server 8799 --bind 127.0.0.1
# Open http://127.0.0.1:8799 in Chrome / Edge / Firefox
```

| Input | Action / 功能 |
| :--- | :--- |
| `W A S D` | Move / 移动 |
| `Left Click` / `J` | 4-Hit Boxing Combo (Jab → Cross → Hook → Uppercut) / 四段拳击连招 |
| `V` | Toggle **1P View** ↔ **3P Action** Camera / 切换第一人称与第三人称视角 |
| `E` | Toggle **Possession Mode** (Stretched-Ink Red Eyes & Pitch-Black Aura) / 切换附身形态与黑雾光环 |
| `C` | Face Inspect Close-Up Camera / 面部特写视角 |
| `Shift` | Combat Dash / 冲刺闪避 |
| `Right-Drag` / Pointer Lock | Orbit / Aim Camera / 旋转视角 |
| `R` | Respawn Enemies / 重生敌人波次 |
| `M` | Mute / Unmute Procedural Web Audio SFX / 静音切换 |

---

### Use the *Blue Sky (青空)* Live 3D Wallpaper / 导入 Wallpaper Engine 动态壁纸

**Wallpaper Engine (Recommended):**
1. Open **Wallpaper Engine** → **Open Wallpaper** → **Open Offline Wallpaper** (or **Wallpaper Editor** → **Open**).
2. Select [`wallpaper/web/project.json`](wallpaper/web/project.json).
3. Customize breeze strength, mouse parallax, cursor head-tracking, firefly density, turbine speed, quality preset, and optional clock directly inside Wallpaper Engine's properties panel.

**Browser Preview (Without Wallpaper Engine):**
```bash
cd wallpaper/web
python -m http.server 8788 --bind 127.0.0.1
# Open http://127.0.0.1:8788
```

**Static Desktop Wallpaper:**
Use [`wallpaper/static/goth_robot_girl_blue_sky_2560x1440.png`](wallpaper/static/goth_robot_girl_blue_sky_2560x1440.png) (`2560 × 1440`) directly as your desktop background.

---

### Rebuild Models & Renders in Blender 5.3 / 使用 Blender 5.3 重新构建模型

> Requires **Blender 5.3** (`blender` in `PATH`) and **Python 3** with `Pillow` + `numpy` for turnaround/contact-sheet composition.

```bash
# 1. Regenerate the 3-view orthographic turnaround sheet (optional)
python turnaround/generate_turnaround.py

# 2. Build the base 54-bone rigged character (.blend + .glb)
blender --background --python src/assemble.py

# 3. Render multi-view showcase, 5-finger hand close-ups, and 6-frame animation sheet
blender --background output/goth_robot_girl.blend --python src/render_views.py
python src/render_views.py --compose-only

# 4. Build the seated Blue Sky live wallpaper character (.blend + .glb)
blender --background --python wallpaper/blender/build_seated_pose.py

# 5. Build the possessed combat character with 7 boxing animations (.blend + .glb)
blender --background --python game/blender/build_combat_asset.py
```

---

## Repository Structure / 目录结构

```text
goth-robot-girl-3d/
├── turnaround/                         # Blueprint & metric 3-view turnaround
│   ├── blueprint.json                  # Exact 3D station coordinates, palette & outline specs
│   ├── blueprint.md                    # Modeling & assembly specification
│   ├── generate_turnaround.py          # Pillow/NumPy 3-view turnaround generator
│   └── turnaround_3view.png            # Front / Right-Profile / Back reference sheet
├── src/                                # Blender 5.3 procedural character pipeline
│   ├── assemble.py                     # Master scene assembler (.blend & .glb exporter)
│   ├── build_head.py                   # Head, twin-drills, ahoge gem, glasses & facial features
│   ├── build_body.py                   # Dress, arms, articulated 5-finger hands, legs & boots
│   ├── materials.py                    # Cel-shaded EEVEE materials & inverted-hull outlines
│   ├── rig_and_animate.py              # 54-bone rig, hybrid skinning & 120-frame Test_Showcase
│   ├── render_views.py                 # Multi-view & animation contact-sheet renderer
│   └── blender_bridge.py               # Optional live Blender execution bridge
├── output/                             # Built base character assets & renders
│   ├── goth_robot_girl.blend           # Master rigged Blender 5.3 character file
│   ├── goth_robot_girl.glb             # WebGL-ready skinned + animated GLB
│   ├── render_sheet.png                # 4-view character render sheet
│   ├── render_hands_closeup.png        # 5-finger hand rig macro close-up sheet
│   └── render_anim_sheet.png           # 6-frame Test_Showcase animation sheet
├── wallpaper/                          # Blue Sky (青空) Wallpaper Engine live 3D wallpaper
│   ├── blender/                        # Seated breeze pose builder, .blend & QA renders
│   ├── static/                         # 2560x1440 static desktop wallpaper PNG
│   └── web/                            # Offline Wallpaper Engine project (project.json, Three.js, GLSL)
└── game/                               # Playable 3D Possession Boxing Combat Game
    ├── start_game.bat                  # One-click Windows launcher (http://127.0.0.1:8799)
    ├── qa_showcase.png                 # In-game 3P/1P/Possession showcase composite
    ├── blender/                        # Possessed eyes & 7-clip boxing asset builder + sheets
    └── web/                            # Offline Three.js combat arena, VFX, audio & HUD
```
