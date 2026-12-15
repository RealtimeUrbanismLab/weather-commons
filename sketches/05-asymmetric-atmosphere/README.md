# 05 · Asymmetric Atmosphere: Downstream Effects of Marine Cloud Brightening

Author: Ellie Madsen · Started: 2026-11-23 · Status: sketch · Stack: static HTML + JS, Python for data

In a climate model, brightening low clouds over ocean regions affects precipitation, temperature, and tipping elements far away. Which places gain or lose depends on where the clouds are brightened. The sketch is a 3D model of the modelled change in precipitation and temperature for three ocean regions: the map is a sheet above a construction grid that you can orbit, pan and zoom, as in a 3D modelling program. The 13 downstream tipping elements, from the Amazon and the Sahel to coral reefs, Arctic sea ice and the Atlantic overturning circulation, are boxes on the map: extruded up where brightening increases the tipping risk, pushed down below the sheet where it reduces it (raised boxes as white glass, pits with grey walls darkening toward the floor), flat where the change isn't significant. Their names lie on the map beside them, and again in a column beside the map, each at the height of its box, so the column ranks them by the size of the change; a dashed line joins the selected name to its box. Select one to see its numbers in the panel on the right.

## Run

Online, once published: `https://<github-username>.github.io/weather-commons/05-asymmetric-atmosphere/`

On your computer:

```bash
cd sketches/05-asymmetric-atmosphere
python -m http.server 8000
```

Then open http://localhost:8000. A view can be linked: `?exp=R3&var=TREFHT&place=Sahel_P` (regions `R1`, `R2`, `R3`, `R1R2R3`, `SSP`); `#about` and `#sources` jump to those sections.

The model is drawn with WebGL 2, with no libraries, in the manner of sketch 04. Drag to orbit, from straight above to 150° (looking up at the sheet from below), Shift-drag (or right-drag) to pan, scroll to zoom once the map has been clicked (or with Ctrl/⌘, or a pinch), double-click to return to the opening view; Perspective, Top, Front and Right are named views, top left; a compass bottom left shows north, east and up. The colour key sits beside the region and variable buttons. Selecting a tipping element slides open a narrow panel with its numbers on the model's right; the model narrows to make room but keeps its height (on phones the panel opens below it); the × closes it. A selected element is shown in a muted yellow-green, the page's accent: its walls, and the ground behind its name. Box walls are mostly opaque and hide what lies behind them, edges and clouds included. The parts of a sunken box under the map show faintly through it. Raised boxes cast soft shadows to the north-east. The arrow keys and + and − also work when the map has focus. The opening view, cloud layer, box-height scale and label sizes are constants at the top of `app.js` (`VIEW`, `CLOUD`, `EXTRUDE`, `Z_CAP`, `LABEL`, `LABEL_AT`, `LABEL_SHIFT`, `MAP_NAME`, `MAP_ALPHA`). When the region or variable changes, the map's colours fade from the old values to the new over about a second, and boxes ease to their new heights. Browsers without WebGL 2 get a note.

### Rebuild the data

The page reads two small files in `data/`. To make them again from the original model output (about 3.5 GB, downloaded into `assets/`, which git ignores):

```bash
python3 tools/fetch_data.py     # downloads from Zenodo 8384453 and checks each file's checksum
python3 tools/make_maps.py      # data/maps.json: precipitation and temperature change maps
python3 tools/make_tipping.py   # data/tipping.json: the 13 tipping-element measures
```

The scripts need Python 3 with numpy, scipy, xarray and netCDF4.

## 1. Event

Marine cloud brightening (MCB) means spraying fine sea-salt particles into low clouds over the ocean, so they hold more, smaller droplets and reflect more sunlight. It's proposed to slow warming or to protect coral reefs, and has only been tested at small scale.

