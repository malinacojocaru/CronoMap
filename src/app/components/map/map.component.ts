import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, computed, signal, ViewChild } from '@angular/core';
import '@arcgis/map-components/components/arcgis-map';
import '@arcgis/map-components/components/arcgis-zoom';
import '@arcgis/map-components/components/arcgis-search';
import '@arcgis/map-components/components/arcgis-locate';
import '@arcgis/map-components/components/arcgis-swipe';
import esriConfig from '@arcgis/core/config';
import Collection from '@arcgis/core/core/Collection';
import type EsriMap from '@arcgis/core/Map';
import GeoJSONLayer from '@arcgis/core/layers/GeoJSONLayer';
import type WebTileLayer from '@arcgis/core/layers/WebTileLayer';
import SimpleRenderer from '@arcgis/core/renderers/SimpleRenderer';
import SimpleMarkerSymbol from '@arcgis/core/symbols/SimpleMarkerSymbol';
import type { ArcgisMap } from '@arcgis/map-components/components/arcgis-map';
import { HartaVeche, creeazaStratHartaVeche, incarcaHartiVechi } from './harti-vechi';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-map',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div class="map-shell">
      @if (layerError()) {
        <div class="layer-error" role="status">{{ layerError() }}</div>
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

  @ViewChild('mapElement', { static: true }) private mapElement!: ElementRef<ArcgisMap>;
  private layerAdded = false;
  private map?: EsriMap;
  private readonly straturiVechi = new Map<number, WebTileLayer>();

  constructor() {
    const apiKey = environment.arcgisApiKey?.trim();
    if (apiKey && !/^(your|replace|placeholder|<|api[_ -]?key)/i.test(apiKey)) {
      esriConfig.apiKey = apiKey;
    }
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
