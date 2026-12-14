import { Injectable, signal } from '@angular/core';

export interface ActiveMapTour {
  title: string;
  subtitle?: string;
  monumentIds: number[];
  source: 'ghidat' | 'salvat';
}

@Injectable({ providedIn: 'root' })
export class MapTourOverlayService {
  readonly activeTour = signal<ActiveMapTour | null>(null);

  showTour(tour: ActiveMapTour): void {
    this.activeTour.set(tour);
  }

  clear(): void {
    this.activeTour.set(null);
  }
}
