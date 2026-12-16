# 41 · Cloud seeding in Colombia

Author: Camilo · Started: 2026-11-09 · Status: sketch · Stack: static HTML + JS, CesiumJS

On the page: **Seeds against the wind. An incomplete history of weather modification in Colombia.** A scrolling story over a 3D map of the 1956–57 campaign against windstorms near Santa Marta, with ERA5 weather for 1956 and 1957 laid over it. It asks: who decides when and where clouds are seeded in Colombia, and who lives with the rain that falls, or doesn't fall, as a result?

## Run

Online, once published: `https://camilogarcia-xyz.github.io/weather-commons/41-cloud-seeding-in-colombia/`

On your computer:

```bash
cd sketches/41-cloud-seeding-in-colombia
python -m http.server 8000
```

Then open http://localhost:8000.

To rebuild the data (Python 3; `make_tiles.py` and `prepare_map.py` need Pillow):

```bash
python3 tools/make_tiles.py path/to/Magdalena1956_croppedV002.tif
python3 tools/prepare_map.py path/to/bams-1520-0477-42_4_265-2_modified.tif
python3 tools/fetch_era5.py
```

## 1. Event

In 1956 and 1957, W. E. Howell Associates ran a cloud-seeding campaign against windstorms in the banana plantations near Santa Marta, on the Caribbean coast of Colombia (López and Howell, 1961). They burned silver iodide in 40 smoke generators on the ground in 1956 and 50 in 1957, on the afternoons that looked dangerous in the rainy season, within an area of less than 1,000 km² (section 6 of the article). This sketch starts from that article.

## 2. Simulate

Since 2026-12-15 the page is a scrolling story, following Camilo's script (`WeatherCommonsCamiloScript_v004.pdf`, not in git). The 3D view (CesiumJS, loaded from the jsDelivr CDN when the page opens) stays fixed on screen, with a margin all round, while the scenes scroll over it. A 2D Leaflet map came first; it was removed on 2026-12-14 to work only in 3D.

How the story works (all in `index.html`):

- scenes 1.0 to 5.0 are `<section data-scene>` blocks. `STORY` in the script gives each one its settings: the black cover over the map (`veil`), which layers are on, which parts of the menu and key show, the timeline and the rainy season line, whether squares can be read and clicked, the camera moves, and whether you can move the camera. A scene keeps the settings of the one before unless it changes them;
- camera views are in `VIEW`; moves run over a set time when a scene starts, and the next scene stops them. 3.8 and 3.9 turn anticlockwise;
- the camera is locked, and the mouse wheel scrolls the page, except in 3.10 (drag to orbit; the wheel still scrolls) and 5.0 (everything, the wheel zooms);
- scene dots on the far left jump to any scene; the menu at the top jumps to the story (1.0), the simulation (5.0) or Sources and limits;
- text sits in see-through black boxes; each image has a short citation with its page in the article.

The 3D view has:

- terrain from Re:Earth Terrain (no key needed), true scale;
- the 1956 IGAC map of Magdalena laid straight down onto the terrain in its own black and white, 85 % opaque so it darkens a little over the basemap, cut into web map tiles (`data/tiles-magdalena-1956/`, zooms 8–13, 12.7 MB) so only the pieces in view load;
- the 1961 article's study zone map, shown in scene 3.1 and a switch in the menu after that, as printed (paper white, lines black), 85 % opaque (`data/map-1961-geo.png`, made by `tools/prepare_map.py`);
- relief shading from two fixed lights: a main one from the north-west, about 35° high (`RELIEF` in `index.html`), and a softer one from the north-east, about 25° high (`FILL`). CesiumJS lights terrain with one light only, so the second is added in the terrain's material, which darkens slopes facing away from it. No cast shadows, so it costs almost nothing to draw;
- OpenStreetMap tiles, grey and darkened, beyond the edges of the 1956 map;
- the banana zone (`data/banana-zone.geojson`, traced by Camilo over the 1961 article map) as a thin red outline with a very faint red fill, laid on the terrain;
- a dashed light green ground grid, one square per ERA5 cell (0.25°). Pointing at a square, on the ground or in the sky, shows its values in the key: cloud cover, where the wind comes from, mean wind speed, peak gust in the last 6 hours and rain in the last 6 hours. Clicking a square selects it: a pulsing green outline marks it on the ground and at 10,000 m, and its readings stay in the key, in green, following the timeline; clicking it again, or outside the grid, lets it go;
- smoke plumes (interpretive): red particles leave each generator all the time and follow the ERA5 values of the square they are in at the time shown (see Sources and limits). Changing the time changes their behaviour without restarting them; reshuffling restarts them at the new places. They can be switched off, and pause when the view is off screen;
- total cloud cover as see-through 0.25° squares at 10,000 m, coloured with a scientific scale from dark blue (low) to pale teal (100 %), with clear sky (0 %) left empty, 35 % opaque so the colours stay dark against the black sky, which can be switched off;
- smoke generators as bold red crosses on the ground, 300 m across: 40 while the timeline is in 1956 and 50 in 1957, placed at random inside the banana zone at an even density (1957 keeps the 40 places and adds 10), with a button to reshuffle them. The ones shown are kept in `generators` in `index.html` for a smoke simulation later;
- a timeline along the bottom through 1956 and 1957, every 6 hours (2,924 times), with month marks, back and forward buttons and Play, which moves forward one step per second. A red line under the slider marks the rainy season, 21 April to 15 December of each year, a reading of the article's “from late April into the first half of December”;
- a scale bar at the bottom right, measured across the middle of the view (in a tilted view, nearer ground looks bigger and farther ground smaller);
- in the simulation (5.0), when you jump straight to it, the view starts about 5 km up, south-west of the banana zone, looking north-east across it to the Sierra Nevada, under the cloud layer; you can rise to 400 km, enough to see the whole study zone from above, and move about 0.7° beyond the ERA5 grid, never below the ground.