The event here is a model experiment: Hirasawa et al. (2023) brightened clouds in the CESM2 climate model in three ocean regions, alone and together, from 2015 to 2064 under SSP2-4.5. They then measured the effects far away. The question for this sketch is what happens downstream, and how that depends on where the brightening is done.

| Region | Box | Where |
| --- | --- | --- |
| NE Pacific (R1) | 0–30°N, 110–150°W | west of Mexico |
| SE Pacific (R2) | 30°S–0, 70–110°W | off Peru and northern Chile |
| SE Atlantic (R3) | 30°S–0, 25°W–15°E | off Angola and Namibia |

In each box, every low cloud over the ocean has its droplet number set to 600 per cm³ (from the authors' model code, `SourceMods.zip`).

## 2. Simulate

The page doesn't run a model. It shows what the authors' model calculated, summarised the same way as in their notebook.

- **Inputs:** monthly total precipitation, rain and snow (`PRECT`) and 2 m air temperature (`TREFHT`) from 3 runs of each MCB experiment. The comparison is the SSP2-4.5 ensemble mean (CESM2 Large Ensemble) and its decade-mean spread across 16 runs, plus the historical ensemble mean (1995–2014) and its spread across 50 runs. There are also yearly tipping-element measures for every run, made by the authors.
- **Period:** 2034–2043, the decade the authors chose. In their notebook it is the decade in which MCB in all three regions holds global temperature near its 1995–2014 level. Checked with this sketch's own maps (`tools/make_maps.py` prints global means):

  | 2034–2043 | Temperature | Precipitation |
  | --- | --- | --- |
  | Warming alone (vs 1995–2014) | +1.08 °C | +0.058 mm/day |
  | All three regions (vs no MCB) | −1.08 °C | −0.099 mm/day |
  | SE Pacific | −0.74 °C | −0.062 mm/day |
  | NE Pacific | −0.19 °C | −0.019 mm/day |
  | SE Atlantic | −0.02 °C | −0.022 mm/day |

  Brightening all three regions cancels the decade's warming but cuts global precipitation by more than warming adds.
- **Rule:** MCB effect = mean of 3 MCB runs minus mean without MCB. Warming alone = mean without MCB (2034–2043) minus the historical mean (1995–2014).
- **Uncertainty:** a two-sample t-test with pooled standard deviation, as in the notebook. The map shows cells with p ≥ 0.05 in lighter colours; the panel reports "no significant change" for indicators with p ≥ 0.05.
- **Resolution:** the model's own grid, 192 × 288 cells (about 0.94° × 1.25°), annual means. No interpolation. Missing years at the start of some coral series are left out.
- **Units:** precipitation in mm/day; temperature in °C; sea-ice and permafrost area in million km²; mixed-layer depth in cm (as in the paper); AMOC in sverdrups (Sv, million m³ of water per second).
- **Tipping-element indicators** are listed in `tools/make_tipping.py`, each with its box, its definition from the authors' code, and the sign of change the authors treat as increased tipping risk.
- **Box height** is computed in the page: the change divided by σ, the standard deviation of the 16 SSP2-4.5 runs' decade means (internal variability), on a square-root scale (4.5° of height per √σ, where the map is 360° wide), capped at 30σ. Changes run from about 0 to 28σ. Boxes with p ≥ 0.05 lie flat. Each box is drawn 0.3° inside its region, so neighbours that share an edge (Greenland with the subpolar gyre and with North American permafrost) don't draw walls in the same place. Warming alone uses the same σ. The grid lies just below the deepest pit in any experiment, and a straight post at the map's right-most corner is marked in σ on the same scale and perspective, from the deepest pit to the tallest box (marks that would crowd are left out). Lines from its ends open out to a column on the right, on the same range, with every element's name at its box's height (names too close to fit are spread apart, with a line to their true height). The post stays beside the map at any zoom, however short it gets; from straight above it has no length. Hovering or selecting a name draws a dashed line from it to the top of its box (or the floor of its pit). On screens narrower than 900 px the same ranking is a plain list.

## 3. Situate

Not on the page yet. Candidate places are listed in NOTES.md.

## 4. Narrate

Below the map, the About section is an essay in two columns. The left column places MCB within the history of atmospheric modification (Operation Popeye, ENMOD), introduces the paper, and argues that the intervention's effects are asymmetric: the site of brightening and the sites of consequence are far apart, and a global mean that is restored conceals regional redistributions. It borrows its stance from the Weather Commons brief (TBA21–Academy 2026: the atmosphere as "a shared but unevenly governed space"; who benefits, who is exposed to risk, who gives consent), and closes by widening from one cloud to atmospheric modification at large: an intervention in a shared atmosphere is a decision made for those downstream, who should have a say in it. The right column holds definitions joined to their terms by lines. Sources follow: the data, the references as numbered footnotes marked in the text, then the notes on method and limitations in a closed section, in two columns when opened.

## Sources and limits

- **Model output, modelled.** Hirasawa, H., Hingmire, D., Singh, H., Rasch, P. J. and Mitra, P. (2023). "Effect of regional marine cloud brightening interventions on climate tipping elements." *Geophysical Research Letters* 50, e2023GL104314. https://doi.org/10.1029/2023GL104314. Data and code: Zenodo record 8384453, https://zenodo.org/records/8384453, published 2023-05-01, licence CC BY 4.0, downloaded 2026-11-23. CESM2 (CAM6) at f09_g17 resolution. Runs without MCB are from the CESM2 Large Ensemble (smbb members), included in the record.
- **What was changed:** the files were averaged over 2034–2043 (and 1995–2014), differenced, tested and rounded to hundredths for the maps (`tools/make_maps.py`). Tipping measures were decade-averaged and converted to the units above (`tools/make_tipping.py`). Where the record holds several versions of one measure, the newest by file date is used, following the authors' notebook. Nothing else was changed.
- **Coastlines, cartographic:** the model's land fraction (> 0.5), from `cam_gridinfo.nc` in the same record.
- **Colours:** the paper's figure scales, RdBu (temperature) and BrBG (precipitation), from ColorBrewer.
- **Derived:** box heights (change ÷ σ), computed in the page from the runs in `data/tipping.json`.
- **Interpretive:** the wording of each tipping element's result sentence, the About essay, and the cloud drawn over brightened regions: a 3D cloud deck generated from noise and drifting west, with its shadow on the map, between 6° and 11° above it, inside a white frame at the cloud base with the region's name on end along its west side, at the same height (illustration, not model output).
- **Context, cited in the essay:** Latham (1990, *Nature*) for the MCB proposal; Twomey (1977, *J. Atmos. Sci.*); Fleming (2010, *Fixing the Sky*) for Operation Popeye; the ENMOD convention (UN, 1976); IPCC AR6 WG1 SPM (2021) for SSP2-4.5 warming; Southern Cross University (Great Barrier Reef trials since 2020) and the City of Alameda's statement (2024) for field tests; TBA21–Academy, "UNI: Weather Commons" (2026), https://tba21.org/uni-wc. DOIs checked against Crossref on 2026-12-11.

What this sketch can't show:

- It shows one model. Other models may respond differently. Jones, Haywood and Boucher (2009, JGR) also found that South Atlantic brightening dried the Amazon, in the Met Office model.
- Setting droplet numbers is an idealisation. Real spraying might brighten clouds less, or even darken them (Feingold et al. 2024, *Science Advances*, to read).
- Three runs per experiment only partly separate the effect from natural variability.
- Fixed boxes held for 50 years don't resemble any real plan, with its seasons, stops and starts.
- "Increased risk" is the sign of change the authors associate with tipping risk for each indicator. It doesn't mean a threshold is crossed, and it doesn't quantify impacts on people or ecosystems.
- Nothing here shows harm to any person or place.
