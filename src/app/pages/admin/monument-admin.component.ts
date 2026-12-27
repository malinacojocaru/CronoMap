import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, inject, signal, ViewChild } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import '@arcgis/map-components/components/arcgis-map';
import '@arcgis/map-components/components/arcgis-zoom';
import type { ArcgisMap } from '@arcgis/map-components/components/arcgis-map';
import type MapView from '@arcgis/core/views/MapView';
import Point from '@arcgis/core/geometry/Point';
import Graphic from '@arcgis/core/Graphic';
import SimpleMarkerSymbol from '@arcgis/core/symbols/SimpleMarkerSymbol';
import { Monument, MonumenteService, MonumentInput } from '../../services/monumente.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-monument-admin',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [DecimalPipe, FormsModule],
  template: `
    <div class="monuments-admin">
      <div class="toolbar">
        <input type="search" [ngModel]="search()" (ngModelChange)="search.set($event)" placeholder="Caută monumente" />
        <button type="button" class="btn btn-primary" (click)="newMonument()">Monument nou</button>
      </div>
      @if (message()) { <div class="alert alert-success">{{ message() }}</div> }
      @if (error()) { <div class="alert alert-error">{{ error() }}</div> }
      <div class="muted admin-diagnostic">
        Utilizator curent: <code>{{ auth.currentUid() ?? 'neconectat' }}</code>
        · rol aplicat: <strong>{{ auth.rol() ?? 'necunoscut' }}</strong>
      </div>

      <div class="layout">
        <div class="list card">
          @for (monument of filtrate(); track monument.firestoreId ?? monument.id) {
            <div class="row">
              <button type="button" (click)="edit(monument)">
                <strong>{{ monument.nume }}</strong>
                <span>{{ monument.lat | number:'1.4-4' }}, {{ monument.lon | number:'1.4-4' }}</span>
              </button>
              <button type="button" class="delete" (click)="remove(monument)">Șterge</button>
            </div>
          } @empty {
            @if (search().trim()) {
              <p class="muted">Nu există sugestii pentru căutarea introdusă.</p>
            } @else {
              <p class="muted">Introdu un nume pentru a căuta monumente.</p>
            }
          }
        </div>

        <div class="editor card">
          <h2>{{ editing() ? 'Editează monument' : 'Adaugă monument' }}</h2>
          <label>Nume *
            <input [ngModel]="form.nume" (ngModelChange)="form.nume = $event" />
          </label>
          <div class="grid">
            <label>Cod LMI<input [ngModel]="form.cod_lmi" (ngModelChange)="form.cod_lmi = $event" /></label>
            <label>An<input type="number" [ngModel]="form.an" (ngModelChange)="form.an = $event === '' ? null : toNumber($event)" /></label>
          </div>
          <label>Descriere<textarea [ngModel]="form.descriere" (ngModelChange)="form.descriere = $event"></textarea></label>
          <label>URL poză<input type="url" [ngModel]="form.poza" (ngModelChange)="form.poza = $event" /></label>
          <label>Wikidata URL<input type="url" [ngModel]="form.wikidata" (ngModelChange)="form.wikidata = $event" /></label>
          <div class="grid">
            <label>Latitudine *<input type="number" [ngModel]="form.lat" (ngModelChange)="form.lat = numberOrNull($event)" /></label>
            <label>Longitudine *<input type="number" [ngModel]="form.lon" (ngModelChange)="form.lon = numberOrNull($event)" /></label>
          </div>
          <arcgis-map #miniMap basemap="streets-vector" center="26.10,44.43" zoom="11" (arcgisViewReadyChange)="onMapReady()">
            <arcgis-zoom slot="top-left"></arcgis-zoom>
          </arcgis-map>
          <p class="muted">Apasă pe mini-hartă pentru a seta coordonatele.</p>
          <button type="button" class="btn btn-primary" (click)="save()">Salvează</button>
          @if (editing()) {
            <button type="button" class="btn btn-ghost" (click)="newMonument()">Anulează editarea</button>
          }
        </div>
      </div>
    </div>
  `,
  styles: [`
    .monuments-admin { display: grid; gap: 12px; }
    .toolbar { display:flex; gap:8px; } .toolbar input { flex:1; max-width:380px; }
    .layout { display:grid; grid-template-columns:minmax(240px,.8fr) minmax(320px,1.2fr); gap:16px; }
    .list,.editor { padding:14px; } .row { display:grid; grid-template-columns:1fr auto; gap:6px; border-bottom:1px solid var(--cm-line); }
    .row button { border:0; background:transparent; text-align:left; padding:8px; } .row button.delete { color:var(--cm-danger); }
    .row span { display:block; color:var(--cm-ink-2); font-size:.75rem; }
    .editor { display:grid; gap:10px; } .editor h2 { margin:0; } .editor label { display:grid; gap:4px; font-weight:700; }
    .grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
    arcgis-map { display:block; width:100%; height:260px; }
    @media(max-width:760px){ .layout{grid-template-columns:1fr;} }
  `],
})
export class MonumentAdminComponent {
  private service = inject(MonumenteService);
  readonly auth = inject(AuthService);
  readonly search = signal('');
  readonly message = signal('');
  readonly error = signal('');
  readonly editing = signal<Monument | null>(null);
  readonly filtrate = signal<Monument[]>([]);
  form: {
    nume: string;
    cod_lmi: string;
    an: number | null;
    descriere: string;
    poza: string;
    wikidata: string;
    lat: number | null;
    lon: number | null;
  } = this.emptyForm();

