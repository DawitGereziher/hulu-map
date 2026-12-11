"""Export official Postman Collection JSON for Hulu Map Platform API.

Generates `HuluMap_API_Postman_Collection.json` containing all REST endpoints:
- Health & Gateway System Info
- Map Styles & Studio JSONs
- Vector, DEM Elevation & Satellite Map Tiles
- PMTiles Datasets (POIs, Buildings, Kebeles)
- Geocoding & Address Lookup (Forward Autocomplete & Reverse Geocoding)
- Turn-by-Turn Routing, Matrix & Isochrones
- Multi-Vehicle VRP & Multi-Store Pickup & Delivery (PDP) Fleet Optimization
- SaaS Tenant Admin, API Key Management & Billing Analytics
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEST_FILE = ROOT / "HuluMap_API_Postman_Collection.json"

postman_collection = {
    "info": {
        "name": "Hulu Map Platform API (Ethiopia Mapping Stack)",
        "description": "Complete Postman API Collection for Hulu Map — Local-First, SaaS-Ready Ethiopia Mapping Provider.",
        "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
    },
    "variable": [
        {"key": "baseUrl", "value": "http://localhost:8090", "type": "string"},
        {"key": "apiKey", "value": "hm_dev_local_ethiopia_2026", "type": "string"},
        {"key": "adminSecret", "value": "hulu-admin-dev-secret-change-in-prod", "type": "string"}
    ],
    "item": [
        {
            "name": "1. Health & System Info",
            "item": [
                {
                    "name": "System Health Check",
                    "request": {
                        "method": "GET",
                        "url": {"raw": "{{baseUrl}}/health", "host": ["{{baseUrl}}"], "path": ["health"]}
                    }
                }
            ]
        },
        {
            "name": "2. Map Styles & Studio",
            "item": [
                {
                    "name": "List All Map Styles",
                    "request": {
                        "method": "GET",
                        "header": [{"key": "X-API-Key", "value": "{{apiKey}}"}],
                        "url": {"raw": "{{baseUrl}}/v1/styles", "host": ["{{baseUrl}}"], "path": ["v1", "styles"]}
                    }
                },
                {
                    "name": "Get Google Maps Style JSON",
                    "request": {
                        "method": "GET",
                        "header": [{"key": "X-API-Key", "value": "{{apiKey}}"}],
                        "url": {"raw": "{{baseUrl}}/v1/styles/google-maps.json", "host": ["{{baseUrl}}"], "path": ["v1", "styles", "google-maps.json"]}
                    }
                },
                {
                    "name": "Get Google Maps Terrain Style JSON",
                    "request": {
                        "method": "GET",
                        "header": [{"key": "X-API-Key", "value": "{{apiKey}}"}],
                        "url": {"raw": "{{baseUrl}}/v1/styles/google-maps-terrain.json", "host": ["{{baseUrl}}"], "path": ["v1", "styles", "google-maps-terrain.json"]}
                    }
                },
                {
                    "name": "Get Google Maps Satellite Hybrid Style JSON",
                    "request": {
                        "method": "GET",
                        "header": [{"key": "X-API-Key", "value": "{{apiKey}}"}],
                        "url": {"raw": "{{baseUrl}}/v1/styles/google-maps-hybrid.json", "host": ["{{baseUrl}}"], "path": ["v1", "styles", "google-maps-hybrid.json"]}
                    }
                }
            ]
        },
        {
            "name": "3. Map Tiles & Datasets",
            "item": [
                {
                    "name": "Get Base Vector Map Tile (.pbf)",
                    "request": {
                        "method": "GET",
                        "header": [{"key": "X-API-Key", "value": "{{apiKey}}"}],
                        "url": {"raw": "{{baseUrl}}/v1/tiles/base/12/2488/1944.pbf", "host": ["{{baseUrl}}"], "path": ["v1", "tiles", "base", "12", "2488", "1944.pbf"]}
                    }
                },
                {
                    "name": "Get 3D Terrain DEM Elevation Tile (.png)",
                    "request": {
                        "method": "GET",
                        "header": [{"key": "X-API-Key", "value": "{{apiKey}}"}],
                        "url": {"raw": "{{baseUrl}}/v1/tiles/elevation/10/620/488.png", "host": ["{{baseUrl}}"], "path": ["v1", "tiles", "elevation", "10", "620", "488.png"]}
                    }
                },
                {
                    "name": "Get High-Res Satellite Raster Tile (.jpg)",
                    "request": {
                        "method": "GET",
                        "header": [{"key": "X-API-Key", "value": "{{apiKey}}"}],
                        "url": {"raw": "{{baseUrl}}/v1/tiles/satellite/12/2488/1944.jpg", "host": ["{{baseUrl}}"], "path": ["v1", "tiles", "satellite", "12", "2488", "1944.jpg"]}
                    }
                },
                {
                    "name": "Get HOTOSM POIs PMTiles Header",
                    "request": {
                        "method": "GET",
                        "header": [{"key": "X-API-Key", "value": "{{apiKey}}"}, {"key": "Range", "value": "bytes=0-16383"}],
                        "url": {"raw": "{{baseUrl}}/v1/tiles/pois.pmtiles", "host": ["{{baseUrl}}"], "path": ["v1", "tiles", "pois.pmtiles"]}
                    }
                }
            ]
        },
        {
            "name": "4. Geocoding & Address Lookup",
            "item": [
                {
                    "name": "Forward Geocoding & Autocomplete (Bole)",
                    "request": {
                        "method": "GET",
                        "header": [{"key": "X-API-Key", "value": "{{apiKey}}"}],
                        "url": {"raw": "{{baseUrl}}/v1/geocode?q=Bole&lat=9.0192&lon=38.7578&limit=5", "host": ["{{baseUrl}}"], "path": ["v1", "geocode"], "query": [{"key": "q", "value": "Bole"}, {"key": "lat", "value": "9.0192"}, {"key": "lon", "value": "38.7578"}]}
                    }
                },
                {
                    "name": "Reverse Geocoding (Ethiopian Kebele Address)",
                    "request": {
                        "method": "GET",
                        "header": [{"key": "X-API-Key", "value": "{{apiKey}}"}],
                        "url": {"raw": "{{baseUrl}}/v1/reverse?lat=9.0192&lon=38.7578", "host": ["{{baseUrl}}"], "path": ["v1", "reverse"], "query": [{"key": "lat", "value": "9.0192"}, {"key": "lon", "value": "38.7578"}]}
                    }
                }
            ]
        },
        {
            "name": "5. Routing & Fleet Optimization",
            "item": [
                {
                    "name": "Turn-by-Turn Route (Valhalla)",
                    "request": {
                        "method": "POST",
                        "header": [{"key": "Content-Type", "value": "application/json"}, {"key": "X-API-Key", "value": "{{apiKey}}"}],
                        "body": {
                            "mode": "raw",
                            "raw": json.dumps({
                                "locations": [{"lat": 9.0192, "lon": 38.7578}, {"lat": 9.0300, "lon": 38.7400}],
                                "costing": "auto"
                            }, indent=2)
                        },
                        "url": {"raw": "{{baseUrl}}/v1/route", "host": ["{{baseUrl}}"], "path": ["v1", "route"]}
                    }
                },
                {
                    "name": "Time & Distance Matrix",
                    "request": {
                        "method": "POST",
                        "header": [{"key": "Content-Type", "value": "application/json"}, {"key": "X-API-Key", "value": "{{apiKey}}"}],
                        "body": {
                            "mode": "raw",
                            "raw": json.dumps({
                                "sources": [{"lat": 9.0192, "lon": 38.7578}],
                                "targets": [{"lat": 9.0300, "lon": 38.7400}, {"lat": 8.9800, "lon": 38.7900}],
                                "costing": "auto"
                            }, indent=2)
                        },
                        "url": {"raw": "{{baseUrl}}/v1/matrix", "host": ["{{baseUrl}}"], "path": ["v1", "matrix"]}
                    }
                },
                {
                    "name": "Multi-Stop TSP Route Optimization",
                    "request": {
                        "method": "POST",
                        "header": [{"key": "Content-Type", "value": "application/json"}, {"key": "X-API-Key", "value": "{{apiKey}}"}],
                        "body": {
                            "mode": "raw",
                            "raw": json.dumps({
                                "vehicles": [{"id": 1, "profile": "auto", "start": [38.7578, 9.0192]}],
                                "jobs": [
                                    {"id": 1, "location": [38.7400, 9.0300], "description": "Stop 1"},
                                    {"id": 2, "location": [38.7900, 8.9800], "description": "Stop 2"}
                                ]
                            }, indent=2)
                        },
                        "url": {"raw": "{{baseUrl}}/v1/optimize", "host": ["{{baseUrl}}"], "path": ["v1", "optimize"]}
                    }
                },
                {
                    "name": "Multi-Store Pickup & Delivery (PDP)",
                    "request": {
                        "method": "POST",
                        "header": [{"key": "Content-Type", "value": "application/json"}, {"key": "X-API-Key", "value": "{{apiKey}}"}],
                        "body": {
                            "mode": "raw",
                            "raw": json.dumps({
                                "drivers": [{"id": "driver-01", "name": "Abebe", "profile": "auto", "start_location": {"lat": 9.0192, "lon": 38.7578}}],
                                "shipments": [
                                    {
                                        "id": "order-101",
                                        "pickup": {"location": {"lat": 9.0300, "lon": 38.7400, "label": "Piazza Store A"}, "service_duration_sec": 300},
                                        "delivery": {"location": {"lat": 8.9800, "lon": 38.7900, "label": "Bole Customer 1"}, "service_duration_sec": 300}
                                    }
                                ]
                            }, indent=2)
                        },
                        "url": {"raw": "{{baseUrl}}/v1/optimize/shipments", "host": ["{{baseUrl}}"], "path": ["v1", "optimize", "shipments"]}
                    }
                }
            ]
        },
        {
            "name": "6. SaaS Admin & Tenant Management",
            "item": [
                {
                    "name": "List All SaaS Plans",
                    "request": {
                        "method": "GET",
                        "header": [{"key": "X-Admin-Secret", "value": "{{adminSecret}}"}],
                        "url": {"raw": "{{baseUrl}}/v1/admin/plans", "host": ["{{baseUrl}}"], "path": ["v1", "admin", "plans"]}
                    }
                },
                {
                    "name": "List All Registered Business Tenants",
                    "request": {
                        "method": "GET",
                        "header": [{"key": "X-Admin-Secret", "value": "{{adminSecret}}"}],
                        "url": {"raw": "{{baseUrl}}/v1/admin/tenants", "host": ["{{baseUrl}}"], "path": ["v1", "admin", "tenants"]}
                    }
                },
                {
                    "name": "Create New Business Tenant & API Key",
                    "request": {
                        "method": "POST",
                        "header": [{"key": "Content-Type", "value": "application/json"}, {"key": "X-Admin-Secret", "value": "{{adminSecret}}"}],
                        "body": {
                            "mode": "raw",
                            "raw": json.dumps({"name": "New Delivery Startup Corp", "planId": "pro"}, indent=2)
                        },
                        "url": {"raw": "{{baseUrl}}/v1/admin/tenants", "host": ["{{baseUrl}}"], "path": ["v1", "admin", "tenants"]}
                    }
                },
                {
                    "name": "Get Per-Tenant Usage & Billing Analytics",
                    "request": {
                        "method": "GET",
                        "header": [{"key": "X-Admin-Secret", "value": "{{adminSecret}}"}],
                        "url": {"raw": "{{baseUrl}}/v1/admin/usage", "host": ["{{baseUrl}}"], "path": ["v1", "admin", "usage"]}
                    }
                }
            ]
        }
    ]
}

def export():
    with open(DEST_FILE, "w", encoding="utf-8") as f:
        json.dump(postman_collection, f, indent=2, ensure_ascii=False)
    print(f"Exported official Postman Collection to {DEST_FILE}")

if __name__ == "__main__":
    export()
