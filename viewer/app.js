const API_BASE =
  window.location.port === "8090"
    ? `${window.location.origin}/v1`
    : `${window.location.protocol}//${window.location.hostname}:8090/v1`;

const API_KEY = "hm_dev_local_ethiopia_2026";

// Register PMTiles protocol locally
const protocol = new pmtiles.Protocol();
maplibregl.addProtocol("pmtiles", protocol.tile);

const state = {
  styleId: "google-maps",
  showPois: true,
  addStopMode: false,
  stops: [], // [{ lat, lon, label }]
  markers: [],
};

const ROUTE_COLORS = ["#10b981", "#3b82f6", "#f97316", "#a855f7"];

const map = new maplibregl.Map({
  container: "map",
  style: `${API_BASE}/styles/${state.styleId}.json?key=${API_KEY}`,
  center: [38.7578, 9.0192], // Addis Ababa
  zoom: 12,
  fadeDuration: 0, // Disable cross-fade texture buffering to eliminate WebGL READ-usage buffer fence warnings
});

map.addControl(new maplibregl.NavigationControl(), "top-right");
map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-right");

const statusEl = document.getElementById("status-bar");
const searchInput = document.getElementById("search-input");
const searchResults = document.getElementById("search-results");
const styleSelect = document.getElementById("style-select");
const poiToggleBtn = document.getElementById("poi-toggle-btn");
const addStopBtn = document.getElementById("add-stop-btn");
const locateBtn = document.getElementById("locate-btn");
const routeBtn = document.getElementById("route-btn");
const clearStopsBtn = document.getElementById("clear-stops-btn");
const stopsListEl = document.getElementById("stops-list");
const summaryCard = document.getElementById("summary-card");
const routeModeEl = document.getElementById("route-mode");
const costingEl = document.getElementById("costing-select");

function setStatus(msg) {
  statusEl.textContent = msg;
}

// Google Maps Category Teardrop Pin Badges (High-DPI SVG Data-URIs)
const GOOGLE_PIN_CATEGORIES = {
  "pin-medical": { color: "#ea4335", icon: '<path d="M19 10.5h-5.5V5h-3v5.5H5v3h5.5V19h3v-5.5H19v-3z"/>' },
  "pin-dining": { color: "#ff6d00", icon: '<path d="M11 9H9V2H7v7H5V2H3v7c0 2.12 1.55 3.89 3.54 4.22V22h2.93v-8.78C11.45 12.89 13 11.12 13 9V2h-2v7zm8-7c-2.21 0-4 1.79-4 4v7h2v9h3V2z"/>' },
  "pin-finance": { color: "#1a73e8", icon: '<path d="M4 10v7h3v-7H4zm6 0v7h3v-7h-3zM2 22h19v-3H2v3zm14-12v7h3v-7h-3zm-5-7L2 7v2h19V7l-10-4z"/>' },
  "pin-education": { color: "#fbbc04", icon: '<path d="M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82zM12 3L1 9l11 6 9-4.91V17h2V9L12 3z"/>' },
  "pin-lodging": { color: "#9c27b0", icon: '<path d="M7 13c1.66 0 3-1.34 3-3S8.66 7 7 7s-3 1.34-3 3 1.34 3 3 3zm12-6h-8v7H3V5H1v15h2v-3h18v3h2v-9c0-2.21-1.79-4-4-4z"/>' },
  "pin-transit": { color: "#129eaf", icon: '<path d="M12 2c-4.42 0-8 .5-8 4v10c0 2.21 1.79 4 4 4l-1.5 1.5v.5h11v-.5L16 20c2.21 0 4-1.79 4-4V6c0-3.5-3.58-4-8-4zm-4.5 3h9c.83 0 1.5.67 1.5 1.5S17.33 8 16.5 8h-9C6.67 8 6 7.33 6 6.5S6.67 5 7.5 5zm9 11c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm-9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/>' },
  "pin-shopping": { color: "#34a853", icon: '<path d="M19 6h-2c0-2.76-2.24-5-5-5S7 3.24 7 6H5c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-7-3c1.66 0 3 1.34 3 3H9c0-1.66 1.34-3 3-3zm0 10c-2.76 0-5-2.24-5-5h2c0 1.66 1.34 3 3 3s3-1.34 3-3h2c0 2.76-2.24 5-5 5z"/>' }
};

