import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import esriConfig from '@arcgis/core/config';
import Map from '@arcgis/core/Map';
import MapView from '@arcgis/core/views/MapView';
import GeoJSONLayer from '@arcgis/core/layers/GeoJSONLayer';
import Search from '@arcgis/core/widgets/Search';
import Locate from '@arcgis/core/widgets/Locate';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-map',
  standalone: true,
  template: `<div #mapView class="map"></div>`,
  styles: [`
    :host { display: block; height: 100%; }
    .map { width: 100%; height: 100%; }
  `],
})
export class MapComponent implements OnInit, OnDestroy {
  @ViewChild('mapView', { static: true }) private mapEl!: ElementRef<HTMLDivElement>;
  private view?: MapView;

  ngOnInit(): void {
    esriConfig.apiKey = environment.arcgisApiKey;

    // stratul cu monumente (GeoJSON din folderul public/data)
    const monumente = new GeoJSONLayer({
      url: 'data/monumente.geojson',
      title: 'Monumente istorice',
      popupTemplate: {
        title: '{nume}',
        content: 'An: {an}<br>Cod LMI: {cod_lmi}<br>{descriere}',
      },
    });

    const map = new Map({
      basemap: 'arcgis/topographic',
      layers: [monumente],
    });

    this.view = new MapView({
      container: this.mapEl.nativeElement,
      map,
      center: [26.1025, 44.4355], // Piata Universitatii
      zoom: 14,
    });

    this.view.ui.add(new Search({ view: this.view }), 'top-right');
    this.view.ui.add(new Locate({ view: this.view }), 'top-left');

    // TODO (M2): hartile vechi ca TileLayer + widget-urile Swipe si TimeSlider
  }

  ngOnDestroy(): void {
    this.view?.destroy();
  }
}
