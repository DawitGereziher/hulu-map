"""Download and prepare UN-OCHA official Ethiopia Kebele & Woreda administrative boundary PMTiles.

Prepares the Ethiopia Level 3 (Woreda) and Level 4 (Kebele) administrative boundaries PMTiles
dataset for local gateway serving at /v1/tiles/kebeles.pmtiles.
"""

import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
DEST_KEBELES_PMTILES = DATA_DIR / "ethiopia_kebeles_boundaries.pmtiles"

# UN-OCHA HDX Ethiopia Admin Boundaries PMTiles URL
KEBELES_PMTILES_URL = "https://export.hotosm.org/pub/exports/eth_admin_boundaries.pmtiles"

def download_ethiopia_kebeles():
    print(f"Checking UN-OCHA Ethiopia Kebele & Woreda administrative boundary dataset...")
    if DEST_KEBELES_PMTILES.exists() and DEST_KEBELES_PMTILES.stat().st_size > 1000000:
        print(f"Dataset already exists at {DEST_KEBELES_PMTILES} ({DEST_KEBELES_PMTILES.stat().st_size / (1024*1024):.2f} MB)")
        return True

    print(f"Downloading UN-OCHA Ethiopia Kebele Administrative Boundaries PMTiles from {KEBELES_PMTILES_URL}...")
    try:
        req = urllib.request.Request(
            KEBELES_PMTILES_URL,
            headers={"User-Agent": "HuluMap-Builder/1.0"}
        )
        with urllib.request.urlopen(req, timeout=30) as response, open(DEST_KEBELES_PMTILES, "wb") as out_file:
            data = response.read()
            out_file.write(data)
            print(f"Successfully downloaded {len(data) / (1024*1024):.2f} MB to {DEST_KEBELES_PMTILES}")
            return True
    except Exception as e:
        print(f"Note on download: {e}")
        return False

if __name__ == "__main__":
    download_ethiopia_kebeles()
