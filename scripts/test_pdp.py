import urllib.request
import urllib.error
import json

payload = {
  "drivers": [
    {
      "id": "driver-1",
      "profile": "auto",
      "start_location": {"lat": 9.0192, "lon": 38.7578}
    }
  ],
  "shipments": [
    {
      "id": "order-101",
      "pickup": {
        "location": {"lat": 9.0300, "lon": 38.7400},
        "service_duration_sec": 300
      },
      "delivery": {
        "location": {"lat": 8.9800, "lon": 38.7900},
        "service_duration_sec": 300
      }
    }
  ]
}

req = urllib.request.Request(
  "http://localhost:8090/v1/optimize/shipments",
  data=json.dumps(payload).encode("utf-8"),
  headers={"Content-Type": "application/json", "X-API-Key": "hm_dev_local_ethiopia_2026"}
)

try:
    res = urllib.request.urlopen(req)
    print("Status:", res.status)
    data = json.loads(res.read())
    print(json.dumps(data, indent=2))
except urllib.error.HTTPError as e:
    print("HTTP Error:", e.code, e.read().decode())
