import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="navbar">
      <a routerLink="/" class="logo">CronoMap</a>

      <div class="links">
        <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Hartă</a>
        <a routerLink="/trasee-ghidate" routerLinkActive="active">Trasee ghidate</a>

        @if (auth.user()) {
          <a routerLink="/trasee" routerLinkActive="active">Traseele mele</a>

          @if (auth.rol() === 'ghid') {
            <a routerLink="/ghid" routerLinkActive="active">Panou ghid</a>
          }

          @if (auth.rol() === 'admin') {
            <a routerLink="/admin" routerLinkActive="active">Admin</a>
          }

          <span class="user-pill" [title]="auth.profile()?.email || ''">
            {{ auth.profile()?.nume || auth.user()?.email }}
            <span class="role-tag">{{ roleLabel() }}</span>
          </span>

          <button class="logout-btn" (click)="logout()">Logout</button>
        } @else {
          <a routerLink="/login" routerLinkActive="active" class="login-link">Login</a>
        }
      </div>
    </nav>
  `,
  styles: [`
    .navbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
      padding: 10px 20px;
      background: var(--cm-espresso);
      color: #fff;
      border-bottom: 2px solid #2a2020;
    }
    .logo {
      font-weight: 700;
      font-size: 20px;
      letter-spacing: 0.3px;
      color: var(--cm-gold);
      text-decoration: none;
    }
    .links {
      display: flex;
      gap: 14px;
      align-items: center;
      flex-wrap: wrap;
    }
    .links a {
      color: #f4eee6;
      text-decoration: none;
      font-size: 14px;
      padding: 5px 8px;
      border-radius: 6px;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .links a:hover,
    .links a.active {
      background: rgba(243, 217, 164, 0.16);
      color: var(--cm-gold);
    }
    .login-link {
      border: 1px solid rgba(243, 217, 164, 0.45);
    }
    .user-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.1);
      font-size: 13px;
      color: #fff;
    }
    .role-tag {
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      padding: 1px 6px;
      border-radius: 999px;
      background: var(--cm-gold);
      color: var(--cm-espresso);
    }
    .logout-btn {
      padding: 5px 11px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.25);
      background: transparent;
      color: #fff;
      font-size: 13px;
    }
    .logout-btn:hover {
      background: rgba(255, 255, 255, 0.12);
    }
  `],
})
export class NavbarComponent {
  auth = inject(AuthService);
  private router = inject(Router);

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
    await this.auth.logout();
    this.router.navigate(['/']);
  }
}
