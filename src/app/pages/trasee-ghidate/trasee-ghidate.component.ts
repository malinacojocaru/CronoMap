import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, effect, inject, signal } from '@angular/core';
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

@Component({
  selector: 'app-trasee-ghidate',
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2>Trasee ghidate</h2>
          <p class="page-subtitle">
            Descoperă tururile istorice organizate de ghizi, vezi monumentele pe hartă și înscrie-te.
          </p>
        </div>

        <label class="toggle-past">
          <input
            type="checkbox"
            [checked]="arataTrecute()"
            (change)="arataTrecute.set($any($event.target).checked)"
          />
          Arată și tururile trecute
        </label>
      </div>

      @if (eroare()) {
        <div class="alert alert-error">{{ eroare() }}</div>
      }

      @if (mesaj()) {
        <div class="alert alert-success">{{ mesaj() }}</div>
      }

      @if (loading()) {
        <div class="empty-state">Se încarcă traseele ghidate...</div>
      } @else {
        <div class="stack">
          @for (tour of traseeVizibile(); track tour.id) {
            <article class="card tour-card" [class.tour-past]="esteTrecut(tour)">
              <div class="tour-top">
                <div>
                  <h3 class="tour-title">{{ tour.nume }}</h3>
                  <div class="tour-meta">
                    <span>📅 {{ tour.data_ora | date: 'dd.MM.yyyy, HH:mm' }}</span>
                    @if (tour.ghid_nume) {
                      <span>• Ghid: <strong>{{ tour.ghid_nume }}</strong></span>
                    }
                    <span>• {{ tour.participanti.length }} participanți înscriși</span>
                  </div>
                </div>

                <div class="tour-badges">
                  @if (esteTrecut(tour)) {
                    <span class="badge badge-muted">Încheiat</span>
                  }
                  @if (esteGhidulTurului(tour)) {
                    <span class="badge badge-accent">Turul tău</span>
                  } @else if (esteInscris(tour)) {
                    <span class="badge badge-success">Înscris</span>
                  }
                </div>
              </div>

              @if (tour.descriere) {
                <p class="tour-desc">{{ tour.descriere }}</p>
              }

              @if (tour.monumente.length > 0) {
                <div class="monuments-block">
                  <div class="monuments-label">Monumente incluse ({{ tour.monumente.length }}):</div>
                  <div class="chip-list">
                    @for (mId of tour.monumente; track $index) {
                      <span class="chip">{{ $index + 1 }}. {{ numeMonument(mId) }}</span>
                    }
                  </div>
                </div>
              }

              <div class="row tour-actions">
                <button class="btn btn-secondary" (click)="veziPeHarta(tour)">
                  Vezi pe hartă
                </button>

                @if (esteGhidulTurului(tour)) {
                  <a routerLink="/ghid" class="btn btn-secondary">
                    Gestionează în Panou ghid
                  </a>
                } @else if (esteTrecut(tour)) {
                  <span class="past-note">
                    {{ esteInscris(tour) ? 'Tur încheiat' : 'Înscrierile sunt închise (tur încheiat)' }}
                  </span>
                } @else if (esteInscris(tour)) {
                  <button
                    class="btn btn-danger"
                    [disabled]="busyTourId() === tour.id"
                    (click)="anuleazaInscrierea(tour)"
                  >
                    {{ busyTourId() === tour.id ? 'Se procesează...' : 'Anulează înscrierea' }}
                  </button>
                } @else {
                  <button
                    class="btn btn-primary"
                    [disabled]="busyTourId() === tour.id"
                    (click)="inscrie(tour)"
                  >
                    {{ busyTourId() === tour.id ? 'Se procesează...' : 'Înscrie-te' }}
                  </button>
                }
              </div>
            </article>
          } @empty {
            <div class="empty-state">
              Nu există trasee ghidate programate momentan.
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .toggle-past {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      color: var(--cm-muted);
      cursor: pointer;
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
    .tour-badges {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }
    .past-note {
      font-size: 13px;
      color: var(--cm-muted);
      font-style: italic;
    }
    .tour-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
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
      color: var(--cm-ink);
    }
    .monuments-block {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .monuments-label {
      font-size: 12px;
      font-weight: 600;
      color: var(--cm-muted);
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }
    .tour-actions {
      padding-top: 4px;
    }
  `],
})
export class TraseeGhidateComponent implements OnInit {
  private auth = inject(AuthService);
  private traseeGhidateService = inject(TraseeGhidateService);
  private monumentsService = inject(MonumentsService);
  private mapOverlay = inject(MapTourOverlayService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  toateTraseele = signal<TraseuGhidat[]>([]);
  arataTrecute = signal(false);
  now = signal(Date.now());
  loading = signal(true);
  busyTourId = signal<string | null>(null);
  eroare = signal('');
  mesaj = signal('');

  traseeVizibile = computed(() => {
    const all = this.toateTraseele();
    if (this.arataTrecute()) {
      return all;
    }
    const currentNow = this.now();
    return all.filter((t) => !esteTraseuTrecut(t, currentNow));
  });

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 30_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));

    let lastUid: string | null | undefined = undefined;
    effect(() => {
      const uid = this.auth.currentUid();
      if (lastUid !== undefined && lastUid !== uid) {
        this.eroare.set('');
        this.mesaj.set('');
      }
      lastUid = uid;
    });
  }

  async ngOnInit(): Promise<void> {
    this.loading.set(true);
    this.eroare.set('');
    try {
      const [, tours] = await Promise.all([
        this.monumentsService.loadAll().catch(() => []),
        this.traseeGhidateService.toateTraseele(),
      ]);
      this.toateTraseele.set(tours);
      this.now.set(Date.now());
    } catch (error) {
      console.error(error);
      this.eroare.set('Nu s-au putut încărca traseele ghidate.');
    } finally {
      this.loading.set(false);
    }
  }

  numeMonument(id: number): string {
    return this.monumentsService.getCachedById(id)?.nume ?? `Monument #${id}`;
  }

  esteTrecut(tour: TraseuGhidat): boolean {
    return esteTraseuTrecut(tour, this.now());
  }

  esteGhidulTurului(tour: TraseuGhidat): boolean {
    const uid = this.auth.user()?.uid;
    return !!uid && tour.ghid_id === uid;
  }

  esteInscris(tour: TraseuGhidat): boolean {
    const uid = this.auth.user()?.uid;
    return !!uid && tour.participanti.includes(uid);
  }

  veziPeHarta(tour: TraseuGhidat): void {
    const dateLabel = tour.data_ora.toLocaleString('ro-RO', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    this.mapOverlay.showTour({
      title: tour.nume,
      subtitle: `Traseu ghidat • ${dateLabel}`,
      monumentIds: tour.monumente,
      source: 'ghidat',
    });
    this.router.navigate(['/']);
  }

  async inscrie(tour: TraseuGhidat): Promise<void> {
    this.now.set(Date.now());
    if (esteTraseuTrecut(tour, this.now())) {
      this.mesaj.set('');
      this.eroare.set('Nu te poți înscrie la un traseu care a început sau s-a încheiat deja.');
      return;
    }

    const uid = this.auth.user()?.uid;
    if (!uid) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: '/trasee-ghidate' } });
      return;
    }

    this.busyTourId.set(tour.id);
    this.eroare.set('');
    this.mesaj.set('');
    try {
      await this.traseeGhidateService.inscrie(tour.id, uid);
      this.toateTraseele.update((list) =>
        list.map((t) =>
          t.id === tour.id && !t.participanti.includes(uid)
            ? { ...t, participanti: [...t.participanti, uid] }
            : t,
        ),
      );
      this.mesaj.set(`Te-ai înscris la traseul „${tour.nume}”.`);
    } catch (error) {
      console.error(error);
      const code = error instanceof FirebaseError ? error.code : (error as { code?: string })?.code;
      this.eroare.set(
        code === 'permission-denied'
          ? 'Înscrierea nu este permisă (traseul a început deja sau nu ai dreptul să te înscrii).'
          : 'Nu s-a putut finaliza înscrierea. Încearcă din nou.',
      );
    } finally {
      this.busyTourId.set(null);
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

    this.busyTourId.set(tour.id);
    this.eroare.set('');
    this.mesaj.set('');
    try {
      await this.traseeGhidateService.anuleazaInscrierea(tour.id, uid);
      this.toateTraseele.update((list) =>
        list.map((t) =>
          t.id === tour.id
            ? { ...t, participanti: t.participanti.filter((p) => p !== uid) }
            : t,
        ),
      );
      this.mesaj.set(`Ai anulat înscrierea la traseul „${tour.nume}”.`);
    } catch (error) {
      console.error(error);
      const code = error instanceof FirebaseError ? error.code : (error as { code?: string })?.code;
      this.eroare.set(
        code === 'permission-denied'
          ? 'Nu mai poți anula înscrierea (traseul a început deja).'
          : 'Nu s-a putut anula înscrierea. Încearcă din nou.',
      );
    } finally {
      this.busyTourId.set(null);
    }
  }
}