const PRELOADED_PINS = {};

async function preloadGooglePinImages() {
  for (const [key, item] of Object.entries(GOOGLE_PIN_CATEGORIES)) {
    const svg = `
      <svg width="60" height="78" viewBox="0 0 60 78" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#000000" flood-opacity="0.35"/>
          </filter>
        </defs>
        <!-- Teardrop Pin Body -->
        <path d="M30 74 C30 74 54 48 54 30 C54 16.75 43.25 6 30 6 C16.75 6 6 16.75 6 30 C6 48 30 74 30 74 Z"
              fill="${item.color}" stroke="#FFFFFF" stroke-width="3.5" filter="url(#shadow)"/>
        <!-- Inner White Icon -->
        <g fill="#FFFFFF" transform="translate(18, 17) scale(1.05)">
          ${item.icon}
        </g>
      </svg>
    `;
    const img = new Image(60, 78);
    await new Promise((res) => {
      img.onload = res;
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    });
    PRELOADED_PINS[key] = img;
  }
}

const pinPreloadPromise = preloadGooglePinImages();

function registerPinImagesToMap(mapInstance) {
  for (const [key, img] of Object.entries(PRELOADED_PINS)) {
    if (!mapInstance.hasImage(key)) {
      mapInstance.addImage(key, img, { pixelRatio: 2 });
    }
  }
}

