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
3. Copiați modelul cu `cp src/environments/environment.example.ts src/environments/environment.ts`, apoi completați `environment.ts` (este ignorat de git, nu îl adăugați în repo):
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

### 1. Date geospațiale

**a) Hărți vechi ale Bucureștiului (raster), de pe Wikimedia Commons, toate în domeniul public**

| An | Fișier Commons | Detalii |
|----|----------------|---------|
| 1900 | [Bukarest 1900.JPG](https://commons.wikimedia.org/wiki/File:Bukarest_1900.JPG) | 2409 × 1779 px, autor necunoscut |
| 1911 | [București, harta 1911, Serviciul Geografic al Armatei.jpg](https://commons.wikimedia.org/wiki/File:Bucure%C8%99ti,_harta_1911,_Serviciul_Geografic_al_Armatei.jpg) | Planul oficial al orașului, scara 1:5000, 10000 × 8487 px |
| 1934 | [Harta București cu Împrejurimile 1934 Socec.jpg](https://commons.wikimedia.org/wiki/File:Harta_Bucure%C8%99ti_cu_%C3%8Emprejurimile_1934_Socec.jpg) | Litografia Socec & Co, 2022 × 2686 px |

Originalele se descarcă în `data/harti/` (folder ignorat de git), ca `bucuresti_1900.jpg`, `bucuresti_1911.jpg` și `bucuresti_1934.jpg`.

Imaginile nu au coordonate. Le georeferențiem în QGIS cu puncte de control (biserici, piețe, intersecții care există și azi) și obținem GeoTIFF-uri.

**b) Monumente istorice (vector, puncte), din Wikidata**
- Interogare SPARQL pe https://query.wikidata.org: elementele care au cod LMI (proprietatea P1770), sunt situate în București (P131 direct sau indirect către Q19660) și au coordonate (P625).
- Câmpuri extrase: nume, cod LMI, an (P571), descriere, imagine (P18) și coordonate.
- Rezultatul se generează ca GeoJSON (puncte, WGS84) prin scriptul descris mai jos.

**c) Fotografii de altădată, din Wikimedia Commons API**
- Folosim API-ul MediaWiki (`commons.wikimedia.org/w/api.php`) pentru a căuta fotografii vechi după monument, categorie sau coordonate.

**d) Date ale aplicației (Cloud Firestore)**
- Colecțiile `users`, `trasee` și `fotografii`. Traseele salvate conțin coordonatele monumentelor de pe traseu.

### 2. Reprezentări de tip Feature Layer

| Strat | Tip | Sursă | Folosire |
|-------|-----|-------|----------|
| Monumente istorice | `FeatureLayer` (puncte) | Hosted feature layer în ArcGIS Online, creat din GeoJSON-ul din Wikidata | Popup cu detalii, căutare pe rază de 500 m, editare de către admin |
| Hărți vechi 1900 / 1911 / 1934 | `TileLayer` / `ImageryTileLayer` | GeoTIFF-urile georeferențiate, publicate în ArcGIS Online | Widget-urile Swipe și Time Slider |
| Traseu generat | `GraphicsLayer` | Rezultatul serviciului de rutare | Desenarea traseului pe hartă |
| Rezultatele căutării | `GraphicsLayer` | Buffer de 500 m și monumentele din interior | Evidențierea pe hartă |

### 3. Servicii de date și servicii GIS

| Serviciu | Tip | Folosire |
|----------|-----|----------|
| Monumente | **Feature Service** (hosted, ArcGIS Online) | Citire pentru toți utilizatorii, editare de către admin cu widget-ul Editor |
| Hărți vechi | **Tile / Image Service** (ArcGIS Online) | Afișarea hărților istorice |
| Basemap (`arcgis/topographic`) | ArcGIS Basemap Styles Service | Harta de azi, peste care se suprapun hărțile vechi |
| Geocoding | ArcGIS Geocoding Service | Widget-ul Search |
| Routing (mod pietonal) | ArcGIS Routing Service | Traseul pe jos între monumente |
| Căutarea pe rază | Query pe Feature Layer cu distanța de 500 m | Monumentele din jurul unui punct |
| Wikidata SPARQL | Serviciu extern de date | Sursa listei de monumente |
| Wikimedia Commons API | Serviciu extern de date | Hărțile vechi și fotografiile |

### 4. Accesul la Feature Service

Conturile publice ArcGIS Online nu permit accesul la un Feature Service publicat folosind doar un API key. Pentru stratul de monumente sunt două variante:
- **Acces privat cu login ArcGIS Online.** Aplicația cere autentificare cu contul nostru. Merge pentru demo și pentru adminul care editează.
- **Acces la resursa privată din contul ArcGIS Developers**, configurat pe API key, conform soluției recomandate pe platforma ArcGIS.

Variantă de rezervă, dacă niciuna nu merge: monumentele rămân un `GeoJSONLayer` servit chiar de aplicație. Editarea se face atunci prin Firestore, nu cu widget-ul Editor.

## Generarea datelor despre monumente

Instalați dependența scriptului cu `python -m pip install -r tools/requirements.txt`, apoi rulați:

```bash
python tools/wikidata_to_geojson.py
python tools/wikidata_disparute_to_geojson.py
```

Scriptul interoghează Wikidata și scrie `data/monumente.geojson`, apoi îl copiază identic în `public/data/monumente.geojson`. Proprietățile GeoJSON sunt `id` (identificator numeric), `nume`, `cod_lmi`, `an`, `descriere`, `poza` (URL Commons), `wikidata` (URL-ul itemului) și `commons_cat` (categoria Wikimedia Commons); geometria conține coordonatele WGS84 în ordinea longitudine, latitudine.

## Hărțile vechi în aplicație

Dalele hărților vechi sunt în `public/harti/` și se servesc odată cu aplicația, deci panoul „Hartă veche” apare direct după `npm start`.

Trebuie regenerate doar dacă schimbați punctele de control din `data/georeferentiere/` sau conturul unei hărți din script:

1. Puneți imaginile originale în `data/harti/` (numele fișierelor sunt la „Resurse GIS”).
2. Instalați dependențele: `python -m pip install -r tools/requirements.txt`
3. Generați dalele (circa 2 minute): `python tools/genereaza_dale.py`, apoi faceți commit la `public/harti/`.

Cu „Compară cu swipe” apare o linie care se trage stânga-dreapta: în stânga e harta aleasă, în dreapta harta de azi sau altă hartă veche.

Al doilea script generează `data/cladiri_disparute.geojson` și copia sa din `public/data`. Datele conțin anii de construire și demolare, descrierea, fotografia de arhivă și linkul Wikidata. Intrările cu numele generic `Casa` și fără alte informații utile sunt omise din lista monumentelor curente.

## Încărcarea monumentelor în aplicație

Aplicația încarcă `public/data/monumente.geojson` local, la `/data/monumente.geojson`, într-un `GeoJSONLayer`. Clădirile dispărute sunt încărcate separat din `/data/cladiri_disparute.geojson` și folosesc puncte de culoare diferită. Selectarea unui punct afișează detaliile specifice stratului, fotografia dacă există și linkul către Wikidata. Cheia ArcGIS este citită din environment și nu este inclusă în date sau în documentație.

## Publicare

```
npm run build
firebase deploy
```
