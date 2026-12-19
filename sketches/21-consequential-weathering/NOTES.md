# Notes

Working notes for sketch 21. Read this first. Date each entry, and move items to Done when they ship.

## Next

- A · I: maybe add DWD radar rain (RADOLAN/RADKLIM) for the same days, and NASA Worldview daily MODIS for regional clouds.
- A · II: tune the cloud simulation with Anna-Lena (rise, wind, density, framing). Maybe set the wind from an observed day, e.g. one of the 17 Sentinel-2 days. Replace the Google ground texture with an openly licensed orthophoto if a ground image is wanted.
- A · IV: the model again, with particles.
- A · III: social media posts and headlines, each with source and date.
- A · IV: read and quote the two DWD Thema des Tages pages (2018/2/5 and 2/6) and add the research on ultrafine particles. Maybe meteorological maps beneath the model.
- A · V: Altmark gas field map and geology, with a Blender model on top.
- A · VI: reflections text and a satellite time-lapse.
- B · I–III: cloud model, silver iodide and potassium iodide particle models, texts on materials and mining.
- Sources and limits: fill in as each page gets its content.

- Radar and the 'weather machine' effect (DWD Thema des Tages 2018/2/6, Niederaußem): scan RADKLIM 5-minute radar for 2015–2016 (the Sentinel-2 period) for showery days with showers starting or growing at Schwarze Pumpe, check each with station wind and weather; then a radar time-lapse (observed) for A · IV, maybe under the 3D model.

- Radar next: a 'birthplace map' of new showers (where rain cells first appear) over all cold-season shower days, Schwarze Pumpe against its surroundings; better filter days with the radar itself (scattered small cells, not fronts). Needs more radar months (about 400 MB each).
- MODIS (NASA GIBS/Worldview): collect clear days with the plume streak visible, as a wider companion to the Sentinel-2 close-ups.

## Decisions

- 2026-11-07: topic is extractive landscapes and how they already interfere with the atmosphere across vertical scales.
- 2026-11-14: the sketch becomes a visual essay, ‘consequential weathering / earthly atmospheres’, in two parts: A, extraction modifying the weather (Schwarze Pumpe); B, extracting for weather modification (cloud seeding materials). One page at a time with arrows, text left, visual centre, contents right, light with a dark switch. The earlier cloud simulation over Partwitzer See is set aside, kept privately by Anna-Lena and not linked from the site.
- 2026-11-14: research only from sources Anna-Lena provides.

## Questions

- BBC News article (news.bbc.co.uk/1/hi/world/europe/4642837.stm): could not be read automatically; Anna-Lena to send its headline and date for the Sources page.

- Mimikama page (wolkenkraftwerk-schwarze-pumpe): its bot check blocked reading and capturing it. Anna-Lena to send a screenshot and the headline/date, for a screen grab and summary. Rights to show the dpa and MIT screen grabs: to check.

- A · I end: the cloud now takes the visitor to page A · III for the radar map. Should the radar map open inside A · I instead (over the map), and A · II / A · III then leave the page list?

- A · I point-and-click: should A · II and A · III (and their archives) stay as pages, or fold into A · I? Which place opens which archive item next (Anna-Lena gives them one by one)? A sharper, clear-day picture for Welzow-Süd (Sentinel-2 at 10 m, as for the time-lapse)? Should progress be remembered between visits?

- A · I model: placed and scaled by eye (about 1.75 m per Blender unit, towers about 140 m). Check against real heights and the site plan if exactness matters. The A · II animation in the pop-up still has the Google ground (rights to check).

- A · I map: should the mines show their extent in 2015–2016 rather than today (OSM)? Can the old WebP time-lapse (`images/schwarze-pumpe-s2/schwarze-pumpe-clouds.webp`, 5.5 MB, no longer shown) be deleted?

- 2026-11-23: rights to show the screen grab of the Weather Channel article and the JAXA Earth-graphy page (A · III archive); DWD terms for reusing its Thema des Tages pages.


