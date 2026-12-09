# በመረጃ · Ethiopia in Data

Static, editorial data visualizers for Ethiopia built with **Next.js (App Router, static export)**, **Tailwind CSS v4**, **Framer Motion**, and **Lucide**, backed by public datasets (World Bank Open Data, Our World in Data, Open-Meteo, UN Comtrade, and GADM 4.1).

## Visualizers

1. **East Africa Explorer** (`/apps/east-africa/`) — Compare Ethiopia with 8 East African peers across 24 World Bank indicators (`Trajectory`, `Radial`, `Then vs Now`, `Bump Rank`)
2. **Population Pyramid** (`/apps/population/`) — Ethiopia's age-sex demographic structure (`1960–2050`), median age, dependency ratio, and birth-year cohort comparison
3. **Energy & Electricity** (`/apps/energy/`) — Power generation mix (hydro, wind, solar), urban vs. rural access, and East Africa renewables share
4. **Rainfall & Temperature** (`/apps/climate/`) — 25 years (`2000–2024`) of daily climate records across 6 Ethiopian cities
5. **Birr & Inflation** (`/apps/birr/`) — Official ETB/USD (`1990–2025`), July 2024 float zoom, annual CPI inflation, and historical converter
6. **Trade Explorer** (`/apps/trade/`) — Top HS2 export commodities, leading export/import partners, and annual goods trade balance
7. **Agriculture & Crops** (`/apps/agriculture/`) — 25 years of crop harvests (maize, wheat, barley, coffee, sesame) and East African cereal yields
8. **Health & Education** (`/apps/health-education/`) — 9 small-multiple trajectories comparing Ethiopia with East African peers
9. **Regional Choropleth** (`/apps/regions/`) — Interactive SVG map across 11 ADM1 regions comparing population share, electricity, literacy, water, and urbanization
10. **Banks & Federal Budget** (`/apps/institutions/`) — Audited net profit and assets for 28 Ethiopian banks plus federal budget and public debt in ETB and USD (`2010–2019 EC`)

## Structure

- `/src/app/` — Next.js App Router pages (`/` Overview, `/apps/<slug>/` for all 10 visualizers, `/methodology/` Sources & Methodology)
- `/src/components/` — Modular React components (`BrandLogo`, `LanguageProvider`, `SiteHeader`, `SiteFooter`, `home/`, `explorer/`, `apps/`, `methodology/`)
- `/src/lib/charts/` — HiDPI Paper & Ink Canvas chart engine (`trajectory`, `radial`, `dumbbell`, `bump`)
- `/src/lib/export.ts` — Branded 4:5 (LinkedIn) & 16:9 PNG/Video/CSV export helpers
- `/public/brand/` — Extracted `በመረጃ` hand-drawn logo (`bemereja-logo.png`), `icon.png`, and `og-image.png`
- `/public/data/` — Cleaned JSON & GeoJSON datasets served statically
- `/scripts/` — Python data pipelines (`prepare_brand_assets.py`, `fetch_east_africa.py`, `fetch_population.py`, `fetch_energy.py`, `fetch_climate.py`, `fetch_birr.py`, `fetch_trade.py`, `fetch_agriculture.py`, `fetch_health_education.py`, `fetch_regions.py`, `fetch_institutions.py`)
- `/tests/` — `unittest` suite (`test_fetch_east_africa.py`, `test_all_datasets.py`) validating schemas and generated datasets

## Run locally

```bash
npm install
npm run dev
```

Build static export into `/out`:

```bash
npm run build
```

## Test & refresh data

```bash
python3 -m unittest discover -s tests -v
python3 scripts/fetch_east_africa.py --refresh
python3 scripts/fetch_population.py
python3 scripts/fetch_energy.py
python3 scripts/fetch_climate.py
python3 scripts/fetch_birr.py
python3 scripts/fetch_trade.py
python3 scripts/fetch_agriculture.py
python3 scripts/fetch_health_education.py
python3 scripts/fetch_regions.py
python3 scripts/fetch_institutions.py
```
