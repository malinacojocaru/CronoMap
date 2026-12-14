import { DatePipe } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FirebaseError } from '@angular/fire/app';
import { AuthService } from '../../services/auth.service';
import { MapTourOverlayService } from '../../services/map-tour-overlay.service';
import { MonumentsService } from '../../services/monuments.service';
import {
  TraseeGhidateService,
  TraseuGhidat,
  esteTraseuTrecut,
} from '../../services/trasee-ghidate.service';
import { Traseu, TraseeService } from '../../services/trasee.service';

@Component({
  selector: 'app-trasee',
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2>Traseele mele</h2>
          <p class="page-subtitle">
            Traseele personale salvate din hartă și tururile ghidate la care ești înscris.
          </p>
        </div>
      </div>

      @if (eroare()) {
        <div class="alert alert-error">{{ eroare() }}</div>
      }

      @if (mesaj()) {
        <div class="alert alert-success">{{ mesaj() }}</div>
      }

      @if (loading()) {
        <div class="empty-state">Se încarcă traseele tale...</div>
      } @else {
        <section class="section">
          <h3>Trasee personale salvate ({{ trasee().length }})</h3>
          <div class="stack">
            @for (t of trasee(); track t.id) {
              <article class="card route-card">
                <div class="route-top">
                  <div>
                    <h4>{{ t.nume }}</h4>
                    <div class="meta">
                      <span>{{ t.monumente.length }} monumente</span>
                      <span>• {{ t.distanta_km }} km</span>
                      <span>• {{ t.durata_min }} min</span>
                    </div>
                  </div>
                </div>

                @if (t.monumente.length > 0) {
                  <div class="chip-list">
                    @for (mId of t.monumente; track $index) {
                      <span class="chip">{{ $index + 1 }}. {{ numeMonument(mId) }}</span>
                    }
                  </div>
                }

                <div class="row">
                  <button class="btn btn-secondary btn-sm" (click)="veziTraseuPeHarta(t)">
                    Vezi pe hartă
                  </button>
                  <button class="btn btn-danger btn-sm" (click)="stergeTraseu(t)">
                    Șterge
                  </button>
                </div>
              </article>
            } @empty {
              <div class="empty-state">
                Nu ai salvat încă niciun traseu personal.
                Traseele generate pe hartă vor apărea aici.
              </div>
            }
          </div>
        </section>

        <section class="section">
          <div class="section-header">
            <h3>Înscrierile mele la trasee ghidate ({{ inscrieri().length }})</h3>
            <a routerLink="/trasee-ghidate" class="btn btn-secondary btn-sm">
              Vezi toate traseele ghidate
            </a>
          </div>

          <div class="stack">
            @for (tour of inscrieri(); track tour.id) {
              <article class="card route-card" [class.route-past]="esteTrecut(tour)">
                <div class="route-top">
                  <div>
                    <h4>{{ tour.nume }}</h4>
                    <div class="meta">
                      <span>📅 {{ tour.data_ora | date: 'dd.MM.yyyy, HH:mm' }}</span>
                      @if (tour.ghid_nume) {
                        <span>• Ghid: {{ tour.ghid_nume }}</span>
                      }
                      <span>• {{ tour.monumente.length }} monumente</span>
                    </div>
                  </div>
                  @if (esteTrecut(tour)) {
                    <span class="badge badge-muted">Încheiat</span>
                  }
                </div>

                <div class="row">
                  <button class="btn btn-secondary btn-sm" (click)="veziGhidatPeHarta(tour)">
                    Vezi pe hartă
                  </button>
                  @if (esteTrecut(tour)) {
                    <span class="past-note">Tur încheiat</span>
                  } @else {
                    <button class="btn btn-danger btn-sm" (click)="anuleazaInscrierea(tour)">
                      Anulează înscrierea
                    </button>
                  }
                </div>
              </article>
            } @empty {
              <div class="empty-state">
                Nu ești înscris încă la niciun traseu ghidat.
              </div>
            }
          </div>
        </section>
      }
    </div>
  `,
  styles: [`
    .section {
      margin-bottom: 28px;
    }
    .section h3 {
      margin: 0 0 12px;
      color: var(--cm-espresso);
      font-size: 17px;
    }
    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }
    .section-header h3 {
      margin: 0;
    }
    .route-card {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .route-card.route-past {
      background: #faf7f2;
      border-color: #e4ddd0;
    }
    .route-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
    }
    .past-note {
      font-size: 13px;
      color: var(--cm-muted);
      font-style: italic;
    }
    .route-card h4 {
      margin: 0 0 4px;
      color: var(--cm-espresso);
      font-size: 16px;
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 13px;
      color: var(--cm-muted);
    }
  `],
})
export class TraseeComponent {
  private auth = inject(AuthService);
  private traseeService = inject(TraseeService);
  private traseeGhidateService = inject(TraseeGhidateService);
  private monumentsService = inject(MonumentsService);
  private mapOverlay = inject(MapTourOverlayService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  trasee = signal<Traseu[]>([]);
  inscrieri = signal<TraseuGhidat[]>([]);
  now = signal(Date.now());
  loading = signal(true);
  eroare = signal('');
  mesaj = signal('');

  private loadSeq = 0;

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 30_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));

    effect(() => {
      if (!this.auth.ready()) {
        return;
      }
      const uid = this.auth.currentUid();
      if (!uid) {
        this.resetState();
        void this.router.navigate(['/login'], { queryParams: { returnUrl: '/trasee' } });
        return;
      }
      void this.incarcaDate(uid);
    });
  }

  private resetState(): void {
    this.loadSeq++;
    this.trasee.set([]);
    this.inscrieri.set([]);
    this.eroare.set('');
    this.mesaj.set('');
    this.loading.set(false);
  }

  private async incarcaDate(uid: string): Promise<void> {
    const seq = ++this.loadSeq;
    this.trasee.set([]);
    this.inscrieri.set([]);
    this.loading.set(true);
    this.eroare.set('');
    this.mesaj.set('');
    try {
      const [, savedRoutes, enrolledTours] = await Promise.all([
        this.monumentsService.loadAll().catch(() => []),
        this.traseeService.traseeleMele(uid),
        this.traseeGhidateService.traseeleInscrise(uid),
      ]);
      if (seq !== this.loadSeq) {
        return;
      }
      this.trasee.set(savedRoutes);
      this.inscrieri.set(enrolledTours);
      this.now.set(Date.now());
    } catch (error) {
      if (seq !== this.loadSeq) {
        return;
      }
      console.error(error);
      this.eroare.set('Nu s-au putut încărca traseele.');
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

  veziTraseuPeHarta(traseu: Traseu): void {
    this.mapOverlay.showTour({
      title: traseu.nume,
      subtitle: `Traseu salvat • ${traseu.distanta_km} km • ${traseu.durata_min} min`,
      monumentIds: traseu.monumente,
      source: 'salvat',
    });
    this.router.navigate(['/']);
  }

  veziGhidatPeHarta(tour: TraseuGhidat): void {
    this.mapOverlay.showTour({
      title: tour.nume,
      subtitle: 'Traseu ghidat',
      monumentIds: tour.monumente,
      source: 'ghidat',
    });
    this.router.navigate(['/']);
  }

  async stergeTraseu(traseu: Traseu): Promise<void> {
    if (!traseu.id || !confirm(`Sigur vrei să ștergi traseul „${traseu.nume}”?`)) {
      return;
    }
    this.eroare.set('');
    this.mesaj.set('');
    try {
      await this.traseeService.sterge(traseu.id);
      this.trasee.update((list) => list.filter((t) => t.id !== traseu.id));
      this.mesaj.set(`Traseul „${traseu.nume}” a fost șters.`);
    } catch (error) {
      console.error(error);
      this.eroare.set('Nu s-a putut șterge traseul.');
    }
  }

  async anuleazaInscrierea(tour: TraseuGhidat): Promise<void> {
    this.now.set(Date.now());
    if (esteTraseuTrecut(tour, this.now())) {
      this.mesaj.set('');
      this.eroare.set('Nu mai poți anula înscrierea după ce traseul a început.');
      return;
    }

    const uid = this.auth.user()?.uid;
    if (!uid) {
      return;
    }
    this.eroare.set('');
    this.mesaj.set('');
    try {
      await this.traseeGhidateService.anuleazaInscrierea(tour.id, uid);
      this.inscrieri.update((list) => list.filter((t) => t.id !== tour.id));
      this.mesaj.set(`Ai anulat înscrierea la „${tour.nume}”.`);
    } catch (error) {
      console.error(error);
      const code = error instanceof FirebaseError ? error.code : (error as { code?: string })?.code;
      this.eroare.set(
        code === 'permission-denied'
          ? 'Nu mai poți anula înscrierea (traseul a început deja).'
          : 'Nu s-a putut anula înscrierea.',
      );
    }
  }
}
