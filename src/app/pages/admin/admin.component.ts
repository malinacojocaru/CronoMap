import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService, Rol, UserProfile } from '../../services/auth.service';
import { MapTourOverlayService } from '../../services/map-tour-overlay.service';
import {
  TraseeGhidateService,
  TraseuGhidat,
  esteTraseuTrecut,
} from '../../services/trasee-ghidate.service';
import { UsersService } from '../../services/users.service';

type AdminTab = 'utilizatori' | 'trasee' | 'resurse';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [FormsModule, DatePipe],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2>Panou administrator</h2>
          <p class="page-subtitle">
            Gestionează rolurile utilizatorilor, moderează traseele ghidate și administrează resursele aplicației.
          </p>
        </div>
      </div>

      <div class="tabs">
        <button
          class="tab-btn"
          [class.active]="activeTab() === 'utilizatori'"
          (click)="activeTab.set('utilizatori')"
        >
          Utilizatori și roluri ({{ utilizatori().length }})
        </button>
        <button
          class="tab-btn"
          [class.active]="activeTab() === 'trasee'"
          (click)="activeTab.set('trasee')"
        >
          Trasee ghidate ({{ traseeGhidate().length }})
        </button>
        <button
          class="tab-btn"
          [class.active]="activeTab() === 'resurse'"
          (click)="activeTab.set('resurse')"
        >
          Monumente & Fotografii
        </button>
      </div>

      @if (eroare()) {
        <div class="alert alert-error">{{ eroare() }}</div>
      }

      @if (mesaj()) {
        <div class="alert alert-success">{{ mesaj() }}</div>
      }

      @if (loading()) {
        <div class="empty-state">Se încarcă datele panoului de administrare...</div>
      } @else if (activeTab() === 'utilizatori') {
        <div class="card">
          <div class="search-bar">
            <input
              class="input"
              [ngModel]="userSearch()"
              (ngModelChange)="userSearch.set($event)"
              placeholder="Caută utilizator după nume, email sau rol..."
            />
          </div>

          <div class="table-wrap">
            <table class="users-table">
              <thead>
                <tr>
                  <th>Nume</th>
                  <th>Email</th>
                  <th>Rol</th>
                  <th>Acțiune</th>
                </tr>
              </thead>
              <tbody>
                @for (u of utilizatoriFiltrati(); track u.id) {
                  <tr>
                    <td>
                      <strong>{{ u.nume }}</strong>
                      @if (esteContulMeu(u.id)) {
                        <span class="badge badge-accent">Tu</span>
                      }
                    </td>
                    <td class="muted">{{ u.email }}</td>
                    <td>
                      <select
                        class="select role-select"
                        [disabled]="esteContulMeu(u.id) || savingUid() === u.id"
                        [ngModel]="pendingRoles()[u.id] ?? u.rol"
                        (ngModelChange)="seteazaRolDraft(u.id, $event)"
                      >
                        <option value="vizitator">Vizitator</option>
                        <option value="ghid">Ghid turistic</option>
                        <option value="admin">Administrator</option>
                      </select>
                    </td>
                    <td>
                      @if (esteContulMeu(u.id)) {
                        <span class="muted small">Nu îți poți schimba propriul rol</span>
                      } @else {
                        <button
                          class="btn btn-primary btn-sm"
                          [disabled]="!rolModificat(u) || savingUid() === u.id"
                          (click)="salveazaRol(u)"
                        >
                          {{ savingUid() === u.id ? 'Se salvează...' : 'Salvează rol' }}
                        </button>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="4" class="empty-cell">Niciun utilizator găsit.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      } @else if (activeTab() === 'trasee') {
        <div class="stack">
          @for (tour of traseeGhidate(); track tour.id) {
            <article class="card mod-card">
              <div>
                <div class="row">
                  <h4>{{ tour.nume }}</h4>
                  @if (esteTrecut(tour)) {
                    <span class="badge badge-muted">Încheiat</span>
                  }
                </div>
                <div class="muted small">
                  📅 {{ tour.data_ora | date: 'dd.MM.yyyy, HH:mm' }}
                  @if (tour.ghid_nume) {
                    • Ghid: {{ tour.ghid_nume }}
                  }
                  • {{ tour.monumente.length }} monumente
                  • {{ tour.participanti.length }} participanți
                </div>
              </div>
              <div class="row">
                <button class="btn btn-secondary btn-sm" (click)="veziPeHarta(tour)">
                  Vezi pe hartă
                </button>
                <button class="btn btn-danger btn-sm" (click)="stergeTraseuGhidat(tour)">
                  Șterge
                </button>
              </div>
            </article>
          } @empty {
            <div class="empty-state">Nu există trasee ghidate în baza de date.</div>
          }
        </div>
      } @else {
        <div class="slots-grid">
          <div class="card">
            <h3>Editare monumente (ArcGIS Editor)</h3>
            <p class="muted">
              Această secțiune este rezervată integrării widget-ului ArcGIS <code>Editor</code>
              pentru adăugarea și modificarea monumentelor istorice pe hartă (Diana Velciu).
            </p>
          </div>
          <div class="card">
            <h3>Fotografii de altădată</h3>
            <p class="muted">
              Această secțiune este rezervată administrării colecției <code>fotografii</code>
              din Firestore și asocierii imaginilor istorice din Wikimedia Commons (Mălina Cojocaru).
            </p>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .search-bar {
      margin-bottom: 14px;
      max-width: 360px;
    }
    .table-wrap {
      overflow-x: auto;
    }
    .users-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 14px;
    }
    .users-table th,
    .users-table td {
      padding: 10px 12px;
      border-bottom: 1px solid var(--cm-border);
      text-align: left;
      vertical-align: middle;
    }
    .users-table th {
      color: var(--cm-muted);
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }
    .role-select {
      width: auto;
      min-width: 150px;
      padding: 6px 10px;
    }
    .muted {
      color: var(--cm-muted);
    }
    .small {
      font-size: 13px;
    }
    .empty-cell {
      text-align: center;
      color: var(--cm-muted);
      padding: 24px;
    }
    .mod-card {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
    }
    .mod-card h4 {
      margin: 0 0 4px;
      color: var(--cm-espresso);
    }
    .slots-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 16px;
    }
    .slots-grid h3 {
      margin: 0 0 8px;
      color: var(--cm-espresso);
    }
  `],
})
export class AdminComponent {
  private auth = inject(AuthService);
  private usersService = inject(UsersService);
  private traseeGhidateService = inject(TraseeGhidateService);
  private mapOverlay = inject(MapTourOverlayService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  activeTab = signal<AdminTab>('utilizatori');
  utilizatori = signal<UserProfile[]>([]);
  traseeGhidate = signal<TraseuGhidat[]>([]);
  pendingRoles = signal<Partial<Record<string, Rol>>>({});
  userSearch = signal('');
  now = signal(Date.now());
  loading = signal(true);
  savingUid = signal<string | null>(null);
  eroare = signal('');
  mesaj = signal('');

  private loadSeq = 0;

  utilizatoriFiltrati = computed(() => {
    const q = this.userSearch().trim().toLowerCase();
    const list = this.utilizatori();
    if (!q) {
      return list;
    }
    return list.filter(
      (u) =>
        u.nume.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.rol.toLowerCase().includes(q),
    );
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
        void this.router.navigate(['/login'], { queryParams: { returnUrl: '/admin' } });
        return;
      }
      if (rol === null) {
        return;
      }
      if (rol !== 'admin') {
        this.resetState();
        void this.router.navigate(['/']);
        return;
      }
      void this.incarcaDate();
    });
  }

  private resetState(): void {
    this.loadSeq++;
    this.utilizatori.set([]);
    this.traseeGhidate.set([]);
    this.pendingRoles.set({});
    this.userSearch.set('');
    this.eroare.set('');
    this.mesaj.set('');
    this.loading.set(false);
  }

  private async incarcaDate(): Promise<void> {
    const seq = ++this.loadSeq;
    this.utilizatori.set([]);
    this.traseeGhidate.set([]);
    this.pendingRoles.set({});
    this.loading.set(true);
    this.eroare.set('');
    this.mesaj.set('');
    try {
      const [users, tours] = await Promise.all([
        this.usersService.totiUtilizatorii(),
        this.traseeGhidateService.toateTraseele(),
      ]);
      if (seq !== this.loadSeq) {
        return;
      }
      this.utilizatori.set(users);
      this.traseeGhidate.set(tours);
      this.now.set(Date.now());
    } catch (error) {
      if (seq !== this.loadSeq) {
        return;
      }
      console.error(error);
      this.eroare.set('Nu s-au putut încărca datele de administrare.');
    } finally {
      if (seq === this.loadSeq) {
        this.loading.set(false);
      }
    }
  }

  esteTrecut(tour: TraseuGhidat): boolean {
    return esteTraseuTrecut(tour, this.now());
  }

  esteContulMeu(uid: string): boolean {
    return this.auth.user()?.uid === uid;
  }

  seteazaRolDraft(uid: string, rol: Rol): void {
    this.pendingRoles.update((map) => ({ ...map, [uid]: rol }));
  }

  rolModificat(user: UserProfile): boolean {
    const draft = this.pendingRoles()[user.id];
    return draft !== undefined && draft !== user.rol;
  }

  async salveazaRol(user: UserProfile): Promise<void> {
    const nextRole = this.pendingRoles()[user.id];
    if (!nextRole || nextRole === user.rol || this.esteContulMeu(user.id)) {
      return;
    }

    this.savingUid.set(user.id);
    this.eroare.set('');
    this.mesaj.set('');
    try {
      await this.usersService.schimbaRol(user.id, nextRole);
      this.utilizatori.update((list) =>
        list.map((u) => (u.id === user.id ? { ...u, rol: nextRole } : u)),
      );
      this.mesaj.set(`Rolul lui ${user.nume} a fost schimbat în „${nextRole}”.`);
    } catch (error) {
      console.error(error);
      this.eroare.set('Nu s-a putut actualiza rolul utilizatorului.');
    } finally {
      this.savingUid.set(null);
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

  async stergeTraseuGhidat(tour: TraseuGhidat): Promise<void> {
    if (!confirm(`Sigur vrei să ștergi traseul ghidat „${tour.nume}”?`)) {
      return;
    }
    this.eroare.set('');
    this.mesaj.set('');
    try {
      await this.traseeGhidateService.sterge(tour.id);
      this.traseeGhidate.update((list) => list.filter((t) => t.id !== tour.id));
      this.mesaj.set(`Traseul ghidat „${tour.nume}” a fost șters.`);
    } catch (error) {
      console.error(error);
      this.eroare.set('Nu s-a putut șterge traseul ghidat.');
    }
  }
}
