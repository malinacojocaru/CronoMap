import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService, Rol, UserProfile } from '../../services/auth.service';
import { IconComponent } from '../../components/icon/icon.component';
import { DataRoPipe } from '../../components/data-ro.pipe';
import { MapTourOverlayService } from '../../services/map-tour-overlay.service';
import {
  TraseeGhidateService,
  TraseuGhidat,
  esteTraseuTrecut,
} from '../../services/trasee-ghidate.service';
import { UsersService } from '../../services/users.service';
import { MonumentAdminComponent } from './monument-admin.component';

type AdminTab = 'utilizatori' | 'trasee' | 'resurse';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [FormsModule, DatePipe, IconComponent, DataRoPipe, MonumentAdminComponent],
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1 class="page-title">Panou admin</h1>
          <p class="page-subtitle">
            Schimbă rolurile utilizatorilor, moderează traseele ghidate și gestionează resursele aplicației.
          </p>
        </div>
      </header>

      <div class="tabs" role="tablist" aria-label="Secțiuni administrare">
        <button
          class="tab-btn"
          role="tab"
          [class.active]="activeTab() === 'utilizatori'"
          [attr.aria-selected]="activeTab() === 'utilizatori'"
          (click)="activeTab.set('utilizatori')"
        >
          Utilizatori și roluri <span class="count">{{ utilizatori().length }}</span>
        </button>
        <button
          class="tab-btn"
          role="tab"
          [class.active]="activeTab() === 'trasee'"
          [attr.aria-selected]="activeTab() === 'trasee'"
          (click)="activeTab.set('trasee')"
        >
          Trasee ghidate <span class="count">{{ traseeGhidate().length }}</span>
        </button>
        <button
          class="tab-btn"
          role="tab"
          [class.active]="activeTab() === 'resurse'"
          [attr.aria-selected]="activeTab() === 'resurse'"
          (click)="activeTab.set('resurse')"
        >
          Monumente și fotografii
        </button>
      </div>

      @if (eroare()) {
        <div class="alert alert-error" role="alert"><app-icon name="alert" [size]="16" />{{ eroare() }}</div>
      }

      @if (mesaj()) {
        <div class="alert alert-success" role="status"><app-icon name="check" [size]="16" />{{ mesaj() }}</div>
      }

      @if (loading()) {
        <div class="skeleton" style="height: 320px" aria-busy="true" aria-label="Se încarcă datele de administrare"></div>
      } @else if (activeTab() === 'utilizatori') {
        <div class="card table-card">
          <div class="table-tools">
            <div class="search-wrap">
              <app-icon name="search" [size]="18" class="search-icon" />
              <input
                class="input search-input"
                type="search"
                aria-label="Caută utilizator"
                [ngModel]="userSearch()"
                (ngModelChange)="userSearch.set($event)"
                placeholder="Caută după nume, email sau rol"
              />
            </div>
            <span class="muted small">
              <span class="num">{{ utilizatoriFiltrati().length }}</span> din <span class="num">{{ utilizatori().length }}</span>
            </span>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th scope="col">Nume</th>
                  <th scope="col">Email</th>
                  <th scope="col">Rol</th>
                  <th scope="col"><span class="sr-only">Acțiune</span></th>
                </tr>
              </thead>
              <tbody>
                @for (u of utilizatoriFiltrati(); track u.id) {
                  <tr [class.is-me]="esteContulMeu(u.id)">
                    <td data-label="Nume">
                      <span class="name-cell">
                        <strong>{{ u.nume }}</strong>
                        @if (esteContulMeu(u.id)) {
                          <span class="badge badge-own">Tu</span>
                        }
                      </span>
                    </td>
                    <td data-label="Email" class="email">{{ u.email }}</td>
                    <td data-label="Rol">
                      <select
                        class="select role-select"
                        [attr.aria-label]="'Rolul lui ' + u.nume"
                        [disabled]="esteContulMeu(u.id) || savingUid() === u.id"
                        [ngModel]="pendingRoles()[u.id] ?? u.rol"
                        (ngModelChange)="seteazaRolDraft(u.id, $event)"
                      >
                        <option value="vizitator">Vizitator</option>
                        <option value="ghid">Ghid turistic</option>
                        <option value="admin">Administrator</option>
                      </select>
                    </td>
                    <td class="action-cell">
                      @if (esteContulMeu(u.id)) {
                        <span class="muted small">Nu îți poți schimba propriul rol</span>
                      } @else {
                        <button
                          class="btn btn-primary btn-sm"
                          [disabled]="!rolModificat(u) || savingUid() === u.id"
                          (click)="salveazaRol(u)"
                        >
                          {{ savingUid() === u.id ? 'Se salvează…' : 'Salvează rolul' }}
                        </button>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="4" class="empty-cell">
                      Niciun utilizator nu corespunde căutării „{{ userSearch().trim() }}”.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      } @else if (activeTab() === 'trasee') {
        <div class="card table-card">
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Traseu</th>
                  <th scope="col">Ghid</th>
                  <th scope="col" class="numcol">Stații</th>
                  <th scope="col" class="numcol">Înscriși</th>
                  <th scope="col">Stare</th>
                  <th scope="col"><span class="sr-only">Acțiuni</span></th>
                </tr>
              </thead>
              <tbody>
                @for (tour of traseeGhidate(); track tour.id) {
                  <tr [class.is-past]="esteTrecut(tour)">
                    <td data-label="Data" class="num nowrap">
                      {{ tour.data_ora | date: 'dd.MM.yyyy' }}
                      <span class="muted">{{ tour.data_ora | dataRo: 'ora' }}</span>
                    </td>
                    <td data-label="Traseu"><strong>{{ tour.nume }}</strong></td>
                    <td data-label="Ghid">{{ tour.ghid_nume || '—' }}</td>
                    <td data-label="Stații" class="num numcol">{{ tour.monumente.length }}</td>
                    <td data-label="Înscriși" class="num numcol">{{ tour.participanti.length }}</td>
                    <td data-label="Stare">
                      @if (esteTrecut(tour)) {
                        <span class="state state-past">Încheiat</span>
                      } @else {
                        <span class="state state-open">Programat</span>
                      }
                    </td>
                    <td class="action-cell">
                      <div class="row nowrap">
                        <button class="btn btn-secondary btn-sm" (click)="veziPeHarta(tour)">
                          <app-icon name="map" [size]="16" />
                          Hartă
                        </button>
                        <button class="btn btn-danger btn-sm" (click)="stergeTraseuGhidat(tour)">
                          <app-icon name="trash" [size]="16" />
                          Șterge
                        </button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="7" class="empty-cell">Nu există trasee ghidate în baza de date.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      } @else {
        <div class="resource-sections">
          <section class="resource-section card">
            <button type="button" class="resource-section-head" (click)="monumenteExpandate.set(!monumenteExpandate())" [attr.aria-expanded]="monumenteExpandate()">
              <span class="resource-title">
                <span class="roundel slot-roundel" aria-hidden="true"><app-icon name="stops" [size]="18" /></span>
                <span><strong>Editare monumente</strong><small>Listă, căutare, adăugare și modificare</small></span>
              </span>
              <app-icon [name]="monumenteExpandate() ? 'up' : 'down'" [size]="20" />
            </button>
            @if (monumenteExpandate()) {
              <div class="resource-content"><app-monument-admin /></div>
            }
          </section>

          <section class="resource-section card">
            <button type="button" class="resource-section-head" (click)="fotografiiExpandate.set(!fotografiiExpandate())" [attr.aria-expanded]="fotografiiExpandate()">
              <span class="resource-title">
                <span class="roundel slot-roundel slot-photo" aria-hidden="true"><app-icon name="image" [size]="18" /></span>
                <span><strong>Fotografii de altădată</strong><small>Administrarea colecției fotografii</small></span>
              </span>
              <app-icon [name]="fotografiiExpandate() ? 'up' : 'down'" [size]="20" />
            </button>
            @if (fotografiiExpandate()) {
              <div class="resource-content">
                <p class="muted">
                  Aici va fi administrarea colecției <code>fotografii</code> din Firestore și asocierea
                  imaginilor istorice din Wikimedia Commons cu monumentele.
                </p>
                <span class="badge">În lucru</span>
              </div>
            }
          </section>
        </div>
      }
    </div>
  `,
  styles: [`
    .table-card {
      padding: 0;
      overflow: hidden;
    }
    .table-tools {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding: 16px 18px;
      border-bottom: 1px solid var(--cm-line);
    }
    .search-wrap {
      position: relative;
      flex: 1;
      max-width: 380px;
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
    .table-wrap {
      overflow-x: auto;
    }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.9375rem;
    }
    .data-table th {
      text-align: left;
      font-size: 0.8125rem;
      font-weight: 700;
      color: var(--cm-ink-3);
      background: #fafbfc;
      padding: 10px 18px;
      border-bottom: 1px solid var(--cm-line);
      white-space: nowrap;
    }
    .data-table td {
      padding: 12px 18px;
      border-bottom: 1px solid var(--cm-line);
      vertical-align: middle;
    }
    .data-table tbody tr:last-child td {
      border-bottom: 0;
    }
    .data-table tbody tr:hover td {
      background: #fafbfc;
    }
    .data-table tr.is-me td {
      background: #fffbea;
    }
    .data-table tr.is-past td {
      color: var(--cm-ink-3);
    }
    .name-cell {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .email {
      color: var(--cm-ink-2);
      overflow-wrap: anywhere;
    }
    .numcol {
      text-align: right;
    }
    .nowrap {
      white-space: nowrap;
      flex-wrap: nowrap;
    }
    .role-select {
      width: auto;
      min-width: 170px;
      min-height: 36px;
      padding: 6px 10px;
      font-size: 0.9375rem;
    }
    .action-cell {
      text-align: right;
    }
    .empty-cell {
      text-align: center;
      color: var(--cm-ink-3);
      padding: 32px 18px !important;
    }
    .resource-sections { display: grid; gap: 14px; }
    .resource-section { padding: 0; overflow: hidden; }
    .resource-section-head {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 16px 18px;
      border: 0;
      background: transparent;
      color: var(--cm-ink);
      cursor: pointer;
      text-align: left;
    }
    .resource-section-head:hover { background: #fafbfc; }
    .resource-title { display: flex; align-items: center; gap: 10px; }
    .resource-title > span:last-child { display: grid; gap: 2px; }
    .resource-title small { color: var(--cm-ink-2); font-weight: 500; }
    .resource-content { padding: 16px 18px 18px; border-top: 1px solid var(--cm-line); }
    .slot {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 10px;
      padding: 22px;
    }
    .slot-roundel {
      --line: var(--cm-m2);
    }
    .slot-photo {
      --line: var(--cm-m4);
    }
    .slot-title {
      font-size: 1.125rem;
      font-weight: 750;
      margin-top: 4px;
    }

    @media (max-width: 720px) {
      .data-table thead {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
      }
      .data-table,
      .data-table tbody,
      .data-table tr,
      .data-table td {
        display: block;
        width: 100%;
      }
      .data-table tr {
        padding: 14px 16px;
        border-bottom: 1px solid var(--cm-line);
      }
      .data-table td {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        padding: 4px 0;
        border-bottom: 0;
        text-align: right;
      }
      .data-table td[data-label]::before {
        content: attr(data-label);
        font-size: 0.8125rem;
        font-weight: 700;
        color: var(--cm-ink-3);
        text-align: left;
      }
      .data-table .action-cell {
        justify-content: flex-end;
        padding-top: 10px;
      }
      .data-table tbody tr:hover td,
      .data-table tr.is-me td {
        background: transparent;
      }
      .data-table tr.is-me {
        background: #fffbea;
      }
      .role-select {
        min-width: 0;
      }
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
  monumenteExpandate = signal(true);
  fotografiiExpandate = signal(false);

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
