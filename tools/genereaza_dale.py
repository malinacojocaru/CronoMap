"""Generează dalele hărților vechi pentru aplicație.

Citește imaginile din data/harti/ și punctele de control din data/georeferentiere/
(format QGIS .points) și scrie dale WebP în public/harti/{an}/{z}/{x}/{y}.webp,
plus lista hărților în public/harti/harti.json.
"""
import csv
import json
import math
import shutil
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parents[1]
IESIRE = ROOT / "public" / "harti"
LUME = 20037508.342789244  # jumătate din latura lumii în EPSG:3857
DALA = 256
ZOOM_MIN = 8

# conturul util al fiecărei foi, în pixeli (fără marginile de hârtie), și zoom-ul maxim
HARTI = {
    1900: {"zoom": 15, "contur": [(62, 62), (2342, 62), (2342, 1696), (62, 1696)]},
    1911: {"zoom": 17, "contur": [(75, 75), (9925, 75), (9925, 8400), (75, 8400)]},
    1934: {
        "zoom": 13,
        "contur": [(60, 96), (580, 92), (1010, 102), (1115, 119), (1632, 101), (1898, 111),
                   (1922, 640), (1940, 1260), (1947, 1950), (1950, 2602), (1000, 2610), (68, 2596), (54, 1300)],
    },
}


def citeste_puncte(cale: Path) -> tuple[np.ndarray, np.ndarray]:
    with cale.open(encoding="utf-8") as fisier:
        randuri = list(csv.DictReader(r for r in fisier if not r.startswith("#")))
    randuri = [r for r in randuri if r["enable"] == "1"]
    harta = np.array([[float(r["mapX"]), float(r["mapY"])] for r in randuri])
    pixeli = np.array([[float(r["sourceX"]), -float(r["sourceY"])] for r in randuri])
    return harta, pixeli


def potrivire_afina(pixeli: np.ndarray, harta: np.ndarray) -> np.ndarray:
    """Matricea 3x3 pixel -> EPSG:3857 (polinom de gradul 1, cele mai mici pătrate)."""
    a = np.column_stack([pixeli, np.ones(len(pixeli))])
    coef, *_ = np.linalg.lstsq(a, harta, rcond=None)
    return np.vstack([coef.T, [0, 0, 1]])


def genereaza(an: int, setari: dict) -> dict:
    harta, pixeli = citeste_puncte(ROOT / "data" / "georeferentiere" / f"bucuresti_{an}.points")
    pixel_la_harta = potrivire_afina(pixeli, harta)
    harta_la_pixel = np.linalg.inv(pixel_la_harta)

    imagine = Image.open(ROOT / "data" / "harti" / f"bucuresti_{an}.jpg").convert("RGBA")
    masca = Image.new("L", imagine.size, 0)
    ImageDraw.Draw(masca).polygon(setari["contur"], fill=255)
    imagine.putalpha(masca)

    colturi = (pixel_la_harta @ np.column_stack([setari["contur"], np.ones(len(setari["contur"]))]).T)[:2]
    xmin, ymin = colturi.min(1)
    xmax, ymax = colturi.max(1)
    unitati_pe_pixel = math.sqrt(abs(np.linalg.det(pixel_la_harta[:2, :2])))

    dosar = IESIRE / str(an)
    shutil.rmtree(dosar, ignore_errors=True)
    total = octeti = 0
    for z in range(ZOOM_MIN, setari["zoom"] + 1):
        latura = 2 * LUME / 2**z
        rezolutie = latura / DALA
        # imagine micșorată înainte de reeșantionare, ca liniile subțiri să nu dispară
        factor = max(1, int(rezolutie / unitati_pe_pixel))
        sursa = imagine.reduce(factor) if factor > 1 else imagine
        for x in range(int((xmin + LUME) // latura), int((xmax + LUME) // latura) + 1):
            for y in range(int((LUME - ymax) // latura), int((LUME - ymin) // latura) + 1):
                dala_la_harta = np.array([
                    [rezolutie, 0, x * latura - LUME],
                    [0, -rezolutie, LUME - y * latura],
                    [0, 0, 1],
                ])
                m = np.diag([1 / factor, 1 / factor, 1]) @ harta_la_pixel @ dala_la_harta
                dala = sursa.transform((DALA, DALA), Image.Transform.AFFINE, tuple(m[:2].ravel()), Image.Resampling.BICUBIC)
                cale = dosar / str(z) / str(x) / f"{y}.webp"
                cale.parent.mkdir(parents=True, exist_ok=True)
                dala.save(cale, quality=70, method=4)
                total += 1
                octeti += cale.stat().st_size
    print(f"{an}: {total} dale, {octeti / 1e6:.1f} MB")
    return {
        "an": an,
        "zoomMin": ZOOM_MIN,
        "zoomMax": setari["zoom"],
        "extindere": [round(float(v), 1) for v in (xmin, ymin, xmax, ymax)],
    }


if __name__ == "__main__":
    IESIRE.mkdir(parents=True, exist_ok=True)
    lista = [genereaza(an, setari) for an, setari in HARTI.items()]
    (IESIRE / "harti.json").write_text(json.dumps(lista, indent=2) + "\n", encoding="utf-8")
