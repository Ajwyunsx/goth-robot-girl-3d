"""Draw the three metric projections from blueprint.json using Pillow and NumPy."""

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageColor, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parent
BLUEPRINT = json.loads((ROOT / "blueprint.json").read_text(encoding="utf-8"))
PALETTE = BLUEPRINT["palette"]
HEAD = BLUEPRINT["head"]
BODY = BLUEPRINT["body"]
Z = BLUEPRINT["landmarks_z"]
INK = PALETTE["outline_black"]["base"]
SUPERSAMPLE = 2
SIZE = (2400, 1200)
SCALE = BLUEPRINT["meta"]["sheet_scale_px_per_m"]
FLOOR = 1040
BG = "#F4F5F8"


def smooth(points, closed=True, sharp=(), samples=12, bounded=True):
    """Sample cubic Hermite segments using Catmull–Rom tangents."""
    points = np.asarray(points, dtype=float)
    result = []
    count = len(points)
    for index in range(count if closed else count - 1):
        following = (index + 1) % count
        before = points[(index - 1) % count] if closed or index else points[index]
        after = points[(index + 2) % count] if closed or index + 2 < count else points[following]
        start, end = points[index], points[following]
        tangent_in = (end - before) / 2 if index not in sharp else (end - start)
        tangent_out = (after - start) / 2 if following not in sharp else (end - start)
        t = np.linspace(0, 1, samples, endpoint=False)[:, None]
        curve = ((2*t**3 - 3*t**2 + 1)*start + (t**3 - 2*t**2 + t)*tangent_in
                 + (-2*t**3 + 3*t**2)*end + (t**3 - t**2)*tangent_out)
        if bounded:
            curve = np.clip(curve, np.minimum(start, end), np.maximum(start, end))
        result.extend(curve)
    if not closed:
        result.append(points[-1])
    return np.asarray(result)


def circle(center, rx, rz):
    theta = np.linspace(0, 2*np.pi, 128, endpoint=False)
    return np.asarray(center) + np.column_stack((rx*np.cos(theta), rz*np.sin(theta)))


def font(size, bold=False, mono=False):
    windows = Path("C:/Windows/Fonts")
    candidates = (["consola.ttf", "DejaVuSansMono.ttf"] if mono else
                  ["segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"] if bold else
                  ["segoeui.ttf", "arial.ttf", "DejaVuSans.ttf"])
    for name in candidates:
        for path in (windows / name, name):
            try:
                return ImageFont.truetype(str(path), size * SUPERSAMPLE)
            except OSError:
                continue
    return ImageFont.load_default(size=size * SUPERSAMPLE)


