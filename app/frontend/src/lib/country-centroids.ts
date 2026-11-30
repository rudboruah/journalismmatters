/** Approximate country centroids for stories missing explicit lat/lng. */
export const COUNTRY_CENTROIDS: Record<string, [number, number]> = {
  Germany: [51.16, 10.45],
  'United Kingdom': [54.7, -3.4],
  'United States': [39.8, -98.5],
  France: [46.2, 2.2],
  Spain: [40.4, -3.7],
  Italy: [41.9, 12.6],
  Netherlands: [52.1, 5.3],
  Belgium: [50.5, 4.5],
  Sweden: [62.2, 15.0],
  Norway: [62.5, 10.0],
  Denmark: [56.0, 10.0],
  Poland: [52.1, 19.4],
  Ukraine: [48.4, 31.2],
  India: [22.0, 79.0],
  China: [35.9, 104.2],
  Japan: [36.2, 138.3],
  Australia: [-25.3, 133.8],
  Brazil: [-14.2, -51.9],
  Mexico: [23.6, -102.5],
  Canada: [56.1, -106.3],
  'South Africa': [-30.6, 22.9],
  Nigeria: [9.1, 8.7],
  Kenya: [0.0, 37.9],
  Colombia: [4.6, -74.3],
  Argentina: [-38.4, -63.6],
  Chile: [-35.7, -71.5],
  Israel: [31.0, 34.9],
  Lebanon: [33.9, 35.9],
  Turkey: [39.0, 35.2],
  Egypt: [26.8, 30.8],
  Indonesia: [-2.5, 118.0],
  Philippines: [12.9, 121.8],
  Pakistan: [30.4, 69.3],
  Bangladesh: [23.7, 90.4],
  Iceland: [64.96, -19.02],
  'Saudi Arabia': [23.89, 45.08],
  Yemen: [15.55, 48.52],
  'Democratic Republic of the Congo': [-4.04, 21.76],
  Congo: [-0.23, 15.83],
  DRC: [-4.04, 21.76],
  Ethiopia: [9.15, 40.49],
}

export function resolveStoryCoords(
  country: string,
  lat: number | null | undefined,
  lng: number | null | undefined,
): { lat: number; lng: number } | null {
  if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
    return { lat, lng }
  }
  const key = (country || '').trim()
  const c = COUNTRY_CENTROIDS[key]
  if (c) return { lat: c[0], lng: c[1] }
  const found = Object.entries(COUNTRY_CENTROIDS).find(([name]) => name.toLowerCase() === key.toLowerCase())
  if (!found) return null
  return { lat: found[1][0], lng: found[1][1] }
}

/**
 * Spread markers that share the same coordinates so stacked stories stay clickable.
 * Deterministic spiral based on feature index within a coordinate bucket.
 */
export function fanOutCoords(
  lat: number,
  lng: number,
  indexInBucket: number,
  bucketSize: number,
): { lat: number; lng: number } {
  if (bucketSize <= 1 || indexInBucket <= 0) return { lat, lng }
  const ring = Math.ceil(indexInBucket / 6)
  const angle = (indexInBucket * 2.4) % (Math.PI * 2)
  // ~0.35° ≈ 30–40 km — readable on the globe without drifting out of country.
  const radius = 0.35 * ring
  return {
    lat: lat + Math.sin(angle) * radius,
    lng: lng + Math.cos(angle) * radius,
  }
}