async function addOverlayLayers() {
  if (!map.getSource("ethiopia-pois")) {
    map.addSource("ethiopia-pois", {
      type: "vector",
      url: `pmtiles://${API_BASE}/tiles/pois.pmtiles?key=${API_KEY}`,
      attribution: "© OpenStreetMap / HOTOSM",
    });
  }

  await pinPreloadPromise;
  registerPinImagesToMap(map);

  if (!map.getLayer("ethiopia-pois-major")) {
    const poiPinExpr = [
      "match",
      ["get", "amenity"],
      "hospital", "pin-medical",
      "clinic", "pin-medical",
      "doctors", "pin-medical",
      "pharmacy", "pin-medical",
      "fire_station", "pin-medical",
      "restaurant", "pin-dining",
      "fast_food", "pin-dining",
      "cafe", "pin-dining",
      "bar", "pin-dining",
      "pub", "pin-dining",
      "bank", "pin-finance",
      "atm", "pin-finance",
      "police", "pin-finance",
      "post_office", "pin-finance",
      "embassy", "pin-finance",
      "school", "pin-education",
      "university", "pin-education",
      "college", "pin-education",
      "library", "pin-education",
      "bus_station", "pin-transit",
      "fuel", "pin-transit",
      [
        "match",
        ["get", "tourism"],
        "hotel", "pin-lodging",
        "guest_house", "pin-lodging",
        "hostel", "pin-lodging",
        "motel", "pin-lodging",
        "museum", "pin-shopping",
        "pin-shopping"
      ]
    ];

    const poiTextExpr = ["coalesce", ["get", "name_am"], ["get", "name_en"], ["get", "name"]];
    const vis = state.showPois ? "visible" : "none";
    const isSat = state.styleId.includes("hybrid") || state.styleId.includes("satellite");
    const poiTextColor = isSat ? "#ffffff" : "#202124";
    const poiHaloColor = isSat ? "rgba(0,0,0,0.85)" : "#ffffff";

    // International Standard Progressive Disclosure Filtering:
    // Tier 1 (z14+): Major Regional Hubs (Hospitals, Universities, International Hotels, Airports, Embassies)
    const filterMajor = [
      "any",
      ["in", ["get", "amenity"], ["literal", ["hospital", "university", "college", "embassy", "bus_station"]]],
      ["in", ["get", "tourism"], ["literal", ["hotel", "museum"]]]
    ];

    // Tier 2 (z15.5+): Essential Services (Banks, Pharmacies, Fuel, Police, Schools)
    const filterServices = [
      "in",
      ["get", "amenity"],
      ["literal", ["clinic", "doctors", "pharmacy", "bank", "atm", "fuel", "police", "school"]]
    ];

    // Tier 3 (z17+): Local Neighborhood Retail & Dining (Shops, Cafes, Bakeries)
    const filterLocal = [
      "any",
      ["in", ["get", "amenity"], ["literal", ["restaurant", "fast_food", "cafe", "bar"]]],
      ["has", "shop"]
    ];

    // Tier 1 Symbol Layer (z11.5+) with Teardrop Pin Badges & Bottom Anchoring
    map.addLayer({
      id: "ethiopia-pois-major",
      type: "symbol",
      source: "ethiopia-pois",
      "source-layer": "points_of_interest",
      minzoom: 11.5,
      filter: filterMajor,
      layout: {
        visibility: vis,
        "icon-image": poiPinExpr,
        "icon-anchor": "bottom",
        "icon-size": ["interpolate", ["linear"], ["zoom"], 12, 0.5, 16, 0.85],
        "icon-allow-overlap": false,
        "icon-ignore-placement": false,
        "icon-padding": 18,
        "text-field": poiTextExpr,
        "text-font": ["noto_sans_regular"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 12, 10, 16, 12],
        "text-anchor": "top",
        "text-offset": [0, 0.25],
        "text-max-width": 8,
        "text-optional": true,
        "text-allow-overlap": false,
        "symbol-sort-key": 1
      },
      paint: {
        "text-color": poiTextColor,
        "text-halo-color": poiHaloColor,
        "text-halo-width": 2.0
      }
    });

    // Tier 2 Symbol Layer (z13.5+)
    map.addLayer({
      id: "ethiopia-pois-services",
      type: "symbol",
      source: "ethiopia-pois",
      "source-layer": "points_of_interest",
      minzoom: 13.5,
      filter: filterServices,
      layout: {
        visibility: vis,
        "icon-image": poiPinExpr,
        "icon-anchor": "bottom",
        "icon-size": ["interpolate", ["linear"], ["zoom"], 13.5, 0.5, 17, 0.75],
        "icon-allow-overlap": false,
        "icon-ignore-placement": false,
        "icon-padding": 16,
        "text-field": poiTextExpr,
        "text-font": ["noto_sans_regular"],
        "text-size": 10.5,
        "text-anchor": "top",
        "text-offset": [0, 0.25],
        "text-max-width": 8,
        "text-optional": true,
        "text-allow-overlap": false,
        "symbol-sort-key": 2
      },
      paint: {
        "text-color": poiTextColor,
        "text-halo-color": poiHaloColor,
        "text-halo-width": 1.8
      }
    });

    // Tier 3 Symbol Layer (z15+) - Street Level Retail
    map.addLayer({
      id: "ethiopia-pois-local",
      type: "symbol",
      source: "ethiopia-pois",
      "source-layer": "points_of_interest",
      minzoom: 15,
      filter: filterLocal,
      layout: {
        visibility: vis,
        "icon-image": poiPinExpr,
        "icon-anchor": "bottom",
        "icon-size": 0.6,
        "icon-allow-overlap": false,
        "icon-ignore-placement": false,
        "icon-padding": 14,
        "text-field": poiTextExpr,
        "text-font": ["noto_sans_regular"],
        "text-size": 10,
        "text-anchor": "top",
        "text-offset": [0, 0.2],
        "text-max-width": 7,
        "text-optional": true,
        "text-allow-overlap": false,
        "symbol-sort-key": 3
      },
      paint: {
        "text-color": poiTextColor,
        "text-halo-color": poiHaloColor,
        "text-halo-width": 1.6
      }
    });
  }

  if (!map.getSource("route-source")) {
    map.addSource("route-source", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
    map.addLayer({
      id: "route-line-casing",
      type: "line",
      source: "route-source",
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": "#0f172a", "line-width": 8, "line-opacity": 0.6 },
    });
    map.addLayer({
      id: "route-line",
      type: "line",
      source: "route-source",
      layout: { "line-join": "round", "line-cap": "round" },
      paint: {
        "line-color": ["coalesce", ["get", "color"], "#10b981"],
        "line-width": 5,
        "line-opacity": 0.95,
      },
    });
  }
}

map.on("style.load", async () => {
  await addOverlayLayers();

  const hasElevation = !!map.getSource("elevation");
  const currentTerrain = map.getTerrain();

  if (hasElevation) {
    if (!currentTerrain || currentTerrain.source !== "elevation") {
      try {
        map.setTerrain({ source: "elevation", exaggeration: 1.2 });
      } catch (e) {}
    }
  } else if (currentTerrain) {
    try {
      map.setTerrain(null);
    } catch (e) {}
  }

  setStatus(`Loaded style: ${state.styleId}`);
});

// Load available styles from gateway
fetch(`${API_BASE}/styles?key=${API_KEY}`, { headers: { "X-API-Key": API_KEY } })
  .then((r) => r.json())
  .then((data) => {
    if (!data.styles?.length) return;
    styleSelect.innerHTML = "";
    for (const s of data.styles) {
      const opt = document.createElement("option");
      opt.value = s.id;
      opt.textContent = s.id;
      if (s.id === state.styleId) opt.selected = true;
      styleSelect.appendChild(opt);
    }
  })
  .catch(() => {});

styleSelect.addEventListener("change", () => {
  state.styleId = styleSelect.value;
  map.setStyle(`${API_BASE}/styles/${state.styleId}.json?key=${API_KEY}`);
});

poiToggleBtn.addEventListener("click", () => {
  state.showPois = !state.showPois;
  poiToggleBtn.classList.toggle("active", state.showPois);
  const vis = state.showPois ? "visible" : "none";
  for (const lid of ["ethiopia-pois-major", "ethiopia-pois-services", "ethiopia-pois-local"]) {
    if (map.getLayer(lid)) map.setLayoutProperty(lid, "visibility", vis);
  }
});

const tiltToggleBtn = document.getElementById("tilt-toggle-btn");
let is3DMode = false;
if (tiltToggleBtn) {
  tiltToggleBtn.addEventListener("click", () => {
    is3DMode = !is3DMode;
    tiltToggleBtn.classList.toggle("active", is3DMode);
    map.easeTo({
      pitch: is3DMode ? 55 : 0,
      bearing: is3DMode ? -17.5 : 0,
      duration: 1000,
    });
    setStatus(is3DMode ? "3D view enabled (55° pitch)" : "2D top-down view enabled");
  });
}

const satToggleBtn = document.getElementById("sat-toggle-btn");
const satCard = document.getElementById("sat-card");
const satCardText = document.getElementById("sat-card-text");
let isSatelliteMode = false;

function toggleSatelliteView() {
  isSatelliteMode = !isSatelliteMode;
  if (satToggleBtn) satToggleBtn.classList.toggle("active", isSatelliteMode);
  if (satCardText) satCardText.textContent = isSatelliteMode ? "Map" : "Satellite";

  state.styleId = isSatelliteMode ? "google-maps-hybrid" : "google-maps";
  if (styleSelect) styleSelect.value = state.styleId;
  map.setStyle(`${API_BASE}/styles/${state.styleId}.json?key=${API_KEY}`);
  setStatus(isSatelliteMode ? "Switched to Google Satellite Hybrid view" : "Switched to Google Map view");
}

if (satToggleBtn) satToggleBtn.addEventListener("click", toggleSatelliteView);
if (satCard) satCard.addEventListener("click", toggleSatelliteView);

const mainPanel = document.getElementById("main-panel");
const panelToggleBtn = document.getElementById("panel-toggle-btn");
const dragHandle = document.querySelector(".panel-drag-handle");
const pdpDemoBtn = document.getElementById("pdp-demo-btn");

if (routeModeEl) {
  routeModeEl.addEventListener("change", () => {
    if (pdpDemoBtn) {
      pdpDemoBtn.style.display = routeModeEl.value === "pdp" ? "block" : "none";
    }
  });
}

if (pdpDemoBtn) {
  pdpDemoBtn.addEventListener("click", () => {
    state.stops = [
      { lat: 9.0192, lon: 38.7578, label: "🚗 Driver Start (Meskel Square Base)" },
      { lat: 9.0300, lon: 38.7400, label: "🏪 Pickup Order-1 (Store A - Piazza)" },
      { lat: 8.9800, lon: 38.7900, label: "🏠 Delivery Order-1 (Customer 1 - Bole)" },
      { lat: 9.0350, lon: 38.7450, label: "🏪 Pickup Order-2 (Store B - Arada)" },
      { lat: 9.0150, lon: 38.8200, label: "🏠 Delivery Order-2 (Customer 2 - CMC)" },
      { lat: 9.0100, lon: 38.7600, label: "🏪 Pickup Order-3 (Store C - Kirkos)" },
      { lat: 9.0000, lon: 38.7300, label: "🏠 Delivery Order-3 (Customer 3 - Sarbet)" },
      { lat: 9.0380, lon: 38.7320, label: "🏪 Pickup Order-4 (Store D - Mercato)" },
      { lat: 9.0050, lon: 38.8050, label: "🏠 Delivery Order-4 (Customer 4 - Gerji)" },
    ];
    renderStops();
    map.flyTo({ center: [38.7700, 9.0150], zoom: 12.2 });
    setStatus("Loaded 4-Store PDP Demo orders! Click 'Go' to optimize.");
  });
}

function togglePanelCollapse() {
  if (!mainPanel) return;
  mainPanel.classList.toggle("collapsed");
}

if (panelToggleBtn) panelToggleBtn.addEventListener("click", togglePanelCollapse);
if (dragHandle) dragHandle.addEventListener("click", togglePanelCollapse);

addStopBtn.addEventListener("click", () => {
  state.addStopMode = !state.addStopMode;
  addStopBtn.classList.toggle("active", state.addStopMode);
  map.getCanvas().style.cursor = state.addStopMode ? "crosshair" : "";
  setStatus(state.addStopMode ? "Click anywhere on the map to add a route stop" : "Ready");
});

function renderStops() {
  state.markers.forEach((m) => m.remove());
  state.markers = [];
  stopsListEl.innerHTML = "";

  state.stops.forEach((stop, idx) => {
    const el = document.createElement("div");
    el.className = "marker-dot";
    el.textContent = String(idx + 1);
    const marker = new maplibregl.Marker({ element: el }).setLngLat([stop.lon, stop.lat]).addTo(map);
    state.markers.push(marker);

    const chip = document.createElement("div");
    chip.className = "stop-chip";
    chip.innerHTML = `<span><strong>#${idx + 1}</strong> ${stop.label}</span>`;
    const rm = document.createElement("button");
    rm.className = "btn btn-danger";
    rm.style.padding = "2px 7px";
    rm.textContent = "×";
    rm.onclick = () => {
      state.stops.splice(idx, 1);
      renderStops();
    };
    chip.appendChild(rm);
    stopsListEl.appendChild(chip);
  });
}

function addStop(lat, lon, label) {
  state.stops.push({
    lat,
    lon,
    label: label || `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
  });
  renderStops();
}

clearStopsBtn.addEventListener("click", () => {
  state.stops = [];
  renderStops();
  summaryCard.classList.remove("visible");
  const src = map.getSource("route-source");
  if (src) src.setData({ type: "FeatureCollection", features: [] });
});

// Map click: either add stop or reverse-geocode
map.on("click", async (e) => {
  const { lng, lat } = e.lngLat;
  if (state.addStopMode) {
    addStop(lat, lng);
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/reverse?lat=${lat}&lon=${lng}&key=${API_KEY}`, {
      headers: { "X-API-Key": API_KEY }
    });
    const data = await res.json();
    const label = data.result?.label || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    new maplibregl.Popup()
      .setLngLat([lng, lat])
      .setHTML(`<div style="color:#0f172a;font-size:12px;"><strong>${data.result?.name || "Location"}</strong><br/>${label}</div>`)
      .addTo(map);
  } catch {
    setStatus("Reverse geocoding unavailable");
  }
});