class Sheet:
    def __init__(self):
        self.image = Image.new("RGB", tuple(n*SUPERSAMPLE for n in SIZE), BG)
        self.draw = ImageDraw.Draw(self.image)

    def label(self, xy, value, size, color="#293143", bold=False, anchor="la", mono=False):
        self.draw.text(tuple(int(v*SUPERSAMPLE) for v in xy), value,
                       font=font(size, bold, mono), fill=color, anchor=anchor)

    def line(self, coordinates, color, width=1):
        self.draw.line([(round(x*SUPERSAMPLE), round(y*SUPERSAMPLE)) for x,y in coordinates],
                       fill=color, width=max(1, round(width*SUPERSAMPLE)))

    def box(self, box, fill, outline=None, radius=0):
        self.draw.rounded_rectangle([int(v*SUPERSAMPLE) for v in box], radius=radius*SUPERSAMPLE,
                                    fill=fill, outline=outline, width=SUPERSAMPLE)

    def layout(self, views):
        self.label((67, 15), "GOTH ROBOT GIRL", 34, bold=True)
        self.label((68, 55), "ORTHOGRAPHIC TURNAROUND  /  MODELING BLUEPRINT", 13,
                   "#45546A", bold=True)
        self.label((2332, 25), "BLENDER  /  Z-UP  /  METERS", 17, bold=True, anchor="ra")
        height = BLUEPRINT["meta"]["total_height_m"]
        self.label((2332, 54), f"{height:.3f} m overall   ·   {SCALE:d} px/m at full output", 14,
                   "#45546A", anchor="ra")
        self.line([(67,75),(2333,75)], "#CED5E0")
        for index, (key, swatch) in enumerate(PALETTE.items()):
            x = 67 + index*253
            self.box((x, 86, x+33, 109), swatch["base"], "#788499", 4)
            if "shadow" in swatch:
                self.box((x+26, 90, x+31, 105), swatch["shadow"], radius=1)
            if "highlight" in swatch:
                self.box((x+21, 90, x+24, 105), swatch["highlight"], radius=1)
            self.label((x+43, 85), key, 12, bold=True, anchor="lt")
            self.label((x+43, 101), swatch["base"], 11, "#506079", anchor="lt", mono=True)
        self.line([(67,120),(2333,120)], "#CED5E0")
        for view, (title, subtitle) in zip(views, (
            ("FRONT VIEW", "Facing −Y  ·  screen right +X"),
            ("SIDE VIEW", "Right profile from −X  ·  facing −Y →"),
            ("BACK VIEW", "From +Y  ·  screen right −X"),
        )):
            self.label((view.origin, 124), title, 18, bold=True, anchor="ma")
            self.label((view.origin, 146), subtitle, 11, "#536177", anchor="ma")
            self.line([(view.origin, 166),(view.origin,FLOOR)], "#E4E8F0")
        for x in (840, 1560):
            self.line([(x, 173),(x,FLOOR+7)], "#D8DFEA")
        for tick in range(round(BLUEPRINT["meta"]["total_height_m"]*10)+1):
            z = tick/10
            y = FLOOR-SCALE*z
            color = "#9AA8BC" if tick == 0 else "#DFE5EF"
            self.line([(115,y),(2285,y)], color)
            for x, endpoint in ((115,125),(2285,2275)):
                self.line([(x,y),(endpoint,y)], "#A0AEC0")
            self.label((105,y), f"{z:.2f}", 12, "#5A6A81", anchor="rm", mono=True)
            self.label((2295,y), f"{z:.2f}", 12, "#5A6A81", anchor="lm", mono=True)
        callouts = (
            (("drill_tips","TIPS"),("skull_top","SKULL"),("screw_center","SCREW"),("chin","CHIN"),
             ("shoulder_joint","SHOULDER"),("waist","WAIST"),("dress_hem","HEM"),
             ("wrist","WRIST"),("sock_top","SOCK TOP"),("boot_cuff","BOOT CUFF")),
            (("ahoge_apex","AHOGE"),("hair_nape","NAPE"),("chest","CHEST"),
             ("hip","HIP"),("fingertips","FINGERTIPS"),("boot_arch","ARCH")),
        )
        for side, items in enumerate(callouts):
            for key, name in items:
                y = FLOOR-SCALE*Z[key]
                x_start, x_end = (117, 152) if side == 0 else (2248, 2283)
                for dash in range(x_start, x_end, 8):
                    self.line([(dash,y),(dash+4,y)], "#B3BECC")
                x = 16 if side == 0 else 2384
                anchor = "lm" if side == 0 else "rm"
                self.label((x,y-6), name, 10, "#53647B", bold=True, anchor=anchor)
                self.label((x,y+6), f"{Z[key]:.3f}", 10, "#53647B", anchor=anchor, mono=True)
        self.line([(67, 1076), (2333, 1076)], "#CED5E0")
        self.label((68, 1090), "SECTION JOINS", 12, bold=True)
        joins = BLUEPRINT["joints_and_seams"]
        entries = (("neck_head", "Neck / head"), ("neck_torso", "Neck / collar"),
                   ("shoulder_arm", "Shoulder / arm"), ("hip_leg", "Hip / leg"),
                   ("sock_boot", "Sock / boot"))
        for index, (key, name) in enumerate(entries):
            x = 68 + index*311
            lo, hi = joins[key]["z_overlap"]
            self.label((x,1113), name, 15, bold=True)
            self.label((x,1137), f"Z  {lo:.3f}–{hi:.3f} m", 13, "#506079", mono=True)
        x = 1766
        y = 1135
        self.label((x, 1090), "METRIC SCALE", 12, bold=True)
        for i in range(4):
            x0 = x+i*.1*SCALE
            self.box((x0,y,x0+.1*SCALE,y+6), "#526582" if i%2 == 0 else BG, "#526582")
        for value in (0,.2,.4):
            self.label((x+value*SCALE,y+12), f"{value:.1f} m", 11, "#506079", anchor="ma", mono=True)
        self.label((2332, 1115), "ART + ASSEMBLY", 13, bold=True, anchor="ra")
        self.label((2332, 1138), "Floor Z = 0.000 m", 12, "#506079", anchor="ra", mono=True)


