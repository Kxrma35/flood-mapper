# Data sources and licences

FloodSafe's **code** is under the MIT Licence (see [LICENSE](LICENSE)). The MIT Licence covers only the code. The **data** files in this repository come from third parties or are derived from their data, and stay under the licences below. Some of those licences are share-alike: anyone reusing those files must keep the same licence and credit the sources.

| File | Contains | Source | Licence |
|---|---|---|---|
| `frontend/public/flood-zones.geojson`, `backend/data/flood-areas.json` | Flood area names, points and outlines | [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, with evidence from the reports below | **ODbL 1.0**: © OpenStreetMap contributors. These files are derived databases and are shared under the ODbL. |
| `frontend/public/flood-hazard.png`, modelled depth figures in the files above | Modelled flood depth | SPACE4ALL (University of Twente), FASTFLOOD hazard for Nairobi, [Zenodo 18659986](https://zenodo.org/records/18659986) | **CC BY 4.0**. Resampled and coloured by FloodSafe. |
| `backend/data/flood-records.json`, section `satellite_2024` | Flooded area per zone on 1 May 2024 | UNITAR-UNOSAT, [Flood impact analysis in Nairobi](https://data.humdata.org/dataset/70148c8d-4d8a-4e70-8c03-c9bb8370cfb7) (preliminary, not field-validated) | **CC BY-SA**. Derived figures, shared under the same licence. |
| `backend/data/flood-records.json`, records with `"source": "desinventar"` | Recorded flood events | [DesInventar Sendai, Kenya disaster loss database](https://www.desinventar.net/DesInventar/profiletab.jsp?countrycode=ken) | Owned by the contributing Kenyan institutions; published openly with a request for citation. |
| `ml/flood_reports.json`, records with `"source": "reports"` | Summaries of news and agency flood reports | The linked articles | Summaries in FloodSafe's own words, with a link to each original. The articles themselves belong to their publishers and are not copied here. |
| `ml/zone_history.csv.gz`, `nairobi_raw.csv` | Hourly weather history | [Open-Meteo](https://open-meteo.com/) Historical Weather API | **CC BY 4.0**: Weather data by Open-Meteo.com. |
| Live weather in the app | Forecasts and recent hours | [Open-Meteo](https://open-meteo.com/) Forecast API | **CC BY 4.0**. Free API for non-commercial use only. |
| Map tiles | Basemap | OpenStreetMap, or [CARTO](https://carto.com/attributions) when `VITE_CARTO_KEY` is set | OSM tiles: ODbL data, [tile usage policy](https://operations.osmfoundation.org/policies/tiles/). CARTO basemaps: free for non-commercial use with a key. |
| Routes and place search | Live results, not stored | [openrouteservice](https://openrouteservice.org/) by HeiGIT, from OpenStreetMap data | ORS [terms of service](https://openrouteservice.org/terms-of-service/); results contain © OpenStreetMap contributors data. |
| `backend/data/flood-rule.json`, `ml/model.joblib`, charts (`*.png` in the root) | Rain thresholds, trained model, analysis charts | FloodSafe | MIT, like the code. The model was trained on Open-Meteo data (CC BY 4.0). |

## Attribution text

Where FloodSafe's data is shown or reused, credit it as:

> Flood areas © OpenStreetMap contributors (ODbL). Flood depth: SPACE4ALL, University of Twente (CC BY 4.0). Satellite flood extent: UNITAR-UNOSAT (CC BY-SA). Flood records: DesInventar Sendai (Kenya). Weather data by Open-Meteo.com (CC BY 4.0).

The app shows these credits on the map, in the hazard layer toggle, in each zone's evidence and history panels, and in the map legend.
