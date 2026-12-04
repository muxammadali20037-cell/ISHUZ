"""
Egasi bergan logotipdan belgini (portfel + galstuk + ko'k xabar pufagi) fonidan ajratib oladi — bir marta ishlatiladi.
  python3 scripts/brand/extract-mark.py        (kerak: opencv-python, numpy, scipy)

Manba: scripts/brand/source/ishtopdim-original.png (1024×1024, to'q ko'k fon va shisha doira — egasi bergan rasm, 2026-12-04).
Natija: scripts/brand/source/ishtopdim-mark-cut.png (1024×1024, belgi o'z joyida, foni shaffof) — build-brand.py shundan o'qiydi.
Belgining o'zi (rang, shakl) o'zgartirilmaydi: faqat fon olib tashlanadi.

Usul — OpenCV GrabCut, ikki marta:
  1) korpus va pufak — belgini o'rab turgan to'rtburchakdan;
  2) dasta (fonga yaqin to'q rang, 1-bosqich uni yo'qotadi) — korpus "aniq belgi" deb berilgan urug'li niqobdan,
     faqat dasta joylashgan oraliqdan olinadi.
So'ng kichik teshiklar to'ldiriladi, mayda bo'laklar tashlanadi, chet 3×3 silliqlanadi.
"""
from __future__ import annotations

import os

import cv2
import numpy as np
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SOURCE = os.path.join(ROOT, "scripts/brand/source/ishtopdim-original.png")
OUT = os.path.join(ROOT, "scripts/brand/source/ishtopdim-mark-cut.png")

BODY_RECT = (235, 250, 560, 560)  # x, y, eni, bo'yi — korpus va pufak shu ichida
HANDLE = (slice(262, 362), slice(370, 660))  # dasta: qatorlar, ustunlar
AROUND = (slice(230, 820), slice(220, 810))  # belgi bo'lishi mumkin bo'lgan oraliq


def grabcut(img: np.ndarray, mask: np.ndarray, rect: tuple[int, int, int, int] | None) -> np.ndarray:
    bg = np.zeros((1, 65), np.float64)
    fg = np.zeros((1, 65), np.float64)
    mode = cv2.GC_INIT_WITH_RECT if rect else cv2.GC_INIT_WITH_MASK
    cv2.grabCut(img, mask, rect, bg, fg, 8, mode)
    return (mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)


def main() -> None:
    src = cv2.imread(SOURCE)
    h, w = src.shape[:2]

    body = grabcut(src, np.zeros((h, w), np.uint8), BODY_RECT)

    seeded = np.full((h, w), cv2.GC_BGD, np.uint8)
    seeded[AROUND] = cv2.GC_PR_BGD
    seeded[HANDLE] = cv2.GC_PR_FGD
    seeded[body] = cv2.GC_FGD
    handle = grabcut(src, seeded, None)
    only_handle = np.zeros_like(handle)
    only_handle[HANDLE] = True
    mask = body | (handle & only_handle)

    holes, n = ndimage.label(~mask)
    for i in range(1, n + 1):
        region = holes == i
        if region.sum() < 800:
            mask |= region
    parts, n = ndimage.label(mask)
    sizes = ndimage.sum(mask, parts, range(1, n + 1))
    mask = np.isin(parts, [i + 1 for i, s in enumerate(sizes) if s > 1500])

    alpha = cv2.GaussianBlur(mask.astype(np.uint8) * 255, (3, 3), 0)
    bgra = np.dstack([src, alpha])
    bgra[alpha == 0] = 0  # shaffof joyda fon ranglari saqlanmasin (fayl kichikroq)
    cv2.imwrite(OUT, bgra)
    ys, xs = np.nonzero(alpha)
    print(f"ok: {os.path.relpath(OUT, ROOT)}  belgi: x {xs.min()}–{xs.max()}, y {ys.min()}–{ys.max()}")


if __name__ == "__main__":
    main()