- 2026-11-16: the A · II animation shows the Google satellite image as its ground: check whether it may be published, or re-render with an openly licensed ground image.

- 2026-11-16: the 1959 atlas map (Volk und Wissen) on A · I: is it still under copyright, and may a scan be shown on a public site? Same for the two Instagram screenshots on A · II (photos by private people: ask, blur, or quote only the words?).

- 2026-11-15: the 'smoke images' picture in the Blender model: where is it from, and may it be published? (Left out of the web copy for now.)

- 2026-11-07: how does the question connect to the TBA21 Weather Commons white paper? The paper is not in the repository; add it or its key passages to check.
- 2026-11-14: social media posts by private people: blur or leave out names and faces, or ask permission?
- 2026-11-14: should the folder be renamed to match the new title? Renaming changes the web address, so for now it stays `21-consequential-weathering`.

## Done

- 2026-11-07: started from the template; first page with the question.
- 2026-11-08: side-view cloud simulation over Partwitzer See, 1991 pit and 2025 lake (published 2026-11-08, now set aside).
- 2026-11-14: visual essay draft: start page with two tarot-like cards and a faint moving web, nine placeholder pages in parts A and B, sources and limits page, contents, arrows, keyboard and swipe, dark mode switch. Not committed yet.
- 2026-11-15: layout flipped: inverted header and footer, contents on the left (only on essay pages), text boxes on the right, start text two sizes smaller, faint wind instead of the web behind the cards, numbered page buttons in the footer after sketch 04. Not committed yet.
- 2026-11-15: dark switch removed; header and footer white with medium grey text, content black with white text; start page text box on the left. Not committed yet.
- 2026-11-15: 17 Sentinel-2 close-ups of Schwarze Pumpe, July 2015 to December 2016, with the plume or its shadow visible, in `images/schwarze-pumpe-s2/` (script `scripts/fetch_schwarze_pumpe_s2.py`; all 21 candidates and an overview sheet in `assets/schwarze-pumpe-s2/`). Not committed yet.
- 2026-11-15: start page cards replaced with Anna-Lena's card images (`images/tarot-cards/schwarze-pumpe.png` for A, `silver.png` for B), with a thin white edge so they show on the black page. Not committed yet.
- 2026-11-15: A · I shows Anna-Lena's time-lapse of the 17 Sentinel-2 frames, which can be tilted and turned by dragging or with the arrow keys (no zoom), with the Copernicus credit. Her GIF (10.6 MB, over the limit) became an animated WebP (5.5 MB); the original is in `assets/schwarze-pumpe-s2/`. Not committed yet.
- 2026-11-15: parts A and B each became one continuous scroll; text boxes on the left of their visuals, the one being read lit; arrows and page numbers removed from the footer (now a Start link and the section name); links at the end of each part. The start page is unchanged. Not committed yet.
- 2026-11-15: A · II shows Anna-Lena's Blender model with clouds simulated live from both cooling towers (three.js, `cloud-sim.js`), wind direction from her Blender scene, turn and tilt, no zoom. Web copy of the model without the Google ground texture and the smoke picture (`scripts/make_web_model.py`); original in `3D models/`, ignored by git. Not committed yet.
- 2026-11-15: back to one page at a time with arrows and page numbers; text boxes on the left with an archive box for small images under each (filled from `media/media.json`, after sketch 04); image or model on the right. Not committed yet.
- 2026-11-15: text boxes and archive boxes moved to the right of each page, visuals on the left (start page unchanged). Not committed yet.
- 2026-11-16: A · II archive: the Wikimedia Commons video of Schwarze Pumpe from the Wolkenberg viewpoint (Ubahnverleih, 2014, CC BY 3.0), with caption and credit; the archive box can now play videos. The two images in `images/Media Images/` are waiting. Not committed yet.
- 2026-11-16: text in the text boxes about 4 pt smaller (12 px). A · II archive: the video plus two Instagram screenshots, flicked with the arrows; A · I archive: the 1959 GDR economy map with Anna-Lena's watershed overlay. Archive images open large on click. Not committed yet.
- 2026-11-16: archive videos start by themselves, muted and looping, when their page shows (not with reduced motion). Not committed yet.
- 2026-11-16: first radar test (`scripts/radklim.py`; data in `assets/`, not in git; preview pictures in `assets/research/`). DWD RADKLIM 5-min radar for Dec 2017 and Feb 2018: the reader reproduces the article's shower starting at Niederaußem on 2 Feb 2018, 15:15 UTC. At Schwarze Pumpe: 2 Feb 2018 dry (the showers stayed in the west); 8 Dec 2017 a train of showers from the WSW (station wind 240–270°, 4–8 m/s; Cottbus 'Eiskörner: stark' at 12 UTC), one shower roughly doubling as it crossed the plant 10:15–10:25 UTC, which is consistent with the article but not proof. NASA Worldview/GIBS MODIS Terra, 2 Feb 2018 morning: a ~10 km white streak from the plant to the NE, matching the SW wind (Cottbus, Hoyerswerda 220–230°), likely the plume cloud seen from space.
- 2026-11-16: stations and radar compared (`scripts/shower_days.py`, `scripts/radar_compare.py`; results and pictures in `assets/research/`). The automatic stations nearby rarely report 'Schauer' and no cloud types, so showery hours were found from seven rain gauges within 33 km (rain at 1–3 gauges, with a 10-minute burst): 76 days in 2015–2016, 12 of them Oct–Apr with W wind ≥ 3 m/s. Gauges: Spremberg-Graustein (9 km downwind in W wind) is not wetter than the others in shower hours. Radar, wind-relative over the 12 days: downwind strip 7.3 % of 5-min pictures with rain, beside 7.3 / 9.0 %, upwind 6.0 %: no clear signal. 3 days looked wetter downwind (30 Mar 2015, 3 Apr 2015, 2 Feb 2016), but the radar shows large rain systems passing through, not showers starting at the plant. So far, no case of the Niederaußem effect at Schwarze Pumpe; the clearest sign of the plant in the data is the MODIS plume streak of 2 Feb 2018.
- 2026-11-16: A · III 'Weather Machines' shows a radar time-lapse (`radar-player.js`, data `images/radar/`): 8 Dec 2017 and 9 Jan 2015, rain every 5 minutes beside 'minutes of rain so far', with the plant's minutes against the typical value around it. Persistence check over 13 rainy days: the plant's total rain minutes are above the surroundings' median on 8 of 13 days (about chance); on 9 Jan 2015 its longest unbroken rain (14:25–16:10 UTC) beat 90 % of the area, though in a broad rain band. Not committed yet.
- 2026-11-16: radar 'rain now' panel in colour, light to heavy: green, yellow, blue (6 mm/h and more), with a colour key; 'minutes of rain so far' stays grey. Not committed yet.
- 2026-11-16: radar 'minutes of rain so far' in the same green-yellow-blue colours with its own key; white specks stream from the plant with the station wind (synthetic, labelled), on both panels. Not committed yet.
- 2026-11-16: wind particles drawn as small pink crosses instead of dots (colour pink chosen by Anna-Lena). Not committed yet.
- 2026-11-16: A · II shows Anna-Lena's Blender animation instead of the live 3D model (MP4 converted to WebM, 3.5 MB; ffmpeg via imageio-ffmpeg in the sketch's .venv; MP4 moved to `assets/media/`). Plays muted in a loop, click to pause. three.js no longer loaded; `cloud-sim.js` and the .glb kept. Not committed yet.
- 2026-11-16: A · II animation: autoplay set on the video itself, poster image, plays even with reduced motion (Anna-Lena's wish; click pauses), play button appears if a browser refuses. Tested: local server, reduced motion, file opened directly. Not committed yet.
- 2026-11-16: radar of both time-lapse days exported as GeoTIFFs for GIS (200 x 200 km, every 5 min, RADOLAN grid and EPSG:25833), rain-minutes maps, places.geojson, QGIS styles in the website colours (`scripts/export_radar_gis.py` -> `assets/gis/`, not in git).
- 2026-11-23: wind for 9 Jan 2015 exported for GIS: DWD 10-minute wind at Cottbus, Hoyerswerda, Doberlug-Kirchhain and Görlitz as points, direction lines and CSV, with a QGIS arrow style (`scripts/export_wind_gis.py` -> `assets/gis/wind-20150109/`, not in git).
- 2026-11-23: A · III shows the radar map of 9 Jan 2015 after Anna-Lena's QGIS project: her view and colours, Sentinel-2 true/false colour switch, white cross, faint 10 km grid; wind from four DWD stations interpolated, as streaks (after sketch 04) and a white indicator bottom left; black particles from the plant on that wind. 8 Dec 2017 left out for now. Not committed yet.
- 2026-11-23: A · III map: label 'Schwarze Pumpe' removed; a legend over the map, top left, after sketch 04 (small type, 7 px swatches, raised numbers pointing to the numbered sources under the map). Not committed yet.
- 2026-11-23: A · III map: about three times more, smaller particles; zoom (wheel, pinch, − +), drag to move, tilt slider, reset; speed ¼× ½× 1×; drawn on one canvas (the image and radar prepared off screen). Legends now open from a Legend button at the right of the footer, on pages that have one (`.page-legend`); the map is larger and its credit is one line. Not committed yet.
- 2026-11-23: contents moved off the page into a pop-up from a Page Navigation button, bottom right of the footer (all pages), so visuals have more room. A · III: legend permanent at the bottom of the right column; false colour default; wind streaks fainter with longer tails; zoom and tilt by mouse only (scroll, drag, right-drag or Shift-drag; two fingers on a phone) with one Reset. Not committed yet.
- 2026-11-23: A · III: timeline after sketch 04 (inverted): Run, 15-minute ticks, hour labels, the time large on the right; Anna-Lena's four phases as thick marks with numbers, the current phase's text below, and ← → under Run to jump between them. Map fills the left area; speed, image and Reset in a column beside the legend; credit line under the map removed (sources are in the legend). Not committed yet.
- 2026-11-23: A · III: legend moved onto the map, top left (sources and help folded under 'Sources and how to use'); speed, image and Reset view on the map, lower left, above the wind indicator. The map fills the whole left area and opens zoomed in on Anna-Lena's frame (`START` in radar-map.js); zooming out shows the whole map; Reset view returns to the first view. Not committed yet.
- 2026-11-23: A · III: white dashed boxes where the rain meets the wind and particles, from Anna-Lena's marks at 13:40, 13:45, 13:50, 16:45 and 17:45 (`FOCUS` in radar-map.js), in the legend as interpretive. Not committed yet.
- 2026-11-23: A · III: ¼× is the default speed; particles smaller; dashed boxes now computed for every frame from 13:40 where radar rain lies in the particles' path (derived), replacing the five hand-placed ones. Not committed yet.
- 2026-11-23: A · III dashed boxes: each 5-minute frame its own box, changing with the radar, no smoothing or blending. Not committed yet.
- 2026-11-23: A · III: about three times more, smaller particles (they stand for UFP); archive holds screen grabs of the Weather Channel article (2019) and the two DWD Thema des Tages pages (2018), each with a short summary, the image linking to the article. Not committed yet.
- 2026-11-23: A · III archive: JAXA Earth-graphy article on the July 2021 floods in Germany and Belgium added (screen grab, summary, links to the article). Not committed yet.
- 2026-11-23: Sources and limits page filled with all sources used so far, page by page, each labelled observed, derived, cartographic, quoted, synthetic or interpretive, with links and licences. Not committed yet.
- 2026-11-23: published on the fork's public GitHub Pages (PR #3, merged); the 2026-08-15 Sentinel-2 image in images/ left out (unused, not in the sources).
- 2026-12-14: Part B (extracting for weather modification: Constructing a cloud, Silver iodide, Potassium iodide) and its card removed from the essay; the card image moved to `assets/tarot-cards/` (not online, kept). Header and footer hide on computers with a mouse and slide in near the top or bottom edge. Not committed yet.
- 2026-12-14: testing the content background colour rgb(105, 110, 111) (after rgb(127, 152, 155)) (--bg in essay.css; muted text lightened to #e4ecec; see-through boxes follow). To go back to black: --bg #000, --muted #aaa, --bg-see rgba(0,0,0,.72). Not committed yet.
- 2026-12-14: testing a background gradient from #7f989b (top) to rgb(105, 110, 111) (bottom) with a faint grain, after a Japanese-colours gradient reference; text boxes see-through. Not committed yet.
- 2026-12-14: start page as a centred title page (title, author, the question smaller, 'Click on the card to enter', the card), after the start page of 'There Are No Gardens On The Internet'; footer arrows, page numbers and page name hidden (Page Navigation and keyboard remain). Not committed yet.
- 2026-12-14: start card larger (as large as fits), credit line under it removed (card and wind are credited on the Sources and limits page), footer about half as tall. Not committed yet.
- 2026-12-14: top bar: '← Start' button on the left (back to the start screen); 'Realtime Weather · Part of Weather Commons' moved to the right, next to Sketches, Guide, Catalog. Not committed yet.
- 2026-12-14: a pink band (rgb 173, 72, 129) in the background gradient, after a Japanese-colours gradient with a red band: not there at first, fades in after 3 s and widens over 60 s to its full width (`band-grow` in essay.css). Not committed yet.
- 2026-12-14: the pink is now a faint, permanent middle colour of the gradient (rgb 130, 113, 130: about a quarter of rgb 173, 72, 129), no growing band. Not committed yet.
- 2026-12-14: A · I is now a map of the region (OpenStreetMap linework, 150 × 150 km: borders, Spree, larger lakes and flooded pits, the four mines, Cottbus, Spremberg, Hoyerswerda) with the 17 plain Sentinel-2 frames in place, one after the other, the date shown beside the map and the plant as a white cross; zoom, drag, tilt, Reset view, timeline by date (`region-map.js`, `scripts/make_region_map.py`, `images/region-map/map.json`). The tiltable WebP time-lapse is no longer shown. Not committed yet.
- 2026-12-15: A · I map changed after Anna-Lena's review: first view closer (Welzow-Süd to Nochten); her time-lapse GIF (dates and red box) plays on the map instead of the plain frames, the white cross dropped; timeline and date display removed; Sorbian names under the German ones (towns and mines); the text box lies over the map's top-left in the pink of the gradient; the legend is a pink 'Legend' box, bottom left, that opens when clicked. Not committed yet.
- 2026-12-15: small headings ('A · I · Extraction modifying the weather' etc.) removed from all text boxes; text boxes and the A · I legend in rgb(173, 72, 129); A · I time-lapse slowed to 2 s a frame; the A · I map turns and tilts fully like sketch 04 (perspective camera: drag turns and tilts, Shift- or right-drag moves, wheel or pinch zooms, Reset view flies back; labels stay upright, north arrow turns). Not committed yet.
- 2026-12-15: A · I text box back above the archive; Sorbian names for the mines are now place names only; zoomed in close, the Blender model of the plant stands on the map (`region-model.js`, three.js), and clicking it opens a pop-up in place of the text box with the A · I text and the A · II animation, closed with × or Esc. Not committed yet.
- 2026-12-15: the model's pop-up now shows the A · II text (A cloud factory?) beside the animation, large and centred over the map (over most of the map, as Anna-Lena marked). Text boxes, panels and buttons have rounded corners. Not committed yet.
- 2026-12-15: pop-up enlarged over most of the map, × without outline, smaller credit; text boxes, archive, legends and pop-ups without white outlines (only buttons keep one); the pop-up video no longer gets started by essay.js on page entry (data-manual). Not committed yet.
- 2026-12-15: A · I became a point-and-click page (`discover.js`): the archive items of A · I–III and the 3D model are glowing things on the map that open pop-ups; progress bar (white, fills rgb(79, 172, 196)) with HINT! after 30 s; the side archive removed from A · I. Not committed yet.
- 2026-12-15: A · I things on the map reworked: no visible thumbnails any more; Welzow-Süd is filled with the 29 Sept 2026 Sentinel-2 picture cut to its outline, glows white on hover and opens the GDR atlas map (1959) in a small archive pop-up above the mine; the model glows on hover and opens the cloud factory pop-up. More things to come from Anna-Lena. Not committed yet.
- 2026-12-15: A · I Archive button (below the text box, like the 'Inventory' button in There Are No Gardens On The Internet): opens a box with everything found so far (← → between items), closes with a click outside or Esc; the button flashes when something new is added. Not committed yet.
- 2026-12-15: A · I: the red box in the time-lapse glows when pointed at and opens the Wolkenberg video (2014); a cloud cut out of the 16 Sept 2016 frame drifts across the site once a minute (twice its size, with a shadow), glows when pointed at and opens the two Instagram posts. Archive items can now be videos or pairs. Not committed yet.
- 2026-12-15: A · I text box rewritten (Anna-Lena's text); a grey rain cloud (28 July 2016, toned grey) drifts by every 80 s and opens the Weather Channel article; every 70 s it rains over one of eight lakes, which then shows as a satellite 'puddle' and opens DWD Thema des Tages Teil 1; the red box is not clickable once the 3D model shows; pictures are drawn in smaller pieces when zoomed in close (fixes a blank map at close zoom). Not committed yet.
- 2026-12-15: A · I: a swarm of silver iodide crystals (Anna-Lena's model, cut out of card B) floats across the screen every 95 s, glows when pointed at and opens DWD Thema des Tages Teil 2. Not committed yet.
- 2026-12-15: A · I: particles half the size; the end: with everything found, the Weather Machines text appears top left of the map and a large Sentinel-2 cloud (2 Sept 2015) hovers with a pink glow; clicking it opens the radar map (A · III). Not committed yet.
- 2026-12-15: A · III: side archive replaced by the Archive button (everything found on A · I); JAXA article removed from media.json and the sources (its screen grab file deleted; in git history); 'Credit to come' left out under the Instagram posts; radar map turns and tilts (drag), moves (right/Shift-drag); text box now 'The geology of weather' (to write), the Weather Machines text moved to A · I's end text box; the end cloud bounces slowly around the map. Not committed yet.
- 2026-12-15: A · I: the grey rain cloud now opens DWD Teil 2, the particles open the Weather Channel article (swapped); 52 particles instead of 26. Not committed yet.
- 2026-12-15: A · I: lakes stay about five minutes after their rain; several can show at once, each glows on its own when pointed at. Not committed yet.
- 2026-12-15: Nochten filled with the 16 Oct 2026 false-colour Sentinel-2 picture (raw TIFF moved from images/ to assets/gis/); Narrative Map fills the page width; Page Navigation restyled (pink, no numbers or part heading; Beginning, Narrative Map, A cloud factory? → model pop-up, Geology of Weather Modification, Sources and limits); A · II and 'Reflections on myths and truths' pages removed; '← Beginning' header button, hidden on the beginning page; the found 3D model stays on the map with particles from its towers. Not committed yet.
- 2026-12-15: Sources page regrouped under the new page names: Beginning; Narrative Map (the map / what opens when you click / what moves across the map); Geology of Weather Modification; Still to add; The essay. Not committed yet.
- 2026-12-15: 'Geology and weather modification' (Page Navigation and its text box heading); Page Navigation grey (the gradient's grey); 'A cloud factory?' pop-up larger, text on top, animation below, the Schwarze Pumpe text box hidden while it is open; on the radar map the phase description is larger, bold and under its part of the timeline. Not committed yet.
- 2026-12-15: radar map: the 3D model of the plant stands in place of the white cross, upright at any turn and tilt; 'A cloud factory?' video set to start like the former A · II video (to confirm in Anna-Lena's browser); missing poster frame made. Not committed yet.
- 2026-12-15: A · I end reworked: Weather Machines text replaces the Schwarze Pumpe text; many small clouds around it; a grey, larger cloud glows pink on hover with the label 'Am I geological?' and opens Geology and weather modification; leaving the page clears the end, the 100% bar brings it back. Not committed yet.
- 2026-12-15: the found 3D model grows when zooming out only up to about 20 times its true size (Anna-Lena's screenshot), then shrinks with the map. Not committed yet.
- 2026-12-15: lakes: first rain's lake opens DWD Teil 1, second's (then alternating) the dpa and Mimikama fact-checks; Nochten opens the MIT fact sheet on the oxyfuel CCS pilot. Not committed yet.
- 2026-12-15: Sources: Sentinel-2 / Copernicus pictures no longer described as Anna-Lena's (she does not own the data); the end's clouds described as they are now. Not committed yet.
- 2026-12-15: Sources: 'Credits and permission: to add' removed from the Instagram line (the rights question stays open here in NOTES); 'Website developed with Claude Code.' added in small type to the Sources text box. Not committed yet.
- 2026-12-15: Sources: 'Still to add' section removed; 'Interpretive, a working draft' removed from 'The essay'. Not committed yet.
- 2026-12-15: start page text updated ('interfering with the weather at large scales'). Not committed yet.
- 2026-12-15: Narrative Map text box: Anna-Lena's updated Schwarze Pumpe text. Not committed yet.
- 2026-12-15: Sources text box: 'What this project cannot show' written (Anna-Lena's text). Not committed yet.
- 2026-12-15: text boxes grow to fit their text (no height cap, no scrolling), also the end's Weather Machines box and the cloud factory pop-up text. Not committed yet.
- 2026-12-15: Narrative Map: the four DWD wind stations (Cottbus, Hoyerswerda, Doberlug-Kirchhain, Görlitz) marked; pointing at one shows 'Weather Station'. Not committed yet.
- 2026-12-15: 'A cloud factory?' pop-up: Anna-Lena's updated text (draft note removed). Not committed yet.
- 2026-12-15: silver iodide particles larger (9–16 px) with a larger click area. Not committed yet.
- 2026-12-15: Narrative Map text box: Anna-Lena's updated text (with the site's history). Sources: Volksstimme/dpa 2013, LMBV 2018 brochure, BBC News (title/date to add: the page could not be read automatically); the MIT fact sheet was already listed.
- 2026-12-15: Weather Machines text (end of the Narrative Map) updated, with its sources on the Sources page (DWD parts 1–2 and industrial snow; Junkermann et al. 2011, 2022; KIT 2012, 2018; KIT poster Bangert et al.). Links for these were not given: add if wanted.
- 2026-12-15: Weather Machines sources linked. The industrial snow page is wetterdienst.de (private), not the DWD: labelled so. The two DOAJ links were matched to the 2011 and 2022 papers by the order given (DOAJ refused automated reading): to confirm.
- 2026-12-15: Geology and weather modification text box: Anna-Lena's text (draft note removed). Published (PR #5).
- 2026-12-19: top bar: Guide, Catalog and Sketches removed; 'Realtime Weather' links to the shared site (realtimeurbanismlab.github.io/weather-commons/). Published (PR #6).