// Geolocation ("My Location")
locateBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    setStatus("Browser geolocation not supported");
    return;
  }
  setStatus("Detecting your location...");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      map.flyTo({ center: [longitude, latitude], zoom: 15 });
      addStop(latitude, longitude, "My Location");
      setStatus(`Located at ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
    },
    (err) => setStatus(`Geolocation error: ${err.message}`),
    { enableHighAccuracy: true, timeout: 10000 }
  );
});

// Search / Autocomplete (Photon)
let searchTimer = null;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  const q = searchInput.value.trim();
  if (q.length < 2) {
    searchResults.classList.remove("open");
    return;
  }
  searchTimer = setTimeout(async () => {
    try {
      const center = map.getCenter();
      const res = await fetch(`${API_BASE}/geocode?q=${encodeURIComponent(q)}&lat=${center.lat}&lon=${center.lng}&limit=6&key=${API_KEY}`, {
        headers: { "X-API-Key": API_KEY }
      });
      const data = await res.json();
      searchResults.innerHTML = "";
      if (!data.results?.length) {
        searchResults.classList.remove("open");
        return;
      }
      for (const item of data.results) {
        const div = document.createElement("div");
        div.className = "result-item";
        div.innerHTML = `<div class="title">${item.name}</div><div class="sub">${item.label}</div>`;
        div.onclick = () => {
          searchResults.classList.remove("open");
          searchInput.value = item.name;
          map.flyTo({ center: [item.lon, item.lat], zoom: 15 });
          addStop(item.lat, item.lon, item.name);
        };
        searchResults.appendChild(div);
      }
      searchResults.classList.add("open");
    } catch {
      setStatus("Geocoder unavailable");
    }
  }, 250);
});

// Routing & VROOM Optimization
routeBtn.addEventListener("click", async () => {
  if (state.stops.length < 2) {
    setStatus("Add at least 2 stops first");
    return;
  }

  const mode = routeModeEl.value;
  const costing = costingEl.value;
  setStatus("Calculating route...");

  try {
    if (mode === "direct") {
      const res = await fetch(`${API_BASE}/route?key=${API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-API-Key": API_KEY },
        body: JSON.stringify({
          locations: state.stops.map((s) => ({ lat: s.lat, lon: s.lon })),
          costing,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Route failed");

      data.geojson.features.forEach((f, i) => (f.properties.color = ROUTE_COLORS[i % ROUTE_COLORS.length]));
      await addOverlayLayers();
      const rSource1 = map.getSource("route-source");
      if (rSource1) rSource1.setData(data.geojson);

      const maneuversHtml = (data.maneuvers || [])
        .slice(0, 12)
        .map((m, i) => `<div>${i + 1}. ${m.instruction} (${m.length.toFixed(2)} km)</div>`)
        .join("");

      summaryCard.innerHTML = `
        <strong>Direct Route (${costing})</strong><br/>
        Distance: <strong>${data.summary.distanceKm.toFixed(2)} km</strong> · ETA: <strong>${data.summary.durationMin} min</strong>
        <div class="maneuvers">${maneuversHtml}</div>
      `;
      summaryCard.classList.add("visible");
      setStatus("Route calculated");
    } else if (mode === "pdp") {
      if (state.stops.length < 3) {
        setStatus("PDP mode requires Driver Start (#1), Pickup (#2), and Delivery (#3)");
        return;
      }
      const driverStart = state.stops[0];
      const drivers = [{
        id: "driver-1",
        profile: costing === "bicycle" ? "bicycle" : costing === "pedestrian" ? "pedestrian" : "auto",
        start_location: { lat: driverStart.lat, lon: driverStart.lon }
      }];

      const shipments = [];
      for (let i = 1; i < state.stops.length; i += 2) {
        const pickupStop = state.stops[i];
        const deliveryStop = state.stops[i + 1] || state.stops[i];
        shipments.push({
          id: `order-${Math.floor(i / 2) + 1}`,
          pickup: {
            location: { lat: pickupStop.lat, lon: pickupStop.lon, label: pickupStop.label },
            service_duration_sec: 300
          },
          delivery: {
            location: { lat: deliveryStop.lat, lon: deliveryStop.lon, label: deliveryStop.label },
            service_duration_sec: 300
          }
        });
      }

      const res = await fetch(`${API_BASE}/optimize/shipments?key=${API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-API-Key": API_KEY },
        body: JSON.stringify({ drivers, shipments }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "PDP Optimization failed");

      data.geojson.features.forEach((f, i) => (f.properties.color = ROUTE_COLORS[i % ROUTE_COLORS.length]));
      await addOverlayLayers();
      const rSourcePdp = map.getSource("route-source");
      if (rSourcePdp) rSourcePdp.setData(data.geojson);

      const totalDistKm = data.summary.total_distance_km;
      const totalDurMin = data.summary.total_duration_min;

      const stepsHtml = (data.routes[0]?.steps || [])
        .map((s, i) => {
          const stype = s.type.toUpperCase();
          const badgeColor = stype === "PICKUP" ? "#e6f4ea; color:#137333" : stype === "DELIVERY" ? "#e8f0fe; color:#1a73e8" : "#f1f3f4; color:#3c4043";
          const label = s.shipment_id ? `Order ${s.shipment_id}` : stype;
          return `<div style="padding:3px 0;"><span style="font-weight:700; background:${badgeColor}; padding:2px 6px; border-radius:4px; font-size:10px;">${stype}</span> ${label} (${(s.arrival_sec / 60).toFixed(1)} min)</div>`;
        })
        .join("");

      summaryCard.innerHTML = `
        <strong>Multi-Store Pickup & Delivery (PDP)</strong><br/>
        Shipments Assigned: <strong>${data.summary.total_shipments_assigned} / ${shipments.length}</strong><br/>
        Fleet Distance: <strong>${totalDistKm} km</strong> · Total Duration: <strong>${totalDurMin} min</strong>
        <div class="maneuvers" style="margin-top:8px;">${stepsHtml}</div>
      `;
      summaryCard.classList.add("visible");
      setStatus("Pickup & Delivery optimization complete");
    } else {
      const vehicleCount = mode === "vrp2" ? 2 : 1;
      const start = state.stops[0];
      const vehicles = Array.from({ length: vehicleCount }, (_, i) => ({
        id: i + 1,
        profile: costing === "bicycle" ? "bicycle" : costing === "pedestrian" ? "pedestrian" : "auto",
        start: [start.lon, start.lat],
      }));
      const jobs = state.stops.slice(1).map((s, i) => ({
        id: i + 1,
        location: [s.lon, s.lat],
        description: s.label,
      }));

      const res = await fetch(`${API_BASE}/optimize?key=${API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-API-Key": API_KEY },
        body: JSON.stringify({ vehicles, jobs, options: { g: true } }),
      });
      const data = await res.json();
      if (!res.ok || data.code) throw new Error(data.error || "Optimization failed");

      data.geojson.features.forEach((f, i) => (f.properties.color = ROUTE_COLORS[i % ROUTE_COLORS.length]));
      await addOverlayLayers();
      const rSource2 = map.getSource("route-source");
      if (rSource2) rSource2.setData(data.geojson);

      const totalDistKm = ((data.summary?.distance ?? 0) / 1000).toFixed(2);
      const totalDurMin = ((data.summary?.duration ?? 0) / 60).toFixed(1);
      summaryCard.innerHTML = `
        <strong>Optimized ${vehicleCount === 2 ? "2-Vehicle Fleet (VRP)" : "Multi-Stop (TSP)"}</strong><br/>
        Routes: <strong>${data.routes?.length ?? 0}</strong> · Distance: <strong>${totalDistKm} km</strong> · Duration: <strong>${totalDurMin} min</strong>
      `;
      summaryCard.classList.add("visible");
      setStatus("Multi-stop optimization complete");
    }
  } catch (err) {
    setStatus(`Error: ${err.message}`);
  }
});
