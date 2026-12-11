import urllib.request
import json

payload = {
  "drivers": [
    {
      "id": "driver-abebe",
      "name": "Abebe (Driver #1)",
      "profile": "auto",
      "start_location": {"lat": 9.0192, "lon": 38.7578},
      "capacity": [10]
    }
  ],
  "shipments": [
    {
      "id": "order-1",
      "label": "Store A (Piazza) -> Customer 1 (Bole)",
      "pickup": { "location": {"lat": 9.0300, "lon": 38.7400, "label": "Store A (Piazza)"}, "service_duration_sec": 180 },
      "delivery": { "location": {"lat": 8.9800, "lon": 38.7900, "label": "Customer 1 (Bole)"}, "service_duration_sec": 180 }
    },
    {
      "id": "order-2",
      "label": "Store B (Arada) -> Customer 2 (CMC)",
      "pickup": { "location": {"lat": 9.0350, "lon": 38.7450, "label": "Store B (Arada)"}, "service_duration_sec": 180 },
      "delivery": { "location": {"lat": 9.0150, "lon": 38.8200, "label": "Customer 2 (CMC)"}, "service_duration_sec": 180 }
    },
    {
      "id": "order-3",
      "label": "Store C (Kirkos) -> Customer 3 (Sarbet)",
      "pickup": { "location": {"lat": 9.0100, "lon": 38.7600, "label": "Store C (Kirkos)"}, "service_duration_sec": 180 },
      "delivery": { "location": {"lat": 9.0000, "lon": 38.7300, "label": "Customer 3 (Sarbet)"}, "service_duration_sec": 180 }
    },
    {
      "id": "order-4",
      "label": "Store D (Mercato) -> Customer 4 (Gerji)",
      "pickup": { "location": {"lat": 9.0380, "lon": 38.7320, "label": "Store D (Mercato)"}, "service_duration_sec": 180 },
      "delivery": { "location": {"lat": 9.0050, "lon": 38.8050, "label": "Customer 4 (Gerji)"}, "service_duration_sec": 180 }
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

print("=" * 70)
print("🛡️ PRECEDENCE GUARANTEE TEST: 4 STORES -> 4 CUSTOMERS")
print("=" * 70)

route = data["routes"][0]
print(f"Driver '{route['driver_id']}' Total Distance: {route['summary']['distance_km']} km | Total Time: {route['summary']['duration_min']} min\n")

print("Step-by-step Driver Task Execution Order:")
picked_up = set()
precedence_ok = True

for idx, step in enumerate(route["steps"], 1):
    stype = step["type"].upper()
    sid = step.get("shipment_id", "")
    loc = step.get("location", {})

    if stype == "PICKUP":
        picked_up.add(sid)
        print(f"  {idx:>2}. [PICKUP  ] {sid:<10} @ ({loc.get('lat',0):.4f}, {loc.get('lon',0):.4f}) -> Picked up order {sid}")
    elif stype == "DELIVERY":
        if sid not in picked_up:
            precedence_ok = False
            print(f"  {idx:>2}. ❌ [DELIVERY] {sid:<10} ERROR: Delivered before pickup!")
        else:
            print(f"  {idx:>2}. ✔ [DELIVERY] {sid:<10} @ ({loc.get('lat',0):.4f}, {loc.get('lon',0):.4f}) -> Delivered order {sid} (was picked up earlier)")
    else:
        print(f"  {idx:>2}. [{stype:<8}] @ ({loc.get('lat',0):.4f}, {loc.get('lon',0):.4f})")

print("\n" + "=" * 70)
if precedence_ok:
    print("✔ PRECEDENCE GUARANTEE VERIFIED: Every order was picked up from its store BEFORE delivery!")
else:
    print("❌ PRECEDENCE VIOLATION DETECTED!")
print("=" * 70)
