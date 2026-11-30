"""Country / place coordinates for map pins when a story has no explicit lat/lng."""

from __future__ import annotations

import math
import re

# Approximate country centroids [lat, lng]. Names match nomination `country` strings.
COUNTRY_CENTROIDS: dict[str, tuple[float, float]] = {
    "Germany": (51.16, 10.45),
    "United Kingdom": (54.7, -3.4),
    "United States": (39.8, -98.5),
    "France": (46.2, 2.2),
    "Spain": (40.4, -3.7),
    "Italy": (41.9, 12.6),
    "Netherlands": (52.1, 5.3),
    "Belgium": (50.5, 4.5),
    "Sweden": (62.2, 15.0),
    "Norway": (62.5, 10.0),
    "Denmark": (56.0, 10.0),
    "Poland": (52.1, 19.4),
    "Ukraine": (48.4, 31.2),
    "India": (22.0, 79.0),
    "China": (35.9, 104.2),
    "Japan": (36.2, 138.3),
    "Australia": (-25.3, 133.8),
    "Brazil": (-14.2, -51.9),
    "Mexico": (23.6, -102.5),
    "Canada": (56.1, -106.3),
    "South Africa": (-30.6, 22.9),
    "Nigeria": (9.1, 8.7),
    "Kenya": (0.0, 37.9),
    "Colombia": (4.6, -74.3),
    "Argentina": (-38.4, -63.6),
    "Chile": (-35.7, -71.5),
    "Israel": (31.0, 34.9),
    "Lebanon": (33.9, 35.9),
    "Turkey": (39.0, 35.2),
    "Egypt": (26.8, 30.8),
    "Indonesia": (-2.5, 118.0),
    "Philippines": (12.9, 121.8),
    "Pakistan": (30.4, 69.3),
    "Bangladesh": (23.7, 90.4),
    "Iceland": (64.96, -19.02),
    "Saudi Arabia": (23.89, 45.08),
    "Yemen": (15.55, 48.52),
    "Democratic Republic of the Congo": (-4.04, 21.76),
    "Congo": (-0.23, 15.83),
    "DRC": (-4.04, 21.76),
    "Ethiopia": (9.15, 40.49),
    "Georgia": (32.17, -82.90),  # US state — US stories usually pass country=United States
    "California": (36.78, -119.42),
    "Ohio": (40.39, -82.76),
}


def _norm_country(country: str) -> str:
    return re.sub(r"\s+", " ", (country or "").strip())


def resolve_coords(
    country: str,
    *,
    lat: float | None = None,
    lng: float | None = None,
) -> tuple[float, float] | None:
    """Return (lat, lng). Prefer explicit values; else country centroid."""
    if lat is not None and lng is not None and math.isfinite(lat) and math.isfinite(lng):
        return (float(lat), float(lng))
    key = _norm_country(country)
    if not key:
        return None
    if key in COUNTRY_CENTROIDS:
        return COUNTRY_CENTROIDS[key]
    # Case-insensitive fallback
    lower = {k.lower(): v for k, v in COUNTRY_CENTROIDS.items()}
    return lower.get(key.lower())
