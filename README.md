# CronoMap – hărți istorice interactive ale Bucureștiului

Aplicație web GIS care suprapune hărți vechi ale Bucureștiului peste harta de azi, cu swipe între ani și trasee pe jos printre monumentele orașului.

Proiect ISI 2026 – echipa 8, grupa 342C1.

| Nume | Rol |
|------|-----|
| Rareș Bănilă | Lider de echipă |
| Mălina Cojocaru | Membru |
| Diana Velciu | Membru |

- Board Trello: https://trello.com/w/cronomap
- Tip proiect: Web + Firebase

## Tehnologii

- Angular 19 (componente standalone)
- ArcGIS Maps SDK for JavaScript (`@arcgis/core`)
- Firebase: Authentication, Cloud Firestore, Hosting (`@angular/fire`)

## Pornire

1. Instalați Node.js 20+ și Angular CLI: `npm install -g @angular/cli`
2. Instalați dependențele: `npm install`
3. Completați `src/environments/environment.ts`:
   - datele proiectului Firebase (Firebase console > Project settings > Your apps > Web app)
   - cheia ArcGIS (developers.arcgis.com > API keys, cu acces la basemaps și routing)
4. Porniți aplicația: `npm start`, apoi deschideți http://localhost:4200

## Structura

```
src/app/
  components/map/      harta (MapView, Search, Locate, stratul de monumente)
  components/navbar/   bara de sus cu login / logout
  pages/home/          pagina principală cu harta
  pages/login/         login și creare cont
  pages/trasee/        traseele salvate ale utilizatorului
  pages/admin/         panoul de admin (doar pentru rolul admin)
  services/            AuthService (login, roluri), TraseeService (Firestore)
  guards/              authGuard, adminGuard
public/data/monumente.geojson   monumentele (date de test)
firestore.rules                 regulile de acces la baza de date
```

## Baza de date (Cloud Firestore)

| Colecție | Câmpuri |
|----------|---------|
| `users` | nume, email, rol (`utilizator` / `admin`), created_at |
| `trasee` | userId, nume, monumente, distanta_km, durata_min, created_at |
| `fotografii` | link, an, lat, lon, descriere, sursa |

Pentru a face un cont admin: în Firestore, la documentul utilizatorului din `users`, schimbați `rol` în `admin`.

## Resurse GIS

### Date vectoriale (monumente)

| Resursă | Ce conține | Cum o folosim |
|---------|------------|---------------|
| Lista Monumentelor Istorice (LMI) 2015, Ministerul Culturii (cultura.ro); actualizată prin Ordinul MC nr. 2828/2015, publicat în Monitorul Oficial nr. 113 bis/2016 | Codul LMI, denumirea, adresa și datarea fiecărui monument din București | Completăm `cod_lmi`, `an` și `descriere` în `public/data/monumente.geojson` |
| OpenStreetMap (elementele cu tag-ul `historic=*`) | Coordonatele monumentelor | Coordonate pentru monumentele din LMI, care nu au coordonate |
| Colecția `fotografii` din Firestore | Fotografii vechi cu an și coordonate | Puncte afișate pe hartă, adăugate de admin |

### Hărți vechi (raster)

| Hartă | Perioadă | Unde se găsește |
|-------|----------|-----------------|
| Planul Borroczyn | 1846–1852 | Muzeul Municipiului București, colecțiile digitale BCU București |
| Planul Pappasoglu | 1871 | Muzeul Municipiului București, colecțiile digitale BCU București |
| Planul Director de Tragere (Serviciul Geografic al Armatei), scara 1:20 000 | 1916–1959 | Foi scanate și georeferențiate în proiectul eHarta (geo-spatial.org) |
| Arcanum Maps | diverse | Serviciu WMTS cu hărți georeferențiate (cu abonament), de folosit doar dacă găsim acolo București |

Hărțile pe care le găsim doar scanate le georeferențiem în ArcGIS Online sau QGIS și le publicăm ca Tile Layer. Peste ele vin widget-urile Swipe și TimeSlider (M2).

### Servicii ArcGIS folosite

- Basemap `arcgis/topographic`: harta de azi
- Geocoding: widget-ul Search
- Routing (mod pietonal): traseele dintre monumente
- `GeoJSONLayer`: stratul de monumente

### Accesul la date

ArcGIS Online nu permite accesul public cu API key la Feature Service-urile publicate din conturi gratuite. De aceea nu publicăm Feature Service-uri:
- monumentele sunt un fișier GeoJSON servit chiar de aplicație (`public/data`);
- datele care se schimbă (trasee, fotografii) stau în Firestore;
- API key-ul ArcGIS e folosit doar pentru serviciile de bază (basemap, geocoding, routing).

Dacă vrem totuși un Feature Service, variantele sunt: acces privat cu login ArcGIS Online (ok pentru demo) sau un serviciu WMS/WFS publicat cu GeoServer.

## Publicare

```
npm run build
firebase deploy
```
