import { Component } from '@angular/core';

@Component({
  selector: 'app-admin',
  standalone: true,
  template: `
    <div class="page">
      <h2>Panou admin</h2>
      <p>Aici vor fi adăugarea și editarea monumentelor (widget-ul Editor) și a fotografiilor vechi.</p>
    </div>
  `,
})
export class AdminComponent {}