class View:
    def __init__(self, sheet, origin, kind):
        self.sheet = sheet
        self.origin = origin
        self.kind = kind
        self.side = kind == "side"
        self.back = kind == "back"

    def project(self, xyz):
        points = np.asarray(xyz)
        horizontal = -points[..., 1] if self.side else points[..., 0]*(-1 if self.back else 1)
        return np.stack((horizontal, points[..., 2]), axis=-1)

    def contour(self, points):
        if self.side or self.back:
            return np.asarray(points) * [-1, 1]
        return np.asarray(points)

    def pixels(self, points):
        return [(round((self.origin+x*SCALE)*SUPERSAMPLE), round((FLOOR-z*SCALE)*SUPERSAMPLE))
                for x,z in points]

    def stroke(self, points, color, width, close=False):
        coords = self.pixels(points)
        if close:
            coords.append(coords[0])
        weight = max(1, round(width*SCALE*SUPERSAMPLE))
        self.sheet.draw.line(coords, fill=color, width=weight, joint="curve")
        if not close and weight > 2:
            for x,y in (coords[0],coords[-1]):
                radius = (weight-1)/2
                self.sheet.draw.ellipse((x-radius,y-radius,x+radius,y+radius), fill=color)

    def shape(self, points, key, width=.007, shade=None):
        points = np.asarray(points)
        coords = self.pixels(points)
        finish = PALETTE[key]
        self.sheet.draw.polygon(coords, fill=finish["base"])
        if shade is not None:
            x0 = min(x for x,y in coords)-1
            y0 = min(y for x,y in coords)-1
            x1 = max(x for x,y in coords)+2
            y1 = max(y for x,y in coords)+2
            mask = Image.new("1", (x1-x0,y1-y0))
            ImageDraw.Draw(mask).polygon([(x-x0,y-y0) for x,y in coords], fill=1)
            band = Image.new("1", mask.size)
            ImageDraw.Draw(band).polygon([(x-x0,y-y0) for x,y in self.pixels(shade)], fill=1)
            mask = ImageChops.logical_and(mask, band)
            self.sheet.image.paste(ImageColor.getrgb(finish["shadow"]), (x0,y0,x1,y1), mask)
        if width:
            self.stroke(points, INK, width, close=True)

    def band(self, points, style="edge", reverse=False):
        low, high = np.min(points,axis=0), np.max(points,axis=0)
        presets = {
            "edge":[[.89,1.25],[.84,.92],[.77,.66],[.84,.43],[.76,.20],[.62,-.11],
                    [1.20,-.18],[1.22,1.25]],
            "under":[[-.10,.73],[.09,.52],[.31,.35],[.55,.27],[.74,.35],
                     [.92,.51],[1.14,.77],[1.25,-.13],[-.24,-.13]],
            "hair":[[-.12,.33],[.14,.27],[.48,.16],[.78,.27],[.94,.58],
                    [1.1,.90],[1.23,-.18],[-.22,-.20]],
            "sole":[[-.15,.245],[.25,.250],[.68,.215],[.95,.32],[1.19,.43],
                    [1.21,-.14],[-.15,-.16]],
        }
        shape = np.asarray(presets[style])
        if reverse:
            shape[:,0] = 1-shape[:,0]
        return smooth(low+shape*(high-low), sharp=(0, len(shape)-2, len(shape)-1))

    def paint(self, points, key, width=.007, style="edge", reverse=False, sharp=()):
        points = smooth(points, sharp=sharp)
        self.shape(points,key,width,self.band(points,style,reverse) if style else None)

    def loft(self, stations, key, width=.007, style="edge", reverse=False):
        z, x, y, rx, ry = np.asarray(stations).T
        center, radius = (-y,ry) if self.side else ((-x if self.back else x),rx)
        left = smooth(np.column_stack((center-radius,z)), closed=False)
        right = smooth(np.column_stack((center+radius,z)), closed=False)
        outline = np.concatenate((left,right[::-1]))
        self.shape(outline,key,width,self.band(outline,style,reverse) if style else None)
        return left, right

    def centered(self, spec, **kwargs):
        return self.loft([(z,0,y,rx,ry) for z,rx,ry,y in spec["stations"]], spec["material"], **kwargs)

    def oval(self, center, rx, rz, key, width=0, style=None):
        points = circle(center,rx,rz)
        self.shape(points,key,width,self.band(points,style) if style else None)

    def bow(self, center, spec, side_factor=1):
        x,z = center
        w,h,t,r = (spec[key] for key in ("half_width_m","loop_height_m","tail_length_m","knot_radius_m"))
        w *= side_factor
        points = [[-.08,.04],[-.48,.63],[-1,1],[-.95,.08],[-1.03,-.47],[-.55,-.59],
                  [-.12,-.32],[.17,-.36],[.62,-.52],[1.00,-.25],[.93,.67],
                  [.70,.83],[.26,.37],[.06,.04]]
        loops = np.asarray(points)*[w,h]+[x,z]
        for sign in (-1,1):
            tail = [[x+sign*a*w,z+b*t] for a,b in ((.05,.06),(.34,-.24),(.63,-1),(.35,-.86),(.24,-1.05),(.10,-.61))]
            self.paint(tail,spec["material"],.004,style=None,sharp=(2,3,4))
        self.paint(loops,spec["material"],.004,"under")
        self.oval((x,z),r,r*.83,spec["material"],.003,"under")

    def boot(self, side):
        spec = BODY["platform_boots"]
        sign = -1 if self.back else 1
        x = spec["centers_x"][side]
        if self.side:
            outline = self.contour(spec["right_profile_yz"])
            sharp = (0,14,15,16,17,18)
        else:
            # Both frontal silhouettes use the same local shaft cross section.
            outline = np.asarray(spec["shaft_xz_relative"])
            outline[:,0] = (outline[:,0]*(1 if side=="left" else -1)+x)*sign
            sharp = (11,12)
        self.paint(outline,spec["material"],.008,"sole",sharp=sharp)
        if self.back:
            cuff = spec["cuff_z"]
            self.stroke(smooth([(sign*x,cuff-.018),(sign*x-.003,cuff*.58),
                                (sign*x-.007,cuff*.27)],False), PALETTE["dress_dark"]["shadow"],.004)
            return
        tongue = spec["tongue"]
        lo,hi = tongue["z_range"]
        w = tongue["width_m"]/2
        if self.side:
            panel = self.contour(tongue["profile_yz"])
        else:
            panel = [[x+u*w,lo+v*(hi-lo)] for u,v in
                     ((0,0),(-.69,.08),(-1,.43),(-.82,.73),(-.58,1),(.55,1),(.86,.73),(1,.42),(.65,.09))]
        self.paint(panel,tongue["material"],.004,"edge")
        laces = spec["x_laces"]
        for z in laces["z_centers"][:laces["count"]]:
            if self.side:
                profile = np.asarray(tongue["profile_yz"])
                forward = profile[:5]
                u = -np.interp(z,forward[:,1],forward[:,0])-.006
                spread = .006
            else:
                u = x
                spread = w*np.interp(z,[lo,lo+.028,lo+.065,hi],[.20,.67,.84,.60])
            h = laces["band_height_m"]/2
            for tilt in (-1,1):
                self.stroke([(u-spread,z-h*tilt),(u+spread,z+h*tilt)],
                            PALETTE[laces["material"]]["base"],laces["stroke_m"])
        bow = spec["boot_bows"]
        self.bow(self.project([x,bow["y"],bow["z"]]),bow,.44 if self.side else 1)

    def legs(self):
        for side in (("right",) if self.side else ("right","left")):
            spec = BODY["legs"]
            left,right = self.loft(spec["stations_z_x_y_rx_ry"][side],spec["material"],.007,
                                   reverse=(side=="right"))
            sock = BODY["calf_socks"]
            boundary = sock["z_range"][1]
            split = np.searchsorted(left[:,1],boundary)
            left,right = left[:split+1],right[:split+1]
            a,b = left[-1],right[-1]
            seam = smooth([a,[(a[0]+b[0])/2,a[1]-sock["projected_cuff_dip_m"]],b],False)
            outline = np.concatenate((left,seam,right[::-1]))
            self.shape(outline,sock["material"],0,self.band(outline,reverse=(side=="right")))
            # Sock exterior keeps the leg outline and adds only the material boundary.
            self.stroke(left,INK,.007)
            self.stroke(right,INK,.007)
            self.stroke(seam,INK,.0045)
            self.boot(side)

    def arm(self, side):
        spec = BODY["arms"]
        self.loft(spec["stations_z_x_y_rx_ry"][side],spec["material"],.007,
                  reverse=side=="right" and not self.side)
        glove = BODY["fingerless_gloves"]
        stations = glove["stations_z_x_y_rx_ry"][side]
        if not self.back:
            hand = BODY["white_inner_hands"]
            u,z = self.project(hand["centers"][side]["center"])
            rx, ry, rz = hand["radii_xyz"]
            w = ry if self.side else rx
            inner = 1 if self.side or side=="right" else -1
            thumb = hand["thumb_radius_m"]/w
            palm = [(u+inner*w*a,z+rz*b) for a,b in
                    ((-.65,.94),(.33,.98),(.83,.52),(1,.06),
                     (.72+thumb,-.10),(1.03,-.45),(.65,-.64),(.77,-.86),
                     (.30,-1),(-.28,-.98),(-.85,-.75),(-.99,-.22))]
            self.paint(palm,hand["material"],.005,"edge",reverse=inner==1)
            for index in range(hand["curled_fingers"]):
                fz = z-rz*(.47+index*.17)
                self.stroke(smooth([(u+inner*w*.22,fz+.003),(u+inner*w*.51,fz+.007),
                                    (u+inner*w*.77,fz)],False),INK,.0025)
        z,x,y,rx,ry = np.asarray(stations).T
        u = -y if self.side else x*(-1 if self.back else 1)
        w = ry if self.side else rx
        middle = u[0]
        left = smooth(np.column_stack((u-w,z)),False)
        right = smooth(np.column_stack((u+w,z)),False)
        scallops = glove["knuckle_scallops"]
        scalloped = []
        for i in range(1,scallops*2):
            f = i/(scallops*2)
            scalloped.append([right[0,0]*(1-f)+left[0,0]*f,
                              z[0]+(.000 if i%2 else .005)])
        if self.back:
            outline = np.concatenate((left,right[::-1],smooth([right[0],*scalloped,left[0]],False)))
        else:
            outer = -1 if self.side or side=="right" else 1
            cuff = [[u[-1]-outer*w[-1],z[-1]], [u[-1]+outer*w[-1],z[-1]]]
            edge = [[middle+outer*w[0]*(1-i/(scallops*2)),z[0]+(.002 if i%2 else .005)]
                    for i in range(1,scallops*2)]
            outline = smooth([*cuff,[u[2]+outer*w[2],z[2]],
                              [middle+outer*w[0],z[0]+.007],*edge,[middle,z[0]],
                              [u[2]-outer*w[2]*.30,z[2]],[u[-1]-outer*w[-1]*.52,z[-1]-.013]],
                             sharp=(0,1))
        self.shape(outline,glove["material"],.005,self.band(outline,"edge"))
        bow = BODY["wrist_bows"]
        self.bow(self.project(bow["centers"][side]["center"]),bow,.58 if self.side else 1)

    def torso(self):
        neck = BODY["neck"]
        lo,hi = neck["z_range"]
        r = neck["radius_m"]
        x,y = neck["center_xy"]
        self.loft([[lo,x,y,r,r],[hi,x,y,r,r]],neck["material"],.005)
        self.centered(BODY["dress_torso"],width=.0075,reverse=self.back)
        if not self.back:
            cut = BODY["chest_cutout"]
            points = self.project(cut["outline_xyz"])
            self.paint(points,cut["material"],.0035,style=None,sharp=(0,5))
            tie = cut["tie"]
            self.paint(self.project(tie["outline_xyz"]),tie["material"],.0025,style=None,sharp=(3,))
        else:
            self.stroke(smooth([(.001,.987),(.002,.960),(0,.925)],False),
                        PALETTE["dress_dark"]["shadow"],.004)
        choker = BODY["choker"]
        lo,hi = choker["z_range"]
        r = choker["radius_m"]
        spec = choker["spikes"]
        for angle in np.linspace(0,2*np.pi,spec["count"],endpoint=False):
            x,y = np.cos(angle),np.sin(angle)
            if (.0 < x if self.side else (.0 < -y if self.back else .0 < y)):
                continue
            u,z = self.project([x*r,y*r,spec["center_z"]])
            tip = self.project([x*(r+spec["length_m"]),y*(r+spec["length_m"]),z+.001])
            self.shape([[u,z-spec["base_radius_m"]],tip,[u,z+spec["base_radius_m"]]],
                       choker["material"],.002)
        self.paint([[-r,lo+.004],[0,lo],[r,lo+.004],[r,hi-.003],[0,hi],[-r,hi-.003]],
                   choker["material"],.004,"under",sharp=(0,2,3,5))
        for phase in (-.54,0,.54):
            u = r*phase
            z = spec["center_z"]
            self.shape([[u-.006,z+.003],[u+.002*np.sign(phase),z-.012],[u+.006,z+.003]],
                       choker["material"],.002)

    def drills(self):
        for side in (("right",) if self.side else ("right","left")):
            for tier in reversed(HEAD["twin_drills"][side]["tiers"]):
                key = "yz" if self.side else "xz"
                points = self.contour(tier[key])
                self.paint(points,"hair_mint",.008,"under",sharp=tier["sharp_"+key])

    def screw(self, data):
        center = self.project(data["center"])
        axis = data["axis"]
        r = data["radius_m"]
        face_factor = abs(axis[0] if self.side else axis[1])
        width = r*face_factor
        if self.back:
            offset = np.sign(center[0])*width*.33
            center = center+[offset,0]
            self.oval(center,width*.7,r,"metal_grey",.005,"under")
            return
        edge = np.sign(center[0]) if not self.side else -1
        self.oval(center+[data["thickness_m"]*edge*.37,0],width,r,"metal_grey",.006,"under")
        self.oval(center,width,r-data["bevel_m"]*.15,"metal_grey",.004,"under")
        angle = np.deg2rad(data["slot"]["angle_deg"])
        half = data["slot"]["length_m"]/2
        dx = half*np.cos(angle)*face_factor
        dz = half*np.sin(angle)
        self.stroke([center+[-dx,-dz],center+[dx,dz]],INK,data["slot"]["width_m"])

    def ahoge(self):
        spec = HEAD["ahoge"]
        if self.side:
            self.paint(self.contour(spec["yz_side_outline"]),spec["material"],.005,"edge")
        else:
            self.ahoge_ribbon(spec)
        gem = spec["gem"]
        rx,ry,rz = gem["radii_xyz"]
        u,z = self.project(gem["center"])
        self.oval((u,z),ry if self.side else rx,rz,gem["material"],.0045,"under")
        dot = circle([u-.006,z+.008],.0042,.0042)
        self.sheet.draw.polygon(self.pixels(dot),fill=PALETTE[gem["material"]]["highlight"])

    def ahoge_ribbon(self, spec):
        samples = smooth(spec["stations_xyz_r"],False)
        points = self.project(samples[:,:3])
        tangent = np.gradient(points,axis=0)
        normal = np.column_stack((-tangent[:,1],tangent[:,0]))
        normal /= np.maximum(np.linalg.norm(normal,axis=1)[:,None],1e-9)
        radii = samples[:,3,None]
        plus = points+normal*radii
        minus = points-normal*radii
        apex = Z["ahoge_apex"]
        outline = np.concatenate((plus,minus[::-1]))
        outline[:,1] = np.minimum(outline[:,1],apex)
        self.shape(outline,spec["material"],.005,np.concatenate((minus,points[::-1])))

    def glasses(self):
        spec = HEAD["glasses"]
        color = PALETTE[spec["material"]]["base"]
        radius = spec["radius_m"]
        width = spec["rim_diameter_m"]
        sides = ("right",) if self.side else ("left","right")
        if self.side:
            self.stroke(smooth(self.project(spec["right_temple_xyz"]),False),color,width)
        for side in sides:
            rim = spec["rims"][side]
            nx,ny,_ = rim["normal"]
            projection = abs(nx if self.side else ny)
            points = circle(self.project(rim["center"]),projection*radius,radius)
            self.stroke(points,color,width,close=True)
        if not self.side:
            self.stroke(smooth(self.project(spec["bridge_xyz"]),False),color,width*.86)

    def head(self):
        self.drills()
        self.centered(HEAD["cranium"],width=.0075,style="edge",reverse=self.side)
        cap = HEAD["hair_cap"]
        bangs = HEAD["bangs"]
        screws = HEAD["side_screws"]
        if self.back:
            for data in screws.values():
                self.screw(data)
            self.paint(self.contour(cap["xz_back"]),cap["material"],.0075,"hair")
            self.ahoge()
            return
        for eye in ([HEAD["eyes"]["right"]] if self.side else HEAD["eyes"].values()):
            rx,ry,rz = eye["radii_xyz"]
            self.oval(self.project(eye["center"]),ry if self.side else rx,rz,eye["material"])
        mouth = HEAD["mouth"]
        self.stroke(smooth(self.project(mouth["curve_xyz"]),False),
                    PALETTE[mouth["material"]]["base"],mouth["stroke_m"])
        if self.side:
            self.paint(self.contour(bangs["yz_side_perimeter"]),cap["material"],.0075,"hair",
                       reverse=True,sharp=(6,))
            self.screw(screws["right"])
            self.stroke(smooth(self.contour(bangs["yz_side_fringe"]),False),INK,.004)
            self.glasses()
        else:
            self.paint(bangs["xz_front"],bangs["material"],.0075,"hair",sharp=(0,8,11))
            # Faceplates interrupt the hair/attachment seam.
            for data in screws.values():
                self.screw(data)
            self.glasses()
        self.ahoge()

    def character(self):
        self.legs()
        if not self.side:
            for side in ("right","left"):
                self.arm(side)
        self.torso()
        if self.side:
            self.arm("right")
        self.head()


def main():
    sheet = Sheet()
    views = [View(sheet,x,kind) for x,kind in ((480,"front"),(1200,"side"),(1920,"back"))]
    sheet.layout(views)
    for view in views:
        view.character()
    sheet.image.resize(SIZE, Image.Resampling.LANCZOS).save(ROOT / "turnaround_3view.png",
                                                           dpi=(300,300))


if __name__ == "__main__":
    main()
