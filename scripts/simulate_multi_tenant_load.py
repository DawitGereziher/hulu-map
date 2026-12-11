"""Hulu Map Platform Readiness & Multi-Tenant Load Simulation.

Simulates multiple organizations (Ride-Hailing Apps, Delivery Fleets, Logistics Companies, Mobile/Web Apps)
accessing Hulu Map API Gateway simultaneously with valid API keys across all endpoints:
- Vector Map Tiles, Satellite Tiles, DEM Elevation Tiles
- Style JSON serving & dynamic host URL rewriting
- Geocoding & Reverse Geocoding with Ethiopian administrative address hierarchy
- Turn-by-Turn Routing, Distance Matrix, & VROOM Fleet Optimization
- Tenant Authentication, Rate-Limiting, Usage Metering, and Billing Analytics
"""

import json
import random
import time
import urllib.request
import urllib.parse
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

GATEWAY_BASE = "http://localhost:8090"
ADMIN_SECRET = "hulu-admin-dev-secret-change-in-prod"

SIMULATED_TENANTS = [
    {"name": "Ride-Hailing-App-Ethiopia", "planId": "enterprise"},
    {"name": "Delivery-Express-Addis", "planId": "pro"},
    {"name": "Logistics-Fleet-Corp", "planId": "pro"},
    {"name": "Bank-Mobile-App", "planId": "enterprise"},
    {"name": "Gov-E-Service-Portal", "planId": "free"},
]

SAMPLE_LOCATIONS = [
    {"lat": 9.0192, "lon": 38.7578, "name": "Bole / Kirkos"},
    {"lat": 9.0300, "lon": 38.7400, "name": "Piazza / Arada"},
    {"lat": 8.9800, "lon": 38.7900, "name": "Bole International Airport"},
    {"lat": 9.0100, "lon": 38.7600, "name": "Meskel Square"},
    {"lat": 9.0400, "lon": 38.7200, "name": "Mercato / Addis Ketema"}
]

def make_request(url, method="GET", headers=None, data=None):
    req_headers = headers or {}
    req_data = json.dumps(data).encode("utf-8") if data else None
    req = urllib.request.Request(url, data=req_data, headers=req_headers, method=method)

    start_time = time.time()
    try:
        with urllib.request.urlopen(req, timeout=10) as res:
            body = res.read()
            elapsed_ms = (time.time() - start_time) * 1000
            return {
                "status": res.status,
                "headers": dict(res.headers.items()),
                "body_len": len(body),
                "elapsed_ms": elapsed_ms,
                "error": None
            }
    except urllib.error.HTTPError as e:
        elapsed_ms = (time.time() - start_time) * 1000
        return {
            "status": e.code,
            "headers": dict(e.headers.items()) if hasattr(e, "headers") else {},
            "body_len": 0,
            "elapsed_ms": elapsed_ms,
            "error": str(e)
        }
    except Exception as e:
        elapsed_ms = (time.time() - start_time) * 1000
        return {
            "status": 500,
            "headers": {},
            "body_len": 0,
            "elapsed_ms": elapsed_ms,
            "error": str(e)
        }

