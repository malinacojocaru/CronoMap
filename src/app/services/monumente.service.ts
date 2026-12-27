import { Injectable, inject, signal } from '@angular/core';
import {
  Firestore,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
} from '@angular/fire/firestore';

// CONFIGURARE ARCGIS EDITOR (opțional):
// Dacă mai târziu se publică un FeatureLayer editabil în ArcGIS Online, poate fi configurat
// aici ca sursă suplimentară și gestionat în UI cu widget-ul @arcgis/core/widgets/Editor.
// Exemplu: const featureLayerUrl = '...'; // păstrați Firestore ca fallback/offline.

export interface Monument {
  id: number;
  nume: string;
  cod_lmi: string;
  an: number | null;
  descriere: string;
  poza: string;
  wikidata: string;
  lon: number;
  lat: number;
  source?: 'geojson' | 'firestore';
  firestoreId?: string;
  baseId?: number;
}

interface GeoJsonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: Record<string, unknown>;
}

export interface MonumentInput {
  nume: string;
  cod_lmi: string;
  an: number | null;
  descriere: string;
  poza: string;
  wikidata: string;
  lat: number;
  lon: number;
  baseId?: number;
}

@Injectable({ providedIn: 'root' })
export class MonumenteService {
  private firestore = inject(Firestore);
  readonly merged = signal<Monument[]>([]);
  readonly firestoreOverlay = signal<Monument[]>([]);
  readonly hiddenBaseIds = signal<number[]>([]);

  private staticPromise: Promise<Monument[]> | null = null;
  private staticMonuments: Monument[] = [];

  constructor() {
    onSnapshot(collection(this.firestore, 'monumente'), () => {
      void this.refresh();
    });
  }

  private loadStatic(): Promise<Monument[]> {
    if (!this.staticPromise) {
      this.staticPromise = fetch('/data/monumente.geojson')
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.json();
        })
        .then((data: { features?: GeoJsonFeature[] }) => {
          this.staticMonuments = (data.features ?? []).flatMap((feature) => {
            const props = feature.properties ?? {};
            const coordinates = feature.geometry?.coordinates;
            const id = Number(props['id']);
            if (!Array.isArray(coordinates) || coordinates.length < 2 || !Number.isFinite(id)) return [];
            return [{
              id,
              nume: String(props['nume'] ?? ''),
              cod_lmi: String(props['cod_lmi'] ?? ''),
              an: typeof props['an'] === 'number' ? props['an'] : null,
              descriere: String(props['descriere'] ?? ''),
              poza: String(props['poza'] ?? ''),
              wikidata: String(props['wikidata'] ?? ''),
              lon: Number(coordinates[0]),
              lat: Number(coordinates[1]),
              source: 'geojson' as const,
            }];
          });
          return this.staticMonuments;
        })
        .catch((error) => {
          this.staticPromise = null;
          throw error;
        });
    }
    return this.staticPromise;
  }

  async loadAll(): Promise<Monument[]> {
    await this.loadStatic();
    return this.refresh();
  }

  async refresh(): Promise<Monument[]> {
    await this.loadStatic();
    const snapshot = await getDocs(collection(this.firestore, 'monumente'));
    const overrides = new Map<number, Monument>();
    const overlay: Monument[] = [];
    const hidden: number[] = [];

    snapshot.docs.forEach((document) => {
      const data = document.data();
      const baseId = data['baseId'] === undefined ? undefined : Number(data['baseId']);
      if (data['deleted'] === true && baseId !== undefined) {
        hidden.push(baseId);
        return;
      }
      if (!Number.isFinite(Number(data['lat'])) || !Number.isFinite(Number(data['lon'])) ||
          !String(data['nume'] ?? '').trim()) {
        return;
      }
      const monument: Monument = {
        id: baseId ?? Number(data['id']),
        nume: String(data['nume'] ?? ''),
        cod_lmi: String(data['cod_lmi'] ?? ''),
        an: data['an'] === null || data['an'] === undefined ? null : Number(data['an']),
        descriere: String(data['descriere'] ?? ''),
        poza: String(data['poza'] ?? ''),
        wikidata: String(data['wikidata'] ?? ''),
        lat: Number(data['lat']),
        lon: Number(data['lon']),
        source: baseId === undefined ? 'firestore' : 'geojson',
        firestoreId: document.id,
        baseId,
      };
      if (baseId !== undefined) {
        overrides.set(baseId, monument);
        hidden.push(baseId);
      } else {
        overlay.push(monument);
      }
    });

    const staticIds = new Set(this.staticMonuments.map((monument) => monument.id));
    const merged = [
      ...this.staticMonuments
        .filter((monument) => !hidden.includes(monument.id) || overrides.has(monument.id))
        .map((monument) => overrides.get(monument.id) ?? monument),
      ...overlay,
      ...[...overrides.entries()]
        .filter(([baseId]) => !staticIds.has(baseId))
        .map(([, monument]) => monument),
    ].sort((a, b) => a.nume.localeCompare(b.nume, 'ro'));

    this.merged.set(merged);
    this.firestoreOverlay.set([...overrides.values(), ...overlay]);
    this.hiddenBaseIds.set([...new Set(hidden)]);
    return merged;
  }

  async create(input: MonumentInput): Promise<void> {
    const existing = await this.loadAll();
    const maxId = existing.reduce((max, monument) => Math.max(max, monument.id), 0);
    await addDoc(collection(this.firestore, 'monumente'), {
      ...input,
      id: maxId + 1,
    });
  }

  async update(monument: Monument, input: MonumentInput): Promise<void> {
    if (monument.source === 'geojson') {
      const existing = (await getDocs(collection(this.firestore, 'monumente'))).docs.find((document) =>
        Number(document.data()['baseId']) === monument.id,
      );
      const payload = { ...input, baseId: monument.id, id: monument.id };
      if (existing) {
        await updateDoc(doc(this.firestore, 'monumente', existing.id), payload);
      } else {
        await addDoc(collection(this.firestore, 'monumente'), payload);
      }
      return;
    }
    if (!monument.firestoreId) return;
    await updateDoc(doc(this.firestore, 'monumente', monument.firestoreId), {
      ...input,
      id: monument.id,
    });
  }

  async remove(monument: Monument): Promise<void> {
    if (monument.source === 'geojson') {
      const snapshot = await getDocs(collection(this.firestore, 'monumente'));
      const existing = snapshot.docs.find(
        (document) => Number(document.data()['baseId']) === monument.id,
      );
      if (existing) {
        await setDoc(
          doc(this.firestore, 'monumente', existing.id),
          { deleted: true, baseId: monument.id, id: monument.id },
          { merge: true },
        );
      } else {
        await setDoc(
          doc(this.firestore, 'monumente', `base-${monument.id}`),
          { deleted: true, baseId: monument.id, id: monument.id },
          { merge: true },
        );
      }
      return;
    }
    if (monument.firestoreId) {
      await deleteDoc(doc(this.firestore, 'monumente', monument.firestoreId));
    }
  }
}
