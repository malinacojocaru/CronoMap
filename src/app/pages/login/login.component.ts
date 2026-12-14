import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService, formatAuthError } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page-narrow">
      <div class="card">
        <div class="header">
          <h2>{{ modInregistrare() ? 'Creare cont' : 'Autentificare' }}</h2>
          <p class="page-subtitle">
            {{
              modInregistrare()
                ? 'Creează un cont de vizitator pentru a salva trasee și a te înscrie la tururi ghidate.'
                : 'Intră în contul tău CronoMap.'
            }}
          </p>
        </div>

        @if (eroare()) {
          <div class="alert alert-error" role="alert">{{ eroare() }}</div>
        }

        <form (ngSubmit)="trimite()" class="stack">
          @if (modInregistrare()) {
            <div class="field">
              <label for="nume">Nume complet</label>
              <input
                id="nume"
                class="input"
                name="nume"
                [(ngModel)]="nume"
                placeholder="Ex. Andrei Popescu"
                autocomplete="name"
                required
              />
            </div>
          }

          <div class="field">
            <label for="email">Email</label>
            <input
              id="email"
              class="input"
              name="email"
              type="email"
              [(ngModel)]="email"
              placeholder="nume@exemplu.ro"
              autocomplete="email"
              required
            />
          </div>

          <div class="field">
            <label for="parola">Parolă</label>
            <input
              id="parola"
              class="input"
              name="parola"
              type="password"
              [(ngModel)]="parola"
              placeholder="Minim 6 caractere"
              [attr.autocomplete]="modInregistrare() ? 'new-password' : 'current-password'"
              required
            />
          </div>

          @if (modInregistrare()) {
            <div class="field">
              <label for="confirmaParola">Confirmă parola</label>
              <input
                id="confirmaParola"
                class="input"
                name="confirmaParola"
                type="password"
                [(ngModel)]="confirmaParola"
                placeholder="Repetă parola"
                autocomplete="new-password"
                required
              />
            </div>
          }

          <button type="submit" class="btn btn-primary" [disabled]="loading()">
            {{
              loading()
                ? 'Se procesează...'
                : modInregistrare()
                  ? 'Creează cont'
                  : 'Intră în cont'
            }}
          </button>
        </form>

        <p class="switch-mode">
          <a href="" (click)="$event.preventDefault(); schimbaMod()">
            {{ modInregistrare() ? 'Am deja cont – mergi la autentificare' : 'Nu ai cont? Creează unul' }}
          </a>
        </p>
      </div>
    </div>
  `,
  styles: [`
    .header {
      margin-bottom: 18px;
    }
    .header h2 {
      margin: 0 0 6px;
      color: var(--cm-espresso);
    }
    .switch-mode {
      margin: 18px 0 0;
      text-align: center;
      font-size: 14px;
    }
    .switch-mode a {
      color: var(--cm-accent);
      text-decoration: none;
      font-weight: 500;
    }
    .switch-mode a:hover {
      text-decoration: underline;
    }
  `],
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  modInregistrare = signal(false);
  loading = signal(false);
  eroare = signal('');

  nume = '';
  email = '';
  parola = '';
  confirmaParola = '';

  constructor() {
    effect(() => {
      if (this.auth.ready() && this.auth.user() && !this.loading()) {
        void this.router.navigateByUrl(this.safeReturnUrl(), { replaceUrl: true });
      }
    });
  }

  private safeReturnUrl(): string {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    return returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/';
  }

  schimbaMod(): void {
    this.modInregistrare.set(!this.modInregistrare());
    this.eroare.set('');
  }

  async trimite(): Promise<void> {
    this.eroare.set('');

    const cleanEmail = this.email.trim();
    if (!cleanEmail) {
      this.eroare.set('Introdu adresa de email.');
      return;
    }

    if (this.parola.length < 6) {
      this.eroare.set('Parola trebuie să aibă cel puțin 6 caractere.');
      return;
    }

    if (this.modInregistrare()) {
      if (this.nume.trim().length < 2) {
        this.eroare.set('Introdu numele complet (minim 2 caractere).');
        return;
      }
      if (this.parola !== this.confirmaParola) {
        this.eroare.set('Parolele nu coincid.');
        return;
      }
    }

    this.loading.set(true);
    try {
      if (this.modInregistrare()) {
        await this.auth.register(this.nume, cleanEmail, this.parola);
      } else {
        await this.auth.login(cleanEmail, this.parola);
      }

      await this.router.navigateByUrl(this.safeReturnUrl(), { replaceUrl: true });
    } catch (error) {
      this.eroare.set(formatAuthError(error));
      console.error(error);
    } finally {
      this.loading.set(false);
    }
  }
}
