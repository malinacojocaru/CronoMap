import { Injectable } from '@angular/core';

export interface Monument {
  id: number;
  nume: string;
  cod_lmi: string;
  an: number | null;
  descriere: string;
  poza: string;
  lon: number;
  lat: number;
}

interface GeoJsonFeature {
  geometry?: {
    type?: string;
    coordinates?: [number, number];
  };
  properties?: Record<string, unknown>;
}

interface GeoJsonCollection {
  features?: GeoJsonFeature[];
}

@Injectable({ providedIn: 'root' })
export class MonumentsService {
  private cachePromise: Promise<Monument[]> | null = null;
  private byIdMap = new Map<number, Monument>();

  loadAll(): Promise<Monument[]> {
    if (!this.cachePromise) {
      this.cachePromise = this.fetchMonuments().catch((error) => {
        this.cachePromise = null;
        throw error;
      });
    }
    return this.cachePromise;
  }

  async getByIds(ids: number[]): Promise<Monument[]> {
    await this.loadAll();
    return ids
      .map((id) => this.byIdMap.get(id))
      .filter((m): m is Monument => m !== undefined);
  }

  getCachedById(id: number): Monument | undefined {
    return this.byIdMap.get(id);
  }

  private async fetchMonuments(): Promise<Monument[]> {
    const response = await fetch('/data/monumente.geojson');
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} la încărcarea monumentelor`);
    }

    const data = (await response.json()) as GeoJsonCollection;
    const monuments: Monument[] = [];
    this.byIdMap.clear();

    for (const feature of data.features ?? []) {
      const coords = feature.geometry?.coordinates;
      const props = feature.properties ?? {};
      const id = Number(props['id']);
      if (!Number.isFinite(id) || !Array.isArray(coords) || coords.length < 2) {
        continue;
      }

      const monument: Monument = {
        id,
        nume: typeof props['nume'] === 'string' && props['nume'].trim() ? props['nume'].trim() : `Monument #${id}`,
        cod_lmi: typeof props['cod_lmi'] === 'string' ? props['cod_lmi'] : '',
        an: typeof props['an'] === 'number' ? props['an'] : null,
        descriere: typeof props['descriere'] === 'string' ? props['descriere'] : '',
        poza: typeof props['poza'] === 'string' ? props['poza'] : '',
        lon: Number(coords[0]),
        lat: Number(coords[1]),
      };

      monuments.push(monument);
      this.byIdMap.set(id, monument);
    }

    monuments.sort((a, b) => a.nume.localeCompare(b.nume, 'ro'));
    return monuments;
  }
}
