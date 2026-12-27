import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, NgZone, computed, effect, inject, signal, ViewChild } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import '@arcgis/map-components/components/arcgis-map';
import '@arcgis/map-components/components/arcgis-zoom';
import '@arcgis/map-components/components/arcgis-search';
import '@arcgis/map-components/components/arcgis-locate';
import '@arcgis/map-components/components/arcgis-swipe';
import esriConfig from '@arcgis/core/config';
import Collection from '@arcgis/core/core/Collection';
import { watch as watchReactive } from '@arcgis/core/core/reactiveUtils';
import Graphic from '@arcgis/core/Graphic';
import type EsriMap from '@arcgis/core/Map';
import * as geometryEngine from '@arcgis/core/geometry/geometryEngine';
import Point from '@arcgis/core/geometry/Point';
import Polyline from '@arcgis/core/geometry/Polyline';
import type Polygon from '@arcgis/core/geometry/Polygon';
import GeoJSONLayer from '@arcgis/core/layers/GeoJSONLayer';
import GraphicsLayer from '@arcgis/core/layers/GraphicsLayer';
import type WebTileLayer from '@arcgis/core/layers/WebTileLayer';
import SimpleRenderer from '@arcgis/core/renderers/SimpleRenderer';
import SimpleFillSymbol from '@arcgis/core/symbols/SimpleFillSymbol';
import SimpleLineSymbol from '@arcgis/core/symbols/SimpleLineSymbol';
import SimpleMarkerSymbol from '@arcgis/core/symbols/SimpleMarkerSymbol';
import TextSymbol from '@arcgis/core/symbols/TextSymbol';
import * as webMercatorUtils from '@arcgis/core/geometry/support/webMercatorUtils';
import type { ArcgisMap } from '@arcgis/map-components/components/arcgis-map';
import type MapView from '@arcgis/core/views/MapView';
import * as route from '@arcgis/core/rest/route';
import { fetchServiceDescription } from '@arcgis/core/rest/networkService';
import RouteParameters from '@arcgis/core/rest/support/RouteParameters';
import FeatureSet from '@arcgis/core/rest/support/FeatureSet';
import Stop from '@arcgis/core/rest/support/Stop';
import { HartaVeche, creeazaStratHartaVeche, incarcaHartiVechi } from './harti-vechi';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth.service';
import { ActiveMapTour, MapTourOverlayService } from '../../services/map-tour-overlay.service';
import { Monument, MonumentsService } from '../../services/monuments.service';
import { TraseeService } from '../../services/trasee.service';
import { TraseeTematiceMetricsService } from '../../services/trasee-tematice-metrics.service';
import { MonumenteService } from '../../services/monumente.service';
import { TRASEE_TEMATICE, TraseuTematic } from '../../data/trasee-tematice';
import { IconComponent } from '../icon/icon.component';

interface RezultatCautareRaza {
  id: string;
  nume: string;
  codLmi: string;
  an: string;
  distanta: number;
  disparut: boolean;
  graphic: Graphic;
}

interface MonumentTraseu extends Monument {
  id: number;
}

