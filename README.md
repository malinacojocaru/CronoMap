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

## Publicare

```
npm run build
firebase deploy
```
