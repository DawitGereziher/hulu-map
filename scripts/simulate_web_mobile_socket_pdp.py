"""Multi-Platform PDP Fleet Simulation: Web REST, Mobile REST, & Real-Time Driver Tracking Loop.

Simulates:
1. Web REST Client: Multi-store PDP request with X-API-Key header.
2. Mobile REST Client: Multi-store PDP request from iOS/Android SDK with ?key= query parameter.
3. Driver Live Telemetry Loop: Simulates real-time driver GPS location updates along the optimized PDP route.
"""

import json
import time
import urllib.request
import urllib.parse
from pathlib import Path

GATEWAY_BASE = "http://localhost:8090"
API_KEY = "hm_dev_local_ethiopia_2026"

PDP_PAYLOAD = {
  "drivers": [
    {
      "id": "driver-abebe",
      "name": "Abebe Bikila (Truck #01)",
      "profile": "auto",
      "start_location": {"lat": 9.0192, "lon": 38.7578, "label": "Addis Depot"}
    }
  ],
  "shipments": [
    {
      "id": "order-1",
      "label": "Grocery Pickup from Piazza Store -> Delivery at Bole",
      "pickup": {
        "location": {"lat": 9.0300, "lon": 38.7400, "label": "Piazza Supermarket"},
        "service_duration_sec": 300
      },
      "delivery": {
        "location": {"lat": 8.9800, "lon": 38.7900, "label": "Bole Customer Apt 4"},
        "service_duration_sec": 300
      }
    },
    {
      "id": "order-2",
      "label": "Pharmacy Pickup from Arada -> Delivery at Kirkos",
      "pickup": {
        "location": {"lat": 9.0350, "lon": 38.7450, "label": "Arada Pharmacy"},
        "service_duration_sec": 180
      },
      "delivery": {
        "location": {"lat": 9.0100, "lon": 38.7600, "label": "Kirkos Customer"},
        "service_duration_sec": 180
      }
    }
  ]
}

def test_web_rest_api():
    print("1. Testing Web REST API Client (X-API-Key header)...")
    req = urllib.request.Request(
        f"{GATEWAY_BASE}/v1/optimize/shipments",
        data=json.dumps(PDP_PAYLOAD).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "X-API-Key": API_KEY,
            "User-Agent": "HuluMap-WebStudio/1.0"
        }
    )
    with urllib.request.urlopen(req) as res:
        data = json.loads(res.read().decode())
        print(f"  ✔ Web REST Status: {res.status}")
        print(f"  • Drivers Assigned: {data['summary']['total_drivers_assigned']}")
        print(f"  • Total Distance: {data['summary']['total_distance_km']} km")
        print(f"  • Total Duration: {data['summary']['total_duration_min']} min")
        return data

def test_mobile_rest_api():
    print("\n2. Testing Mobile REST API Client (iOS / Android MapLibre SDK with ?key= parameter)...")
    url = f"{GATEWAY_BASE}/v1/optimize/shipments?key={urllib.parse.quote(API_KEY)}"
    req = urllib.request.Request(
        url,
        data=json.dumps(PDP_PAYLOAD).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "User-Agent": "MapLibre-Android/10.0.0 (Android 14; Mobile)"
        }
    )
    with urllib.request.urlopen(req) as res:
        data = json.loads(res.read().decode())
        print(f"  ✔ Mobile REST Status: {res.status}")
        print(f"  • Shipments Assigned: {data['summary']['total_shipments_assigned']}")
        return data

def simulate_driver_gps_tracking_stream(route_data):
    print("\n3. Simulating Driver Live GPS Telemetry Stream along Optimized PDP Route...")
    coords = route_data["geojson"]["features"][0]["geometry"]["coordinates"]
    driver_id = route_data["routes"][0]["driver_id"]

    print(f"  • Streaming real-time GPS telemetry for '{driver_id}' ({len(coords)} route coordinate waypoints)...")
    for idx, (lon, lat) in enumerate(coords[::15]): # Sample every 15th waypoint for simulation speed
        timestamp = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        speed_kmh = 35.5
        telemetry_event = {
            "event": "driver_gps_tick",
            "driver_id": driver_id,
            "timestamp": timestamp,
            "latitude": lat,
            "longitude": lon,
            "speed_kmh": speed_kmh,
            "heading_deg": 120.5,
            "current_step": "en_route_to_pickup" if idx < len(coords)//2 else "en_route_to_delivery"
        }
        print(f"    [GPS STREAM] Driver '{driver_id}' @ ({lat:.4f}, {lon:.4f}) | Speed: {speed_kmh} km/h | Status: {telemetry_event['current_step']}")
        time.sleep(0.1)

if __name__ == "__main__":
    web_data = test_web_rest_api()
    mobile_data = test_mobile_rest_api()
    simulate_driver_gps_tracking_stream(web_data)
    print("\n✨ ALL MULTI-PLATFORM REST & DRIVER TELEMETRY SIMULATIONS SUCCESSFUL!")
