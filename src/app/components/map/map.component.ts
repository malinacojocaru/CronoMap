import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, computed, effect, inject, signal, ViewChild } from '@angular/core';
import '@arcgis/map-components/components/arcgis-map';
import '@arcgis/map-components/components/arcgis-zoom';
import '@arcgis/map-components/components/arcgis-search';
import '@arcgis/map-components/components/arcgis-locate';
import '@arcgis/map-components/components/arcgis-swipe';
import esriConfig from '@arcgis/core/config';
import Collection from '@arcgis/core/core/Collection';
import Graphic from '@arcgis/core/Graphic';
import type EsriMap from '@arcgis/core/Map';
import Point from '@arcgis/core/geometry/Point';
import Polyline from '@arcgis/core/geometry/Polyline';
import GeoJSONLayer from '@arcgis/core/layers/GeoJSONLayer';
import GraphicsLayer from '@arcgis/core/layers/GraphicsLayer';
import type WebTileLayer from '@arcgis/core/layers/WebTileLayer';
import SimpleRenderer from '@arcgis/core/renderers/SimpleRenderer';
import SimpleLineSymbol from '@arcgis/core/symbols/SimpleLineSymbol';
import SimpleMarkerSymbol from '@arcgis/core/symbols/SimpleMarkerSymbol';
import TextSymbol from '@arcgis/core/symbols/TextSymbol';
import type { ArcgisMap } from '@arcgis/map-components/components/arcgis-map';
import { HartaVeche, creeazaStratHartaVeche, incarcaHartiVechi } from './harti-vechi';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth.service';
import { ActiveMapTour, MapTourOverlayService } from '../../services/map-tour-overlay.service';
import { MonumentsService } from '../../services/monuments.service';

