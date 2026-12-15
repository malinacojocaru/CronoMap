#!/usr/bin/env python3
"""Generează GeoJSON-ul monumentelor istorice din București, folosind Wikidata."""

import json
import re
import shutil
import sys
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit

import requests


ENDPOINT = "https://query.wikidata.org/sparql"
USER_AGENT = "CronoMap-Wikidata-GeoJSON/1.0 (proiect educational; contact: cronomap)"
OUTPUT_PATH = Path(__file__).resolve().parent.parent / "data" / "monumente.geojson"
PUBLIC_OUTPUT_PATH = (
    Path(__file__).resolve().parent.parent / "public" / "data" / "monumente.geojson"
)
BOUNDS = {"lon_min": 25.9, "lon_max": 26.3, "lat_min": 44.3, "lat_max": 44.6}
GENERIC_PLACEHOLDER_LABELS = {"casa", "casă", "house"}

SPARQL_QUERY = """
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX schema: <http://schema.org/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX bd: <http://www.bigdata.com/rdf#>

SELECT ?item ?lmiCode ?coordinate
       (SAMPLE(?labelRo) AS ?labelRo)
       (SAMPLE(?labelEn) AS ?labelEn)
       (SAMPLE(?descriptionRo) AS ?descriptionRo)
       (SAMPLE(?descriptionEn) AS ?descriptionEn)
       (SAMPLE(?inception) AS ?inception)
       (SAMPLE(?image) AS ?image)
       (SAMPLE(?commonsCat) AS ?commonsCat)
WHERE {
  {
    SELECT ?item (SAMPLE(?lmi) AS ?lmiCode) (SAMPLE(?coordinateValue) AS ?coordinate)
    WHERE {
      {
        ?item wdt:P131* wd:Q19660;
              wdt:P625 ?coordinateValue;
              wdt:P1770 ?lmi.
        FILTER(STRSTARTS(STR(?lmi), "B-"))
      }
      UNION
      {
        SERVICE wikibase:box {
          ?item wdt:P625 ?coordinateValue.
          bd:serviceParam wikibase:cornerSouthWest "Point(25.90 44.33)"^^geo:wktLiteral.
          bd:serviceParam wikibase:cornerNorthEast "Point(26.30 44.60)"^^geo:wktLiteral.
        }
        ?item wdt:P1770 ?lmi.
        FILTER(STRSTARTS(STR(?lmi), "B-"))
      }
    }
    GROUP BY ?item
  }

  OPTIONAL { ?item wdt:P571 ?inception. }
  OPTIONAL { ?item wdt:P18 ?image. }
  OPTIONAL { ?item wdt:P373 ?commonsCat. }
  OPTIONAL { ?item rdfs:label ?labelRo. FILTER(LANG(?labelRo) = "ro") }
  OPTIONAL { ?item rdfs:label ?labelEn. FILTER(LANG(?labelEn) = "en") }
  OPTIONAL { ?item schema:description ?descriptionRo. FILTER(LANG(?descriptionRo) = "ro") }
  OPTIONAL { ?item schema:description ?descriptionEn. FILTER(LANG(?descriptionEn) = "en") }
}
GROUP BY ?item ?lmiCode ?coordinate
"""

