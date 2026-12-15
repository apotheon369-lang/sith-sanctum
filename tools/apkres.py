"""Write Android binary XML (AXML), a minimal resources.arsc and the app icon, without aapt2.
Usage: apkres.py <outdir>  -> outdir/AndroidManifest.xml, resources.arsc, res/..."""
import os, struct, sys
from PIL import Image, ImageDraw, ImageFilter

ANDROID_NS = "http://schemas.android.com/apk/res/android"
ATTR = {  # android.R.attr ids (from android.jar)
    "theme": 0x01010000, "label": 0x01010001, "icon": 0x01010002, "name": 0x01010003,
    "exported": 0x01010010, "configChanges": 0x0101001f, "launchMode": 0x0101001d,
    "drawable": 0x01010199, "minSdkVersion": 0x0101020c, "versionCode": 0x0101021b, "versionName": 0x0101021c,
    "windowSoftInputMode": 0x0101022b, "targetSdkVersion": 0x01010270, "allowBackup": 0x01010280,
    "hardwareAccelerated": 0x010102d3, "roundIcon": 0x0101052c, "requestLegacyExternalStorage": 0x01010603,
}
T_REF, T_STR, T_DEC, T_HEX, T_BOOL = 0x01, 0x03, 0x10, 0x11, 0x12


def string_pool(strings):
    """UTF-16 string pool chunk."""
    offs, data = [], b""
    for s in strings:
        offs.append(len(data))
        u = s.encode("utf-16-le")
        n = len(u) // 2
        data += (struct.pack("<HH", 0x8000 | (n >> 16), n & 0xFFFF) if n > 0x7FFF else struct.pack("<H", n)) + u + b"\0\0"
    while len(data) % 4: data += b"\0"
    hdr = 28
    start = hdr + 4 * len(strings)
    body = b"".join(struct.pack("<I", o) for o in offs) + data
    return struct.pack("<HHIIIIII", 0x0001, hdr, hdr + len(body), len(strings), 0, 0, start, 0) + body


class AXML:
    """el = (tag, [(name, type, value)], [children]); android-namespaced attrs are those in ATTR."""
    def __init__(self, root):
        self.root = root
        attrs, others = [], []
        def walk(e):
            tag, at, kids = e
            for (n, _, v) in at:
                if n in ATTR and n not in attrs: attrs.append(n)
            for (n, t, v) in at:
                if n not in ATTR and n not in others: others.append(n)
                if t == T_STR and v not in others: others.append(v)
            if tag not in others: others.append(tag)
            for k in kids: walk(k)
        walk(root)
        attrs.sort(key=lambda n: ATTR[n])
        self.strings = attrs + [s for s in others + ["android", ANDROID_NS] if s not in attrs]
        self.strings = list(dict.fromkeys(self.strings))
        self.nattr = len(attrs)

    def idx(self, s): return self.strings.index(s)

    def build(self):
        S = self.idx
        chunks = []
        resmap = b"".join(struct.pack("<I", ATTR[n]) for n in self.strings[: self.nattr])
        chunks.append(struct.pack("<HHI", 0x0180, 8, 8 + len(resmap)) + resmap)
        chunks.append(struct.pack("<HHIIIII", 0x0100, 16, 24, 1, 0xFFFFFFFF, S("android"), S(ANDROID_NS)))
        def el(e):
            tag, at, kids = e
            at = sorted(at, key=lambda a: ATTR.get(a[0], 0xFFFFFFFF))
            ab = b""
            for (n, t, v) in at:
                ns = S(ANDROID_NS) if n in ATTR else 0xFFFFFFFF
                if t == T_STR: raw, data = S(v), S(v)
                elif t == T_BOOL: raw, data = 0xFFFFFFFF, 0xFFFFFFFF if v else 0
                else: raw, data = 0xFFFFFFFF, v
                ab += struct.pack("<IIIHBBI", ns, S(n), raw, 8, 0, t, data)
            body = struct.pack("<IIHHHHHH", 0xFFFFFFFF, S(tag), 20, 20, len(at), 0, 0, 0) + ab
            chunks.append(struct.pack("<HHIII", 0x0102, 16, 16 + len(body), 1, 0xFFFFFFFF) + body)
            for k in kids: el(k)
            chunks.append(struct.pack("<HHIIIII", 0x0103, 16, 24, 1, 0xFFFFFFFF, 0xFFFFFFFF, S(tag)))
        el(self.root)
        chunks.append(struct.pack("<HHIIIII", 0x0101, 16, 24, 1, 0xFFFFFFFF, S("android"), S(ANDROID_NS)))
        body = string_pool(self.strings) + b"".join(chunks)
        return struct.pack("<HHI", 0x0003, 8, 8 + len(body)) + body


