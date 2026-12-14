import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { FirebaseError } from '@angular/fire/app';
import { AuthService, UserProfile } from '../../services/auth.service';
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
  imports: [FormsModule, DatePipe],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2>Panou ghid turistic</h2>
          <p class="page-subtitle">
            Creează, editează și gestionează traseele tale ghidate și vizualizează participanții înscriși.
          </p>
        </div>

        @if (!formOpen()) {
          <button class="btn btn-primary" (click)="deschideCreare()">+ Creează traseu ghidat</button>
        }
      </div>

      @if (eroare()) {
        <div class="alert alert-error">{{ eroare() }}</div>
      }

      @if (mesaj()) {
        <div class="alert alert-success">{{ mesaj() }}</div>
      }

      @if (formOpen()) {
        <section class="card form-card">
          <h3>{{ editingId() ? 'Editează traseul ghidat' : 'Traseu ghidat nou' }}</h3>

          <form (ngSubmit)="salveazaForm()" class="stack">
            <div class="field">
              <label for="nume">Nume traseu</label>
              <input
                id="nume"
                class="input"
                name="nume"
                [(ngModel)]="formNume"
                placeholder="Ex. Bucureștiul interbelic – Calea Victoriei"
                required
              />
            </div>

            <div class="field">
              <label for="descriere">Descriere</label>
              <textarea
                id="descriere"
                class="textarea"
                name="descriere"
                rows="3"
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
                <label for="ora">Ora</label>
                <input id="ora" class="input" type="time" name="ora" [(ngModel)]="formOra" required />
              </div>
            </div>

            <div class="field">
              <label for="searchMonument">Monumente incluse ({{ selectedMonumentIds().length }})</label>
              <input
                id="searchMonument"
                class="input"
                name="searchMonument"
                [ngModel]="monumentQuery()"
                (ngModelChange)="monumentQuery.set($event)"
                placeholder="Caută monument după nume sau cod LMI..."
              />

              @if (monumentQuery().trim().length >= 2) {
                <div class="search-results">
                  @for (m of monumenteFiltrate(); track m.id) {
                    <button
                      type="button"
                      class="search-item"
                      [disabled]="selectedMonumentIds().includes(m.id)"
                      (click)="adaugaMonument(m.id)"
                    >
                      <span>{{ m.nume }}</span>
                      <span class="search-sub">
                        {{ m.cod_lmi || ('#' + m.id) }}
                        @if (selectedMonumentIds().includes(m.id)) {
                          (adăugat)
                        }
                      </span>
                    </button>
                  } @empty {
                    <div class="search-empty">Niciun monument găsit.</div>
                  }
                </div>
              }

              @if (selectedMonumentIds().length > 0) {
                <div class="selected-list">
                  @for (id of selectedMonumentIds(); track id; let i = $index) {
                    <div class="selected-item">
                      <span><strong>{{ i + 1 }}.</strong> {{ numeMonument(id) }}</span>
                      <div class="row">
                        <button
                          type="button"
                          class="btn btn-secondary btn-sm"
                          [disabled]="i === 0"
                          (click)="mutaMonument(i, -1)"
                          title="Mută mai sus"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          class="btn btn-secondary btn-sm"
                          [disabled]="i === selectedMonumentIds().length - 1"
                          (click)="mutaMonument(i, 1)"
                          title="Mută mai jos"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          class="btn btn-danger btn-sm"
                          (click)="eliminaMonument(id)"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  }
                </div>
              } @else {
                <p class="hint">Selectează cel puțin un monument pentru traseu.</p>
              }
            </div>

            <div class="row">
              <button type="submit" class="btn btn-primary" [disabled]="saving()">
                {{ saving() ? 'Se salvează...' : editingId() ? 'Salvează modificările' : 'Publică traseul' }}
              </button>
              <button type="button" class="btn btn-secondary" (click)="inchideForm()">
                Anulează
              </button>
            </div>
          </form>
        </section>
      }

      @if (loading()) {
        <div class="empty-state">Se încarcă traseele tale ghidate...</div>
      } @else {
        <div class="stack">
          @for (tour of traseeleMele(); track tour.id) {
            <article class="card tour-card" [class.tour-past]="esteTrecut(tour)">
              <div class="tour-header">
                <div>
                  <h3 class="tour-title">{{ tour.nume }}</h3>
                  <div class="tour-meta">
                    <span>📅 {{ tour.data_ora | date: 'dd.MM.yyyy, HH:mm' }}</span>
                    <span>• {{ tour.monumente.length }} monumente</span>
                    <span>• {{ tour.participanti.length }} participanți</span>
                  </div>
                </div>
                @if (esteTrecut(tour)) {
                  <span class="badge badge-muted">Încheiat</span>
                }
              </div>

              @if (tour.descriere) {
                <p class="tour-desc">{{ tour.descriere }}</p>
              }

              @if (tour.monumente.length > 0) {
                <div class="chip-list">
                  @for (mId of tour.monumente; track $index) {
                    <span class="chip">{{ $index + 1 }}. {{ numeMonument(mId) }}</span>
                  }
                </div>
              }

              <div class="row">
                <button class="btn btn-secondary btn-sm" (click)="veziPeHarta(tour)">
                  Vezi pe hartă
                </button>
                <button class="btn btn-secondary btn-sm" (click)="toggleParticipanti(tour)">
                  {{ expandedTourId() === tour.id ? 'Ascunde participanții' : 'Participanți (' + tour.participanti.length + ')' }}
                </button>
                @if (!esteTrecut(tour)) {
                  <button class="btn btn-secondary btn-sm" (click)="deschideEditare(tour)">
                    Editează
                  </button>
                }
                <button class="btn btn-danger btn-sm" (click)="stergeTraseu(tour)">
                  Șterge
                </button>
              </div>

              @if (expandedTourId() === tour.id) {
                <div class="participants-panel">
                  <h4>Participanți înscriși</h4>
                  @if (loadingParticipants()) {
                    <p class="hint">Se încarcă lista participanților...</p>
                  } @else if (participantsByTour()[tour.id]?.length) {
                    <ul class="participants-list">
                      @for (p of participantsByTour()[tour.id]; track p.id) {
                        <li>
                          <strong>{{ p.nume }}</strong>
                          <span class="participant-email">{{ p.email }}</span>
                        </li>
                      }
                    </ul>
                  } @else {
                    <p class="hint">Nu există participanți înscriși încă.</p>
                  }
                </div>
              }
            </article>
          } @empty {
            <div class="empty-state">
              Nu ai creat încă niciun traseu ghidat. Apasă „+ Creează traseu ghidat” pentru a începe.
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .form-card {
      margin-bottom: 20px;
    }
    .form-card h3 {
      margin: 0 0 14px;
      color: var(--cm-espresso);
    }
    .date-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
    }
    .search-results {
      border: 1px solid var(--cm-border);
      border-radius: 7px;
      background: #fff;
      max-height: 200px;
      overflow-y: auto;
      margin-top: 4px;
    }
    .search-item {
      width: 100%;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border: none;
      border-bottom: 1px solid #f0e8dc;
      background: #fff;
      text-align: left;
      font-size: 13px;
    }
    .search-item:hover:not(:disabled) {
      background: var(--cm-surface-alt);
    }
    .search-item:disabled {
      color: var(--cm-muted);
      cursor: default;
    }
    .search-sub {
      color: var(--cm-muted);
      font-size: 12px;
      white-space: nowrap;
    }
    .search-empty {
      padding: 10px;
      font-size: 13px;
      color: var(--cm-muted);
    }
    .selected-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-top: 8px;
    }
    .selected-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 7px 10px;
      border-radius: 7px;
      background: var(--cm-surface-alt);
      border: 1px solid var(--cm-border);
      font-size: 13px;
    }
    .hint {
      margin: 4px 0 0;
      font-size: 13px;
      color: var(--cm-muted);
    }
    .tour-card {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .tour-card.tour-past {
      background: #faf7f2;
      border-color: #e4ddd0;
    }
    .tour-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
    }
    .tour-title {
      margin: 0 0 4px;
      color: var(--cm-espresso);
      font-size: 18px;
    }
    .tour-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 13px;
      color: var(--cm-muted);
    }
    .tour-desc {
      margin: 0;
      font-size: 14px;
      line-height: 1.5;
    }
    .participants-panel {
      margin-top: 4px;
      padding-top: 12px;
      border-top: 1px solid var(--cm-border);
    }
    .participants-panel h4 {
      margin: 0 0 8px;
      font-size: 14px;
      color: var(--cm-espresso);
    }
    .participants-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .participants-list li {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding: 6px 10px;
      border-radius: 6px;
      background: var(--cm-surface-alt);
      font-size: 13px;
    }
    .participant-email {
      color: var(--cm-muted);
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
