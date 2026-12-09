"""Genera los iconos de public/icons/ a partir de resources/icon.png (requiere Pillow y NumPy).

Uso: npm run icons
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'resources' / 'icon.png'
OUT = ROOT / 'public' / 'icons'

# Colores planos del dibujo: fondo, terracota y frambuesa.
COLS = np.array([(247, 228, 220), (190, 78, 57), (175, 65, 100)])


def flatten(im: Image.Image) -> Image.Image:
    """Quita el grano de la imagen: cada píxel cercano a un color plano pasa a ese color."""
    a = np.array(im.convert('RGB')).astype(int)
    d = np.abs(a[:, :, None, :] - COLS[None, None, :, :]).sum(3)
    m = d.min(2) < 60
    a[m] = COLS[d.argmin(2)[m]]
    return Image.fromarray(a.astype('uint8'))


def save(src: Image.Image, size: int, name: str, scale: float = 1.0) -> None:
    inner = round(size * scale)
    im = Image.new('RGB', (size, size), tuple(int(c) for c in COLS[0]))
    im.paste(src.resize((inner, inner), Image.LANCZOS), ((size - inner) // 2, (size - inner) // 2))
    im.save(OUT / name, optimize=True)


src = flatten(Image.open(SRC))
save(src, 512, 'icon-512.png')
save(src, 192, 'icon-192.png')
save(src, 180, 'apple-touch-icon.png')
save(src, 32, 'favicon-32.png')
# Maskable: la zona segura es un círculo del 80 %; se reduce para que el lazo no se recorte.
save(src, 512, 'icon-maskable-512.png', scale=0.86)
print('Iconos generados en', OUT)
