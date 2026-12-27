import { Injectable, inject } from '@angular/core';
import * as geometryEngine from '@arcgis/core/geometry/geometryEngine';
import * as route from '@arcgis/core/rest/route';
import { fetchServiceDescription } from '@arcgis/core/rest/networkService';
import RouteParameters from '@arcgis/core/rest/support/RouteParameters';
import FeatureSet from '@arcgis/core/rest/support/FeatureSet';
import Stop from '@arcgis/core/rest/support/Stop';
import Point from '@arcgis/core/geometry/Point';
import { environment } from '../../environments/environment';
import { MonumentsService } from './monuments.service';

export interface MetriciTraseuTematic {
  distantaKm: number;
  durataMin: number;
}

@Injectable({ providedIn: 'root' })
export class TraseeTematiceMetricsService {
  private monumentsService = inject(MonumentsService);
  private metrics = new Map<string, MetriciTraseuTematic>();

  get(id: string): MetriciTraseuTematic | undefined {
    return this.metrics.get(id);
  }

  set(id: string, metrics: MetriciTraseuTematic): void {
    this.metrics.set(id, metrics);
  }

  async calculeaza(monumentIds: number[]): Promise<MetriciTraseuTematic | null> {
    await this.monumentsService.loadAll();
    const monuments = monumentIds
      .map((id) => this.monumentsService.getCachedById(id))
      .filter((monument) => monument !== undefined);
    if (monuments.length < 2) {
      return null;
    }

    const apiKey = environment.arcgisApiKey?.trim();
    if (!apiKey) {
      return null;
    }

    const routeUrl =
      'https://route-api.arcgis.com/arcgis/rest/services/World/Route/NAServer/Route_World';
    const description = await fetchServiceDescription(routeUrl, apiKey);
    const walkingMode =
      description.supportedTravelModes?.find((mode) => /walking/i.test(mode.name ?? '')) ?? null;
    if (!walkingMode) {
      return null;
    }

    const result = await route.solve(
      routeUrl,
      new RouteParameters({
        apiKey,
        stops: new FeatureSet({
          features: monuments.map(
            (monument) =>
              new Stop({
                geometry: new Point({ longitude: monument!.lon, latitude: monument!.lat }),
              }),
          ),
        }),
        returnRoutes: true,
        returnDirections: false,
        findBestSequence: false,
        preserveFirstStop: true,
        preserveLastStop: true,
        travelMode: walkingMode,
      }),
    );
    const routeGraphic = result.routeResults?.[0]?.route;
    if (!routeGraphic?.geometry) {
      return null;
    }

    const attributes = routeGraphic.attributes ?? {};
    const findNumber = (names: string[]): number | null => {
      const entry = Object.entries(attributes).find(([key]) =>
        names.some((name) => key.toLocaleLowerCase('en').includes(name)),
      );
      const value = entry ? Number(entry[1]) : NaN;
      return Number.isFinite(value) ? value : null;
    };

    const distance =
      findNumber(['kilometer', 'kilometers']) ??
      findNumber(['length']) ??
      geometryEngine.geodesicLength(routeGraphic.geometry, 'kilometers');
    const timeKey =
      Object.keys(attributes).find((key) =>
        ['traveltime', 'travel_time', 'minutes', 'totaltime', 'total_time', 'time'].some((name) =>
          key.toLocaleLowerCase('en').includes(name),
        ),
      ) ?? '';
    const rawTime =
      findNumber(['traveltime', 'travel_time', 'minutes', 'totaltime', 'total_time', 'time']);
    const duration =
      rawTime === null
        ? null
        : /second/i.test(timeKey)
          ? rawTime / 60
          : /hour/i.test(timeKey)
            ? rawTime * 60
            : rawTime;

    if (duration === null) {
      return null;
    }
    return { distantaKm: distance, durataMin: duration };
  }
}
