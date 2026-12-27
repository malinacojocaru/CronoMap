import { Component, DestroyRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, IconComponent],
  template: `
    <header class="navbar">
      <a routerLink="/" class="brand" aria-label="CronoMap, pagina hărții">
        <span class="brand-roundel" aria-hidden="true">M</span>
        <span class="brand-name">CronoMap</span>
      </a>

      <button
        type="button"
        class="menu-toggle"
        [attr.aria-expanded]="menuOpen()"
        aria-controls="nav-meniu"
        (click)="menuOpen.set(!menuOpen())"
      >
        <app-icon [name]="menuOpen() ? 'x' : 'menu'" [size]="22" />
        <span class="sr-only">{{ menuOpen() ? 'Închide meniul' : 'Deschide meniul' }}</span>
      </button>

      <div class="nav-body" id="nav-meniu" [class.open]="menuOpen()">
        <nav class="links" aria-label="Navigare principală">
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Hartă</a>
          <a routerLink="/trasee-ghidate" routerLinkActive="active">Trasee ghidate</a>
          <a routerLink="/trasee-tematice" routerLinkActive="active">Trasee tematice</a>

          @if (auth.user()) {
            <a routerLink="/trasee" routerLinkActive="active">Traseele mele</a>

            @if (auth.rol() === 'ghid') {
              <a routerLink="/ghid" routerLinkActive="active">Panou ghid</a>
            }

            @if (auth.rol() === 'admin') {
              <a routerLink="/admin" routerLinkActive="active">Panou admin</a>
            }
          }
        </nav>

        <div class="account">
          @if (auth.user()) {
            <span class="user" [title]="auth.profile()?.email || ''">
              @if (!numeEgalCuRolul()) {
                <span class="user-name">{{ numeAfisat() }}</span>
              }
              <span class="role" [class]="'role role-' + (auth.rol() || 'vizitator')">{{ roleLabel() }}</span>
            </span>
            <button type="button" class="btn btn-ghost btn-sm" (click)="logout()">
              <app-icon name="logout" [size]="16" />
              Ieși din cont
            </button>
          } @else {
            <a routerLink="/login" class="btn btn-primary btn-sm">Intră în cont</a>
          }
        </div>
      </div>
    </header>
  `,
  styles: [`
    :host {
      display: block;
      position: relative;
      z-index: 20;
    }
    .navbar {
      height: var(--cm-nav-h);
      display: flex;
      align-items: center;
      gap: 28px;
      padding: 0 20px;
      background: var(--cm-surface);
      border-bottom: 1px solid var(--cm-line);
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      color: var(--cm-ink);
      text-decoration: none;
      flex: none;
    }
    .brand-roundel {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: var(--cm-m2);
      color: #fff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 1.0625rem;
      padding-top: 2px;
    }
    .brand-name {
      font-weight: 800;
      font-size: 1.3125rem;
      letter-spacing: -0.02em;
    }
    .nav-body {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      min-width: 0;
    }
    .links {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .links a {
      display: inline-flex;
      align-items: center;
      height: 36px;
      padding: 0 14px;
      border-radius: 999px;
      color: var(--cm-ink-2);
      font-weight: 700;
      font-size: 0.9375rem;
      text-decoration: none;
      white-space: nowrap;
      transition: background-color 160ms var(--cm-ease), color 160ms var(--cm-ease);
    }
    .links a:hover {
      background: var(--cm-panel);
      color: var(--cm-ink);
    }
    .links a.active {
      background: var(--cm-ink);
      color: #fff;
    }
    .account {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .user {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      font-size: 0.9375rem;
      font-weight: 600;
    }
    .user-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 200px;
    }
    .role {
      display: inline-flex;
      align-items: center;
      height: 24px;
      padding: 0 10px;
      border-radius: 999px;
      font-size: 0.75rem;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      background: var(--cm-panel);
      color: var(--cm-ink-2);
      flex: none;
    }
    .role-ghid {
      background: var(--cm-m1);
      color: var(--cm-ink);
    }
    .role-admin {
      background: var(--cm-m2);
      color: #fff;
    }
    .menu-toggle {
      display: none;
      margin-left: auto;
      width: 44px;
      height: 44px;
      align-items: center;
      justify-content: center;
      border: 0;
      border-radius: var(--cm-radius-sm);
      background: transparent;
      color: var(--cm-ink);
    }
    .menu-toggle:hover {
      background: var(--cm-panel);
    }

    @media (max-width: 920px) {
      .menu-toggle {
        display: inline-flex;
      }
      .nav-body {
        display: none;
        position: absolute;
        top: var(--cm-nav-h);
        left: 0;
        right: 0;
        flex-direction: column;
        align-items: stretch;
        gap: 12px;
        padding: 12px 16px 16px;
        background: var(--cm-surface);
        border-bottom: 1px solid var(--cm-line);
        box-shadow: var(--cm-shadow-lift);
      }
      .nav-body.open {
        display: flex;
      }
      .links {
        flex-direction: column;
        align-items: stretch;
      }
      .links a {
        height: 46px;
        border-radius: var(--cm-radius-sm);
        font-size: 1rem;
      }
      .account {
        justify-content: space-between;
        padding-top: 12px;
        border-top: 1px solid var(--cm-line);
      }
      .user-name {
        max-width: 50vw;
      }
    }
  `],
})
export class NavbarComponent {
  auth = inject(AuthService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  readonly menuOpen = signal(false);

  constructor() {
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.menuOpen.set(false));
  }

  numeAfisat(): string {
    return this.auth.profile()?.nume || this.auth.user()?.email || '';
  }

  /** Evită „Admin ADMIN”: dacă numele contului e chiar rolul, rămâne doar insigna. */
  numeEgalCuRolul(): boolean {
    return this.numeAfisat().trim().toLowerCase() === this.roleLabel().toLowerCase();
  }

  roleLabel(): string {
    switch (this.auth.rol()) {
      case 'admin':
        return 'Admin';
      case 'ghid':
        return 'Ghid';
      default:
        return 'Vizitator';
    }
  }

  async logout(): Promise<void> {
    this.menuOpen.set(false);
    await this.auth.logout();
    this.router.navigate(['/']);
  }
}
