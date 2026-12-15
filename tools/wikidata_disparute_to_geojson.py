#!/usr/bin/env python3
"""Generează GeoJSON-ul clădirilor istorice dispărute/demolate din București."""

import json
import re
import shutil
import sys
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit

import requests


ENDPOINT = "https://query.wikidata.org/sparql"
USER_AGENT = "CronoMap-Wikidata-Disparute/1.0 (proiect educational; contact: cronomap)"
OUTPUT_PATH = Path(__file__).resolve().parent.parent / "data" / "cladiri_disparute.geojson"
PUBLIC_OUTPUT_PATH = (
    Path(__file__).resolve().parent.parent / "public" / "data" / "cladiri_disparute.geojson"
)
BOUNDS = {"lon_min": 25.9, "lon_max": 26.3, "lat_min": 44.3, "lat_max": 44.6}

SPARQL_QUERY = """
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX schema: <http://schema.org/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX bd: <http://www.bigdata.com/rdf#>
PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>

SELECT DISTINCT ?item ?coordinate ?lmiCode ?labelRo ?labelEn
                ?descriptionRo ?descriptionEn ?inception ?dissolved
                ?image ?commonsCat
WHERE {
  SERVICE wikibase:box {
    ?item wdt:P625 ?coordinate.
    bd:serviceParam wikibase:cornerSouthWest "Point(25.90 44.33)"^^geo:wktLiteral.
    bd:serviceParam wikibase:cornerNorthEast "Point(26.30 44.60)"^^geo:wktLiteral.
  }

  ?item wdt:P31/wdt:P279* wd:Q811979.

  {
    ?item wdt:P576 ?dissolvedDate.
  }
  UNION
  {
    ?item wdt:P31/wdt:P279* wd:Q19860854.
  }
  UNION
  {
    ?item wdt:P5816 ?preservation.
    FILTER(?preservation IN (wd:Q56556915, wd:Q109607))
  }

  OPTIONAL { ?item wdt:P1770 ?lmiCode. }
  OPTIONAL { ?item wdt:P571 ?inception. }
  OPTIONAL { ?item wdt:P576 ?dissolved. }
  OPTIONAL { ?item wdt:P18 ?image. }
  OPTIONAL { ?item wdt:P373 ?commonsCat. }
  OPTIONAL {
    ?item rdfs:label ?labelRo.
    FILTER(LANG(?labelRo) = "ro")
  }
  OPTIONAL {
    ?item rdfs:label ?labelEn.
    FILTER(LANG(?labelEn) = "en")
  }
  OPTIONAL {
    ?item schema:description ?descriptionRo.
    FILTER(LANG(?descriptionRo) = "ro")
  }
  OPTIONAL {
    ?item schema:description ?descriptionEn.
    FILTER(LANG(?descriptionEn) = "en")
  }
}
"""


def parse_coordinates(wkt):
    """Extrage longitudinea și latitudinea din WKT-ul Point."""
    number = r"[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?"
    match = re.search(rf"Point\s*\(\s*({number})\s+({number})\s*\)", wkt)
    if not match:
        raise ValueError("format WKT neașteptat")
    return float(match.group(1)), float(match.group(2))


def parse_year(value):
    """Extrage anul din valoarea temporală Wikidata."""
    if not value:
        return None
    match = re.match(r"^[+-]?\d{1,4}", value)
    return int(match.group(0)) if match else None


def image_url(filename):
    """Construiește URL-ul de previzualizare Wikimedia Commons."""
    if not filename:
        return ""
    parsed = urlsplit(filename)
    if parsed.scheme and parsed.netloc:
        filename = parsed.path.rsplit("/", 1)[-1]
    filename = unquote(filename)
    if filename.startswith("File:"):
        filename = filename[5:]
    return (
        "https://commons.wikimedia.org/wiki/Special:FilePath/"
        + quote(filename, safe="")
        + "?width=400"
    )


def run_query(query):
    """Interoghează Wikidata și întoarce rezultatele SPARQL."""
    try:
        response = requests.post(
            ENDPOINT,
            data={"query": query, "format": "json"},
            headers={"Accept": "application/sparql-results+json", "User-Agent": USER_AGENT},
            timeout=90,
        )
        response.raise_for_status()
        payload = response.json()
    except ValueError as error:
        raise RuntimeError(f"Wikidata a returnat un răspuns JSON invalid: {error}") from error
    except requests.RequestException as error:
        raise RuntimeError(f"Eroare de rețea la interogarea Wikidata: {error}") from error

    try:
        rows = payload["results"]["bindings"]
    except (KeyError, TypeError) as error:
        raise RuntimeError("Răspunsul Wikidata nu conține lista de rezultate SPARQL.") from error
    return rows


