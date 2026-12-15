# Notes

Working notes for sketch 41. Read this first. Date each entry, and move items to Done when they ship.

## Next

- Phone layout of the story: the text boxes cover most of the map; check and adjust.
- Check the smoke rule's guesses (rise, stirring, washout in `SMOKE`) against the article and other sources on silver iodide generators.
- Check with the AMS whether the article excerpts can be published on the public site.
- Lab member: put the original GeoTIFFs (1961 article map, 1956 IGAC map) on Box with `node scripts/assets.mjs add 41 <path> --about "..."`.

## Decisions

- 2026-12-15: the page is a scrolling story from Camilo's script (v002): the map fixed on screen, scenes scrolling over it, camera moves timed (not tied to the scroll position), the camera locked except in 3.10 and 5.0. The wheel scrolls the page except in 5.0. Rainy season dates as in the key (21 April to 15 December).
- 2026-12-14: smoke made lighter and faster at Camilo's request: 180× speed, 5 particles a second, rise 3 m/s then 1 m/s, ceiling 9,500 m, no extra wind with height, less stirring. Matches the article's "ascent of the smoke to cloud level was almost certain"; leaves out its strong east winds at 3,000–5,000 ft.
- 2026-12-14: smoke as a simple particle rule (interpretive), sped up 60 times, not a dispersion model. Ground heights for the particles are remembered on a ~500 m grid to keep it fast.
- 2026-12-14: second light added in the terrain's material (CesiumJS has one light). 1957 generators keep the 40 places of 1956 and add 10.
- 2026-12-14: work only in 3D. Generators: the article's number (40 in 1956), places random and even inside the banana zone, because the real places are not known.
- 2026-11-16: Simulate v2 in 3D with CesiumJS and Re:Earth Terrain (no key), not OpenTopography SRTM + three.js (needs a key and processing).
- 2026-11-16: ERA5 every 6 hours for all of 1956, 0.25° squares, no smoothing. Rain = 6-hour total, gust = 6-hour max.
- 2026-11-16: ERA5 from Open-Meteo (cuts out just this area). Google's public ERA5 copy would mean about 50 GB of whole-globe downloads.
- 2026-11-16: map inverted (paper black, lines white) over a dark grey basemap; scientific colour scales.
- 2026-11-16: basemap from OpenStreetMap (no key), not CARTO.
- 2026-12-13: Simulate v2 uses the 1956 IGAC map, not the 1961 article map; the 2D map keeps the 1961 map. Tiles (zooms 8–13, 16 greys, 12.7 MB in git) instead of one image, because one image tops out around 4,096 px in 3D. Relief from a low fixed light (cheap), not cast shadows or ambient occlusion (heavy).

## Questions

- Is the two-light shading right? Main light `RELIEF`, second light `FILL` (strength 0.3) in `index.html`.
- Smoke: wind at 10 m only, scaled with height by a rule of thumb. Wind at 100 m and the mixing layer height are on Open-Meteo; winds higher up and CAPE only on the Copernicus Climate Data Store.
- Which datasets make up Mapterhorn over Colombia, and at what resolution? (mapterhorn.com was blocked from the session.)
- AMS permission for the article excerpts and the 1961 map is still pending. The pull request to the shared site says so, and leaves it to the facilitators.
- The question on the page is a draft written by Claude from the title. Camilo to rewrite it in their own words.

## Done

