import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { FirebaseError } from '@angular/fire/app';
import { AuthService, UserProfile } from '../../services/auth.service';
import { IconComponent } from '../../components/icon/icon.component';
import { DataRoPipe } from '../../components/data-ro.pipe';
import { MapTourOverlayService } from '../../services/map-tour-overlay.service';
import { Monument, MonumentsService } from '../../services/monuments.service';
import {
  TraseeGhidateService,
  TraseuGhidat,
  esteTraseuTrecut,
} from '../../services/trasee-ghidate.service';
import { UsersService } from '../../services/users.service';

@Component({
  selector: 'app-ghid',
  standalone: true,
  imports: [FormsModule, DatePipe, IconComponent, DataRoPipe],
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1 class="page-title">Panou ghid</h1>
          <p class="page-subtitle">
            Programează tururi, alege stațiile în ordinea în care le vizitați și vezi cine s-a înscris.
          </p>
        </div>

        @if (!formOpen()) {
          <button class="btn btn-tour" (click)="deschideCreare()">
            <app-icon name="plus" [size]="18" />
            Traseu ghidat nou
          </button>
        }
      </header>

      @if (eroare()) {
        <div class="alert alert-error" role="alert"><app-icon name="alert" [size]="16" />{{ eroare() }}</div>
      }

      @if (mesaj()) {
        <div class="alert alert-success" role="status"><app-icon name="check" [size]="16" />{{ mesaj() }}</div>
      }

      @if (formOpen()) {
        <section class="card form-card" aria-labelledby="form-titlu">
          <h2 id="form-titlu" class="form-title">{{ editingId() ? 'Editează traseul ghidat' : 'Traseu ghidat nou' }}</h2>

          <form (ngSubmit)="salveazaForm()">
            <div class="form-grid">
              <div class="stack">
                <div class="field">
                  <label for="nume">Nume traseu</label>
                  <input
                    id="nume"
                    class="input"
                    name="nume"
                    [(ngModel)]="formNume"
                    placeholder="Ex. Bucureștiul interbelic pe Calea Victoriei"
                    required
                  />
                </div>

                <div class="field">
                  <label for="descriere">Descriere</label>
                  <textarea
                    id="descriere"
                    class="textarea"
                    name="descriere"
                    rows="4"
                    [(ngModel)]="formDescriere"
                    placeholder="Scurtă prezentare a turului, punctul de întâlnire etc."
                  ></textarea>
                </div>

                <div class="date-row">
                  <div class="field">
                    <label for="data">Data</label>
                    <input
                      id="data"
                      class="input"
                      type="date"
                      name="data"
                      [min]="minDate()"
                      [(ngModel)]="formData"
                      required
                    />
                  </div>
                  <div class="field">
                    <label for="ora">Ora de plecare</label>
                    <input id="ora" class="input" type="time" name="ora" [(ngModel)]="formOra" required />
                  </div>
                </div>
              </div>

              <div class="stops-col">
                <div class="field">
                  <label for="searchMonument">
                    Stații
                    <span class="count">{{ selectedMonumentIds().length }}</span>
                  </label>
                  <div class="search-wrap">
                    <app-icon name="search" [size]="18" class="search-icon" />
                    <input
                      id="searchMonument"
                      class="input search-input"
                      name="searchMonument"
                      autocomplete="off"
                      [ngModel]="monumentQuery()"
                      (ngModelChange)="monumentQuery.set($event)"
                      placeholder="Caută monument după nume sau cod LMI"
                    />
                    @if (monumentQuery().trim().length >= 2) {
                      <div class="search-results" role="listbox" aria-label="Rezultate">
                        @for (m of monumenteFiltrate(); track m.id) {
                          <button
                            type="button"
                            class="search-item"
                            role="option"
                            [disabled]="selectedMonumentIds().includes(m.id)"
                            (click)="adaugaMonument(m.id)"
                          >
                            <span class="si-name">{{ m.nume }}</span>
                            <span class="si-code">
                              @if (selectedMonumentIds().includes(m.id)) {
                                <app-icon name="check" [size]="14" /> adăugat
                              } @else {
                                {{ m.cod_lmi || ('#' + m.id) }}
                              }
                            </span>
                          </button>
                        } @empty {
                          <div class="search-empty">Niciun monument găsit pentru „{{ monumentQuery().trim() }}”.</div>
                        }
                      </div>
                    }
                  </div>
                </div>

                @if (selectedMonumentIds().length > 0) {
                  <ol class="line-v builder">
                    @for (id of selectedMonumentIds(); track id; let i = $index) {
                      <li>
                        <span class="dot">{{ i + 1 }}</span>
                        <div class="stop-body">
                          <div class="stop-name">{{ numeMonument(id) }}</div>
                        </div>
                        <div class="stop-tools">
                          <button
                            type="button"
                            class="btn btn-ghost btn-icon"
                            [disabled]="i === 0"
                            (click)="mutaMonument(i, -1)"
                            [attr.aria-label]="'Mută mai sus: ' + numeMonument(id)"
                            title="Mută mai sus"
                          >
                            <app-icon name="up" [size]="16" />
                          </button>
                          <button
                            type="button"
                            class="btn btn-ghost btn-icon"
                            [disabled]="i === selectedMonumentIds().length - 1"
                            (click)="mutaMonument(i, 1)"
                            [attr.aria-label]="'Mută mai jos: ' + numeMonument(id)"
                            title="Mută mai jos"
                          >
                            <app-icon name="down" [size]="16" />
                          </button>
                          <button
                            type="button"
                            class="btn btn-ghost btn-icon remove"
                            (click)="eliminaMonument(id)"
                            [attr.aria-label]="'Elimină: ' + numeMonument(id)"
                            title="Elimină"
                          >
                            <app-icon name="x" [size]="16" />
                          </button>
                        </div>
                      </li>
                    }
                  </ol>
                } @else {
                  <div class="stops-empty">
                    <div class="empty-line" aria-hidden="true"><i></i><b></b><i></i></div>
                    <p class="hint">Caută și adaugă cel puțin un monument. Ordinea stațiilor e ordinea turului.</p>
                  </div>
                }
              </div>
            </div>

            <div class="form-actions">
              <button type="button" class="btn btn-ghost" (click)="inchideForm()">Anulează</button>
              <button type="submit" class="btn btn-tour" [disabled]="saving()">
                {{ saving() ? 'Se salvează…' : editingId() ? 'Salvează modificările' : 'Publică traseul' }}
              </button>
            </div>
          </form>
        </section>
      }

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">Tururile tale <span class="count">{{ traseeleMele().length }}</span></h2>
        </div>

        @if (loading()) {
          <div class="stack" aria-busy="true" aria-label="Se încarcă traseele tale ghidate">
            <div class="skeleton skeleton-card"></div>
            <div class="skeleton skeleton-card"></div>
          </div>
        } @else {
          <div class="stack">
            @for (tour of traseeleMele(); track tour.id) {
              <article class="card tour" [class.is-past]="esteTrecut(tour)">
                <div class="when" [class.past]="esteTrecut(tour)" [attr.aria-label]="tour.data_ora | date: 'dd.MM.yyyy, HH:mm'">
                  <span class="when-day">{{ tour.data_ora | dataRo: 'zi' }}</span>
                  <span class="when-month">{{ tour.data_ora | dataRo: 'luna' }}</span>
                  <span class="when-time">{{ tour.data_ora | dataRo: 'ora' }}</span>
                </div>

                <div class="tour-main">
                  <div class="tour-head">
                    <div>
                      <h3 class="tour-title">{{ tour.nume }}</h3>
                      <div class="tour-meta">
                        <span><app-icon name="calendar" [size]="15" />{{ tour.data_ora | dataRo: 'zi-sapt' }}, {{ tour.data_ora | date: 'dd.MM.yyyy' }}</span>
                        <span><app-icon name="stops" [size]="15" /><span class="num">{{ tour.monumente.length }}</span> monumente</span>
                        <span><app-icon name="users" [size]="15" /><span class="num">{{ tour.participanti.length }}</span> înscriși</span>
                      </div>
                    </div>
                    @if (esteTrecut(tour)) {
                      <span class="state state-past">Încheiat</span>
                    } @else {
                      <span class="state state-own">Programat</span>
                    }
                  </div>

                  @if (tour.descriere) {
                    <p class="tour-desc">{{ tour.descriere }}</p>
                  }

                  @if (tour.monumente.length > 0) {
                    <ol class="line-h" [class.past]="esteTrecut(tour)" [attr.aria-label]="'Stațiile traseului (' + tour.monumente.length + ')'">
                      @for (mId of tour.monumente; track $index) {
                        <li><span class="stop-name">{{ numeMonument(mId) }}</span></li>
                      }
                    </ol>
                  }

                  <div class="tour-actions">
                    <button
                      class="btn btn-secondary btn-sm"
                      [attr.aria-expanded]="expandedTourId() === tour.id"
                      (click)="toggleParticipanti(tour)"
                    >
                      <app-icon name="users" [size]="16" />
                      {{ expandedTourId() === tour.id ? 'Ascunde participanții' : 'Participanți (' + tour.participanti.length + ')' }}
                    </button>
                    <button class="btn btn-secondary btn-sm" (click)="veziPeHarta(tour)">
                      <app-icon name="map" [size]="16" />
                      Vezi pe hartă
                    </button>
                    @if (!esteTrecut(tour)) {
                      <button class="btn btn-secondary btn-sm" (click)="deschideEditare(tour)">
                        <app-icon name="edit" [size]="16" />
                        Editează
                      </button>
                    }
                    <button class="btn btn-danger btn-sm" (click)="stergeTraseu(tour)">
                      <app-icon name="trash" [size]="16" />
                      Șterge
                    </button>
                  </div>

                  @if (expandedTourId() === tour.id) {
                    <div class="participants">
                      <h4 class="participants-title">Participanți înscriși</h4>
                      @if (loadingParticipants()) {
                        <p class="hint">Se încarcă lista participanților…</p>
                      } @else if (participantsByTour()[tour.id]?.length) {
                        <table class="participants-table">
                          <thead>
                            <tr><th scope="col">Nume</th><th scope="col">Email</th></tr>
                          </thead>
                          <tbody>
                            @for (p of participantsByTour()[tour.id]; track p.id) {
                              <tr>
                                <td><strong>{{ p.nume }}</strong></td>
                                <td><a [href]="'mailto:' + p.email">{{ p.email }}</a></td>
                              </tr>
                            }
                          </tbody>
                        </table>
                      } @else {
                        <p class="hint">Nu s-a înscris încă nimeni.</p>
                      }
                    </div>
                  }
                </div>
              </article>
            } @empty {
              <div class="empty-state">
                <div class="empty-line" aria-hidden="true"><i></i><b></b><i></i><b></b><i></i></div>
                <strong>Niciun tur încă</strong>
                <p>Apasă „Traseu ghidat nou”, alege data, ora și stațiile, apoi publică turul.</p>
              </div>
            }
          </div>
        }
      </section>
    </div>
  `,
  styles: [`
    .form-card {
      padding: 24px;
      margin-bottom: 8px;
      box-shadow: var(--cm-shadow);
    }
    .form-title {
      font-size: 1.25rem;
      font-weight: 750;
      margin-bottom: 20px;
    }
    .form-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: 28px;
    }
    .date-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .stops-col {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 18px;
      border-radius: var(--cm-radius-sm);
      background: var(--cm-panel);
    }
    .stops-col label {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .stops-col .count {
      background: var(--cm-surface);
    }
    .search-wrap {
      position: relative;
    }
    .search-icon {
      position: absolute;
      left: 12px;
      top: 13px;
      color: var(--cm-ink-3);
      pointer-events: none;
    }
    .search-input {
      padding-left: 40px;
    }
    .search-results {
      position: absolute;
      z-index: 5;
      top: calc(100% + 6px);
      left: 0;
      right: 0;
      max-height: 280px;
      overflow-y: auto;
      padding: 6px;
      border: 1px solid var(--cm-line);
      border-radius: var(--cm-radius-sm);
      background: var(--cm-surface);
      box-shadow: var(--cm-shadow-lift);
    }
    .search-item {
      width: 100%;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      text-align: left;
      font-size: 0.9375rem;
      color: var(--cm-ink);
    }
    .search-item:hover:not(:disabled),
    .search-item:focus-visible {
      background: var(--cm-m2-tint);
    }
    .search-item:disabled {
      color: var(--cm-ink-3);
      cursor: default;
    }
    .si-name {
      font-weight: 600;
    }
    .si-code {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-family: var(--cm-mono);
      font-size: 0.75rem;
      color: var(--cm-ink-3);
      white-space: nowrap;
    }
    .search-empty {
      padding: 12px;
      font-size: 0.9375rem;
      color: var(--cm-ink-3);
    }
    .builder > li {
      align-items: center;
      padding-bottom: 10px;
    }
    .builder .stop-body {
      padding-top: 0;
    }
    .stop-tools {
      display: flex;
      gap: 2px;
    }
    .stop-tools .btn-icon {
      width: 32px;
      min-height: 32px;
    }
    .stop-tools .remove:hover:not(:disabled) {
      color: var(--cm-danger);
      background: var(--cm-danger-tint);
    }
    .stops-empty {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 10px;
      padding: 6px 2px;
    }
    .form-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      margin-top: 24px;
      padding-top: 18px;
      border-top: 1px solid var(--cm-line);
    }
    .participants {
      padding-top: 16px;
      border-top: 1px solid var(--cm-line);
    }
    .participants-title {
      font-size: 0.9375rem;
      font-weight: 750;
      margin-bottom: 8px;
    }
    .participants-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.9375rem;
    }
    .participants-table th {
      text-align: left;
      font-size: 0.8125rem;
      font-weight: 700;
      color: var(--cm-ink-3);
      padding: 6px 10px;
      border-bottom: 1px solid var(--cm-line);
    }
    .participants-table td {
      padding: 10px;
      border-bottom: 1px solid var(--cm-line);
      overflow-wrap: anywhere;
    }
    .participants-table tr:last-child td {
      border-bottom: 0;
    }

    @media (max-width: 820px) {
      .form-grid {
        grid-template-columns: 1fr;
        gap: 20px;
      }
    }
    @media (max-width: 480px) {
      .date-row {
        grid-template-columns: 1fr;
      }
      .form-card {
        padding: 18px;
      }
      .form-actions .btn {
        flex: 1;
      }
    }
  `],
})
export class GhidComponent {
  private auth = inject(AuthService);
  private traseeGhidateService = inject(TraseeGhidateService);
  private monumentsService = inject(MonumentsService);
  private usersService = inject(UsersService);
  private mapOverlay = inject(MapTourOverlayService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  traseeleMele = signal<TraseuGhidat[]>([]);
  toateMonumentele = signal<Monument[]>([]);
  now = signal(Date.now());
  loading = signal(true);
  saving = signal(false);
  eroare = signal('');
  mesaj = signal('');

  formOpen = signal(false);
  editingId = signal<string | null>(null);
  formNume = '';
  formDescriere = '';
  formData = '';
  formOra = '10:00';
  monumentQuery = signal('');
  selectedMonumentIds = signal<number[]>([]);

  expandedTourId = signal<string | null>(null);
  loadingParticipants = signal(false);
  participantsByTour = signal<Partial<Record<string, UserProfile[]>>>({});

  private loadSeq = 0;

  minDate = computed(() => this.formatDateInput(new Date(this.now())));

  monumenteFiltrate = computed(() => {
    const q = this.monumentQuery().trim().toLowerCase();
    if (q.length < 2) {
      return [];
    }
    return this.toateMonumentele()
      .filter((m) => m.nume.toLowerCase().includes(q) || m.cod_lmi.toLowerCase().includes(q))
      .slice(0, 15);
  });

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 30_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));

    effect(() => {
      if (!this.auth.ready()) {
        return;
      }
      const uid = this.auth.currentUid();
      const rol = this.auth.rol();
      if (!uid) {
        this.resetState();
        void this.router.navigate(['/login'], { queryParams: { returnUrl: '/ghid' } });
        return;
      }
      if (rol === null) {
        return;
      }
      if (rol !== 'ghid') {
        this.resetState();
        void this.router.navigate(['/']);
        return;
      }
      void this.incarcaDate(uid);
    });
  }

  private resetState(): void {
    this.loadSeq++;
    this.traseeleMele.set([]);
    this.participantsByTour.set({});
    this.expandedTourId.set(null);
    this.formOpen.set(false);
    this.editingId.set(null);
    this.eroare.set('');
    this.mesaj.set('');
    this.loading.set(false);
  }

  private async incarcaDate(uid: string): Promise<void> {
    const seq = ++this.loadSeq;
    this.traseeleMele.set([]);
    this.participantsByTour.set({});
    this.expandedTourId.set(null);
    this.formOpen.set(false);
    this.editingId.set(null);
    this.loading.set(true);
    this.eroare.set('');
    this.mesaj.set('');
    try {
      const [monuments, tours] = await Promise.all([
        this.monumentsService.loadAll().catch(() => []),
        this.traseeGhidateService.traseeleGhidului(uid),
      ]);
      if (seq !== this.loadSeq) {
        return;
      }
      this.toateMonumentele.set(monuments);
      this.traseeleMele.set(tours);
      this.now.set(Date.now());
    } catch (error) {
      if (seq !== this.loadSeq) {
        return;
      }
      console.error(error);
      this.eroare.set('Nu s-au putut încărca traseele ghidate.');
    } finally {
      if (seq === this.loadSeq) {
        this.loading.set(false);
      }
    }
  }

  esteTrecut(tour: TraseuGhidat): boolean {
    return esteTraseuTrecut(tour, this.now());
  }

  numeMonument(id: number): string {
    return this.monumentsService.getCachedById(id)?.nume ?? `Monument #${id}`;
  }

  deschideCreare(): void {
    this.editingId.set(null);
    this.formNume = '';
    this.formDescriere = '';
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    this.formData = this.formatDateInput(tomorrow);
    this.formOra = '10:00';
    this.monumentQuery.set('');
    this.selectedMonumentIds.set([]);
    this.eroare.set('');
    this.mesaj.set('');
    this.formOpen.set(true);
  }

  deschideEditare(tour: TraseuGhidat): void {
    this.now.set(Date.now());
    if (esteTraseuTrecut(tour, this.now())) {
      this.mesaj.set('');
      this.eroare.set('Traseele încheiate nu mai pot fi editate.');
      return;
    }
    this.editingId.set(tour.id);
    this.formNume = tour.nume;
    this.formDescriere = tour.descriere;
    this.formData = this.formatDateInput(tour.data_ora);
    this.formOra = this.formatTimeInput(tour.data_ora);
    this.monumentQuery.set('');
    this.selectedMonumentIds.set([...tour.monumente]);
    this.eroare.set('');
    this.mesaj.set('');
    this.formOpen.set(true);
  }

  inchideForm(): void {
    this.formOpen.set(false);
    this.editingId.set(null);
  }

  adaugaMonument(id: number): void {
    if (!this.selectedMonumentIds().includes(id)) {
      this.selectedMonumentIds.update((ids) => [...ids, id]);
    }
    this.monumentQuery.set('');
  }

  eliminaMonument(id: number): void {
    this.selectedMonumentIds.update((ids) => ids.filter((x) => x !== id));
  }

  mutaMonument(index: number, delta: -1 | 1): void {
    const nextIndex = index + delta;
    const list = [...this.selectedMonumentIds()];
    if (nextIndex < 0 || nextIndex >= list.length) {
      return;
    }
    [list[index], list[nextIndex]] = [list[nextIndex], list[index]];
    this.selectedMonumentIds.set(list);
  }

  async salveazaForm(): Promise<void> {
    this.eroare.set('');
    this.mesaj.set('');

    if (this.formNume.trim().length < 3) {
      this.eroare.set('Introdu un nume pentru traseu (minim 3 caractere).');
      return;
    }
    if (!this.formData || !this.formOra) {
      this.eroare.set('Selectează data și ora turului.');
      return;
    }
    if (this.selectedMonumentIds().length === 0) {
      this.eroare.set('Selectează cel puțin un monument pentru traseu.');
      return;
    }

    const dataOra = new Date(`${this.formData}T${this.formOra}:00`);
    this.now.set(Date.now());
    if (Number.isNaN(dataOra.getTime())) {
      this.eroare.set('Data sau ora selectată nu este validă.');
      return;
    }
    if (esteTraseuTrecut({ data_ora: dataOra }, this.now())) {
      this.eroare.set('Data și ora traseului trebuie să fie în viitor.');
      return;
    }

    const editId = this.editingId();
    if (editId) {
      const existing = this.traseeleMele().find((t) => t.id === editId);
      if (existing && esteTraseuTrecut(existing, this.now())) {
        this.eroare.set('Traseul a început deja și nu mai poate fi editat.');
        return;
      }
    }

    const uid = this.auth.user()?.uid;
    if (!uid) {
      return;
    }
    const ghidNume = this.auth.profile()?.nume || this.auth.user()?.email || 'Ghid';

    this.saving.set(true);
    try {
      const payload = {
        nume: this.formNume.trim(),
        descriere: this.formDescriere.trim(),
        data_ora: dataOra,
        monumente: [...this.selectedMonumentIds()],
      };

      if (editId) {
        await this.traseeGhidateService.actualizeaza(editId, payload);
        this.mesaj.set('Traseul ghidat a fost actualizat.');
      } else {
        await this.traseeGhidateService.creeaza(uid, ghidNume, payload);
        this.mesaj.set('Traseul ghidat a fost publicat.');
      }

      this.traseeleMele.set(await this.traseeGhidateService.traseeleGhidului(uid));
      this.inchideForm();
    } catch (error) {
      console.error(error);
      const code = error instanceof FirebaseError ? error.code : (error as { code?: string })?.code;
      this.eroare.set(
        code === 'permission-denied'
          ? 'Operațiunea nu este permisă (traseul trebuie să fie programat în viitor).'
          : 'Nu s-a putut salva traseul ghidat.',
      );
    } finally {
      this.saving.set(false);
    }
  }

  async stergeTraseu(tour: TraseuGhidat): Promise<void> {
    if (!confirm(`Sigur vrei să ștergi traseul ghidat „${tour.nume}”?`)) {
      return;
    }

    this.eroare.set('');
    this.mesaj.set('');
    try {
      await this.traseeGhidateService.sterge(tour.id);
      this.traseeleMele.update((list) => list.filter((t) => t.id !== tour.id));
      if (this.expandedTourId() === tour.id) {
        this.expandedTourId.set(null);
      }
      this.mesaj.set(`Traseul „${tour.nume}” a fost șters.`);
    } catch (error) {
      console.error(error);
      this.eroare.set('Nu s-a putut șterge traseul.');
    }
  }

  async toggleParticipanti(tour: TraseuGhidat): Promise<void> {
    if (this.expandedTourId() === tour.id) {
      this.expandedTourId.set(null);
      return;
    }

    this.expandedTourId.set(tour.id);
    if (tour.participanti.length === 0) {
      this.participantsByTour.update((map) => ({ ...map, [tour.id]: [] }));
      return;
    }

    this.loadingParticipants.set(true);
    try {
      const profiles = await this.usersService.citesteUtilizatori(tour.participanti);
      this.participantsByTour.update((map) => ({ ...map, [tour.id]: profiles }));
    } catch (error) {
      console.error(error);
      this.eroare.set('Nu s-au putut încărca detaliile participanților.');
    } finally {
      this.loadingParticipants.set(false);
    }
  }

  veziPeHarta(tour: TraseuGhidat): void {
    this.mapOverlay.showTour({
      title: tour.nume,
      subtitle: 'Traseu ghidat',
      monumentIds: tour.monumente,
      source: 'ghidat',
    });
    this.router.navigate(['/']);
  }

  private formatDateInput(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private formatTimeInput(date: Date): string {
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  }
}