OpenTopography's SRTM 30 m was the first plan for the terrain; it needs an account key and processing. Re:Earth Terrain was simpler and needs neither.

## 3. Situate

The story places the campaign: the banana zone between the Ciénaga Grande de Santa Marta and the Sierra Nevada de Santa Marta, home to the Kogui, Arhuaco, Wiwa and Kankuamo peoples; the 1956 decree under Rojas Pinilla's military government that taxed banana exports to pay for it; and Howell's later work in Medellín and Buenaventura.

## 4. Narrate

The page is the narration: Camilo's text, scene by scene. It ends with questions: about the Santa Marta campaign itself (who imposed and ran the levy, who ended it, what growers, workers, indigenous peoples and scientists made of it, what records survive), then about weather modification in Colombia's future, closing on “What would a landscape populated by mass weather modification technologies look like in Colombia?”. Under the story, beside Sources and limits, a column lists further research possibilities: the aerial photographs behind the 1956 IGAC map, W. E. Howell Associates' archives, weather records in Colombian archives, and field research near the banana zone.

## Sources and limits

- **Article** (archival): Manuel E. López and Wallace E. Howell, "The Campaign Against Windstorms in the Banana Plantations Near Santa Marta, Colombia, 1956–57", *Bulletin of the American Meteorological Society* 42, no. 4 (April 1961): 265–274, https://journals.ametsoc.org/view/journals/bams/42/4/1520-0477-42_4_265.xml. © American Meteorological Society. The story shows five excerpts of it, each with its page: title and abstract (p. 265), Fig. 4 (p. 269), section 6 and the “250 generator-hours” passage (p. 273), Fig. 5 (p. 274), in `img/` as webp. Its study zone map, georeferenced by Camilo (EPSG:3857, 164.9 m pixels, 75.04–72.81°W, 9.94–11.55°N), was used to trace the banana zone, and is the first map in the story (scene 3.1), as printed (`data/map-1961-geo.png`, made by `tools/prepare_map.py`, re-mapped to even steps of latitude). The GeoTIFF is not in git. **Permission to publish the excerpts and the map: to check with the AMS.**
- **Decree** (archival): Decreto número 0937 de 1956 (20 April 1956), “que establece una cuota para la defensa de la industria bananera”, signed by General Gustavo Rojas Pinilla and Lucio Pabón Núñez. Published in the *Diario Oficial* (Colombia), Monday 7 May 1956, p. 448; the image is cut from a scan of that page (who scanned it is not known), supplied by Camilo, `img/decree-0937-1956.webp`. The quotation in the story is Camilo's translation.
- **Later operations** (scene 4.2): Medellín, 1962–64: M. E. López and W. E. Howell, “Cloud Seeding at Medellin, Columbia, During the 1962–64 Dry Seasons”, *Journal of Applied Meteorology* 4, no. 1 (1965), from p. 54, https://journals.ametsoc.org/view/journals/apme/4/1/1520-0450_1965_004_0054_csamcd_2_0_co_2.xml. Buenaventura, from 1963: Manuel E. López, “Cloud seeding trials in the rainy belt of western Colombia”, *Water Resources Research* 2, no. 4 (1966), from p. 811, https://doi.org/10.1029/WR002i004p00811.
- **Website cited in scene 4.3**: https://sembrandolluvia.com/#prediccion, a 2026 website on cloud seeding in Colombia that cites Howell's studies (link given by Camilo; not read or checked from this sketch).
- **Magdalena map** (cartographic, archival): Instituto Geográfico Agustín Codazzi (IGAC), *Mapa preliminar del departamento del Magdalena*, 1956. Cropped and georeferenced by Camilo in Web Mercator (EPSG:3857), December 2026: 8,960 × 8,420 px, 25 m pixels, corners 74.94–72.93°W, 9.60–11.46°N, black and white. `tools/make_tiles.py` cuts it into 256-px web map tiles, zooms 8–13, with 16 grey levels (zoom 13 is slightly enlarged from 25 m to 19 m pixels). Original colours kept, drawn 85 % opaque. The GeoTIFF (5.6 MB) is not in git. Licence: CC BY 4.0, as stated by IGAC on Colombia en Mapas: https://www.colombiaenmapas.gov.co/?e=-74.3346063645165,10.210447505699175,-74.1888658554835,10.28435138597512,4686&b=igacsatelitaltopo&u=47&t=28&plancha=2188
- **ERA5** (reanalysed): ERA5 hourly reanalysis, ECMWF / Copernicus Climate Change Service, licence CC BY 4.0. Served by the Open-Meteo historical weather API (`models=era5`, `elevation=nan` so no terrain correction, nearest grid point). 0.25° grid, 9.0–12.5°N, 76.0–72.0°W, 1956 and 1957, every 6 hours. Five layers: precipitation (6-hour total), wind gust at 10 m (6-hour maximum), and wind speed at 10 m, wind direction at 10 m (where it blows from, degrees from north) and total cloud cover (the value at that time). Downloaded 2026-12-14 (1956 first downloaded 2026-11-16; the 1956 values came out identical) with `tools/fetch_era5.py`; details in `data/era5-1956-57.json`. Stored as 16-bit numbers (0.01 precision; direction in whole degrees). Temperature, water vapour and sea-level pressure, used before, were dropped when the page moved to these five.
- **Smoke plumes** (interpretive, a drawing rule, not a dispersion model): each generator releases 5 particles a second on screen, each living about 30 s, sped up 180 times (one second is three simulated minutes, so a particle lasts about 90 minutes). Every frame a particle takes the ERA5 values of its square at the time shown: it drifts with the 10 m wind, the same at every height; it is stirred at random (0.32 m/s, plus 0.27 m/s per m/s that the 6-hour peak gust exceeds the mean wind, kept for about a minute and a half, so neighbouring plumes mix); it ages faster in rain (× 1 + 0.6 × mm per hour). It rises at 2.4 m/s from the burner's heat, fading over about 10 simulated minutes, then at a steady 0.6 m/s for the upslope air, sea breeze and afternoon convection the article describes, never goes below the ground (slopes lift it) and stops at 9,500 m, under the cloud layer. That takes it to about 4–6 km, near where the seeding aimed at clouds colder than −5 °C (roughly 5–6 km here); the article says ascent of the smoke to cloud level was "almost certain". All these numbers are guesses, in `SMOKE` in `index.html`. ERA5 has no wind at the scale of a plume, no sea breeze or valley winds; the article's strong east winds at 3,000–5,000 ft are left out; and nothing is known about how much each generator burned or when.
- **Smoke generators** (interpretive): the numbers, 40 in 1956 and 50 in 1957, and the kind, string-burning silver iodide smoke generators on the ground, are from López and Howell (1961, section 6). Where they stood and when they ran are not known. The page places them at random, evenly spread over the banana zone (about 643 km²); every reshuffle is a different guess.
- **Banana zone** (interpretive): traced by Camilo in QGIS over the georeferenced 1961 article map, December 2026. Two areas; it follows the hatched zone of that map, not plantation records. `data/banana-zone.geojson`, WGS 84 longitude/latitude (CRS84), rounded to 6 decimals.
- **Terrain** (observed, recent decades, not 1956): Re:Earth Terrain, https://terrain.reearth.land/ (code MIT), tileset `mapterhorn-egm08`: the Mapterhorn global elevation model, a blend of public elevation datasets (CC BY 4.0), with EGM2008 geoid heights (NGA). Which datasets and resolution apply here: to check. Loaded live, more detail as you zoom in; from far away peaks are averaged (the Sierra shows about 5,340 m, the real summit about 5,700 m). A young free service with no guarantee it stays up.
- **Basemap**: © OpenStreetMap contributors (ODbL), standard tiles from tile.openstreetmap.org, no key needed, grey and darkened.
- **CesiumJS** 1.146.0 (Apache-2.0), from the jsDelivr CDN. Cloud layer at 10,000 m above the WGS 84 ellipsoid (within about 10 m of sea level here).

ERA5 data: a reanalysis is a weather model run again over the past, nudged towards the observations that survive. 1956 is in ERA5's early years: no weather satellites, and few stations or weather balloons in northern Colombia, so most values here are simulated by the model, not measured. ERA5 rain and gusts are the model's own estimates, and ERA5 tends to give too much rain over steep tropical mountains: some squares in the Sierra and the Andes reach over 8,000 mm for 1956. The page says this in short, under "ERA5 data" in the 3D view's menu.

What this sketch cannot show: where or when clouds were seeded, or whether seeding changed anything. Each ERA5 square is wider than the banana zone, so storms, valleys and the Sierra's slopes are averaged inside it, and the wind of a square is not the wind at any one generator.
