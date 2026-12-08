import { Component, OnInit, inject, signal } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { Traseu, TraseeService } from '../../services/trasee.service';

@Component({
  selector: 'app-trasee',
  standalone: true,
  template: `
    <div class="page">
      <h2>Traseele mele</h2>
      @for (t of trasee(); track t.id) {
        <div class="traseu">
          <strong>{{ t.nume }}</strong> – {{ t.monumente.length }} monumente,
          {{ t.distanta_km }} km, {{ t.durata_min }} min
        </div>
      } @empty {
        <p>Nu ai salvat încă niciun traseu.</p>
      }
    </div>
  `,
  styles: [`.traseu { padding: 8px 0; border-bottom: 1px solid #ddd; }`],
})
export class TraseeComponent implements OnInit {
  private auth = inject(AuthService);
  private traseeService = inject(TraseeService);
  trasee = signal<Traseu[]>([]);

  async ngOnInit(): Promise<void> {
    const user = this.auth.user();
    if (user) {
      this.trasee.set(await this.traseeService.traseeleMele(user.uid));
    }
  }
}
