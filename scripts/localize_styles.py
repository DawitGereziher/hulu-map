"""Localize VersaTiles styles for Ethiopia local/SaaS map provider.

Reads each style's style.json, strips any BOM, rewrites glyphs, sprites (base,
icons, extras), and vector tile source URLs to point to the local gateway,
sets Ethiopia bounds, tunes POI zoom/collision rules, and writes
<style>/ethiopia.json cleanly.
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STYLES_DIR = ROOT / "styles"

ETHIOPIA_BOUNDS = [32.96722, 3.389192, 48.00545, 14.91626]

TARGET_STYLES = [
    "colorful",
    "colorful-dark",
    "natural",
    "natural-dark",
    "neutrino",
    "gray",
    "gray-dark",
    "muted",
    "muted-dark",
    "eclipse",
    "shadow",
    "toner",
    "toner-dark",
]

DEFAULT_GATEWAY_BASE = "http://localhost:8090/v1"


def tune_layer_cartography(layer: dict) -> None:
    lid = layer.get("id", "")
    layout = layer.setdefault("layout", {})

    if lid.startswith("poi-") or lid.startswith("label-"):
        if layer.get("type") == "symbol":
            layout.setdefault("text-optional", True)
            layout.setdefault("icon-allow-overlap", False)
            layout.setdefault("text-allow-overlap", False)

    # Progressive disclosure for dense street-level POIs
    if lid in {"poi-shop", "poi-man_made", "poi-emergency"}:
        layer["minzoom"] = max(layer.get("minzoom", 14), 15)
    elif lid.startswith("poi-"):
        layer["minzoom"] = max(layer.get("minzoom", 14), 14)


def localize_style(style_name: str, gateway_base: str = DEFAULT_GATEWAY_BASE) -> Path | None:
    src_path = STYLES_DIR / style_name / "style.json"
    if not src_path.exists():
        return None

    data = json.loads(src_path.read_text(encoding="utf-8-sig"))

    data["glyphs"] = f"{gateway_base}/assets/fonts/{{fontstack}}/{{range}}.pbf"

    data["sprite"] = [
        {"id": "base", "url": f"{gateway_base}/assets/sprites/base"},
        {"id": "icons", "url": f"{gateway_base}/assets/sprites/icons"},
        {"id": "extras", "url": f"{gateway_base}/assets/sprites/extras"},
    ]

    sources = data.get("sources", {})
    if "versatiles-shortbread" in sources:
        sb = sources["versatiles-shortbread"]
        sb["tiles"] = [f"{gateway_base}/tiles/base/{{z}}/{{x}}/{{y}}.pbf"]
        sb["bounds"] = ETHIOPIA_BOUNDS
        sb["minzoom"] = 0
        sb["maxzoom"] = 14

    if "elevation" in sources:
        elev = sources["elevation"]
        elev["tiles"] = [f"{gateway_base}/tiles/elevation/{{z}}/{{x}}/{{y}}"]
        elev["bounds"] = ETHIOPIA_BOUNDS

    if "satellite" in sources:
        sat = sources["satellite"]
        sat["tiles"] = [f"{gateway_base}/tiles/satellite/{{z}}/{{x}}/{{y}}.jpg"]
        sat["bounds"] = ETHIOPIA_BOUNDS

    for layer in data.get("layers", []):
        tune_layer_cartography(layer)

    out_path = STYLES_DIR / style_name / "ethiopia.json"
    out_path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return out_path


def main() -> None:
    generated = []
    style_dirs = sorted([d.name for d in STYLES_DIR.iterdir() if d.is_dir() and (d / "style.json").exists()])
    for name in style_dirs:
        out = localize_style(name)
        if out:
            generated.append(str(out.relative_to(ROOT)))
    print(f"Localized {len(generated)} styles: {', '.join(generated)}")


if __name__ == "__main__":
    main()
