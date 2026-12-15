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
import { Monument, MonumentsService } from '../../services/monuments.service';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-map',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [IconComponent],
  template: `
    <div class="map-shell" [class.has-tour]="!!tourOverlay.activeTour()">
      @if (tourOverlay.activeTour(); as tour) {
        <aside class="tour-panel" role="region" aria-label="Traseu activ pe hartă">
          <div class="tp-head">
            <span class="roundel" [class.roundel-salvat]="tour.source === 'salvat'" aria-hidden="true">
              <app-icon name="route" [size]="18" />
            </span>
            <div class="tp-kind">{{ tour.source === 'salvat' ? 'Traseu salvat' : 'Traseu ghidat' }}</div>
            <button type="button" class="btn btn-ghost btn-icon tp-close" (click)="tourOverlay.clear()">
              <app-icon name="x" />
              <span class="sr-only">Închide traseul</span>
            </button>
          </div>
          <h2 class="tp-title">{{ tour.title }}</h2>
          <p class="tp-sub">
            {{ tour.subtitle ? tour.subtitle + ' • ' : '' }}<span class="num">{{ tour.monumentIds.length }}</span>
            {{ tour.monumentIds.length === 1 ? 'monument' : 'monumente' }}
          </p>

          <div class="tp-stops">
            @if (tourStops(); as stops) {
              <ol class="line-v" [class.salvat]="tour.source === 'salvat'">
                @for (m of stops; track m.id; let i = $index) {
                  <li>
                    <span class="dot">{{ i + 1 }}</span>
                    <div class="stop-body">
                      <div class="stop-name">{{ m.nume }}</div>
                      @if (m.cod_lmi) {
                        <span class="stop-code">{{ m.cod_lmi }}</span>
                      }
                    </div>
                  </li>
                }
              </ol>
              @if (stops.length < tour.monumentIds.length) {
                <p class="hint tp-missing">
                  {{ tour.monumentIds.length - stops.length }} monumente nu mai există în stratul de date.
                </p>
              }
            } @else {
              <div class="skeleton tp-skel"></div>
            }
          </div>

          <button type="button" class="btn btn-secondary btn-block" (click)="tourOverlay.clear()">
            Închide traseul
          </button>
        </aside>
      }

      <div class="map-area">
        @if (layerError()) {
          <div class="layer-error" role="status">
            <app-icon name="alert" [size]="16" />
            {{ layerError() }}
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
    </div>
  `,
  styles: [`
    :host { display: block; height: 100%; min-height: 0; }
    .map-shell {
      display: grid;
      grid-template-columns: 1fr;
      width: 100%;
      height: 100%;
      min-height: 0;
    }
    .map-shell.has-tour { grid-template-columns: 380px 1fr; }
    .map-area { position: relative; min-width: 0; min-height: 0; }
    arcgis-map { display: block; width: 100%; height: 100%; }

    .tour-panel {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-height: 0;
      padding: 20px 22px 22px;
      background: var(--cm-surface);
      border-right: 1px solid var(--cm-line);
      overflow: hidden;
      animation: tp-in 240ms var(--cm-ease);
    }
    @keyframes tp-in {
      from { opacity: 0; transform: translateX(-12px); }
      to { opacity: 1; transform: none; }
    }
    .tp-head { display: flex; align-items: center; gap: 10px; }
    .tp-kind {
      font-size: 0.875rem;
      font-weight: 700;
      color: var(--cm-ink-2);
    }
    .tp-close { margin-left: auto; margin-right: -8px; }
    .tp-title {
      margin-top: 10px;
      font-size: 1.5rem;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    .tp-sub { font-size: 0.9375rem; color: var(--cm-ink-2); }
    .tp-stops {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      margin: 18px -22px 14px;
      padding: 4px 22px;
    }
    .tp-skel { height: 220px; }
    .tp-missing { margin-top: 12px; }

    .layer-error {
      position: absolute;
      z-index: 2;
      top: 14px;
      left: 50%;
      transform: translateX(-50%);
      max-width: calc(100% - 32px);
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 14px;
      border-radius: var(--cm-radius-sm);
      background: var(--cm-surface);
      color: var(--cm-danger);
      box-shadow: var(--cm-shadow-lift);
      font-size: 0.9375rem;
      font-weight: 600;
    }

    @media (max-width: 1100px) and (min-width: 761px) {
      .map-shell.has-tour { grid-template-columns: 320px 1fr; }
    }
    @media (max-width: 760px) {
      .map-shell.has-tour {
        grid-template-columns: 1fr;
        grid-template-rows: 1fr auto;
      }
      .tour-panel {
        order: 2;
        max-height: 46vh;
        padding: 14px 16px 16px;
        border-right: 0;
        border-top: 1px solid var(--cm-line);
        border-radius: var(--cm-radius) var(--cm-radius) 0 0;
        box-shadow: 0 -6px 20px rgba(22, 24, 29, 0.1);
        animation-name: tp-up;
      }
      @keyframes tp-up {
        from { opacity: 0; transform: translateY(16px); }
        to { opacity: 1; transform: none; }
      }
      .tp-title { margin-top: 6px; font-size: 1.25rem; }
      .tp-stops { margin: 12px -16px 10px; padding: 4px 16px; }
    }
    .harti-vechi {
      position: absolute;
      z-index: 1;
      left: 16px;
      bottom: 32px;
      width: 264px;
      max-width: calc(100% - 32px);
      box-sizing: border-box;
      margin: 0;
      padding: 14px;
      border: 1px solid var(--cm-line);
      border-radius: var(--cm-radius);
      background: var(--cm-surface);
      color: var(--cm-ink);
      box-shadow: var(--cm-shadow-lift);
      font-size: 0.9375rem;
    }
    .harti-vechi legend {
      float: left;
      width: 100%;
      padding: 0;
      margin-bottom: 10px;
      font-size: 0.875rem;
      font-weight: 700;
      color: var(--cm-ink-2);
    }
    .ani {
      clear: both;
      display: flex;
      gap: 2px;
      padding: 2px;
      border-radius: var(--cm-radius-sm);
      background: var(--cm-panel);
    }
    .ani label { position: relative; flex: 1; cursor: pointer; }
    .ani input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
    .ani span {
      display: block;
      padding: 7px 0;
      border-radius: 8px;
      text-align: center;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      color: var(--cm-ink-2);
    }
    .ani label:hover span { color: var(--cm-ink); }
    .ani input:checked + span { background: var(--cm-ink); color: #fff; }
    .ani input:focus-visible + span { outline: 2px solid var(--cm-m2); outline-offset: 2px; }
    .swipe { display: flex; align-items: center; gap: 8px; margin-top: 14px; font-weight: 600; cursor: pointer; }
    .swipe input, .opacitate input { margin: 0; accent-color: var(--cm-m2); }
    .comparatie {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-top: 10px;
      color: var(--cm-ink-2);
    }
    .comparatie select {
      padding: 5px 8px;
      border: 1px solid var(--cm-line-strong);
      border-radius: 8px;
      background: var(--cm-surface);
      color: var(--cm-ink);
      font: inherit;
    }
    .opacitate { display: block; margin-top: 14px; color: var(--cm-ink-2); }
    .opacitate span { font-variant-numeric: tabular-nums; }
    .opacitate input { display: block; width: 100%; margin-top: 8px; }
    @media (max-width: 760px) {
      .harti-vechi { left: 8px; bottom: 24px; width: 236px; padding: 12px; }
    }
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

  /** Monumentele traseului activ, în ordine, pentru panoul lateral (null = se încarcă). */
  readonly tourStops = signal<Monument[] | null>(null);
  readonly tourOverlay = inject(MapTourOverlayService);
  private auth = inject(AuthService);
  private monumentsService = inject(MonumentsService);

  @ViewChild('mapElement', { static: true }) private mapElement!: ElementRef<ArcgisMap>;
  private layerAdded = false;
  private tourLayer: GraphicsLayer | null = null;
  private monumentsLayer: GeoJSONLayer | null = null;
  private demolishedBuildingsLayer: GeoJSONLayer | null = null;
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
          color: [46, 125, 50, 0.95],
          size: 9,
          outline: { color: [255, 255, 255, 255], width: 1.75 },
        }),
      }),
      popupTemplate: {
        title: '{nume}',
        outFields: ['*'],
        content: ({ graphic }) => this.createPopupContent(graphic.attributes),
      },
    });

    this.monumentsLayer = monuments;

    const demolishedBuildings = new GeoJSONLayer({
      url: '/data/cladiri_disparute.geojson',
      title: 'Clădiri dispărute',
      outFields: ['*'],
      renderer: new SimpleRenderer({
        symbol: new SimpleMarkerSymbol({
          color: [205, 92, 92, 0.95],
          size: 9,
          outline: { color: [255, 255, 255, 255], width: 1.5 },
        }),
      }),
      popupTemplate: {
        title: '{nume}',
        outFields: ['*'],
        content: ({ graphic }) => this.createDemolishedPopupContent(graphic.attributes),
      },
    });

    this.demolishedBuildingsLayer = demolishedBuildings;
    mapElement.map.add(monuments);
    mapElement.map.add(demolishedBuildings);
    this.tourLayer = new GraphicsLayer({ title: 'Traseu selectat' });
    mapElement.map.add(this.tourLayer);
    void this.renderTourOverlay(this.tourOverlay.activeTour());
    void monuments.load().catch((error: unknown) => {
      console.error('Nu s-a putut încărca stratul de monumente din GeoJSON.', error);
      this.layerError.set('Monumentele nu s-au putut încărca. Încercați să reîncărcați pagina.');
    });
    void demolishedBuildings.load().catch((error: unknown) => {
      console.error('Nu s-a putut încărca stratul clădirilor dispărute din GeoJSON.', error);
      this.layerError.set(
        'Clădirile dispărute nu s-au putut încărca. Încercați să reîncărcați pagina.',
      );
    });
  }

  alegeHarta(harta: HartaVeche | null): void {
    const an = harta?.an ?? null;
    this.adaugaStratul(an);
    if (an === null || an === this.anComparat()) {
      this.anComparat.set(null);
    }
    this.anSelectat.set(an);
    this.actualizeazaMonumentele(an);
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

  private actualizeazaMonumentele(an: number | null): void {
    if (this.monumentsLayer) {
      this.monumentsLayer.definitionExpression = an === null ? '' : `an <= ${an}`;
    }
    if (this.demolishedBuildingsLayer) {
      this.demolishedBuildingsLayer.definitionExpression =
        an === null ? '' : `an_construire <= ${an} AND an_demolare > ${an}`;
    }
  }

  private resetInteractiveMapState(): void {
    this.renderSeq++;
    this.tourLayer?.removeAll();
    this.tourStops.set(null);
    this.setMonumentsDimmed(false);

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
    this.tourStops.set(null);
    this.setMonumentsDimmed(!!tour);
    if (!tour || tour.monumentIds.length === 0) {
      if (tour) {
        this.tourStops.set([]);
      }
      return;
    }
    const lineColor = tour.source === 'salvat' ? [238, 127, 26, 1] : [215, 50, 43, 1];

    try {
      const monuments = await this.monumentsService.getByIds(tour.monumentIds);
      if (seq !== this.renderSeq || !this.tourLayer) {
        return;
      }
      this.tourStops.set(monuments);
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
              color: lineColor,
              width: 6,
              cap: 'round',
              join: 'round',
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
              color: [255, 255, 255, 1],
              size: 24,
              outline: { color: lineColor, width: 4.5 },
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
              color: [22, 24, 29, 1],
              verticalAlignment: 'middle',
              horizontalAlignment: 'center',
              font: { size: 10, weight: 'bold' },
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
      if (seq === this.renderSeq) {
        this.tourStops.set([]);
      }
    }
  }

  /** Când un traseu e pe hartă, celelalte monumente se estompează ca linia să se citească prima. */
  private setMonumentsDimmed(dimmed: boolean): void {
    if (this.monumentsLayer) {
      this.monumentsLayer.opacity = dimmed ? 0.35 : 1;
    }
  }

  private createPopupContent(attributes: Record<string, unknown>): HTMLElement {
    const content = document.createElement('div');
    content.className = 'cm-popup';
    const year = attributes['an'];

    this.appendMedia(attributes, content);

    const facts = document.createElement('dl');
    facts.className = 'cm-popup-facts';
    facts.append(
      ...this.createDetail('Cod LMI', attributes['cod_lmi'], 'cm-popup-code'),
      ...this.createDetail(
        'An',
        year === null || year === undefined || year === '' ? 'necunoscut' : year,
      ),
    );
    content.append(facts);
    this.appendDescription(attributes, content);
    return content;
  }

  private createDemolishedPopupContent(attributes: Record<string, unknown>): HTMLElement {
    const content = document.createElement('div');
    content.className = 'cm-popup';
    const constructionYear = attributes['an_construire'];
    const demolitionYear = attributes['an_demolare'];

    this.appendMedia(attributes, content);

    const facts = document.createElement('dl');
    facts.className = 'cm-popup-facts';
    facts.append(
      ...this.createDetail('Cod LMI', attributes['cod_lmi'], 'cm-popup-code'),
      ...this.createDetail(
        'An construire',
        constructionYear === null || constructionYear === undefined || constructionYear === ''
          ? 'necunoscut'
          : constructionYear,
      ),
      ...this.createDetail(
        'An demolare',
        demolitionYear === null || demolitionYear === undefined || demolitionYear === ''
          ? 'necunoscut'
          : demolitionYear,
      ),
    );
    content.append(facts);
    this.appendDescription(attributes, content);
    return content;
  }

  private appendMedia(attributes: Record<string, unknown>, content: HTMLElement): void {
    const photoUrl = this.httpUrl(attributes['poza']);
    if (photoUrl) {
      const image = document.createElement('img');
      image.className = 'cm-popup-photo';
      image.src = photoUrl;
      image.alt = `Fotografie actuală: ${this.displayValue(attributes['nume'])}`;
      image.loading = 'lazy';
      image.onerror = () => {
        image.style.display = 'none';
      };
      content.append(image);
    }

    const wikidataUrl = this.httpUrl(attributes['wikidata']);
    if (wikidataUrl) {
      const link = document.createElement('a');
      link.className = 'cm-popup-link';
      link.href = wikidataUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Vezi pe Wikidata';
      content.append(link);
    }
  }

  private appendDescription(attributes: Record<string, unknown>, content: HTMLElement): void {
    const description = this.displayValue(attributes['descriere']);
    if (description) {
      const text = document.createElement('p');
      text.className = 'cm-popup-desc';
      text.textContent = description;
      content.append(text);
    }
  }

  private createDetail(label: string, value: unknown, valueClass = ''): HTMLElement[] {
    const term = document.createElement('dt');
    term.textContent = label;
    const detail = document.createElement('dd');
    if (valueClass) {
      detail.className = valueClass;
    }
    detail.textContent = this.displayValue(value) || '—';
    return [term, detail];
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