  @ViewChild('miniMap', { static: true }) miniMap!: ElementRef<ArcgisMap>;

  constructor() {
    void this.service.loadAll();
  }

  ngOnInit(): void {
    this.refreshFiltered();
  }

  ngDoCheck(): void {
    const current = this.service.merged();
    const query = this.search().trim().toLocaleLowerCase('ro');
    this.filtrate.set(query
      ? current.filter((m) => m.nume.toLocaleLowerCase('ro').includes(query)).slice(0, 8)
      : []);
  }

  private refreshFiltered(): void {
    const query = this.search().trim().toLocaleLowerCase('ro');
    this.filtrate.set(query
      ? this.service.merged().filter((m) => m.nume.toLocaleLowerCase('ro').includes(query)).slice(0, 8)
      : []);
  }

  private emptyForm(): {
    nume: string;
    cod_lmi: string;
    an: number | null;
    descriere: string;
    poza: string;
    wikidata: string;
    lat: number | null;
    lon: number | null;
  } {
    return { nume: '', cod_lmi: '', an: null, descriere: '', poza: '', wikidata: '', lat: null, lon: null };
  }

  toNumber(value: unknown): number | null {
    if (value === '' || value === null || value === undefined) return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  numberOrNull(value: unknown): number | null {
    if (value === '' || value === null || value === undefined) return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  newMonument(): void {
    this.editing.set(null);
    this.form = this.emptyForm();
    this.error.set('');
  }

  edit(monument: Monument): void {
    this.editing.set(monument);
    this.form = {
      nume: monument.nume, cod_lmi: monument.cod_lmi, an: monument.an,
      descriere: monument.descriere, poza: monument.poza, wikidata: monument.wikidata,
      lat: monument.lat, lon: monument.lon,
    };
  }

  onMapReady(): void {
    const view = this.miniMap?.nativeElement.view as MapView | undefined;
    if (!view || (view as unknown as { __monumentClickSetup?: boolean }).__monumentClickSetup) return;
    (view as unknown as { __monumentClickSetup?: boolean }).__monumentClickSetup = true;
    view.on('click', (event) => {
      const point = event.mapPoint as Point;
      const latitude = point.latitude;
      const longitude = point.longitude;
      this.form.lat = typeof latitude === 'number' && Number.isFinite(latitude) ? latitude : null;
      this.form.lon = typeof longitude === 'number' && Number.isFinite(longitude) ? longitude : null;
    });
  }

  async save(): Promise<void> {
    this.message.set('');
    this.error.set('');
    if (!this.form.nume.trim()) {
      this.error.set('Numele este obligatoriu.');
      return;
    }
    if (this.form.lat === null || !Number.isFinite(this.form.lat) || this.form.lat < -90 || this.form.lat > 90) {
      this.error.set('Latitudinea trebuie să fie între -90 și 90.');
      return;
    }
    if (this.form.lon === null || !Number.isFinite(this.form.lon) || this.form.lon < -180 || this.form.lon > 180) {
      this.error.set('Longitudinea trebuie să fie între -180 și 180.');
      return;
    }
    const input: MonumentInput = {
      nume: this.form.nume.trim(), cod_lmi: this.form.cod_lmi, an: this.form.an,
      descriere: this.form.descriere, poza: this.form.poza, wikidata: this.form.wikidata,
      lat: this.form.lat, lon: this.form.lon,
    };
    try {
      const selected = this.editing();
      if (selected) await this.service.update(selected, input);
      else await this.service.create(input);
      await this.service.loadAll();
      this.refreshFiltered();
      this.message.set(selected ? 'Monumentul a fost actualizat.' : 'Monumentul a fost adăugat.');
      this.newMonument();
    } catch (error) {
      console.error(error);
      const code = (error as { code?: string })?.code ?? '';
      if (code.includes('permission-denied')) {
        this.error.set('Operațiunea nu este permisă. Verifică că utilizatorul curent are rolul admin în Firestore.');
      } else if (code.includes('not-found')) {
        this.error.set('Colecția sau proiectul Firestore nu au fost găsite.');
      } else {
        this.error.set(`Operațiunea nu a putut fi salvată${code ? ` (${code})` : ''}.`);
      }
    }
  }

  async remove(monument: Monument): Promise<void> {
    if (!confirm(`Sigur dorești să ștergi „${monument.nume}”?`)) return;
    try {
      await this.service.remove(monument);
      await this.service.loadAll();
      this.refreshFiltered();
      this.message.set('Monumentul a fost șters.');
    } catch (error) {
      console.error(error);
      const code = (error as { code?: string })?.code ?? '';
      this.error.set(
        code.includes('permission-denied')
          ? 'Ștergerea nu este permisă. Verifică rolul admin în Firestore.'
          : `Monumentul nu a putut fi șters${code ? ` (${code})` : ''}.`,
      );
    }
  }
}
