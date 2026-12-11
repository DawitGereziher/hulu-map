import urllib.request
import json

payload = {
  "drivers": [
    {
      "id": "driver-01",
      "name": "Abebe (Motorcycle #1)",
      "profile": "auto",
      "start_location": {"lat": 9.0192, "lon": 38.7578},
      "capacity": [10]
    },
    {
      "id": "driver-02",
      "name": "Kebede (Van #2)",
      "profile": "auto",
      "start_location": {"lat": 9.0300, "lon": 38.7400},
      "capacity": [20]
    }
  ],
  "shipments": [
    {
      "id": "order-101",
      "label": "Grocery from Piazza Supermarket -> Bole Apt 4",
      "pickup": {
        "location": {"lat": 9.0300, "lon": 38.7400, "label": "Piazza Supermarket"},
        "service_duration_sec": 300
      },
      "delivery": {
        "location": {"lat": 8.9800, "lon": 38.7900, "label": "Bole Customer Apt 4"},
        "service_duration_sec": 300
      },
      "amount": [1]
    },
    {
      "id": "order-102",
      "label": "Electronics from Arada Mall -> CMC Residence",
      "pickup": {
        "location": {"lat": 9.0350, "lon": 38.7450, "label": "Arada Electronics Mall"},
        "service_duration_sec": 300
      },
      "delivery": {
        "location": {"lat": 9.0150, "lon": 38.8200, "label": "CMC Customer Residence"},
        "service_duration_sec": 300
      },
      "amount": [1]
    },
    {
      "id": "order-103",
      "label": "Pharmacy from Kirkos -> Sarbet Customer",
      "pickup": {
        "location": {"lat": 9.0100, "lon": 38.7600, "label": "Kirkos Pharmacy"},
        "service_duration_sec": 180
      },
      "delivery": {
        "location": {"lat": 9.0000, "lon": 38.7300, "label": "Sarbet Customer"},
        "service_duration_sec": 180
      },
      "amount": [1]
    }
  ]
}

req = urllib.request.Request(
  "http://localhost:8090/v1/optimize/shipments",
  data=json.dumps(payload).encode("utf-8"),
  headers={"Content-Type": "application/json", "X-API-Key": "hm_dev_local_ethiopia_2026"}
)

res = urllib.request.urlopen(req)
data = json.loads(res.read())

print("=" * 60)
print("📦 MULTI-STORE & MULTI-DESTINATION PDP OPTIMIZATION RESULT")
print("=" * 60)
print(f"Total Assigned Drivers  : {data['summary']['total_drivers_assigned']}")
print(f"Total Assigned Shipments: {data['summary']['total_shipments_assigned']}")
print(f"Total Fleet Distance    : {data['summary']['total_distance_km']} km")
print(f"Total Fleet Duration    : {data['summary']['total_duration_min']} min\n")

for r in data["routes"]:
    print(f"🚗 Driver '{r['driver_id']}' Itinerary ({r['summary']['distance_km']} km, {r['summary']['duration_min']} min):")
    for step in r["steps"]:
        stype = step['type'].upper()
        sid = f" ({step['shipment_id']})" if step.get('shipment_id') else ""
        loc = step.get('location', {})
        print(f"   [{stype:<8}]{sid:<12} @ ({loc.get('lat',0):.4f}, {loc.get('lon',0):.4f}) | Arrival: {step['arrival_sec']}s | Load: {step['load_after']}")
    print()