- 2026-11-09: started from the template.
- 2026-11-09: first page: title, author, draft question, Sources and limits.
- 2026-11-16: replaced the synthetic wind with an interactive map: 1961 study zone map, ERA5 layer menu, 1956 time slider, uncertainty note. 
- 2026-11-16: ERA5 1956 downloaded from Open-Meteo: 7 layers, every 6 hours, no missing values. No CAPE for ERA5 on Open-Meteo.
- 2026-11-16: basemap switched from CARTO (now asks for an API key) to OpenStreetMap tiles, darkened with a CSS filter.
- 2026-11-16: Simulate v2: 3D globe with the 1961 map on the terrain and ERA5 as a sky at 5,000 m.
- 2026-11-16: five screenshots of the 1961 article at the top of the page, for discussion in the next session.
- 2026-12-12: banana zone polygon (traced by Camilo) on the 3D view: thin red outline, very faint red fill, on the terrain.
- 2026-12-13: Simulate v2 basemap is now the 1956 IGAC map of Magdalena (original black and white, tiled); relief shading from a low north-west light.
- 2026-12-14: 3D only: removed the 2D map (Leaflet, the inverted 1961 map). ERA5 data note in the 3D menu, without the ensemble spread. Camera can rise to 400 km and go about 0.7° beyond the grid. Sky shows only cloud cover, at 10,000 m, in the mako scale. Ground grid in dark blue with wind direction, wind speed, gust and rain in each cell's corners. ERA5 downloaded again with wind direction at 10 m; temperature, water vapour and pressure dropped. 40 smoke generators as red crosses, random in the banana zone, with a Reshuffle button.
- 2026-12-14: crosses 300 m and bolder; 40 generators in 1956, 50 in 1957 (ERA5 extended to 1957). 3D view full width, timeline with Play at the bottom, key folds on small screens. One label per square in the middle, dashed green grid, clearer names (mean wind, peak gust). Second light from the north-east, main light lowered, maps 85 % opaque. The inverted 1961 article map is back as a layer, off at the start.
- 2026-12-14: fixed dragging and orbiting in the 3D view (the moved CesiumJS credit strip covered it). Clear sky (0 % cloud) is left empty.
- 2026-12-14: removed the labels in the squares; values show in the key when pointing at a square (ground or sky). Grid lighter green. Smoke plumes: particles from each generator driven by the ERA5 wind, gust and rain of their square, lifted by slopes; restart on reshuffle, keep going when the time changes.
- 2026-12-14: smoke reaches about 5–8 km (cloud level), runs 3× faster, more particles, less sideways drift.
- 2026-12-14: smoke tuned with Camilo: burner rise 2.4 m/s, steady rise 0.6 m/s (tops about 4–6 km), more stirring again so plumes mix.
- 2026-12-14: cloud squares more see-through (35 %); the view starts about 5 km up, south-west of the banana zone, looking north-east.
- 2026-12-15: the 1961 article map shown as printed (not inverted). Red line on the timeline for the rainy season, April to December. Click a square to select it: pulsing green outline on the ground and in the sky, readings kept in the key in green. Scale bar at the bottom right. The key scrolls when it is taller than the view.
- 2026-12-15: rainy season line set to the article's dates: 21 April to 15 December (“from late April into the first half of December”).
- 2026-12-15: in the key, only the folding part scrolls, with its title pinned; the ERA5 readings below always show.
- 2026-12-15: rebuilt the page as a scrolling story (“Seeds against the wind”), following Camilo's script: title scene, scenes 2.1–4.4 with the decree and five article excerpts, the 3D map fixed behind them, scene dots on the left, a Story / Simulation / Sources menu, camera locked in the story. Removed the screenshots at the top and the Simulate, Situate and Narrate text; the old screenshots in `img/` were replaced by the six images of the script.
- 2026-12-15: scene 4.3 links to the website Camilo gave: https://sembrandolluvia.com/#prediccion (also in Sources and limits).
- 2026-12-15: decree cited as published in the Diario Oficial, 7 May 1956, p. 448 (scanner unknown). 2.2: decree larger and next to the text, which stays on screen. 3.7: camera moved about 4 km to the right. 3.8: text held near the top.
- 2026-12-15: IGAC map: Creative Commons licence, confirmed by Camilo. Ready for a pull request to the shared site, with the AMS permission noted as pending.
- 2026-12-15: script v004: links in 2.3 (the article) and 4.2 (Medellín, Buenaventura), new wording in 4.2, 4.3 on the left, new 4.4, new 4.5 ending with the last question centred and larger. Sources and limits on the left with a Further research possibilities column on the right. IGAC map: CC BY 4.0, with the Colombia en Mapas link.
- 2026-12-15: full citations (titles, authors) of the Medellín and Buenaventura articles in Sources and limits and the README, from Camilo.
