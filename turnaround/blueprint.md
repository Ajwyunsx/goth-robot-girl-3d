# Goth robot girl modeling blueprint

Use Blender Z-up in meters with the soles at Z = 0.000 and the origin centered between the feet. The character faces −Y. Her left is +X. The front view looks from −Y, the right profile looks from −X with the face pointing screen right, and the back view looks from +Y. All three views use 550 px/m at the full PNG size.

Use [blueprint.json](blueprint.json) for construction stations, facing vectors, and joint dimensions. Each centered loft station is `[z, rx, ry, y_center]`. Limb stations are `[z, x, y, rx, ry]`. Use the XZ and YZ silhouette constraints to check the lofts from both cameras. Paired coordinates below list the character’s left as positive X.

## Proportions

| Feature | Dimensions in meters |
| --- | --- |
| Twin-drills | 1.140 total span, Z 1.600 at the tips. Roots at (±0.135, +0.015, 1.280). Rise 22° and sweep 10° toward +Y. Inner and middle nominal rim radii 0.175 and 0.148. |
| Head | White cranium Z 1.025–1.355, maximum width 0.290 and depth 0.280. Mint cap top Z 1.365 and back nape Z 1.075. |
| Curl and gem | Root Z 1.355, apex Z 1.490, curl toward +X. Gem center (+0.151, −0.103, 1.429). |
| Temple screws | Centers (±0.140, +0.005, 1.275), face radius 0.056, 37° slot. |
| Eyes and glasses | Eye centers (±0.066, −0.127, 1.165), height 0.160, width 0.068. Glasses radius 0.072 and rim diameter 0.008. |
| Neck and choker | Neck radius 0.036, Z 0.980–1.065. Choker Z 1.005–1.032 with ten spikes. |
| Dress | Collar Z 1.015. Shoulders 0.185 wide at Z 0.955, waist 0.130 wide at Z 0.785, hem 0.205 wide at Z 0.675. Cutout Z 0.875–0.955. |
| Arms and hands | Wrist at Z 0.590, X radius 0.041. Glove ends at Z 0.500 and white fingers at Z 0.495. |
| Legs and socks | Thigh X radius 0.036, lower calf X radius 0.053. Socks start at Z 0.425 and tuck into the shafts down to Z 0.240. |
| Boots | 0.116 wide and 0.220 deep, toe Y −0.135 and heel Y +0.085. Cuff Z 0.275, arch roof Z 0.028. Tongue Z 0.095–0.235, bow Z 0.245. |

## Assembly

| Joint | Anchor XYZ in meters | Z overlap in meters | Fit |
| --- | --- | --- | --- |
| Neck → head | (0, 0, 1.050) | 1.034–1.065 | Seat the neck core inside the underside of the jaw. Keep the chin forward at negative Y. |
| Neck → torso | (0, 0, 1.005) | 0.980–1.015 | Keep the dress collar concentric with the neck. |
| Shoulder → arm | (±0.092, +0.006, 0.945) | 0.925–0.959 | Embed the upper arm cap through the sleeveless armhole. |
| Hip → leg | (±0.056, +0.005, 0.725) | 0.675–0.725 | Hide the thighs inside the skirt above the hem. |
| Leg → sock | (±0.092, +0.009, 0.425) | 0.240–0.425 | Share the calf surface and split the exterior by material at the sock top. |
| Sock → boot | (±0.115, +0.016, 0.270) | 0.240–0.275 | Carry the sock below the cuff before trimming hidden geometry. |
| Foot → floor | (±0.115, 0, 0) | 0.000 contact | Plant the two blocks separately. Arch opening Y −0.020 to +0.033. |

- **modeler-head** Fit the plump inner bell behind each temple plate. Seat the middle bell inside it with a visible rim seam, then sweep the outer horn upward to a sharp tip. The curl and gem read on screen right in front and screen left from behind. Keep the side temple of the glasses visible between the rim and the head.
- **modeler-body** Keep the wrist flare below the dress hem, with ribbon loops, knot, and short tails. Expose the white palm, thumb, and curled fingers on the inside and show glove backs in the rear view. Use four stacked X-laces per boot. The side silhouette must show open space between the heel and forefoot blocks.
- **assembler** Align the parts to the anchors before adding outlines. Check the neck and collar overlap in profile, the drill span in front and back, and both ground contacts in profile.

## Materials and outlines

| Material key | Base | Shadow | Highlight | Use |
| --- | --- | --- | --- | --- |
| `hair_mint` | `#7EE2AE` | `#5AB985` | — | Cap, fringe, drills, curl |
| `ahoge_gem` | `#24346E` | `#162048` | `#4F6BD4` | Curl gem |
| `metal_grey` | `#C8C8C8` | `#A4A7AE` | — | Screws, arms, socks |
| `white` | `#FAFAFA` | `#E2E5EC` | — | Face, neck, chest inset, hands, legs, tongues |
| `eye_black` | `#0A0A0C` | — | — | Eyes |
| `glasses_frame` | `#363042` | `#241F2E` | — | Glasses and smirk |
| `dress_dark` | `#2E2940` | `#1F1B2E` | — | Dress and boot shells |
| `glove_dark` | `#242428` | `#151519` | — | Choker, tie, gloves, ribbons, laces |
| `outline_black` | `#08080A` | — | — | Ink and screw slots |

Use the JSON’s per-component `add_cartoon_outline` shell offsets. Use 4.2 mm for drill tiers, 4.0 mm for boots, 3.6 mm for the head, 3.5 mm for the dress, and 3.3 mm for arms and legs. Preserve the fine shape of the eyes, slots, gem highlight, glasses, mouth, choker spikes, tie, finger grooves, and X-laces by omitting a thick outline on those details.
