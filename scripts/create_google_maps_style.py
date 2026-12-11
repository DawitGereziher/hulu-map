"""Create a dedicated Google Maps-like cartographic theme for Hulu Map.

Bases on VersaTiles colorful style structure, re-mapping colors, fonts,
stroke weights, and Ethiopic label hierarchies to match Google Maps.
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COLORFUL_SRC = ROOT / "styles" / "colorful" / "style.json"
GOOGLE_DIR = ROOT / "styles" / "google-maps"
GOOGLE_DIR.mkdir(parents=True, exist_ok=True)
GOOGLE_DEST = GOOGLE_DIR / "style.json"

# Google Maps Color Palette (Modern Google Maps Grey Road System)
WATER_COLOR = "rgb(165,201,235)"          # Google sky blue #a5c9eb
LAND_BG_COLOR = "rgb(248,249,250)"        # Google warm pale grey #f8f9fa
PARK_COLOR = "rgb(197,232,196)"           # Google park green #c5e8c4
FOREST_COLOR = "rgb(187,222,186)"         # Google forest green #bbdeba
RESIDENTIAL_LAND = "rgb(243,243,240)"     # Google residential pale land
COMMERCIAL_LAND = "rgb(241,243,244)"      # Google commercial gray
BUILDING_COLOR = "rgb(230,232,235)"       # Google light grey building
BUILDING_OUTLINE = "rgb(205,208,213)"     # Crisp building edge

# Google Grey Road Palette
MOTORWAY_COLOR = "rgb(95,99,104)"          # Google Motorway Cool Slate Grey #5f6368
TRUNK_COLOR = "rgb(128,134,139)"          # Google Trunk Slate #80868b
PRIMARY_COLOR = "rgb(154,160,166)"        # Google Primary Medium Grey #9aa0a6
SECONDARY_COLOR = "rgb(218,220,224)"      # Google Secondary Soft Grey #dadce0
MINOR_ROAD_COLOR = "rgb(255,255,255)"     # Google Residential White #ffffff
CASING_COLOR = "rgb(232,234,237)"         # Google Road Casing Border #e8eaed
MOTORWAY_CASING = "rgb(255,255,255)"      # White highway casing outline
TEXT_COLOR = "rgb(32,33,36)"              # Google primary text #202124

def apply_google_cartography(style: dict) -> dict:
    style["name"] = "hulu-google-maps"

    for layer in style.get("layers", []):
        lid = layer.get("id", "")
        ltype = layer.get("type", "")
        paint = layer.setdefault("paint", {})
        layout = layer.setdefault("layout", {})

        # Background & Land
        if lid == "background":
            paint["background-color"] = LAND_BG_COLOR

        elif "water" in lid or "ocean" in lid:
            if ltype == "fill":
                paint["fill-color"] = WATER_COLOR
            elif ltype == "line":
                paint["line-color"] = WATER_COLOR

        elif any(k in lid for k in ["park", "garden", "forest", "grass", "vegetation", "meadow"]):
            if ltype == "fill":
                paint["fill-color"] = PARK_COLOR if "park" in lid or "garden" in lid else FOREST_COLOR

        elif "residential" in lid:
            if ltype == "fill":
                paint["fill-color"] = RESIDENTIAL_LAND

        elif "commercial" in lid or "industrial" in lid:
            if ltype == "fill":
                paint["fill-color"] = COMMERCIAL_LAND

        elif lid.startswith("building"):
            if ltype == "fill":
                paint["fill-color"] = BUILDING_COLOR
                paint["fill-outline-color"] = BUILDING_OUTLINE
            elif ltype == "line":
                paint["line-color"] = BUILDING_OUTLINE

        # Streets & Highways (Google Grey Road System + Exponential Deep Zoom Scaling)
        elif ltype == "line" and any(k in lid for k in ["street", "tunnel", "bridge", "way"]):
            layout["line-cap"] = "round"
            layout["line-join"] = "round"

            # Allow minor streets & residential ways to be visible from Zoom 11
            if any(k in lid for k in ["minor", "service", "livingstreet", "residential", "track", "pedestrian", "footway", "path"]):
                layer["minzoom"] = 11
                paint["line-opacity"] = [
                    "interpolate", ["linear"], ["zoom"],
                    11, 0.45,
                    13, 0.9,
                    14, 1.0
                ]

            if "motorway" in lid or "trunk" in lid:
                if ":outline" in lid:
                    paint["line-color"] = MOTORWAY_CASING
                    paint["line-width"] = ["interpolate", ["exponential", 1.45], ["zoom"], 8, 1.5, 11, 3.5, 14, 8.0, 15, 14, 16, 24, 17, 40, 18, 64]
                else:
                    paint["line-color"] = MOTORWAY_COLOR if "motorway" in lid else TRUNK_COLOR
                    paint["line-width"] = ["interpolate", ["exponential", 1.45], ["zoom"], 8, 1.0, 11, 2.2, 14, 5.8, 15, 11, 16, 19, 17, 33, 18, 55]

            elif "primary" in lid:
                if ":outline" in lid:
                    paint["line-color"] = CASING_COLOR
                    paint["line-width"] = ["interpolate", ["exponential", 1.45], ["zoom"], 10, 1.2, 12, 2.8, 14, 6.0, 15, 11, 16, 19, 17, 32, 18, 54]
                else:
                    paint["line-color"] = PRIMARY_COLOR
                    paint["line-width"] = ["interpolate", ["exponential", 1.45], ["zoom"], 10, 0.8, 12, 1.8, 14, 4.2, 15, 8.5, 16, 15, 17, 26, 18, 46]

            elif "secondary" in lid or "tertiary" in lid:
                if ":outline" in lid:
                    paint["line-color"] = CASING_COLOR
                    paint["line-width"] = ["interpolate", ["exponential", 1.45], ["zoom"], 10, 1.0, 12, 2.4, 14, 5.2, 15, 9.5, 16, 16, 17, 28, 18, 48]
                else:
                    paint["line-color"] = SECONDARY_COLOR
                    paint["line-width"] = ["interpolate", ["exponential", 1.45], ["zoom"], 10, 0.6, 12, 1.4, 14, 3.6, 15, 7.2, 16, 13, 17, 22, 18, 40]

            elif "minor" in lid or "service" in lid or "livingstreet" in lid or "residential" in lid or "track" in lid or "pedestrian" in lid:
                if ":outline" in lid:
                    paint["line-color"] = CASING_COLOR
                    paint["line-width"] = ["interpolate", ["exponential", 1.45], ["zoom"], 11, 1.0, 13, 2.2, 14, 4.5, 15, 8.5, 16, 15, 17, 26, 18, 44]
                else:
                    paint["line-color"] = MINOR_ROAD_COLOR
                    paint["line-width"] = ["interpolate", ["exponential", 1.45], ["zoom"], 11, 0.6, 13, 1.2, 14, 2.8, 15, 6.0, 16, 11, 17, 21, 18, 38]

        # Labels, Typography & Teardrop Big-Head POI Pins in Style JSON
        if ltype == "symbol":
            if "text-font" in layout:
                layout["text-font"] = ["noto_sans_bold"] if "city" in lid or "country" in lid or "state" in lid else ["noto_sans_regular"]
            if "text-color" in paint:
                paint["text-color"] = TEXT_COLOR
            paint["text-halo-color"] = "rgb(255,255,255)"
            paint["text-halo-width"] = 2.0

            # Configure Google Maps Teardrop Big-Head Pins directly in Style JSON
            if lid.startswith("poi") or lid.startswith("label-poi"):
                layer["minzoom"] = 11.5
                layout["icon-image"] = [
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
                ]
                layout["icon-anchor"] = "bottom"
                layout["icon-allow-overlap"] = False
                layout["icon-padding"] = 16
                layout["text-anchor"] = "top"
                layout["text-offset"] = [0, 0.25]

    # Insert 3D Building Extrusion layer after 2D building layer
    new_layers = []
    for layer in style.get("layers", []):
        new_layers.append(layer)
        if layer.get("id") == "building":
            # Add 3D Extrusion layer
            new_layers.append({
                "id": "building-3d",
                "type": "fill-extrusion",
                "source": "versatiles-shortbread",
                "source-layer": "buildings",
                "minzoom": 14,
                "filter": ["!=", ["get", "part"], True],
                "paint": {
                    "fill-extrusion-color": [
                        "interpolate",
                        ["linear"],
                        ["coalesce", ["get", "height"], ["*", ["coalesce", ["get", "levels"], 1], 3.2], 5],
                        0, "rgb(238,240,243)",
                        20, "rgb(222,225,230)",
                        60, "rgb(202,207,214)",
                        120, "rgb(182,187,197)"
                    ],
                    "fill-extrusion-height": [
                        "coalesce",
                        ["get", "height"],
                        ["*", ["coalesce", ["get", "levels"], 1], 3.2],
                        5
                    ],
                    "fill-extrusion-base": [
                        "coalesce",
                        ["get", "min_height"],
                        0
                    ],
                    "fill-extrusion-opacity": 0.85
                }
            })
    style["layers"] = new_layers
    return style

def main():
    with open(COLORFUL_SRC, "r", encoding="utf-8") as f:
        data = json.load(f)

    # 1. Base Google Maps style
    google_style = apply_google_cartography(dict(data))
    with open(GOOGLE_DEST, "w", encoding="utf-8") as f:
        json.dump(google_style, f, indent=2, ensure_ascii=False)
    print(f"Created Google Maps style template at {GOOGLE_DEST}")

    # 2. Google Maps Terrain style
    google_terrain_dir = ROOT / "styles" / "google-maps-terrain"
    google_terrain_dir.mkdir(parents=True, exist_ok=True)
    google_terrain_dest = google_terrain_dir / "style.json"

    terrain_style = apply_google_cartography(json.loads(json.dumps(data)))
    terrain_style["name"] = "hulu-google-maps-terrain"
    terrain_style.setdefault("sources", {})["elevation"] = {
        "type": "raster-dem",
        "encoding": "terrarium",
        "tiles": ["http://localhost:8090/v1/tiles/elevation/{z}/{x}/{y}.png"],
        "minzoom": 0,
        "maxzoom": 14
    }

    # Insert hillshade layer after landcover
    terrain_layers = []
    for layer in terrain_style.get("layers", []):
        terrain_layers.append(layer)
        if layer.get("id") in {"landcover", "background"}:
            terrain_layers.append({
                "id": "hillshade",
                "type": "hillshade",
                "source": "elevation",
                "paint": {
                    "hillshade-exaggeration": 0.25,
                    "hillshade-shadow-color": "rgb(40,40,60)",
                    "hillshade-highlight-color": "rgb(255,255,255)",
                    "hillshade-illumination-anchor": "map",
                    "hillshade-method": "combined",
                    "hillshade-illumination-direction": 315,
                    "hillshade-illumination-altitude": 45
                }
            })
    terrain_style["layers"] = terrain_layers

    with open(google_terrain_dest, "w", encoding="utf-8") as f:
        json.dump(terrain_style, f, indent=2, ensure_ascii=False)
    print(f"Created Google Maps Terrain style template at {google_terrain_dest}")

    # 3. Google Maps Hybrid style (Clean Satellite imagery + Place & Street Labels + Teardrop Pins ONLY)
    google_hybrid_dir = ROOT / "styles" / "google-maps-hybrid"
    google_hybrid_dir.mkdir(parents=True, exist_ok=True)
    google_hybrid_dest = google_hybrid_dir / "style.json"

    hybrid_style = apply_google_cartography(json.loads(json.dumps(data)))
    hybrid_style["name"] = "hulu-google-maps-hybrid"
    hybrid_style.setdefault("sources", {})["satellite"] = {
        "type": "raster",
        "tiles": ["http://localhost:8090/v1/tiles/satellite/{z}/{x}/{y}.jpg"],
        "minzoom": 0,
        "maxzoom": 19
    }

    hybrid_layers = []
    for layer in hybrid_style.get("layers", []):
        lid = layer.get("id", "")
        ltype = layer.get("type", "")
        paint = layer.setdefault("paint", {})

        if lid == "background":
            hybrid_layers.append(layer)
            hybrid_layers.append({
                "id": "satellite-raster",
                "type": "raster",
                "source": "satellite",
                "paint": {
                    "raster-opacity": 1.0
                }
            })
            continue

        # Hide solid land/water fills & building fills so real aerial photos stay 100% clean
        if ltype in {"fill", "fill-extrusion"}:
            paint["fill-opacity"] = 0.0
            paint["fill-extrusion-opacity"] = 0.0
            continue

        # Hide ALL vector line layers (road lines, casings, boundary outlines) in hybrid satellite view
        if ltype == "line":
            paint["line-opacity"] = 0.0
            continue

        # Place names, street labels & symbols on satellite:
        # Crisp white text with dark shadow halo for legibility over satellite photos
        if ltype == "symbol":
            paint["text-color"] = "rgb(255,255,255)"
            paint["text-halo-color"] = "rgba(0,0,0,0.85)"
            paint["text-halo-width"] = 2.0

        hybrid_layers.append(layer)

    hybrid_style["layers"] = hybrid_layers

    with open(google_hybrid_dest, "w", encoding="utf-8") as f:
        json.dump(hybrid_style, f, indent=2, ensure_ascii=False)
    print(f"Created Google Maps Hybrid style template at {google_hybrid_dest}")

if __name__ == "__main__":
    main()
