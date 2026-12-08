import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink],
  template: `
    <nav class="navbar">
      <a routerLink="/" class="logo">CronoMap</a>
      <div class="links">
        <a routerLink="/">Hartă</a>
        @if (auth.user()) {
          <a routerLink="/trasee">Traseele mele</a>
          @if (auth.rol() === 'admin') {
            <a routerLink="/admin">Admin</a>
          }
          <button (click)="logout()">Logout</button>
        } @else {
          <a routerLink="/login">Login</a>
        }
      </div>
    </nav>
  `,
  styles: [`
    .navbar {
      display: flex; justify-content: space-between; align-items: center;
      padding: 10px 20px; background: #3b2f2f; color: #fff;
    }
    .logo { font-weight: bold; font-size: 20px; color: #f3d9a4; text-decoration: none; }
    .links { display: flex; gap: 16px; align-items: center; }
    .links a { color: #fff; text-decoration: none; }
  `],
})
export class NavbarComponent {
  auth = inject(AuthService);
  private router = inject(Router);

  async logout(): Promise<void> {
    await this.auth.logout();
    this.router.navigate(['/']);
  }
}