def convert_rows(rows):
    """Deduplică după QID, verifică coordonatele și creează entitățile GeoJSON."""
    buildings = {}
    for row in rows:
        item_url = row["item"]["value"]
        qid = item_url.rstrip("/").rsplit("/", 1)[-1]
        if qid in buildings:
            continue

        wkt = row["coordinate"]["value"]
        try:
            longitude, latitude = parse_coordinates(wkt)
        except ValueError as error:
            print(f"Coordonate ignorate pentru {qid}: {wkt!r} ({error}).", file=sys.stderr)
            continue

        if not (
            BOUNDS["lon_min"] <= longitude <= BOUNDS["lon_max"]
            and BOUNDS["lat_min"] <= latitude <= BOUNDS["lat_max"]
        ):
            continue

        label = (
            row.get("labelRo", {}).get("value", "")
            or row.get("labelEn", {}).get("value", "")
        ).strip()
        description = (
            row.get("descriptionRo", {}).get("value", "")
            or row.get("descriptionEn", {}).get("value", "")
        ).strip()

        buildings[qid] = {
            "qid": qid,
            "nume": label or qid,
            "cod_lmi": row.get("lmiCode", {}).get("value", ""),
            "an_construire": parse_year(row.get("inception", {}).get("value")),
            "an_demolare": parse_year(row.get("dissolved", {}).get("value")),
            "descriere": description or "Clădire istorică dispărută (fără descriere)",
            "poza": image_url(row.get("image", {}).get("value", "")),
            "wikidata": item_url,
            "commons_cat": row.get("commonsCat", {}).get("value", ""),
            "coordinates": [longitude, latitude],
        }

    features = []
    for identifier, item in enumerate(
        sorted(buildings.values(), key=lambda entry: (entry["an_demolare"] or 9999, entry["qid"])),
        start=1,
    ):
        features.append(
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": item["coordinates"]},
                "properties": {
                    "id": identifier,
                    "nume": item["nume"],
                    "cod_lmi": item["cod_lmi"],
                    "an_construire": item["an_construire"],
                    "an_demolare": item["an_demolare"],
                    "distrus": True,
                    "descriere": item["descriere"],
                    "poza": item["poza"],
                    "wikidata": item["wikidata"],
                    "commons_cat": item["commons_cat"],
                },
            }
        )
    return features


def main():
    try:
        rows = run_query(SPARQL_QUERY)
        if not rows:
            raise RuntimeError("Interogarea Wikidata nu a găsit nicio clădire dispărută.")
        features = convert_rows(rows)
        if not features:
            raise RuntimeError("Nu au rămas clădiri cu coordonate valide în zona București.")

        collection = {"type": "FeatureCollection", "features": features}
        OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
        with OUTPUT_PATH.open("w", encoding="utf-8") as output_file:
            json.dump(collection, output_file, ensure_ascii=False, indent=2)
            output_file.write("\n")

        PUBLIC_OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(OUTPUT_PATH, PUBLIC_OUTPUT_PATH)
    except (OSError, RuntimeError) as error:
        print(f"Eroare: {error}", file=sys.stderr)
        return 1

    with_lmi = sum(bool(f["properties"]["cod_lmi"]) for f in features)
    without_lmi = len(features) - with_lmi
    with_demolition_year = sum(f["properties"]["an_demolare"] is not None for f in features)
    with_image = sum(bool(f["properties"]["poza"]) for f in features)

    print(f"Clădiri dispărute găsite: {len(features)}")
    print(f" - Fără cod LMI (ex. Palatul Artelor): {without_lmi}")
    print(f" - Cu cod LMI rezidual: {with_lmi}")
    print(f" - Cu an demolare cunoscut: {with_demolition_year}")
    print(f" - Cu poză de arhivă: {with_image}")
    print(f"GeoJSON salvat: {OUTPUT_PATH}")
    print(f"Copie GeoJSON: {PUBLIC_OUTPUT_PATH}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
