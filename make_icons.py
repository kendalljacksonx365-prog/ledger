import zlib, struct

def png_bytes(width, height, pixels_rgba):
    def chunk(tag, data):
        c = tag + data
        return struct.pack(">I", len(data)) + c + struct.pack(">I", zlib.crc32(c) & 0xffffffff)

    sig = b"\x89PNG\r\n\x1a\n"
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    raw = bytearray()
    for y in range(height):
        raw.append(0)
        row = pixels_rgba[y * width * 4:(y + 1) * width * 4]
        raw.extend(row)
    idat = zlib.compress(bytes(raw), 9)
    return sig + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


def hex_to_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def make_icon(size, path, padding_frac=0.12):
    bg = hex_to_rgb("14171A")
    accent = hex_to_rgb("C9A227")
    px = bytearray(size * size * 4)

    def set_px(x, y, rgb, a=255):
        if 0 <= x < size and 0 <= y < size:
            i = (y * size + x) * 4
            px[i] = rgb[0]; px[i+1] = rgb[1]; px[i+2] = rgb[2]; px[i+3] = a

    # background fill with slightly rounded corners
    radius = size * 0.18
    for y in range(size):
        for x in range(size):
            cx = min(max(x, radius), size - radius)
            cy = min(max(y, radius), size - radius)
            dx, dy = x - cx, y - cy
            if dx * dx + dy * dy <= radius * radius or (radius <= x <= size - radius) or (radius <= y <= size - radius):
                set_px(x, y, bg)

    # barbell glyph: two plates connected by a bar, centered, within safe zone
    pad = size * padding_frac
    cx0, cy0 = size / 2, size / 2
    bar_h = size * 0.09
    bar_w = size - 2 * pad - size * 0.16
    plate_r = size * 0.17
    plate_cx_offset = bar_w / 2

    # horizontal bar
    for y in range(int(cy0 - bar_h / 2), int(cy0 + bar_h / 2)):
        for x in range(int(cx0 - bar_w / 2), int(cx0 + bar_w / 2)):
            set_px(x, y, accent)

    # plates (two circles at each end, slightly taller than the bar)
    for side in (-1, 1):
        pcx = cx0 + side * plate_cx_offset
        pcy = cy0
        for y in range(int(pcy - plate_r), int(pcy + plate_r) + 1):
            for x in range(int(pcx - plate_r * 0.55), int(pcx + plate_r * 0.55) + 1):
                dx = (x - pcx) / (plate_r * 0.55)
                dy = (y - pcy) / plate_r
                if dx * dx + dy * dy <= 1.0:
                    set_px(x, y, accent)

    data = png_bytes(size, size, bytes(px))
    with open(path, "wb") as f:
        f.write(data)
    print("wrote", path, size)


make_icon(512, "icons/icon-512.png")
make_icon(192, "icons/icon-192.png")
make_icon(180, "icons/apple-touch-icon.png", padding_frac=0.16)
