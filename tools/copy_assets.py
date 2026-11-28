"""Copia y optimiza los assets visuales de Godot a ArkanaMobile/src/assets.

Uso: python3 -I copy_assets.py <ruta_godot_arkana> <ruta_ArkanaMobile>
"""
import shutil
import sys
from pathlib import Path

from PIL import Image

src, app = Path(sys.argv[1]), Path(sys.argv[2])
dst = app / "src/assets"


def resize(p_in, p_out, size, fmt, **kw):
    p_out.parent.mkdir(parents=True, exist_ok=True)
    im = Image.open(p_in)
    im.thumbnail((size, size), Image.LANCZOS)
    if fmt == "JPEG":
        im = im.convert("RGB")
    im.save(p_out, fmt, **kw)


# Ilustraciones de carta 1024 -> 512 (suficiente para una carta de ~360 px de ancho a 2-3x)
slugs = []
for p in sorted((src / "assets/cards").glob("*.jpg")):
    slugs.append(p.stem)
    resize(p, dst / "cards/art" / p.name, 512, "JPEG", quality=85, optimize=True)

# Capas para el escenario de combate (sujeto recortado + halo), 768 -> 384
for p in sorted((src / "assets/cards_fx").glob("*.png")):
    resize(p, dst / "cards/fx" / p.name, 384, "PNG", optimize=True)

# Fondos 864x1536 -> 720x1280 (~50 KB): cargan al instante y se precargan los tres
for p in (src / "assets/backgrounds").glob("*.jpg"):
    (dst / "backgrounds").mkdir(parents=True, exist_ok=True)
    Image.open(p).convert("RGB").resize((720, 1280), Image.LANCZOS).save(dst / "backgrounds" / p.name, "JPEG", quality=80, optimize=True)

# UI, efectos, fuentes y audio sin cambios
# Audio: OGG de Godot -> MP3 (Android + iOS), con ffmpeg
import subprocess
(dst / "audio").mkdir(parents=True, exist_ok=True)
for p in (src / "assets/audio").glob("*.ogg"):
    br = "96k" if p.stem.startswith("music_") else "112k"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(p), "-ac", "2", "-ar", "44100", "-b:a", br,
                    str(dst / "audio" / (p.stem + ".mp3"))], check=True)

for sub, pattern in (("ui", "*.png"), ("effects", "*.png"), ("fonts", "*.ttf")):
    (dst / sub).mkdir(parents=True, exist_ok=True)
    for p in (src / "assets" / sub).glob(pattern):
        shutil.copy2(p, dst / sub / p.name)

# Mapa slug -> require() (Metro necesita rutas estáticas)
def camel(s):
    return s

lines = [
    "// GENERADO por tools/copy_assets.py a partir de Proyecto_ARKANA_V3 (no editar a mano).",
    "// Arte empaquetado en la app; la API devuelve `slug` y aquí se resuelve la imagen.",
    "import { ImageSourcePropType } from 'react-native';",
    "",
    "export const CARD_ART: Record<string, ImageSourcePropType> = {",
]
lines += [f"  {s}: require('./art/{s}.jpg')," for s in slugs]
lines += ["};", "", "// Capas para el escenario de combate (sujeto recortado y halo de color)",
          "export const CARD_LAYERS: Record<string, { subject: ImageSourcePropType; halo: ImageSourcePropType }> = {"]
lines += [f"  {s}: {{ subject: require('./fx/{s}_subject.png'), halo: require('./fx/{s}_halo.png') }},"
          for s in slugs if (dst / f"cards/fx/{s}_subject.png").exists()]
lines += ["};", ""]
(dst / "cards/index.ts").write_text("\n".join(lines), encoding="utf-8")
print(len(slugs), "cartas")

# meta.json (nombre/elemento/rareza por slug, solo para decorar menús) se genera desde
# arkana-backend/seed-cartas-v3.sql; ver la nota en src/assets/cards/README.
