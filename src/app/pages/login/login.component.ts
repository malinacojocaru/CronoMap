import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService, formatAuthError } from '../../services/auth.service';
import { IconComponent } from '../../components/icon/icon.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="login">
      <div class="card login-card">
        <div class="login-brand" aria-hidden="true">
          <span class="lb-dot"></span><span class="lb-bar"></span><span class="lb-dot"></span><span class="lb-bar"></span><span class="lb-dot"></span>
        </div>

        <div class="mode-switch" role="tablist" aria-label="Alege acțiunea">
          <button
            type="button"
            role="tab"
            [class.active]="!modInregistrare()"
            [attr.aria-selected]="!modInregistrare()"
            (click)="modInregistrare() && schimbaMod()"
          >
            Autentificare
          </button>
          <button
            type="button"
            role="tab"
            [class.active]="modInregistrare()"
            [attr.aria-selected]="modInregistrare()"
            (click)="!modInregistrare() && schimbaMod()"
          >
            Cont nou
          </button>
        </div>

        <h1 class="login-title">{{ modInregistrare() ? 'Creează un cont' : 'Intră în cont' }}</h1>
        <p class="login-sub">
          {{
            modInregistrare()
              ? 'Cu un cont de vizitator poți salva trasee și te poți înscrie la tururi ghidate.'
              : 'Bine ai revenit în CronoMap.'
          }}
        </p>

        @if (eroare()) {
          <div class="alert alert-error" role="alert"><app-icon name="alert" [size]="16" />{{ eroare() }}</div>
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

          <button type="submit" class="btn btn-primary btn-block submit" [disabled]="loading()">
            {{
              loading()
                ? 'Se procesează…'
                : modInregistrare()
                  ? 'Creează contul'
                  : 'Intră în cont'
            }}
          </button>
        </form>

        <p class="switch-mode">
          {{ modInregistrare() ? 'Ai deja cont?' : 'Nu ai cont?' }}
          <a href="" (click)="$event.preventDefault(); schimbaMod()">
            {{ modInregistrare() ? 'Intră în cont' : 'Creează unul' }}
          </a>
        </p>
      </div>
    </div>
  `,
  styles: [`
    .login {
      min-height: 100%;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding: 56px 16px 64px;
    }
    .login-card {
      width: 100%;
      max-width: 440px;
      padding: 28px 28px 24px;
      box-shadow: var(--cm-shadow);
    }
    .login-brand {
      display: flex;
      align-items: center;
      margin-bottom: 24px;
    }
    .lb-dot {
      width: 18px;
      height: 18px;
      border-radius: 50%;
      border: 5px solid var(--cm-m2);
      background: #fff;
      flex: none;
    }
    .lb-bar {
      height: 6px;
      flex: 1;
      background: var(--cm-m2);
    }
    .lb-bar:nth-of-type(2) { background: linear-gradient(90deg, var(--cm-m2), var(--cm-m3)); }
    .lb-dot:nth-of-type(3) { border-color: var(--cm-m3); }
    .lb-bar:nth-of-type(4) { background: linear-gradient(90deg, var(--cm-m3), var(--cm-m4)); }
    .lb-dot:nth-of-type(5) { border-color: var(--cm-m4); }
    .mode-switch {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 4px;
      padding: 4px;
      border-radius: 999px;
      background: var(--cm-panel);
      margin-bottom: 22px;
    }
    .mode-switch button {
      height: 38px;
      border: 0;
      border-radius: 999px;
      background: transparent;
      color: var(--cm-ink-2);
      font-weight: 700;
      font-size: 0.9375rem;
      transition: background-color 160ms var(--cm-ease), color 160ms var(--cm-ease);
    }
    .mode-switch button.active {
      background: var(--cm-ink);
      color: #fff;
    }
    .login-title {
      font-size: 1.625rem;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    .login-sub {
      margin: 6px 0 20px;
      color: var(--cm-ink-2);
    }
    .submit {
      min-height: 46px;
      margin-top: 4px;
      font-size: 1rem;
    }
    .switch-mode {
      margin-top: 18px;
      text-align: center;
      font-size: 0.9375rem;
      color: var(--cm-ink-2);
    }
    .switch-mode a {
      font-weight: 700;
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
