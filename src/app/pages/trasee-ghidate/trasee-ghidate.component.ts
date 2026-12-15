import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, effect, inject, signal } from '@angular/core';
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

@Component({
  selector: 'app-trasee-ghidate',
  standalone: true,
  imports: [DatePipe, RouterLink, IconComponent, DataRoPipe],
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1 class="page-title">Trasee ghidate</h1>
          <p class="page-subtitle">
            Tururi pe jos prin București, conduse de ghizi. Fiecare traseu e o linie, fiecare monument o stație.
          </p>
        </div>

        <label class="checkbox">
          <input
            type="checkbox"
            [checked]="arataTrecute()"
            (change)="arataTrecute.set($any($event.target).checked)"
          />
          Arată și tururile încheiate
        </label>
      </header>

      @if (eroare()) {
        <div class="alert alert-error" role="alert"><app-icon name="alert" [size]="16" />{{ eroare() }}</div>
      }

      @if (mesaj()) {
        <div class="alert alert-success" role="status"><app-icon name="check" [size]="16" />{{ mesaj() }}</div>
      }

      @if (loading()) {
        <div class="stack" aria-busy="true" aria-label="Se încarcă traseele ghidate">
          <div class="skeleton skeleton-card"></div>
          <div class="skeleton skeleton-card"></div>
          <div class="skeleton skeleton-card"></div>
        </div>
      } @else {
        <div class="stack">
          @for (tour of traseeVizibile(); track tour.id) {
            <article class="card tour" [class.is-past]="esteTrecut(tour)">
              <div class="when" [class.past]="esteTrecut(tour)" [attr.aria-label]="tour.data_ora | date: 'dd.MM.yyyy, HH:mm'">
                <span class="when-day">{{ tour.data_ora | dataRo: 'zi' }}</span>
                <span class="when-month">{{ tour.data_ora | dataRo: 'luna' }}</span>
                <span class="when-time">{{ tour.data_ora | dataRo: 'ora' }}</span>
              </div>

              <div class="tour-main">
                <div class="tour-head">
                  <div>
                    <h2 class="tour-title">{{ tour.nume }}</h2>
                    <div class="tour-meta">
                      <span><app-icon name="calendar" [size]="15" />{{ tour.data_ora | dataRo: 'zi-sapt' }}, {{ tour.data_ora | date: 'dd.MM.yyyy' }}</span>
                      @if (tour.ghid_nume) {
                        <span><app-icon name="user" [size]="15" />Ghid: <strong>{{ tour.ghid_nume }}</strong></span>
                      }
                      <span><app-icon name="users" [size]="15" /><span class="num">{{ tour.participanti.length }}</span> înscriși</span>
                    </div>
                  </div>

                  @if (esteGhidulTurului(tour)) {
                    <span class="state state-own">Turul tău</span>
                  } @else if (esteTrecut(tour)) {
                    <span class="state state-past">Încheiat</span>
                  } @else if (esteInscris(tour)) {
                    <span class="state state-enrolled">Înscris</span>
                  } @else {
                    <span class="state state-open">Înscrieri deschise</span>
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
                  @if (esteGhidulTurului(tour)) {
                    <a routerLink="/ghid" class="btn btn-secondary">
                      <app-icon name="edit" [size]="16" />
                      Gestionează în Panou ghid
                    </a>
                  } @else if (esteTrecut(tour)) {
                    <span class="note">
                      {{ esteInscris(tour) ? 'Ai participat la acest tur.' : 'Înscrierile s-au închis.' }}
                    </span>
                  } @else if (esteInscris(tour)) {
                    <button
                      class="btn btn-danger"
                      [disabled]="busyTourId() === tour.id"
                      (click)="anuleazaInscrierea(tour)"
                    >
                      {{ busyTourId() === tour.id ? 'Se procesează…' : 'Anulează înscrierea' }}
                    </button>
                  } @else {
                    <button
                      class="btn btn-tour"
                      [disabled]="busyTourId() === tour.id"
                      (click)="inscrie(tour)"
                    >
                      {{ busyTourId() === tour.id ? 'Se procesează…' : 'Înscrie-te' }}
                    </button>
                  }

                  <button class="btn btn-secondary" (click)="veziPeHarta(tour)">
                    <app-icon name="map" [size]="16" />
                    Vezi pe hartă
                  </button>
                </div>
              </div>
            </article>
          } @empty {
            <div class="empty-state">
              <div class="empty-line" aria-hidden="true"><i></i><b></b><i></i><b></b><i></i></div>
              <strong>Niciun tur programat</strong>
              <p>
                Nu există trasee ghidate programate momentan.
                @if (!arataTrecute()) {
                  Bifează „Arată și tururile încheiate” ca să vezi tururile trecute.
                }
              </p>
            </div>
          }
        </div>
      }
    </div>
  `,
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
