"""
4K UHD (3840x2160) edge-aware luminance detail mastering pipeline.
Uses pure Pillow + NumPy (no heavy ML dependencies) to upscale 16:9 matte paintings
with multi-scale unsharp clarity masked away from smooth skies/water, preventing noise
and halos while making rocks, foliage, snow ridges, and ripples razor-sharp at 4K.
"""
import os
import sys
import numpy as np
from PIL import Image, ImageFilter

TARGET_W = 3840
TARGET_H = 2160


def center_crop_to_16_9(im: Image.Image) -> Image.Image:
    w, h = im.size
    target_ratio = 16.0 / 9.0
    ratio = w / h
    if abs(ratio - target_ratio) < 0.005:
        return im
    if ratio > target_ratio:
        new_w = int(round(h * target_ratio))
        left = (w - new_w) // 2
        return im.crop((left, 0, left + new_w, h))
    new_h = int(round(w / target_ratio))
    top = (h - new_h) // 2
    return im.crop((0, top, w, top + new_h))


def enhance_luminance_4k(im: Image.Image) -> Image.Image:
    # Stage 1: progressive Lanczos upscale to 3840x2160
    im = center_crop_to_16_9(im.convert("RGB"))
    w, h = im.size
    if w < TARGET_W * 0.65:
        mid_w = int(round(w * 1.65))
        mid_h = int(round(h * 1.65))
        im = im.resize((mid_w, mid_h), Image.Resampling.LANCZOS)
    if im.size != (TARGET_W, TARGET_H):
        im = im.resize((TARGET_W, TARGET_H), Image.Resampling.LANCZOS)

    # Separate luminance (Y) from chroma (Cb, Cr) so sharpening never causes color fringes
    arr = np.asarray(im, dtype=np.float32)
    y = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    cb = arr[:, :, 2] - y
    cr = arr[:, :, 0] - y

    # Build PIL float/uint8 luminance for ultra-fast C-level Gaussian blurs
    y_img = Image.fromarray(np.clip(y, 0, 255).astype(np.uint8), mode="L")
    blur_fine = np.asarray(y_img.filter(ImageFilter.GaussianBlur(radius=1.15)), dtype=np.float32)
    blur_mid = np.asarray(y_img.filter(ImageFilter.GaussianBlur(radius=3.4)), dtype=np.float32)
    blur_broad = np.asarray(y_img.filter(ImageFilter.GaussianBlur(radius=9.0)), dtype=np.float32)

    # Compute local detail magnitude mask so dark calm sky/ocean stays silky-clean
    gx = np.abs(np.diff(blur_fine, axis=1, prepend=blur_fine[:, :1]))
    gy = np.abs(np.diff(blur_fine, axis=0, prepend=blur_fine[:1, :]))
    grad = np.sqrt(gx * gx + gy * gy)
    # Softly ramp from 0.08 (smooth sky) to 1.0 (textured rock/foliage/waves)
    detail_mask = np.clip((grad - 1.1) / 8.5, 0.06, 1.0)

    # Multi-scale detail residuals with gentle anti-halo clamping
    d_fine = np.clip(y - blur_fine, -18.0, 18.0)
    d_mid = np.clip(y - blur_mid, -22.0, 22.0)
    d_broad = np.clip(y - blur_broad, -16.0, 16.0)

    # Subtle cinematic clarity + crisp fine edge recovery
    y_out = y + detail_mask * (0.88 * d_fine + 0.34 * d_mid) + 0.09 * d_broad
    y_out = np.clip(y_out, 0.0, 255.0)

    # Gentle chroma micro-clean (subtle boost to preserve rich matte-painting hues)
    chroma_boost = 1.04
    r_out = np.clip(y_out + cr * chroma_boost, 0.0, 255.0)
    b_out = np.clip(y_out + cb * chroma_boost, 0.0, 255.0)
    g_out = np.clip((y_out - 0.299 * r_out - 0.114 * b_out) / 0.587, 0.0, 255.0)

    out_arr = np.stack([r_out, g_out, b_out], axis=2).astype(np.uint8)
    return Image.fromarray(out_arr, mode="RGB")


def process_file(src_path: str, dst_path: str) -> None:
    im = Image.open(src_path)
    orig_size = im.size
    out = enhance_luminance_4k(im)
    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    ext = os.path.splitext(dst_path)[1].lower()
    if ext == ".webp":
        out.save(dst_path, "WEBP", quality=92, method=4)
    elif ext in (".jpg", ".jpeg"):
        out.save(dst_path, "JPEG", quality=94, subsampling=0, optimize=True, progressive=True)
    else:
        out.save(dst_path)
    sz_mb = os.path.getsize(dst_path) / (1024 * 1024)
    print(f"OK: {os.path.basename(src_path)} {orig_size} -> {os.path.basename(dst_path)} {out.size} ({sz_mb:.2f} MB)")


def main() -> None:
    if len(sys.argv) >= 3 and len(sys.argv) % 2 == 1:
        pairs = [(sys.argv[i], sys.argv[i + 1]) for i in range(1, len(sys.argv), 2)]
        for src, dst in pairs:
            process_file(src, dst)
    else:
        print("Usage: python scripts/upscale_4k.py <src1> <dst1> [<src2> <dst2> ...]")
        sys.exit(1)


if __name__ == "__main__":
    main()
