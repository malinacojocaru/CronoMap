import { Injectable, inject } from '@angular/core';
import { Monument, MonumenteService } from './monumente.service';

export type { Monument } from './monumente.service';

@Injectable({ providedIn: 'root' })
export class MonumentsService {
  private monumenteService = inject(MonumenteService);
  private byIdMap = new Map<number, Monument>();

  async loadAll(): Promise<Monument[]> {
    const monuments = await this.monumenteService.loadAll();
    this.byIdMap.clear();
    monuments.forEach((monument) => this.byIdMap.set(monument.id, monument));
    return monuments;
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

}