def config(density=0, sdk=0):
    c = bytearray(64)
    struct.pack_into("<I", c, 0, 64)
    struct.pack_into("<H", c, 14, density)
    struct.pack_into("<H", c, 24, sdk)
    return bytes(c)


def arsc(package, entries):
    """entries: list of (key, {config_bytes: path}) for type 'drawable' (type id 1)."""
    paths = []
    for _, m in entries:
        for p in m.values():
            if p not in paths: paths.append(p)
    keys = [k for k, _ in entries]
    configs = []
    for _, m in entries:
        for c in m:
            if c not in configs: configs.append(c)
    # typeSpec
    flags = []
    for _, m in entries:
        f = 0
        if len(m) > 1 or any(struct.unpack_from("<H", c, 14)[0] for c in m): f |= 0x0100
        if any(struct.unpack_from("<H", c, 24)[0] for c in m): f |= 0x0400
        flags.append(f)
    spec = struct.pack("<HHIBBHI", 0x0202, 16, 16 + 4 * len(keys), 1, 0, 0, len(keys)) + b"".join(struct.pack("<I", f) for f in flags)
    types = b""
    for c in configs:
        offs, data = [], b""
        for i, (k, m) in enumerate(entries):
            if c in m:
                offs.append(len(data))
                data += struct.pack("<HHI", 8, 0, i) + struct.pack("<HBBI", 8, 0, T_STR, paths.index(m[c]))
            else: offs.append(0xFFFFFFFF)
        hdr = 20 + len(c)
        start = hdr + 4 * len(keys)
        body = b"".join(struct.pack("<I", o) for o in offs) + data
        types += struct.pack("<HHIBBHII", 0x0201, hdr, hdr + len(body), 1, 0, 0, len(keys), start) + c + body
    tpool, kpool = string_pool(["drawable"]), string_pool(keys)
    name = package.encode("utf-16-le").ljust(256, b"\0")
    hdr = 288
    pkg_body = tpool + kpool + spec + types
    pkg = struct.pack("<HHII", 0x0200, hdr, hdr + len(pkg_body), 0x7F) + name + struct.pack("<IIIII", hdr, 1, hdr + len(tpool), len(keys), 0) + pkg_body
    gpool = string_pool(paths)
    body = gpool + pkg
    return struct.pack("<HHII", 0x0002, 12, 12 + len(body), 1) + body


def icons(out):
    S = 432
    # background: deep void with crimson/violet nebula
    bg = Image.new("RGB", (S, S), (8, 6, 14))
    glow = Image.new("RGB", (S, S), (0, 0, 0)); d = ImageDraw.Draw(glow)
    d.ellipse((40, 20, 300, 280), fill=(120, 14, 44)); d.ellipse((180, 200, 440, 460), fill=(70, 22, 120))
    bg = Image.blend(bg, glow.filter(ImageFilter.GaussianBlur(70)), 0.75)
    # foreground: neon diamond sigil in the 66dp safe zone (264px centered)
    fg = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    def diamond(r, inset=0):
        c = S / 2
        return [(c, c - r + inset), (c + r - inset, c), (c, c + r - inset), (c - r + inset, c)]
    halo = Image.new("RGBA", (S, S), (0, 0, 0, 0)); hd = ImageDraw.Draw(halo)
    hd.polygon(diamond(124), fill=(255, 42, 85, 200))
    fg = Image.alpha_composite(fg, halo.filter(ImageFilter.GaussianBlur(28)))
    # gradient fill crimson -> violet
    grad = Image.new("RGBA", (S, S))
    for y in range(S):
        t = min(1, max(0, (y - 100) / 232))
        col = (int(255 * (1 - t) + 150 * t), int(30 * (1 - t) + 60 * t), int(60 * (1 - t) + 255 * t), 255)
        ImageDraw.Draw(grad).line([(0, y), (S, y)], fill=col)
    mask = Image.new("L", (S, S), 0); ImageDraw.Draw(mask).polygon(diamond(116), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(1.2))
    fg.paste(grad, (0, 0), mask)
    # inner cut + core
    inner = Image.new("L", (S, S), 0); ImageDraw.Draw(inner).polygon(diamond(70), fill=255)
    fg.paste(Image.new("RGBA", (S, S), (12, 8, 20, 255)), (0, 0), inner.filter(ImageFilter.GaussianBlur(1)))
    core_glow = Image.new("RGBA", (S, S), (0, 0, 0, 0)); ImageDraw.Draw(core_glow).polygon(diamond(28), fill=(255, 120, 150, 255))
    fg = Image.alpha_composite(fg, core_glow.filter(ImageFilter.GaussianBlur(10)))
    core = Image.new("RGBA", (S, S), (0, 0, 0, 0)); ImageDraw.Draw(core).polygon(diamond(21), fill=(255, 235, 240, 255))
    fg = Image.alpha_composite(fg, core)
    os.makedirs(f"{out}/res/drawable-nodpi-v4", exist_ok=True)
    fg.save(f"{out}/res/drawable-nodpi-v4/icon_fg.png", optimize=True)
    bg.save(f"{out}/res/drawable-nodpi-v4/icon_bg.png", optimize=True)
    # legacy: rounded square, 192px
    leg = Image.alpha_composite(bg.convert("RGBA"), fg).resize((192, 192), Image.LANCZOS)
    m = Image.new("L", (192, 192), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, 191, 191), radius=46, fill=255)
    leg.putalpha(m)
    leg.save(f"{out}/res/drawable-nodpi-v4/icon.png", optimize=True)
    Image.alpha_composite(bg.convert("RGBA"), fg).save(f"{out}/icon-preview.png")


