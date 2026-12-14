import Extent from '@arcgis/core/geometry/Extent';
import WebTileLayer from '@arcgis/core/layers/WebTileLayer';
import TileInfo from '@arcgis/core/layers/support/TileInfo';

/** O hartă veche din public/harti/harti.json (generat de tools/genereaza_dale.py). */
export interface HartaVeche {
  an: number;
  zoomMin: number;
  zoomMax: number;
  /** xmin, ymin, xmax, ymax în EPSG:3857 */
  extindere: [number, number, number, number];
}

/** Lista hărților disponibile; goală dacă dalele nu au fost generate. */
export async function incarcaHartiVechi(): Promise<HartaVeche[]> {
  try {
    const raspuns = await fetch('/harti/harti.json');
    return raspuns.ok ? ((await raspuns.json()) as HartaVeche[]) : [];
  } catch {
    console.warn('Hărțile vechi lipsesc. Rulați tools/genereaza_dale.py.');
    return [];
  }
}

export function creeazaStratHartaVeche(harta: HartaVeche): WebTileLayer {
  const [xmin, ymin, xmax, ymax] = harta.extindere;
  const tileInfo = TileInfo.create({ size: 256, numLODs: 24 });
  tileInfo.lods = tileInfo.lods.filter(({ level }) => level >= harta.zoomMin && level <= harta.zoomMax);

  return new WebTileLayer({
    title: `București ${harta.an}`,
    // WebTileLayer nu acceptă adrese relative
    urlTemplate: `${location.origin}/harti/${harta.an}/{level}/{col}/{row}.webp`,
    copyright: 'Hărți vechi: Wikimedia Commons, domeniul public',
    fullExtent: new Extent({ xmin, ymin, xmax, ymax, spatialReference: { wkid: 3857 } }),
    tileInfo,
  });
}
