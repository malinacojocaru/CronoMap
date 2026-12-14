import { DatePipe } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FirebaseError } from '@angular/fire/app';
import { AuthService } from '../../services/auth.service';
import { IconComponent } from '../../components/icon/icon.component';
import { DataRoPipe } from '../../components/data-ro.pipe';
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
  imports: [DatePipe, RouterLink, IconComponent, DataRoPipe],
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1 class="page-title">Traseele mele</h1>
          <p class="page-subtitle">
            Traseele personale salvate din hartă și tururile ghidate la care ești înscris.
          </p>
        </div>
      </header>

      @if (eroare()) {
        <div class="alert alert-error" role="alert"><app-icon name="alert" [size]="16" />{{ eroare() }}</div>
      }

      @if (mesaj()) {
        <div class="alert alert-success" role="status"><app-icon name="check" [size]="16" />{{ mesaj() }}</div>
      }

      @if (loading()) {
        <div class="stack" aria-busy="true" aria-label="Se încarcă traseele tale">
          <div class="skeleton skeleton-card"></div>
          <div class="skeleton skeleton-card"></div>
        </div>
      } @else {
        <section class="section">
          <div class="section-header">
            <h2 class="section-title">
              <span class="roundel" aria-hidden="true"><app-icon name="route" [size]="16" /></span>
              Înscrierile mele la trasee ghidate
              <span class="count">{{ inscrieri().length }}</span>
            </h2>
            <a routerLink="/trasee-ghidate" class="btn btn-ghost btn-sm">
              Toate traseele ghidate
              <app-icon name="arrowRight" [size]="16" />
            </a>
          </div>

          <div class="stack">
            @for (tour of inscrieri(); track tour.id) {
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
                        @if (tour.ghid_nume) {
                          <span><app-icon name="user" [size]="15" />Ghid: <strong>{{ tour.ghid_nume }}</strong></span>
                        }
                        <span><app-icon name="stops" [size]="15" /><span class="num">{{ tour.monumente.length }}</span> monumente</span>
                      </div>
                    </div>
                    @if (esteTrecut(tour)) {
                      <span class="state state-past">Încheiat</span>
                    } @else {
                      <span class="state state-enrolled">Înscris</span>
                    }
                  </div>

                  @if (tour.monumente.length > 0) {
                    <ol class="line-h" [class.past]="esteTrecut(tour)" [attr.aria-label]="'Stațiile traseului (' + tour.monumente.length + ')'">
                      @for (mId of tour.monumente; track $index) {
                        <li><span class="stop-name">{{ numeMonument(mId) }}</span></li>
                      }
                    </ol>
                  }

                  <div class="tour-actions">
                    <button class="btn btn-secondary btn-sm" (click)="veziGhidatPeHarta(tour)">
                      <app-icon name="map" [size]="16" />
                      Vezi pe hartă
                    </button>
                    @if (esteTrecut(tour)) {
                      <span class="note">Tur încheiat</span>
                    } @else {
                      <button class="btn btn-danger btn-sm" (click)="anuleazaInscrierea(tour)">
                        Anulează înscrierea
                      </button>
                    }
                  </div>
                </div>
              </article>
            } @empty {
              <div class="empty-state">
                <div class="empty-line" aria-hidden="true"><i></i><b></b><i></i><b></b><i></i></div>
                <strong>Nu ești înscris la niciun tur</strong>
                <p>Alege un tur din lista de trasee ghidate și apasă „Înscrie-te”.</p>
                <a routerLink="/trasee-ghidate" class="btn btn-tour btn-sm">Vezi traseele ghidate</a>
              </div>
            }
          </div>
        </section>

        <section class="section">
          <div class="section-header">
            <h2 class="section-title">
              <span class="roundel roundel-salvat" aria-hidden="true"><app-icon name="route" [size]="16" /></span>
              Trasee personale salvate
              <span class="count">{{ trasee().length }}</span>
            </h2>
          </div>
          <div class="stack">
            @for (t of trasee(); track t.id) {
              <article class="card route">
                <div class="tour-head">
                  <div>
                    <h3 class="tour-title">{{ t.nume }}</h3>
                    <div class="tour-meta">
                      <span><app-icon name="stops" [size]="15" /><span class="num">{{ t.monumente.length }}</span> monumente</span>
                      <span><app-icon name="ruler" [size]="15" /><span class="num">{{ t.distanta_km }}</span> km</span>
                      <span><app-icon name="clock" [size]="15" /><span class="num">{{ t.durata_min }}</span> min pe jos</span>
                    </div>
                  </div>
                </div>

                @if (t.monumente.length > 0) {
                  <ol class="line-h salvat" [attr.aria-label]="'Stațiile traseului (' + t.monumente.length + ')'">
                    @for (mId of t.monumente; track $index) {
                      <li><span class="stop-name">{{ numeMonument(mId) }}</span></li>
                    }
                  </ol>
                }

                <div class="tour-actions">
                  <button class="btn btn-secondary btn-sm" (click)="veziTraseuPeHarta(t)">
                    <app-icon name="map" [size]="16" />
                    Vezi pe hartă
                  </button>
                  <button class="btn btn-danger btn-sm" (click)="stergeTraseu(t)">
                    <app-icon name="trash" [size]="16" />
                    Șterge
                  </button>
                </div>
              </article>
            } @empty {
              <div class="empty-state">
                <div class="empty-line" aria-hidden="true"><i></i><b></b><i></i><b></b><i></i></div>
                <strong>Niciun traseu salvat</strong>
                <p>Traseele pe jos pe care le generezi pe hartă vor apărea aici.</p>
                <a routerLink="/" class="btn btn-secondary btn-sm">Deschide harta</a>
              </div>
            }
          </div>
        </section>
      }
    </div>
  `,
  styles: [`
    .route {
      display: flex;
      flex-direction: column;
      gap: 14px;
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