MISSING_COORDINATES_QUERY = """
SELECT (COUNT(DISTINCT ?item) AS ?count)
WHERE {
  ?item wdt:P1770 ?lmi.
  FILTER(STRSTARTS(STR(?lmi), "B-"))
  FILTER NOT EXISTS { ?item wdt:P625 ?coordinate. }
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


def is_generic_placeholder(label, description, inception, image, commons_cat):
    """Identifică etichete generice fără alte informații utile."""
    normalized_label = re.sub(r"\s+", " ", label).strip().casefold()
    return normalized_label in GENERIC_PLACEHOLDER_LABELS and not any(
        (description, inception, image, commons_cat)
    )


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
        response = requests.get(
            ENDPOINT,
            params={"query": query, "format": "json"},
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


def fetch_results():
    """Interoghează Wikidata și întoarce monumentele găsite."""
    rows = run_query(SPARQL_QUERY)
    if not rows:
        raise RuntimeError("Interogarea Wikidata nu a găsit niciun monument.")
    return rows


def fetch_missing_coordinates_count():
    """Numără itemele cu cod LMI B- care nu au coordonate."""
    rows = run_query(MISSING_COORDINATES_QUERY)
    if not rows:
        raise RuntimeError("Interogarea de numărare nu a returnat un rezultat.")
    try:
        return int(rows[0]["count"]["value"])
    except (KeyError, TypeError, ValueError) as error:
        raise RuntimeError("Răspunsul de numărare Wikidata este invalid.") from error


def convert_rows(rows):
    """Deduplică după QID, verifică coordonatele și creează entitățile GeoJSON."""
    monuments = {}
    removed_generic_placeholders = 0
    for row in rows:
        item_url = row["item"]["value"]
        qid = item_url.rstrip("/").rsplit("/", 1)[-1]
        if qid in monuments:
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
            print(
                f"Coordonate în afara zonei București pentru {qid}: "
                f"lon={longitude}, lat={latitude}; monumentul este omis.",
                file=sys.stderr,
            )
            continue

        label = (
            row.get("labelRo", {}).get("value", "")
            or row.get("labelEn", {}).get("value", "")
        ).strip()
        description = (
            row.get("descriptionRo", {}).get("value", "")
            or row.get("descriptionEn", {}).get("value", "")
        ).strip()
        inception = parse_year(row.get("inception", {}).get("value"))
        image = row.get("image", {}).get("value", "")
        commons_cat = row.get("commonsCat", {}).get("value", "")
        if is_generic_placeholder(
            label, description, inception, image, commons_cat
        ):
            removed_generic_placeholders += 1
            continue

        monuments[qid] = {
            "qid": qid,
            "nume": label or qid,
            "cod_lmi": row.get("lmiCode", {}).get("value", ""),
            "an": inception,
            "descriere": description or "Fără descriere disponibilă",
            "poza": image_url(image),
            "wikidata": item_url,
            "commons_cat": commons_cat,
            "coordinates": [longitude, latitude],
        }

    features = []
    for identifier, monument in enumerate(
        sorted(monuments.values(), key=lambda entry: entry["qid"]), start=1
    ):
        features.append(
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": monument["coordinates"]},
                "properties": {
                    "id": identifier,
                    "nume": monument["nume"],
                    "cod_lmi": monument["cod_lmi"],
                    "an": monument["an"],
                    "descriere": monument["descriere"],
                    "poza": monument["poza"],
                    "wikidata": monument["wikidata"],
                    "commons_cat": monument["commons_cat"],
                },
            }
        )
    return features, removed_generic_placeholders


def main():
    try:
        missing_coordinates_count = fetch_missing_coordinates_count()
        features, removed_generic_placeholders = convert_rows(fetch_results())
        if not features:
            raise RuntimeError(
                "Nu au rămas monumente cu coordonate valide în zona București."
            )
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

    with_year = sum(feature["properties"]["an"] is not None for feature in features)
    with_image = sum(bool(feature["properties"]["poza"]) for feature in features)
    with_commons_category = sum(
        bool(feature["properties"]["commons_cat"]) for feature in features
    )
    print(f"Monumente găsite: {len(features)}")
    print(f"Monumente cu an: {with_year}")
    print(f"Monumente cu poză: {with_image}")
    print(f"Monumente cu commons_cat: {with_commons_category}")
    print(f"Intrări generice „Casa” eliminate: {removed_generic_placeholders}")
    print(f"Iteme LMI B- fără coordonate: {missing_coordinates_count}")
    print(f"GeoJSON salvat: {OUTPUT_PATH}")
    print(f"Copie GeoJSON: {PUBLIC_OUTPUT_PATH}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