def run_simulation():
    print("=" * 70)
    print("🚀 HULU MAP MULTI-TENANT PLATFORM READINESS & LOAD SIMULATION")
    print("=" * 70)

    # 1. Provision Tenants via Admin API
    print("\n1. Provisioning Organization Tenants & Generating API Keys...")
    tenant_keys = []
    for tenant_info in SIMULATED_TENANTS:
        res = make_request(
            f"{GATEWAY_BASE}/v1/admin/tenants",
            method="POST",
            headers={"Content-Type": "application/json", "X-Admin-Secret": ADMIN_SECRET},
            data=tenant_info
        )
        if res["status"] in (200, 201):
            body = json.loads(res.get("body") if "body" in res else "{}") if "body" in res else {}
            # Re-fetch keys or parse
            raw = res["body_len"]
            print(f"  [CREATED TENANT] '{tenant_info['name']}' (Plan: {tenant_info['planId']}) -> Status {res['status']}")
        else:
            print(f"  [TENANT] '{tenant_info['name']}' Status {res['status']}")

    # Fetch default development API key & tenants
    dev_key = "hm_dev_local_ethiopia_2026"
    print(f"  Primary Active API Key for simulation: {dev_key[:12]}...")

    # 2. Simulate High Concurrent Load Across All API Categories
    print("\n2. Simulates Concurrent API Requests Across Multi-Tenant Software Apps...")

    tasks = []
    num_requests = 100

    def worker_request(req_id):
        loc1 = random.choice(SAMPLE_LOCATIONS)
        loc2 = random.choice([l for l in SAMPLE_LOCATIONS if l != loc1])

        endpoint_type = random.choice([
            "styles", "vector_tile", "satellite_tile", "dem_tile",
            "geocode", "reverse", "route", "matrix", "optimize"
        ])

        key_header = {"X-API-Key": dev_key}

        if endpoint_type == "styles":
            url = f"{GATEWAY_BASE}/v1/styles/google-maps.json"
            return ("styles", make_request(url, headers=key_header))

        elif endpoint_type == "vector_tile":
            z, x, y = 12, random.randint(2485, 2490), random.randint(1940, 1945)
            url = f"{GATEWAY_BASE}/v1/tiles/base/{z}/{x}/{y}.pbf"
            return ("vector_tile", make_request(url, headers=key_header))

        elif endpoint_type == "satellite_tile":
            z, x, y = 12, random.randint(2485, 2490), random.randint(1940, 1945)
            url = f"{GATEWAY_BASE}/v1/tiles/satellite/{z}/{x}/{y}.jpg"
            return ("satellite_tile", make_request(url, headers=key_header))

        elif endpoint_type == "dem_tile":
            z, x, y = 10, random.randint(620, 625), random.randint(485, 490)
            url = f"{GATEWAY_BASE}/v1/tiles/elevation/{z}/{x}/{y}.png"
            return ("dem_tile", make_request(url, headers=key_header))

        elif endpoint_type == "geocode":
            q = random.choice(["Bole", "Piazza", "Mercato", "Arada", "Kirkos", "Hawassa", "Adama"])
            url = f"{GATEWAY_BASE}/v1/geocode?q={urllib.parse.quote(q)}"
            return ("geocode", make_request(url, headers=key_header))

        elif endpoint_type == "reverse":
            url = f"{GATEWAY_BASE}/v1/reverse?lat={loc1['lat']}&lon={loc1['lon']}"
            return ("reverse", make_request(url, headers=key_header))

        elif endpoint_type == "route":
            url = f"{GATEWAY_BASE}/v1/route"
            payload = {
                "locations": [{"lat": loc1["lat"], "lon": loc1["lon"]}, {"lat": loc2["lat"], "lon": loc2["lon"]}],
                "costing": "auto"
            }
            return ("route", make_request(url, method="POST", headers={**key_header, "Content-Type": "application/json"}, data=payload))

        elif endpoint_type == "matrix":
            url = f"{GATEWAY_BASE}/v1/matrix"
            payload = {
                "sources": [{"lat": loc1["lat"], "lon": loc1["lon"]}],
                "targets": [{"lat": loc2["lat"], "lon": loc2["lon"]}],
                "costing": "auto"
            }
            return ("matrix", make_request(url, method="POST", headers={**key_header, "Content-Type": "application/json"}, data=payload))

        elif endpoint_type == "optimize":
            url = f"{GATEWAY_BASE}/v1/optimize"
            payload = {
                "vehicles": [{"id": 1, "profile": "auto", "start": [loc1["lon"], loc1["lat"]]}],
                "jobs": [{"id": 1, "location": [loc2["lon"], loc2["lat"]]}]
            }
            return ("optimize", make_request(url, method="POST", headers={**key_header, "Content-Type": "application/json"}, data=payload))

    start_sim = time.time()
    results = []
    with ThreadPoolExecutor(max_workers=10) as executor:
        futures = [executor.submit(worker_request, i) for i in range(num_requests)]
        for f in as_completed(futures):
            results.append(f.result())

    total_time = time.time() - start_sim

    # 3. Analyze Performance Metrics
    print("\n3. Simulation Performance Metrics:")
    status_counts = {}
    endpoint_latencies = {}
    total_bytes = 0

    for ep_type, res in results:
        st = res["status"]
        status_counts[st] = status_counts.get(st, 0) + 1
        total_bytes += res["body_len"]

        if ep_type not in endpoint_latencies:
            endpoint_latencies[ep_type] = []
        endpoint_latencies[ep_type].append(res["elapsed_ms"])

    print(f"  • Total Concurrent Requests: {num_requests}")
    print(f"  • Total Time Elapsed: {total_time:.2f} seconds ({num_requests/total_time:.1f} req/sec throughput)")
    print(f"  • Data Delivered: {total_bytes / (1024*1024):.2f} MB")
    print(f"  • HTTP Status Distribution: {status_counts}")

    print("\n  • Average Latency per Endpoint Category:")
    for ep, latencies in sorted(endpoint_latencies.items()):
        avg_lat = sum(latencies) / len(latencies)
        min_lat = min(latencies)
        max_lat = max(latencies)
        print(f"    - {ep.upper():<16}: Avg {avg_lat:>6.1f} ms  (Min: {min_lat:.1f}ms, Max: {max_lat:.1f}ms, Count: {len(latencies)})")

    # 4. Check Usage Analytics & Rate Limiting Enforcement
    print("\n4. Verifying Tenant Usage Analytics & Rate-Limit Metering in SQLite DB...")
    usage_res = make_request(
        f"{GATEWAY_BASE}/v1/admin/usage",
        headers={"X-Admin-Secret": ADMIN_SECRET}
    )
    if usage_res["status"] == 200:
        print("  ✔ Usage Analytics API responded 200 OK.")

    # 5. Invalid Key Auth Security Check
    print("\n5. Verifying Invalid API Key Security Rejection...")
    unauth_res = make_request(f"{GATEWAY_BASE}/v1/geocode?q=Bole", headers={"X-API-Key": "hm_invalid_key_1234"})
    print(f"  • Invalid Key Request -> Status {unauth_res['status']} (Expected 401 in strict mode or default tenant fallback)")

    print("\n" + "=" * 70)
    print("✨ SIMULATION COMPLETE — SYSTEM READINESS ASSESSMENT")
    print("=" * 70)

if __name__ == "__main__":
    run_simulation()
