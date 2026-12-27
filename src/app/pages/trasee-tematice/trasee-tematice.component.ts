import { Component, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { TRASEE_TEMATICE, TraseuTematic } from '../../data/trasee-tematice';
import {
  MetriciTraseuTematic,
  TraseeTematiceMetricsService,
} from '../../services/trasee-tematice-metrics.service';

@Component({
  selector: 'app-trasee-tematice',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    <main class="page thematic-page">
      <header class="page-header">
        <div>
          <h1 class="page-title">Trasee tematice</h1>
          <p class="page-subtitle">Patru itinerarii predefinite prin reperele istorice și culturale ale Bucureștiului.</p>
        </div>
      </header>

      <section class="thematic-grid" aria-label="Lista traseelor tematice">
        @for (traseu of trasee; track traseu.id) {
          <article class="card thematic-card">
            <span class="theme">{{ traseu.tema }}</span>
            <h2>{{ traseu.titlu }}</h2>
            <p>{{ traseu.descriereScurta }}</p>
            <div class="meta">
              {{ traseu.monumentIds.length }} opriri
              @if (metrici()[traseu.id]; as metrici) {
                · {{ metrici.distantaKm | number:'1.1-1' }} km · {{ metrici.durataMin | number:'1.0-0' }} min
              } @else if (seCalculeaza().has(traseu.id)) {
                · se calculează durata reală...
              }
            </div>
            <button type="button" class="btn btn-primary" (click)="deschidePeHarta(traseu)">
              Încarcă traseul
            </button>
          </article>
        }
      </section>
    </main>
  `,
  styles: [`
    .thematic-page { width: min(1120px, calc(100% - 32px)); margin: 0 auto; padding: 32px 0 48px; }
    .thematic-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
    .thematic-card { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: 20px; }
    .thematic-card h2 { margin: 0; font-size: 1.2rem; }
    .thematic-card p { margin: 0; color: var(--cm-ink-2); }
    .theme { color: var(--cm-m2); font-size: 0.75rem; font-weight: 800; text-transform: uppercase; }
    .meta { color: var(--cm-ink-2); font-size: 0.875rem; }
    .thematic-card .btn { margin-top: 4px; }
    @media (max-width: 760px) {
      .thematic-page { width: min(100% - 24px, 1120px); padding-top: 20px; }
      .thematic-grid { grid-template-columns: 1fr; }
    }
  `],
})
export class TraseeTematiceComponent implements OnInit {
  readonly trasee = TRASEE_TEMATICE;
  readonly metrici = signal<Record<string, MetriciTraseuTematic>>({});
  readonly seCalculeaza = signal(new Set<string>());
  private router = inject(Router);
  private metricsService = inject(TraseeTematiceMetricsService);

  async ngOnInit(): Promise<void> {
    for (const traseu of this.trasee) {
      const existent = this.metricsService.get(traseu.id);
      if (existent) {
        this.metrici.update((current) => ({ ...current, [traseu.id]: existent }));
        continue;
      }
      this.seCalculeaza.update((set) => new Set(set).add(traseu.id));
      try {
        const calculated = await this.metricsService.calculeaza(traseu.monumentIds);
        if (calculated) {
          this.metricsService.set(traseu.id, calculated);
          this.metrici.update((current) => ({ ...current, [traseu.id]: calculated }));
        }
      } catch (error) {
        console.error(`Nu s-au putut calcula metricile traseului ${traseu.id}.`, error);
      } finally {
        this.seCalculeaza.update((set) => {
          const next = new Set(set);
          next.delete(traseu.id);
          return next;
        });
      }
    }
  }

  deschidePeHarta(traseu: TraseuTematic): void {
    void this.router.navigate(['/'], { queryParams: { tematic: traseu.id } });
  }
}
