$p = @{
  drivers = @(
    @{
      id = "driver-01"
      name = "Abebe Bikila"
      profile = "auto"
      start_location = @{ lat = 9.0192; lon = 38.7578 }
    }
  )
  shipments = @(
    @{
      id = "order-101"
      pickup = @{
        location = @{ lat = 9.0300; lon = 38.7400; label = "Piazza Store A" }
        service_duration_sec = 300
      }
      delivery = @{
        location = @{ lat = 8.9800; lon = 38.7900; label = "Bole Customer 1" }
        service_duration_sec = 300
      }
    }
  )
} | ConvertTo-Json -Depth 5

$res = Invoke-RestMethod -Uri "http://localhost:8090/v1/optimize/shipments" `
  -Method Post `
  -Headers @{ "X-API-Key" = "hm_dev_local_ethiopia_2026" } `
  -ContentType "application/json" `
  -Body $p

$res.summary | ConvertTo-Json
