import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page">
      <h2>{{ modInregistrare() ? 'Creare cont' : 'Login' }}</h2>
      <form (ngSubmit)="trimite()" class="form">
        @if (modInregistrare()) {
          <input name="nume" [(ngModel)]="nume" placeholder="Nume" required>
        }
        <input name="email" type="email" [(ngModel)]="email" placeholder="Email" required>
        <input name="parola" type="password" [(ngModel)]="parola" placeholder="Parolă (minim 6 caractere)" required>
        <button type="submit">{{ modInregistrare() ? 'Creează cont' : 'Intră în cont' }}</button>
      </form>
      @if (eroare()) {
        <p class="eroare">{{ eroare() }}</p>
      }
      <p>
        <a href="" (click)="$event.preventDefault(); modInregistrare.set(!modInregistrare())">
          {{ modInregistrare() ? 'Am deja cont' : 'Nu ai cont? Creează unul' }}
        </a>
      </p>
    </div>
  `,
  styles: [`
    .form { display: flex; flex-direction: column; gap: 10px; max-width: 320px; }
    input { padding: 8px; }
    .eroare { color: #b00020; }
  `],
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  modInregistrare = signal(false);
  eroare = signal('');
  nume = '';
  email = '';
  parola = '';

  async trimite(): Promise<void> {
    this.eroare.set('');
    try {
      if (this.modInregistrare()) {
        await this.auth.register(this.nume, this.email, this.parola);
      } else {
        await this.auth.login(this.email, this.parola);
      }
      this.router.navigate(['/']);
    } catch (e) {
      this.eroare.set('Nu s-a putut face autentificarea. Verifică datele introduse.');
      console.error(e);
    }
  }
}