@Component({
  selector: 'app-map',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div class="map-shell">
      @if (layerError()) {
        <div class="layer-error" role="status">{{ layerError() }}</div>
      }
      @if (tourOverlay.activeTour(); as tour) {
        <div class="tour-banner" role="region" aria-label="Traseu activ pe hartă">
          <div>
            <strong>{{ tour.title }}</strong>
            <div class="tour-banner-sub">
              {{ tour.subtitle ? tour.subtitle + ' • ' : '' }}{{ tour.monumentIds.length }} monumente
            </div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" (click)="tourOverlay.clear()">
            Închide traseul
          </button>
        </div>
      }
      <arcgis-map
        #mapElement
        basemap="streets-vector"
        center="26.10, 44.43"
        zoom="12"
        (arcgisViewReadyChange)="onViewReady()"
      >
        <arcgis-zoom slot="top-left"></arcgis-zoom>
        <arcgis-locate slot="top-left"></arcgis-locate>
        <arcgis-search slot="top-right"></arcgis-search>
        @if (swipeActiv()) {
          <arcgis-swipe
            [startLayers]="straturiStanga()"
            [endLayers]="straturiDreapta()"
            [position]="50"
          ></arcgis-swipe>
        }
      </arcgis-map>

      @if (hartiVechi().length) {
        <fieldset class="harti-vechi">
          <legend>Hartă veche</legend>
          <div class="ani">
            <label>
              <input type="radio" name="harta-veche" [checked]="anSelectat() === null" (change)="alegeHarta(null)" />
              <span>Azi</span>
            </label>
            @for (harta of hartiVechi(); track harta.an) {
              <label>
                <input type="radio" name="harta-veche" [checked]="anSelectat() === harta.an" (change)="alegeHarta(harta)" />
                <span>{{ harta.an }}</span>
              </label>
            }
          </div>
          @if (anSelectat() !== null) {
            <label class="swipe">
              <input type="checkbox" [checked]="swipe()" (change)="comutaSwipe()" />
              Compară cu swipe
            </label>
            @if (swipe()) {
              <label class="comparatie">
                <span>{{ anSelectat() }} în stânga, în dreapta:</span>
                <select (change)="alegeComparatia($event)">
                  <option value="" [selected]="anComparat() === null">Azi</option>
                  @for (harta of hartiVechi(); track harta.an) {
                    @if (harta.an !== anSelectat()) {
                      <option [value]="harta.an" [selected]="anComparat() === harta.an">{{ harta.an }}</option>
                    }
                  }
                </select>
              </label>
            }
            <label class="opacitate">
              <span>Opacitate: {{ opacitate() }}%</span>
              <input type="range" min="0" max="100" step="5" [value]="opacitate()" (input)="schimbaOpacitatea($event)" />
            </label>
          }
        </fieldset>
      }
    </div>
  `,
  styles: [`
    :host { display: block; height: 100%; min-height: 0; }
    .map-shell { position: relative; width: 100%; height: 100%; min-height: 0; }
    arcgis-map { display: block; width: 100%; height: 100%; }
    .layer-error {
      position: absolute;
      z-index: 1;
      top: 12px;
      left: 50%;
      transform: translateX(-50%);
      max-width: calc(100% - 32px);
      padding: 8px 12px;
      border-radius: 4px;
      background: #fff3f0;
      color: #7d251a;
      box-shadow: 0 1px 4px #0003;
      font-size: 14px;
    }
    .tour-banner {
      position: absolute;
      z-index: 2;
      bottom: 18px;
      left: 50%;
      transform: translateX(-50%);
      max-width: calc(100% - 32px);
      display: flex;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
      padding: 10px 14px;
      border-radius: 10px;
      background: rgba(59, 47, 47, 0.95);
      color: #fff;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
      font-size: 14px;
    }
    .tour-banner-sub {
      font-size: 12px;
      color: var(--cm-gold);
    }
    .harti-vechi {
      position: absolute;
      z-index: 1;
      left: 16px;
      bottom: 32px;
      width: 248px;
      max-width: calc(100% - 32px);
      box-sizing: border-box;
      margin: 0;
      padding: 12px;
      border: 0;
      border-radius: 4px;
      background: #fff;
      color: #3b2f2f;
      box-shadow: 0 1px 4px #0005;
      font-size: 14px;
    }
    .harti-vechi legend { float: left; width: 100%; padding: 0; margin-bottom: 8px; font-weight: bold; }
    .ani { clear: both; display: flex; border: 1px solid #3b2f2f; border-radius: 4px; overflow: hidden; }
    .ani label { position: relative; flex: 1; cursor: pointer; }
    .ani label + label { border-left: 1px solid #3b2f2f; }
    .ani input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
    .ani span { display: block; padding: 8px 0; text-align: center; }
    .ani input:checked + span { background: #3b2f2f; color: #fff; }
    .ani input:focus-visible + span { outline: 2px solid #007ac2; outline-offset: -3px; }
    .swipe { display: flex; align-items: center; gap: 8px; margin-top: 12px; cursor: pointer; }
    .swipe input { margin: 0; accent-color: #802d25; }
    .comparatie { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; }
    .comparatie select { padding: 4px; font: inherit; }
    .opacitate { display: block; margin-top: 12px; }
    .opacitate input { display: block; width: 100%; margin: 6px 0 0; accent-color: #802d25; }
  `],
})
export class MapComponent {
  readonly layerError = signal<string | null>(null);
  readonly hartiVechi = signal<HartaVeche[]>([]);
  readonly anSelectat = signal<number | null>(null);
  readonly opacitate = signal(80);
  readonly swipe = signal(false);
  /** anul din dreapta liniei de swipe; null = harta de azi */
  readonly anComparat = signal<number | null>(null);
  readonly swipeActiv = computed(() => this.swipe() && this.anSelectat() !== null);
  readonly straturiStanga = computed(() => this.colectie(this.anSelectat()));
  readonly straturiDreapta = computed(() => this.colectie(this.anComparat()));

  readonly tourOverlay = inject(MapTourOverlayService);
  private auth = inject(AuthService);
  private monumentsService = inject(MonumentsService);

  @ViewChild('mapElement', { static: true }) private mapElement!: ElementRef<ArcgisMap>;
  private layerAdded = false;
  private tourLayer: GraphicsLayer | null = null;
  private renderSeq = 0;
  private lastAuthUid: string | null | undefined = undefined;
  private map?: EsriMap;
  private readonly straturiVechi = new Map<number, WebTileLayer>();

  constructor() {
    const apiKey = environment.arcgisApiKey?.trim();
    if (apiKey && !/^(your|replace|placeholder|<|api[_ -]?key)/i.test(apiKey)) {
      esriConfig.apiKey = apiKey;
    }

    effect(() => {
      const tour = this.tourOverlay.activeTour();
      if (this.layerAdded) {
        void this.renderTourOverlay(tour);
      }
    });

    effect(() => {
      const uid = this.auth.currentUid();
      if (this.lastAuthUid !== undefined && this.lastAuthUid !== uid) {
        this.resetInteractiveMapState();
      }
      this.lastAuthUid = uid;
    });
  }

  onViewReady(): void {
    if (this.layerAdded) {
      return;
    }

    const mapElement = this.mapElement.nativeElement;
    if (!mapElement.map) {
      return;
    }

    this.layerAdded = true;
    this.map = mapElement.map;
    void incarcaHartiVechi().then((harti) => this.hartiVechi.set(harti));
    const monuments = new GeoJSONLayer({
      url: '/data/monumente.geojson',
      title: 'Monumente istorice',
      outFields: ['*'],
      renderer: new SimpleRenderer({
        symbol: new SimpleMarkerSymbol({
          color: [128, 45, 37, 0.95],
          size: 9,
          outline: { color: [255, 255, 255, 255], width: 1.5 },
        }),
      }),
      popupTemplate: {
        title: '{nume}',
        outFields: ['*'],
        content: ({ graphic }) => this.createPopupContent(graphic.attributes),
      },
    });

    mapElement.map.add(monuments);
    this.tourLayer = new GraphicsLayer({ title: 'Traseu selectat' });
    mapElement.map.add(this.tourLayer);
    void this.renderTourOverlay(this.tourOverlay.activeTour());
    void monuments.load().catch((error: unknown) => {
      console.error('Nu s-a putut încărca stratul de monumente din GeoJSON.', error);
      this.layerError.set('Monumentele nu s-au putut încărca. Încercați să reîncărcați pagina.');
    });
  }

  alegeHarta(harta: HartaVeche | null): void {
    const an = harta?.an ?? null;
    this.adaugaStratul(an);
    if (an === null || an === this.anComparat()) {
      this.anComparat.set(null);
    }
    this.anSelectat.set(an);
    this.actualizeazaStraturile();
  }

  comutaSwipe(): void {
    this.swipe.update((activ) => !activ);
    this.actualizeazaStraturile();
  }

  alegeComparatia(event: Event): void {
    const valoare = (event.target as HTMLSelectElement).value;
    const an = valoare ? Number(valoare) : null;
    this.adaugaStratul(an);
    this.anComparat.set(an);
    this.actualizeazaStraturile();
  }

  schimbaOpacitatea(event: Event): void {
    this.opacitate.set(Number((event.target as HTMLInputElement).value));
    this.actualizeazaStraturile();
  }

  private adaugaStratul(an: number | null): void {
    const harta = this.hartiVechi().find((h) => h.an === an);
    if (harta && !this.straturiVechi.has(harta.an)) {
      const strat = creeazaStratHartaVeche(harta);
      this.straturiVechi.set(harta.an, strat);
      // indexul 0: sub stratul de monumente
      this.map?.add(strat, 0);
    }
  }

  private colectie(an: number | null): Collection<WebTileLayer> {
    const strat = an === null ? undefined : this.straturiVechi.get(an);
    return new Collection(strat ? [strat] : []);
  }

  private actualizeazaStraturile(): void {
    for (const [an, strat] of this.straturiVechi) {
      strat.visible = an === this.anSelectat() || (this.swipeActiv() && an === this.anComparat());
      strat.opacity = this.opacitate() / 100;
    }
  }

  private resetInteractiveMapState(): void {
    this.renderSeq++;
    this.tourLayer?.removeAll();

    const mapEl = this.mapElement?.nativeElement;
    if (!mapEl) {
      return;
    }

    const view = mapEl.view as { closePopup?: () => void; popup?: { close?: () => void } } | undefined;
    if (view?.closePopup) {
      view.closePopup();
    } else {
      view?.popup?.close?.();
    }

    const searchEl = mapEl.querySelector('arcgis-search') as
      | (Element & { clear?: () => void; searchTerm?: string })
      | null;
    if (searchEl) {
      searchEl.clear?.();
      searchEl.searchTerm = '';
    }
  }

  private async renderTourOverlay(tour: ActiveMapTour | null): Promise<void> {
    if (!this.tourLayer) {
      return;
    }

    const seq = ++this.renderSeq;
    this.tourLayer.removeAll();
    if (!tour || tour.monumentIds.length === 0) {
      return;
    }

    try {
      const monuments = await this.monumentsService.getByIds(tour.monumentIds);
      if (seq !== this.renderSeq || !this.tourLayer) {
        return;
      }
      if (monuments.length === 0) {
        return;
      }

      const graphics: Graphic[] = [];
      if (monuments.length >= 2) {
        graphics.push(
          new Graphic({
            geometry: new Polyline({
              paths: [monuments.map((m) => [m.lon, m.lat])],
            }),
            symbol: new SimpleLineSymbol({
              color: [128, 45, 37, 0.9],
              width: 3.5,
              style: 'short-dash',
            }),
          }),
        );
      }

      const points: Point[] = [];
      monuments.forEach((m, index) => {
        const point = new Point({ longitude: m.lon, latitude: m.lat });
        points.push(point);

        graphics.push(
          new Graphic({
            geometry: point,
            attributes: { nume: m.nume, cod_lmi: m.cod_lmi, ordine: index + 1 },
            symbol: new SimpleMarkerSymbol({
              color: [59, 47, 47, 1],
              size: 22,
              outline: { color: [243, 217, 164, 255], width: 2 },
            }),
            popupTemplate: {
              title: `{ordine}. {nume}`,
              content: 'Cod LMI: {cod_lmi}',
            },
          }),
          new Graphic({
            geometry: point,
            symbol: new TextSymbol({
              text: String(index + 1),
              color: [255, 255, 255, 1],
              yoffset: -4,
              font: { size: 11, weight: 'bold' },
            }),
          }),
        );
      });

      this.tourLayer.addMany(graphics);
      const view = this.mapElement.nativeElement.view;
      if (view) {
        await view.goTo(points.length === 1 ? { target: points[0], zoom: 16 } : points, {
          duration: 600,
        });
      }
    } catch (error) {
      console.error('Nu s-a putut afișa traseul pe hartă.', error);
    }
  }

  private createPopupContent(attributes: Record<string, unknown>): HTMLElement {
    const content = document.createElement('div');
    const year = attributes['an'];

    content.append(
      this.createDetail('Cod LMI', attributes['cod_lmi']),
      this.createDetail('An', year === null || year === undefined || year === '' ? 'necunoscut' : year),
      this.createDetail('Descriere', attributes['descriere']),
    );

    const photoUrl = this.httpUrl(attributes['poza']);
    if (photoUrl) {
      const image = document.createElement('img');
      image.src = photoUrl;
      image.alt = `Fotografie actuală: ${this.displayValue(attributes['nume'])}`;
      image.style.maxWidth = '100%';
      image.style.height = 'auto';
      image.onerror = () => {
        image.style.display = 'none';
      };
      content.append(image);
    }

    const wikidataUrl = this.httpUrl(attributes['wikidata']);
    if (wikidataUrl) {
      const link = document.createElement('a');
      link.href = wikidataUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Vezi pe Wikidata';
      content.append(link);
    }

    return content;
  }

  private createDetail(label: string, value: unknown): HTMLParagraphElement {
    const detail = document.createElement('p');
    const heading = document.createElement('strong');
    heading.textContent = `${label}: `;
    detail.append(heading, document.createTextNode(this.displayValue(value)));
    return detail;
  }

  private displayValue(value: unknown): string {
    return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  }

  private httpUrl(value: unknown): string {
    if (typeof value !== 'string' || !value.trim()) {
      return '';
    }

    try {
      const url = new URL(value.trim());
      return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
    } catch {
      return '';
    }
  }
}
