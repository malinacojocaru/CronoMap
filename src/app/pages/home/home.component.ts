import { Component } from '@angular/core';
import { MapComponent } from '../../components/map/map.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [MapComponent],
  template: `<app-map></app-map>`,
  styles: [`:host { display: block; height: 100%; }`],
})
export class HomeComponent {}
