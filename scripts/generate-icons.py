"""Rasterize the existing five-pip brand mark with the Python standard library.

Run from any directory: python scripts/generate-icons.py
Opaque background and inset dots keep the mark within maskable icon safe areas.
"""
from pathlib import Path
import math
import struct
import zlib

OUTPUT = Path(__file__).resolve().parents[1] / "public" / "icons"


def chunk(kind, payload):
    return struct.pack(">I", len(payload)) + kind + payload + struct.pack(">I", zlib.crc32(kind + payload))


def icon(size):
    background, foreground = (217, 78, 61), (255, 248, 236)
    centers = [(x * size / 64, y * size / 64) for x, y in [(20, 20), (44, 20), (32, 32), (20, 44), (44, 44)]]
    radius = 5 * size / 64
    pixels = bytearray()
    for y in range(size):
        pixels.append(0)  # PNG scanline filter
        for x in range(size):
            distance = min(math.hypot(x + .5 - cx, y + .5 - cy) for cx, cy in centers)
            alpha = max(0, min(1, radius + .5 - distance))
            pixels.extend(round(a + (b - a) * alpha) for a, b in zip(background, foreground))
    header = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(pixels)) + chunk(b"IEND", b"")


if __name__ == "__main__":
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for name, size in [("apple-touch-icon.png", 180), ("icon-192.png", 192), ("icon-512.png", 512), ("icon-maskable-512.png", 512)]:
        (OUTPUT / name).write_bytes(icon(size))
        print(f"{name}: {size}x{size}")