def main(out):
    os.makedirs(out, exist_ok=True)
    icons(out)
    ICON = 0x7F010000
    pkg = "com.sith.sanctum"
    perms = ["android.permission.MANAGE_EXTERNAL_STORAGE", "android.permission.READ_EXTERNAL_STORAGE",
             "android.permission.WRITE_EXTERNAL_STORAGE", "android.permission.INTERNET"]
    # theme 0x01030009 is Theme.Black.NoTitleBar: no grey flash at launch
    manifest = ("manifest", [("package", T_STR, pkg), ("versionCode", T_DEC, int(os.environ.get("VCODE", "1"))), ("versionName", T_STR, os.environ.get("VNAME", "1.0"))], [
        ("uses-sdk", [("minSdkVersion", T_DEC, 24), ("targetSdkVersion", T_DEC, 34)], []),
        *[("uses-permission", [("name", T_STR, p)], []) for p in perms],
        ("application", [("label", T_STR, "SITH SANCTUM"), ("icon", T_REF, ICON), ("roundIcon", T_REF, ICON),
                         ("allowBackup", T_BOOL, False), ("hardwareAccelerated", T_BOOL, True),
                         ("theme", T_REF, 0x01030009),
                         ("requestLegacyExternalStorage", T_BOOL, True)], [
            ("activity", [("name", T_STR, pkg + ".MainActivity"), ("exported", T_BOOL, True), ("launchMode", T_DEC, 2),
                          ("configChanges", T_HEX, 0xFB0), ("windowSoftInputMode", T_HEX, 0x10)], [
                ("intent-filter", [], [
                    ("action", [("name", T_STR, "android.intent.action.MAIN")], []),
                    ("category", [("name", T_STR, "android.intent.category.LAUNCHER")], []),
                ]),
            ]),
        ]),
    ])
    open(f"{out}/AndroidManifest.xml", "wb").write(AXML(manifest).build())
    adaptive = ("adaptive-icon", [], [("background", [("drawable", T_REF, 0x7F010002)], []), ("foreground", [("drawable", T_REF, 0x7F010001)], [])])
    os.makedirs(f"{out}/res/drawable-anydpi-v26", exist_ok=True)
    open(f"{out}/res/drawable-anydpi-v26/icon.xml", "wb").write(AXML(adaptive).build())
    nodpi, anyv26 = config(density=0xFFFF, sdk=4), config(density=0xFFFE, sdk=26)
    table = arsc(pkg, [
        ("icon", {nodpi: "res/drawable-nodpi-v4/icon.png", anyv26: "res/drawable-anydpi-v26/icon.xml"}),
        ("icon_fg", {nodpi: "res/drawable-nodpi-v4/icon_fg.png"}),
        ("icon_bg", {nodpi: "res/drawable-nodpi-v4/icon_bg.png"}),
    ])
    open(f"{out}/resources.arsc", "wb").write(table)


if __name__ == "__main__":
    main(sys.argv[1])