@Component({
  selector: 'app-map',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [DecimalPipe, IconComponent],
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
        @if (!popupVizibil()) {
        <div class="radius-search-controls">
          <button type="button" class="btn btn-primary" (click)="comutaCautareaRaza()">
            {{ cautareRazaActiva() ? 'Mod căutare activ' : 'Caută pe rază de 500 m' }}
          </button>
          @if (punctCautare() || rezultateCautare().length) {
            <button type="button" class="btn btn-secondary" (click)="stergeCautarea()">Șterge căutarea</button>
          }
        </div>
        }
        @if ((cautareRazaActiva() || punctCautare()) && !popupVizibil()) {
          <aside class="radius-results" aria-label="Rezultate căutare pe rază">
            <div class="radius-results-head">
              <h2>Monumente în 500 m</h2>
              <label class="demolished-toggle">
                <input type="checkbox" [checked]="includeCladiriDisparute()" (change)="comutaCladiriDisparute()" />
                Include clădirile dispărute
              </label>
            </div>
            @if (cautareRazaIncarcare()) {
              <p class="hint">Se caută monumente...</p>
            } @else if (rezultateCautare().length === 0) {
              <p class="hint">Nu există rezultate în raza de 500 m.</p>
            } @else {
              <ol class="radius-list">
                @for (rezultat of rezultateCautare(); track rezultat.id) {
                  <li>
                    <button type="button" (click)="selecteazaRezultatCautare(rezultat)">
                      <span class="radius-name">{{ rezultat.nume }}</span>
                      @if (rezultat.disparut) {
                        <span class="radius-kind">Clădire dispărută</span>
                      }
                      <span class="radius-meta">{{ rezultat.codLmi || 'Cod LMI necunoscut' }} · {{ rezultat.an || 'An necunoscut' }}</span>
                      <strong>{{ rezultat.distanta | number:'1.0-0' }} m</strong>
                    </button>
                  </li>
                }
              </ol>
            }
          </aside>
        }
        @if (!popupVizibil()) {
        <button type="button" class="route-trigger btn btn-primary" (click)="panouTraseu.set(!panouTraseu())">
          {{ panouTraseu() ? 'Închide traseu pe jos' : 'Traseu pe jos' }}
        </button>
        }
        @if (!popupVizibil() && panouTraseu()) {
        <aside class="route-panel" aria-label="Traseu pe jos">
          <div class="route-panel-head">
            <h2>Traseu pe jos</h2>
            <button type="button" class="btn btn-ghost" (click)="panouTraseu.set(!panouTraseu())">
              {{ panouTraseu() ? 'Ascunde' : 'Deschide' }}
            </button>
          </div>
            <label class="route-search">
              <span>Caută monument</span>
              <input type="search" [value]="cautareMonument()" (input)="schimbaCautareaMonument($event)" placeholder="Nume monument" />
            </label>
            @if (cautareMonument().trim()) {
              <div class="route-candidates">
                @for (m of monumenteFiltrate(); track m.id) {
                  <button type="button" (click)="adaugaMonumentLaTraseu(m)">
                    {{ m.nume }} <span>+</span>
                  </button>
                }
              </div>
            }
            @if (monumenteTraseu().length < 2) {
              <p class="hint route-warning">Selectează cel puțin 2 monumente pentru a genera traseul.</p>
            }
            <ol class="route-stops">
              @for (m of monumenteTraseu(); track m.id; let i = $index) {
                <li>
                  <span>{{ i + 1 }}. {{ m.nume }}</span>
                  <div>
                    <button type="button" [disabled]="i === 0" (click)="mutaMonumentTraseu(i, -1)" aria-label="Mută sus">↑</button>
                    <button type="button" [disabled]="i === monumenteTraseu().length - 1" (click)="mutaMonumentTraseu(i, 1)" aria-label="Mută jos">↓</button>
                    <button type="button" (click)="eliminaMonumentDinTraseu(i)" aria-label="Elimină">×</button>
                  </div>
                </li>
              }
            </ol>
            <div class="route-actions">
              <button type="button" class="btn btn-primary" [disabled]="monumenteTraseu().length < 2 || traseuIncarcare()" (click)="genereazaTraseu()">Generează traseu</button>
              <button type="button" class="btn btn-secondary" [disabled]="!traseuGenerat()" (click)="salveazaTraseu()">Salvează traseul</button>
              <button type="button" class="btn btn-ghost" (click)="reseteazaTraseu()">Resetează traseul</button>
            </div>
            @if (distantaTraseu() !== null) {
              <p class="route-summary">
                <strong>{{ distantaTraseu()! | number:'1.1-1' }} km</strong>
                @if (durataTraseu() !== null) {
                  · {{ durataTraseu()! | number:'1.0-0' }} min
                }
              </p>
            }
            @if (eroareTraseu()) {
              <p class="route-error" role="alert">{{ eroareTraseu() }}</p>
            }
        </aside>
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
    .radius-search-controls {
      position: absolute;
      z-index: 3;
      top: 72px;
      right: 16px;
      display: flex;
      gap: 8px;
    }
    .radius-results {
      position: absolute;
      z-index: 3;
      right: 16px;
      top: 128px;
      width: 320px;
      max-height: calc(100% - 32px);
      box-sizing: border-box;
      padding: 16px;
      overflow: hidden;
      border: 1px solid var(--cm-line);
      border-radius: var(--cm-radius);
      background: var(--cm-surface);
      box-shadow: var(--cm-shadow-lift);
    }
    .radius-results-head h2 { margin: 0 0 10px; font-size: 1.05rem; }
    .demolished-toggle { display: flex; align-items: center; gap: 8px; font-size: 0.875rem; }
    .demolished-toggle input { accent-color: var(--cm-m2); }
    .radius-list {
      max-height: calc(100vh - 240px);
      margin: 12px -8px 0;
      padding: 0 8px;
      overflow-y: auto;
      list-style: none;
    }
    .radius-list li + li { border-top: 1px solid var(--cm-line); }
    .radius-list button {
      width: 100%;
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 3px 8px;
      padding: 10px 4px;
      border: 0;
      background: transparent;
      color: var(--cm-ink);
      text-align: left;
      cursor: pointer;
    }
    .radius-list button:hover { background: var(--cm-panel); }
    .radius-name { grid-column: 1; font-weight: 700; }
    .radius-kind { grid-column: 1; color: var(--cm-danger); font-size: 0.75rem; }
    .radius-meta { grid-column: 1; color: var(--cm-ink-2); font-size: 0.8125rem; }
    .radius-list strong { grid-column: 2; grid-row: 1 / span 3; align-self: center; font-variant-numeric: tabular-nums; }
    .route-trigger {
      position: absolute;
      z-index: 4;
      left: 68px;
      top: 16px;
      white-space: nowrap;
    }
    .route-panel {
      position: absolute;
      z-index: 4;
      left: 68px;
      top: 64px;
      width: 330px;
      max-height: calc(100% - 80px);
      box-sizing: border-box;
      padding: 14px;
      overflow: auto;
      border: 1px solid var(--cm-line);
      border-radius: var(--cm-radius);
      background: var(--cm-surface);
      box-shadow: var(--cm-shadow-lift);
    }
    .route-panel-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .route-panel-head h2 { margin: 0; font-size: 1.05rem; }
    .route-search { display: grid; gap: 5px; margin-top: 12px; font-size: 0.8125rem; font-weight: 700; }
    .route-search input { padding: 8px; border: 1px solid var(--cm-line-strong); border-radius: 8px; }
    .route-candidates { max-height: 150px; overflow: auto; border: 1px solid var(--cm-line); border-radius: 8px; margin-top: 6px; }
    .route-candidates button { width: 100%; display: flex; justify-content: space-between; padding: 8px; border: 0; background: var(--cm-surface); text-align: left; }
    .route-warning { margin-top: 10px; }
    .route-stops { margin: 10px 0 0; padding: 0; list-style: none; }
    .route-stops li { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 7px 0; border-top: 1px solid var(--cm-line); font-size: 0.875rem; }
    .route-stops li div { display: flex; gap: 3px; }
    .route-stops button { width: 26px; height: 26px; padding: 0; }
    .route-actions { display: grid; gap: 7px; margin-top: 12px; }
    .route-summary { margin-top: 10px; }
    .route-error { margin-top: 10px; color: var(--cm-danger); font-weight: 700; }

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
      .radius-search-controls { top: 58px; right: 8px; left: auto; flex-wrap: wrap; justify-content: flex-end; }
      .route-trigger { left: 58px; top: 8px; }
      .route-panel { left: 58px; top: 56px; width: calc(100% - 66px); max-height: 46vh; }
      .radius-results {
        top: auto;
        right: 8px;
        bottom: 8px;
        left: 8px;
        width: auto;
        max-height: 42vh;
      }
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
  readonly cautareRazaActiva = signal(false);
  readonly includeCladiriDisparute = signal(false);
  readonly punctCautare = signal<Point | null>(null);
  readonly rezultateCautare = signal<RezultatCautareRaza[]>([]);
  readonly cautareRazaIncarcare = signal(false);
  readonly popupVizibil = signal(false);
  readonly panouTraseu = signal(false);
  readonly cautareMonument = signal('');
  readonly monumenteTraseu = signal<Monument[]>([]);
  readonly traseuIncarcare = signal(false);
  readonly traseuGenerat = signal(false);
  readonly distantaTraseu = signal<number | null>(null);
  readonly durataTraseu = signal<number | null>(null);
  readonly eroareTraseu = signal('');
  readonly tourOverlay = inject(MapTourOverlayService);
  private auth = inject(AuthService);
  private monumentsService = inject(MonumentsService);
  private monumenteService = inject(MonumenteService);
  private traseeService = inject(TraseeService);
  private thematicMetricsService = inject(TraseeTematiceMetricsService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private zone = inject(NgZone);
  private toateMonumentele: Monument[] = [];
  private pendingThematicId: string | null = null;
  private activeThematicId: string | null = null;
  readonly monumenteFiltrate = computed(() => {
    const text = this.cautareMonument().trim().toLocaleLowerCase('ro');
    if (!text) return [];
    return this.toateMonumentele
      .filter((m) => m.nume.toLocaleLowerCase('ro').includes(text))
      .filter((m) => !this.monumenteTraseu().some((selected) => selected.id === m.id))
      .slice(0, 8);
  });

  @ViewChild('mapElement', { static: true }) private mapElement!: ElementRef<ArcgisMap>;
  private layerAdded = false;
  private tourLayer: GraphicsLayer | null = null;
  private monumentsLayer: GeoJSONLayer | null = null;
  private demolishedBuildingsLayer: GeoJSONLayer | null = null;
  private radiusSearchLayer: GraphicsLayer | null = null;
  private routeLayer: GraphicsLayer | null = null;
  private firestoreMonumentsLayer: GraphicsLayer | null = null;
  private radiusSearchViewSetup = false;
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

    effect(() => {
      this.monumenteService.firestoreOverlay();
      this.monumenteService.hiddenBaseIds();
      if (this.layerAdded) {
        this.actualizeazaMonumenteFirestore();
      }
    });

    this.route.queryParamMap.subscribe((params) => {
      const id = params.get('tematic');
      if (id) {
        this.pendingThematicId = id;
        void this.tryLoadPendingThematic();
      }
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
    this.radiusSearchLayer = new GraphicsLayer({ title: 'Rezultate căutare pe rază' });
    mapElement.map.add(this.radiusSearchLayer);
    this.routeLayer = new GraphicsLayer({ title: 'Traseu pe jos' });
    mapElement.map.add(this.routeLayer);
    this.firestoreMonumentsLayer = new GraphicsLayer({ title: 'Monumente administrate' });
    mapElement.map.add(this.firestoreMonumentsLayer);
    this.actualizeazaMonumenteFirestore();
    this.setupRadiusSearchEvents(mapElement.view as MapView);
    void this.monumentsService.loadAll().then((monuments) => {
      this.toateMonumentele = monuments;
      void this.tryLoadPendingThematic();
    });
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

  private actualizeazaMonumenteFirestore(): void {
    if (!this.monumentsLayer || !this.firestoreMonumentsLayer) {
      return;
    }
    const hidden = this.monumenteService.hiddenBaseIds();
    const hiddenExpression = hidden.length ? `id NOT IN (${hidden.join(',')})` : '';
    const yearExpression = this.anSelectat() === null ? '' : `an <= ${this.anSelectat()}`;
    this.monumentsLayer.definitionExpression = [hiddenExpression, yearExpression].filter(Boolean).join(' AND ');
    this.firestoreMonumentsLayer.removeAll();
    for (const monument of this.monumenteService.firestoreOverlay()) {
      this.firestoreMonumentsLayer.add(new Graphic({
        geometry: new Point({ longitude: monument.lon, latitude: monument.lat }),
        attributes: {
          id: monument.id,
          nume: monument.nume,
          cod_lmi: monument.cod_lmi,
          an: monument.an,
          descriere: monument.descriere,
          poza: monument.poza,
          wikidata: monument.wikidata,
        },
        symbol: new SimpleMarkerSymbol({
          color: [46, 125, 50, 0.95],
          size: 9,
          outline: { color: [255, 255, 255, 255], width: 1.75 },
        }),
        popupTemplate: {
          title: '{nume}',
          outFields: ['*'],
          content: ({ graphic }) => this.createPopupContent(graphic.attributes),
        },
      }));
    }
  }

  comutaCautareaRaza(): void {
    this.cautareRazaActiva.update((activ) => !activ);
  }

  comutaCladiriDisparute(): void {
    this.includeCladiriDisparute.update((include) => !include);
    const punct = this.punctCautare();
    if (punct) {
      void this.executaCautareaRaza(punct);
    }
  }

  stergeCautarea(): void {
    this.cautareRazaActiva.set(false);
    this.punctCautare.set(null);
    this.rezultateCautare.set([]);
    this.radiusSearchLayer?.removeAll();
  }

  schimbaCautareaMonument(event: Event): void {
    this.cautareMonument.set((event.target as HTMLInputElement).value);
  }

  adaugaMonumentLaTraseu(monument: Monument): void {
    if (!this.monumenteTraseu().some((m) => m.id === monument.id)) {
      this.monumenteTraseu.update((list) => [...list, monument]);
      this.traseuGenerat.set(false);
    }
  }

  eliminaMonumentDinTraseu(index: number): void {
    this.monumenteTraseu.update((list) => list.filter((_, i) => i !== index));
    this.traseuGenerat.set(false);
  }

  mutaMonumentTraseu(index: number, offset: number): void {
    const target = index + offset;
    const list = [...this.monumenteTraseu()];
    if (target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target], list[index]];
    this.monumenteTraseu.set(list);
    this.traseuGenerat.set(false);
  }

  adaugaMonumentDinPopup(monumentId: number): void {
    const monument = this.monumentsService.getCachedById(monumentId);
    if (monument) {
      this.zone.run(() => this.adaugaMonumentLaTraseu(monument));
    }
  }

  async incarcaTraseuTematic(traseu: TraseuTematic): Promise<void> {
    await this.monumentsService.loadAll();
    const monumente = traseu.monumentIds
      .map((id) => this.monumentsService.getCachedById(id))
      .filter((monument): monument is Monument => monument !== undefined);
    if (monumente.length !== traseu.monumentIds.length) {
      this.eroareTraseu.set('Unele monumente din traseul tematic nu există în datele hărții.');
      return;
    }

    if (traseu.anulSugerat !== undefined) {
      const harta = this.hartiVechi().find((item) => item.an === traseu.anulSugerat);
      if (harta) {
        this.alegeHarta(harta);
      }
    }

    this.monumenteTraseu.set(monumente);
    this.traseuGenerat.set(false);
    this.panouTraseu.set(true);
    await this.genereazaTraseu();
  }

  private async tryLoadPendingThematic(): Promise<void> {
    if (!this.pendingThematicId || this.toateMonumentele.length === 0) {
      return;
    }
    const traseu = TRASEE_TEMATICE.find((item) => item.id === this.pendingThematicId);
    if (!traseu) {
      return;
    }
    this.pendingThematicId = null;
    this.activeThematicId = traseu.id;
    await this.incarcaTraseuTematic(traseu);
  }

  async selecteazaRezultatCautare(rezultat: RezultatCautareRaza): Promise<void> {
    const view = this.mapElement.nativeElement.view as MapView | undefined;
    if (!view || !rezultat.graphic.geometry) {
      return;
    }
    await view.goTo({ target: rezultat.graphic.geometry, zoom: 18 }, { duration: 500 });
    view.popup?.open({
      features: [rezultat.graphic],
      location: rezultat.graphic.geometry as Point,
      updateLocationEnabled: true,
    });
  }

  private setupRadiusSearchEvents(view: MapView): void {
    if (this.radiusSearchViewSetup || !view) {
      return;
    }
    this.radiusSearchViewSetup = true;

    watchReactive(
      () => view.popup?.visible ?? false,
      (visible: boolean) => this.popupVizibil.set(visible),
      { initial: true },
    );

    view.on('click', (event) => {
      if (!this.cautareRazaActiva()) {
        return;
      }
      const click = event as unknown as { mapPoint?: Point; screenPoint?: { x: number; y: number } };
      const point = click.mapPoint ?? (click.screenPoint ? view.toMap(click.screenPoint) : null);
      if (point) {
        void this.executaCautareaRaza(point);
      }
    });

    const locate = this.mapElement.nativeElement.querySelector('arcgis-locate');
    locate?.addEventListener('arcgisSuccess', (event) => {
      if (!this.cautareRazaActiva()) {
        return;
      }
      const position = (event as CustomEvent<{ position: GeolocationPosition }>).detail.position;
      void this.executaCautareaRaza(
        new Point({ longitude: position.coords.longitude, latitude: position.coords.latitude }),
      );
    });

    const search = this.mapElement.nativeElement.querySelector('arcgis-search');
    search?.addEventListener('arcgisSelectResult', (event) => {
      if (!this.cautareRazaActiva()) {
        return;
      }
      const detail = (event as CustomEvent<{ result?: { feature?: Graphic }; feature?: Graphic }>).detail;
      const geometry = detail.result?.feature?.geometry ?? detail.feature?.geometry;
      if (geometry) {
        void this.executaCautareaRaza(geometry as Point);
      }
    });
  }

  private async executaCautareaRaza(punct: Point): Promise<void> {
    if (!this.monumentsLayer || !this.radiusSearchLayer) {
      return;
    }
    this.cautareRazaIncarcare.set(true);
    this.punctCautare.set(punct);
    this.radiusSearchLayer.removeAll();

    try {
      const buffer = geometryEngine.geodesicBuffer(punct, 500, 'meters') as Polygon;
      this.radiusSearchLayer.add(
        new Graphic({
          geometry: buffer,
          symbol: new SimpleFillSymbol({
            color: [38, 115, 220, 0.16],
            outline: { color: [38, 115, 220, 1], width: 2 },
          }),
        }),
      );

      const rezultate: RezultatCautareRaza[] = [];
      const queryLayers: Array<{ layer: GeoJSONLayer; disparut: boolean }> = [
        { layer: this.monumentsLayer, disparut: false },
      ];
      if (this.includeCladiriDisparute() && this.demolishedBuildingsLayer) {
        queryLayers.push({ layer: this.demolishedBuildingsLayer, disparut: true });
      }

      for (const { layer, disparut } of queryLayers) {
        const features = await layer.queryFeatures({
          geometry: buffer,
          spatialRelationship: 'intersects',
          outFields: ['*'],
          returnGeometry: true,
        });
        for (const feature of features.features) {
          if (!feature.geometry) {
            continue;
          }
          const anHarta = this.anSelectat();
          if (anHarta !== null) {
            const attributesAn = feature.attributes;
            if (disparut) {
              const anConstruireRaw = attributesAn['an_construire'];
              const anDemolareRaw = attributesAn['an_demolare'];
              if (
                anConstruireRaw === null ||
                anConstruireRaw === undefined ||
                anConstruireRaw === '' ||
                anDemolareRaw === null ||
                anDemolareRaw === undefined ||
                anDemolareRaw === ''
              ) {
                continue;
              }
            } else if (
              attributesAn['an'] === null ||
              attributesAn['an'] === undefined ||
              attributesAn['an'] === ''
            ) {
              continue;
            }
            const anMonument = disparut
              ? Number(attributesAn['an_construire'])
              : Number(attributesAn['an']);
            if (
              !Number.isFinite(anMonument) ||
              anMonument > anHarta ||
              (disparut &&
                (!Number.isFinite(Number(attributesAn['an_demolare'])) ||
                  Number(attributesAn['an_demolare']) <= anHarta))
            ) {
              continue;
            }
          }
          const distanta = this.distanzaMetri(punct, feature.geometry as Point);
          const attributes = feature.attributes;
          const graphic = new Graphic({
            geometry: feature.geometry,
            attributes,
            symbol: new SimpleMarkerSymbol({
              color: disparut ? [205, 92, 92, 1] : [246, 196, 0, 1],
              size: 12,
              outline: { color: [255, 255, 255, 1], width: 2 },
            }),
            popupTemplate: {
              title: '{nume}',
              content: disparut
                ? `Cod LMI: {cod_lmi}<br>An construire: {an_construire}<br>An demolare: {an_demolare}`
                : `Cod LMI: {cod_lmi}<br>An: {an}`,
            },
          });
          this.radiusSearchLayer.add(graphic);
          rezultate.push({
            id: `${disparut ? 'd' : 'm'}-${String(attributes['id'] ?? attributes['objectid'] ?? rezultate.length)}`,
            nume: String(attributes['nume'] ?? 'Fără nume'),
            codLmi: String(attributes['cod_lmi'] ?? ''),
            an: String(disparut ? attributes['an_construire'] ?? '' : attributes['an'] ?? ''),
            distanta,
            disparut,
            graphic,
          });
        }
      }

      rezultate.sort((a, b) => a.distanta - b.distanta);
      this.rezultateCautare.set(rezultate);
    } catch (error) {
      console.error('Nu s-a putut executa căutarea pe rază.', error);
      this.layerError.set('Căutarea pe rază nu a putut fi executată.');
    } finally {
      this.cautareRazaIncarcare.set(false);
    }
  }

  private distanzaMetri(punct: Point, destinatie: Point): number {
    const origineGeo =
      punct.spatialReference?.wkid === 3857
        ? (webMercatorUtils.webMercatorToGeographic(punct) as Point)
        : punct;
    const destinatieGeo =
      destinatie.spatialReference?.wkid === 3857
        ? (webMercatorUtils.webMercatorToGeographic(destinatie) as Point)
        : destinatie;
    const lat1 = (origineGeo.latitude ?? 0) * (Math.PI / 180);
    const lat2 = (destinatieGeo.latitude ?? 0) * (Math.PI / 180);
    const deltaLat = lat2 - lat1;
    const deltaLon =
      ((destinatieGeo.longitude ?? 0) - (origineGeo.longitude ?? 0)) * (Math.PI / 180);
    const a =
      Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);
    return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  async genereazaTraseu(): Promise<void> {
    const monuments = this.monumenteTraseu();
    if (monuments.length < 2) {
      this.eroareTraseu.set('Selectează cel puțin 2 monumente.');
      return;
    }
    const apiKey = environment.arcgisApiKey?.trim();
    if (!apiKey) {
      this.eroareTraseu.set('Cheia ArcGIS lipsește.');
      return;
    }

    this.traseuIncarcare.set(true);
    this.eroareTraseu.set('');
    try {
      const routeUrl =
        'https://route-api.arcgis.com/arcgis/rest/services/World/Route/NAServer/Route_World';
      const serviceDescription = await fetchServiceDescription(routeUrl, apiKey);
      const walkingMode =
        serviceDescription.supportedTravelModes?.find((mode) =>
          /walking/i.test(mode.name ?? ''),
        ) ?? null;
      if (!walkingMode) {
        throw new Error('Serviciul ArcGIS nu oferă un mod de deplasare pietonal disponibil.');
      }
      const params = new RouteParameters({
        apiKey,
        stops: new FeatureSet({
          features: monuments.map((m) => new Stop({
            geometry: new Point({ longitude: m.lon, latitude: m.lat }),
          })),
        }),
        returnRoutes: true,
        returnDirections: false,
        findBestSequence: false,
        preserveFirstStop: true,
        preserveLastStop: true,
        travelMode: walkingMode,
      });
      const result = await route.solve(routeUrl, params);
      const routeGraphic = result.routeResults?.[0]?.route;
      if (!routeGraphic?.geometry) {
        throw new Error('Serviciul nu a returnat o rută.');
      }

      this.routeLayer?.removeAll();
      this.routeLayer?.add(new Graphic({
        geometry: routeGraphic.geometry,
        symbol: new SimpleLineSymbol({ color: [215, 50, 43, 1], width: 5, cap: 'round', join: 'round' }),
      }));
      const markerGraphics: Graphic[] = monuments.map((m, index) => new Graphic({
        geometry: new Point({ longitude: m.lon, latitude: m.lat }),
        symbol: new SimpleMarkerSymbol({
          color: [255, 255, 255, 1],
          size: 24,
          outline: { color: [215, 50, 43, 1], width: 4 },
        }),
      }));
      markerGraphics.forEach((marker, index) => {
        this.routeLayer?.add(marker);
        if (marker.geometry) {
          this.routeLayer?.add(new Graphic({
            geometry: marker.geometry,
            symbol: new TextSymbol({
              text: String(index + 1),
              color: [22, 24, 29, 1],
              verticalAlignment: 'middle',
              horizontalAlignment: 'center',
              font: { size: 10, weight: 'bold' },
            }),
          }));
        }
      });

      const attributes = routeGraphic.attributes ?? {};
      const findAttribute = (names: string[]): number | null => {
        const entry = Object.entries(attributes).find(([key]) =>
          names.some((name) => key.toLocaleLowerCase('en').includes(name.toLocaleLowerCase('en'))),
        );
        if (!entry) return null;
        const value = Number(entry[1]);
        return Number.isFinite(value) ? value : null;
      };

      const km =
        findAttribute(['kilometer', 'kilometers', 'length']) ??
        geometryEngine.geodesicLength(routeGraphic.geometry, 'kilometers');
      const rawMinutes =
        findAttribute(['traveltime', 'travel_time', 'minutes', 'totaltime', 'total_time', 'time']);

      this.distantaTraseu.set(km);
      if (rawMinutes !== null) {
        const attributeKey = Object.keys(attributes).find((key) =>
          ['traveltime', 'travel_time', 'minutes', 'totaltime', 'total_time', 'time']
            .some((name) => key.toLocaleLowerCase('en').includes(name)),
        ) ?? '';
        const looksLikeSeconds = /second/i.test(attributeKey);
        const looksLikeHours = /hour/i.test(attributeKey);
        this.durataTraseu.set(
          looksLikeSeconds ? rawMinutes / 60 : looksLikeHours ? rawMinutes * 60 : rawMinutes,
        );
      } else {
        this.durataTraseu.set(null);
      }
      if (this.activeThematicId) {
        const duration = this.durataTraseu();
        if (duration !== null) {
          this.thematicMetricsService.set(this.activeThematicId, {
            distantaKm: km,
            durataMin: duration,
          });
        }
      }
      this.traseuGenerat.set(true);

      const view = this.mapElement.nativeElement.view as MapView | undefined;
      await view?.goTo(routeGraphic.geometry, { duration: 700 });
    } catch (error) {
      console.error('Nu s-a putut genera traseul.', error);
      const errorDetails = error as {
        message?: string;
        details?: { messages?: string[]; httpStatus?: number };
        httpStatus?: number;
      };
      const message =
        errorDetails.details?.messages?.join(' ') ??
        errorDetails.message ??
        (typeof error === 'string' ? error : '');
      const status = errorDetails.details?.httpStatus ?? errorDetails.httpStatus;
      this.eroareTraseu.set(
        /api.?key|authentication|token/i.test(message)
          ? 'Cheia ArcGIS este invalidă sau nu permite rutarea.'
          : status
            ? `Rutarea a eșuat (HTTP ${status}): ${message || 'verificați cheia și permisiunile.'}`
            : message
              ? `Rutarea a eșuat: ${message}`
              : 'Ruta nu poate fi calculată. Verificați conexiunea și punctele traseului.',
      );
      this.traseuGenerat.set(false);
    } finally {
      this.traseuIncarcare.set(false);
    }
  }

  reseteazaTraseu(): void {
    this.monumenteTraseu.set([]);
    this.routeLayer?.removeAll();
    this.traseuGenerat.set(false);
    this.distantaTraseu.set(null);
    this.durataTraseu.set(null);
    this.eroareTraseu.set('');
  }

  async salveazaTraseu(): Promise<void> {
    if (!this.auth.currentUid()) {
      this.eroareTraseu.set('Trebuie să fii autentificat pentru a salva traseul.');
      await this.router.navigate(['/login'], { queryParams: { returnUrl: '/' } });
      return;
    }
    const nume = window.prompt('Numele traseului:', 'Traseul meu pe jos');
    if (!nume?.trim()) return;
    const distanta = this.distantaTraseu();
    if (distanta === null) return;
    try {
      await this.traseeService.salveaza({
        userId: this.auth.currentUid()!,
        nume: nume.trim(),
        monumente: this.monumenteTraseu().map((m) => m.id),
        monumenteDetalii: this.monumenteTraseu().map((m) => ({
          id: m.id, nume: m.nume, lon: m.lon, lat: m.lat,
        })),
        distanta_km: Math.round(distanta * 10) / 10,
        durata_min: Math.round(this.durataTraseu() ?? 0),
      });
      this.eroareTraseu.set('Traseul a fost salvat.');
    } catch (error) {
      console.error('Nu s-a putut salva traseul.', error);
      this.eroareTraseu.set('Traseul nu a putut fi salvat în Firestore.');
    }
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
      const hidden = this.monumenteService.hiddenBaseIds();
      const hiddenExpression = hidden.length ? `id NOT IN (${hidden.join(',')})` : '';
      const yearExpression = an === null ? '' : `an <= ${an}`;
      this.monumentsLayer.definitionExpression = [hiddenExpression, yearExpression].filter(Boolean).join(' AND ');
    }
    if (this.demolishedBuildingsLayer) {
      this.demolishedBuildingsLayer.definitionExpression =
        an === null ? '' : `an_construire <= ${an} AND an_demolare > ${an}`;
    }
  }

  private resetInteractiveMapState(): void {
    this.renderSeq++;
    this.tourLayer?.removeAll();
    this.radiusSearchLayer?.removeAll();
    this.punctCautare.set(null);
    this.rezultateCautare.set([]);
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
    const monumentId = Number(attributes['id']);
    if (Number.isFinite(monumentId)) {
      const addButton = document.createElement('button');
      addButton.type = 'button';
      addButton.className = 'cm-route-add btn btn-secondary';
      addButton.textContent = 'Adaugă la traseu';
      addButton.addEventListener('click', () => this.adaugaMonumentDinPopup(monumentId));
      content.append(addButton);
    }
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
