# Hulu Map — Local-First, SaaS-Ready Ethiopia Map Provider

A self-hosted mapping, geocoding, routing, and multi-stop fleet optimization provider tailored for **Ethiopia**. Designed to run 100% locally for your current web & mobile apps, with a built-in Node.js (Fastify) API Gateway ready for multi-tenant SaaS subscriptions.

## Architecture

| Service | Container | Port | Purpose |
|---|---|---|---|
| **API Gateway** | `hulu-map-gateway` | `8090` | Unified `/v1/*` API, dynamic style URL rewriting, API key auth, rate limiting, usage metering, & Map Studio UI (`/viewer/`) |
| **Tile Server** | `ethiopia-tile-server` | `8080` | `tileserver-gl` serving `ethiopia-shortbread-1.0.mbtiles` (zoom `0–14`) |
| **Asset Server** | `ethiopia-map-assets` | `8081` | `nginx:alpine` serving fonts (incl. Ethiopic), sprites, styles, & HOTOSM POIs `.pmtiles` with CORS + HTTP Range support |
| **Routing** | `ethiopia-valhalla` | `8002` | Turn-by-turn routing, distance/duration matrix, & isochrones from `ethiopia-latest.osm.pbf` |
| **Optimizer** | `ethiopia-vroom` | `3001` | Multi-stop TSP & multi-vehicle VRP fleet optimization backed by Valhalla |
| **Geocoder** | `ethiopia-photon` | `2322` | Fast forward geocoding, autocomplete, & reverse geocoding for Ethiopia |

## Quick Start

```powershell
# 1. Start the full stack
docker compose up -d --build

# 2. Open the local Map & Routing Studio
# http://localhost:8090/viewer/
```

> **Note on first boot:** `ethiopia-valhalla` builds the Ethiopia routing graph from `data/raw/ethiopia-latest.osm.pbf` (~1–2 minutes) and `ethiopia-photon` downloads/extracts the Ethiopia search index once into a persistent Docker volume.

## Unified `/v1/*` API Endpoints

- **Styles & Map Studio**
  - `GET /v1/styles` — List all 34 localized Ethiopia styles (`google-maps`, `google-maps-terrain`, `google-maps-hybrid`, `colorful`, `natural`, etc.)
  - `GET /v1/styles/:styleId.json` — Style JSON dynamically rewritten to the request's host/protocol
- **Tiles & Assets**
  - `GET /v1/tiles/base/{z}/{x}/{y}.pbf` — Uncompressed Shortbread vector map tiles
  - `GET /v1/tiles/elevation/{z}/{x}/{y}.png` — Copernicus 30m raster DEM elevation terrain tiles
  - `GET /v1/tiles/satellite/{z}/{x}/{y}.jpg` — High-resolution satellite raster imagery tiles
  - `GET /v1/tiles/pois.pmtiles` — HOTOSM Ethiopia POIs (HTTP Range Requests)
  - `GET /v1/tiles/buildings.pmtiles` — High-precision Ethiopia building footprints (HTTP Range Requests)
  - `GET /v1/tiles/kebeles.pmtiles` — Official UN-OCHA Ethiopia Kebele & Woreda boundaries (HTTP Range Requests)
  - `GET /v1/assets/fonts/{fontstack}/{range}.pbf` — Noto Sans + Ethiopic glyph fonts
  - `GET /v1/assets/sprites/:name` — Map sprites (`@1x` / `@2x`)
- **Geolocation & Search**
  - `GET /v1/geocode?q=Bole&lat=9.01&lon=38.75` — Forward geocoding & autocomplete (Amharic & English)
  - `GET /v1/reverse?lat=9.0192&lon=38.7578` — Reverse geocoding returning official Ethiopian address hierarchy (`Region → Zone → Woreda → Kebele → Street`)
- **Routing & Multi-Route Optimization**
  - `POST /v1/route` — Turn-by-turn route + decoded GeoJSON
  - `POST /v1/matrix` — Time/distance matrix (`sources_to_targets`)
  - `POST /v1/isochrone` — Reachability polygons
  - `POST /v1/optimize` — Multi-stop TSP & multi-vehicle VRP optimization (`vehicles`, `jobs`) + decoded GeoJSON
  - `POST /v1/optimize/shipments` — Industry standard Multi-Store Pickup & Delivery (PDP) fleet optimization (`drivers`, `shipments` with `pickup` & `delivery` locations) + decoded GeoJSON & step-by-step driver itineraries

## Switching to SaaS Subscription Mode

1. Set `AUTH_MODE=strict` and a strong `ADMIN_SECRET` in `.env`.
2. Create a tenant and API key:
   ```bash
   curl -X POST http://localhost:8090/v1/admin/tenants \
     -H "Content-Type: application/json" \
     -H "X-Admin-Secret: your-secret" \
     -d '{"name": "Customer App", "planId": "pro"}'
   ```
3. Clients pass the key via `X-API-Key: hm_live_...` header or `?key=hm_live_...`.
4. Query `/v1/admin/usage` to aggregate per-tenant usage for billing.
