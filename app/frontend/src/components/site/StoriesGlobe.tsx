import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import maplibregl, { type GeoJSONSource, type Map as MapLibreMap, type MapLayerMouseEvent } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { StorySummary } from '@/lib/api'
import { fanOutCoords, resolveStoryCoords } from '@/lib/country-centroids'
import { cn } from '@/lib/utils'

const STYLE_URL = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json'
const ACCENT = '#B23A1E'
const SOURCE_ID = 'jm-stories'
const LAYER_GLOW = 'jm-stories-glow'
const LAYER_DOTS = 'jm-stories-dots'
const LAYER_LABELS = 'jm-stories-labels'
/** Degrees of longitude per second while auto-rotating. */
const SPIN_DEG_PER_SEC = 2.4

type StoryFeatureProps = {
  id: number
  slug: string
  title: string
  country: string
  theme: string
  outlet: string
}

type StoryFeature = {
  type: 'Feature'
  properties: StoryFeatureProps
  geometry: { type: 'Point'; coordinates: [number, number] }
}

type StoryFeatureCollection = {
  type: 'FeatureCollection'
  features: StoryFeature[]
}

function toFeatureCollection(stories: StorySummary[]): StoryFeatureCollection {
  const resolved: { story: StorySummary; lat: number; lng: number }[] = []
  for (const story of stories) {
    const coords = resolveStoryCoords(story.country, story.lat, story.lng)
    if (!coords) continue
    resolved.push({ story, lat: coords.lat, lng: coords.lng })
  }

  // Group exact coordinates so stacked pins (same city/country) can fan out.
  const buckets = new Map<string, number>()
  const indices = new Map<string, number>()
  for (const item of resolved) {
    const key = `${item.lat.toFixed(4)},${item.lng.toFixed(4)}`
    buckets.set(key, (buckets.get(key) ?? 0) + 1)
  }

  const features: StoryFeature[] = []
  for (const item of resolved) {
    const key = `${item.lat.toFixed(4)},${item.lng.toFixed(4)}`
    const size = buckets.get(key) ?? 1
    const index = indices.get(key) ?? 0
    indices.set(key, index + 1)
    const coords = fanOutCoords(item.lat, item.lng, index, size)
    features.push({
      type: 'Feature',
      properties: {
        id: item.story.id,
        slug: item.story.slug,
        title: item.story.title,
        country: item.story.country,
        theme: item.story.theme,
        outlet: item.story.outlet,
      } satisfies StoryFeatureProps,
      geometry: {
        type: 'Point',
        coordinates: [coords.lng, coords.lat],
      },
    })
  }
  return { type: 'FeatureCollection', features }
}

function applyLightSky(map: MapLibreMap) {
  try {
    map.setSky({
      'sky-color': '#ffffff',
      'sky-horizon-blend': 0.06,
      'horizon-color': '#f7f7f7',
      'horizon-fog-blend': 0.1,
      'fog-color': '#ffffff',
      'fog-ground-blend': 0.65,
    })
  } catch {
    // Older builds may not support setSky; globe still works.
  }
}

export default function StoriesGlobe({
  stories,
  className,
}: {
  stories: StorySummary[]
  className?: string
}) {
  const navigate = useNavigate()
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const popupRef = useRef<maplibregl.Popup | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const geojson = useMemo(() => toFeatureCollection(stories), [stories])
  const navigateRef = useRef(navigate)
  navigateRef.current = navigate

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    let cancelled = false
    let spinId = 0
    let lastTs = 0
    let userInteracting = false
    /** True while a story popover is open — rotation stays off until it closes. */
    let selectionOpen = false
    const container = containerRef.current

    const map = new maplibregl.Map({
      container,
      style: STYLE_URL,
      center: [12, 18],
      zoom: 1.95,
      minZoom: 1.25,
      maxZoom: 8,
      attributionControl: { compact: true },
      pitch: 0,
      maxPitch: 0,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      fadeDuration: 0,
      renderWorldCopies: false,
    })
    mapRef.current = map

    const spin = (ts: number) => {
      if (cancelled || selectionOpen) {
        spinId = 0
        return
      }
      if (!lastTs) lastTs = ts
      const dt = Math.min(0.05, (ts - lastTs) / 1000)
      lastTs = ts
      if (!userInteracting && !document.hidden) {
        const center = map.getCenter()
        map.jumpTo({ center: [center.lng + SPIN_DEG_PER_SEC * dt, center.lat] })
      }
      spinId = window.requestAnimationFrame(spin)
    }

    const stopSpin = () => {
      selectionOpen = true
      userInteracting = true
      if (spinId) {
        window.cancelAnimationFrame(spinId)
        spinId = 0
      }
    }

    const startSpin = () => {
      if (cancelled || selectionOpen) return
      if (popupRef.current?.isOpen()) return
      userInteracting = false
      lastTs = 0
      if (!spinId) spinId = window.requestAnimationFrame(spin)
    }

    const onLoad = () => {
      if (cancelled) return
      try {
        map.setProjection({ type: 'globe' })
      } catch {
        // Flat map still usable if globe unsupported.
      }
      applyLightSky(map)

      map.addSource(SOURCE_ID, {
        type: 'geojson',
        data: geojson,
      })

      map.addLayer({
        id: LAYER_GLOW,
        type: 'circle',
        source: SOURCE_ID,
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 1.5, 12, 5, 22],
          'circle-color': ACCENT,
          'circle-opacity': 0.16,
          'circle-blur': 0.7,
        },
      })

      map.addLayer({
        id: LAYER_DOTS,
        type: 'circle',
        source: SOURCE_ID,
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 1.5, 5.5, 5, 9],
          'circle-color': ACCENT,
          'circle-opacity': 0.95,
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
        },
      })

      map.addLayer({
        id: LAYER_LABELS,
        type: 'symbol',
        source: SOURCE_ID,
        layout: {
          'text-field': ['get', 'country'],
          'text-size': 11,
          'text-offset': [0, 1.45],
          'text-anchor': 'top',
          'text-optional': true,
          'text-font': ['Open Sans Regular', 'Arial Unicode MS Regular'],
        },
        paint: {
          'text-color': '#404040',
          'text-halo-color': '#ffffff',
          'text-halo-width': 1.4,
        },
        minzoom: 2.4,
      })

      const popup = new maplibregl.Popup({
        closeButton: true,
        closeOnClick: false,
        offset: 16,
        className: 'jm-globe-popup',
        maxWidth: '280px',
      })
      popupRef.current = popup

      popup.on('close', () => {
        // Defer so a same-tick re-open (another red-dot click) keeps spin off.
        window.requestAnimationFrame(() => {
          if (cancelled || popup.isOpen()) return
          selectionOpen = false
          userInteracting = false
          startSpin()
        })
      })

      const showSelectionPopup = (e: MapLayerMouseEvent) => {
        const feature = e.features?.[0]
        if (!feature || feature.geometry.type !== 'Point') return
        const props = feature.properties as StoryFeatureProps
        const [lng, lat] = feature.geometry.coordinates as [number, number]
        popup
          .setLngLat([lng, lat])
          .setHTML(
            `<div class="jm-globe-card">
              <p class="jm-globe-card__meta">${escapeHtml(props.theme)} · ${escapeHtml(props.country)}</p>
              <p class="jm-globe-card__title">${escapeHtml(props.title)}</p>
              <button type="button" class="jm-globe-card__btn" data-slug="${escapeAttr(props.slug)}">Open story</button>
            </div>`,
          )
          .addTo(map)
      }

      map.on('mouseenter', LAYER_DOTS, () => {
        map.getCanvas().style.cursor = 'pointer'
      })
      map.on('mouseleave', LAYER_DOTS, () => {
        map.getCanvas().style.cursor = ''
      })

      map.on('click', LAYER_DOTS, (e) => {
        const feature = e.features?.[0]
        if (!feature || feature.geometry.type !== 'Point') return
        const [lng, lat] = feature.geometry.coordinates as [number, number]

        e.originalEvent?.stopPropagation()
        stopSpin()

        map.easeTo({
          center: [lng, lat],
          zoom: Math.max(map.getZoom(), 2.35),
          duration: 900,
          easing: (t) => 1 - Math.pow(1 - t, 3),
        })

        showSelectionPopup(e)
      })

      const onPopupClick = (ev: MouseEvent) => {
        const target = ev.target as HTMLElement | null
        const btn = target?.closest?.('button.jm-globe-card__btn[data-slug]') as HTMLButtonElement | null
        const slug = btn?.dataset.slug
        if (slug) navigateRef.current(`/stories/${slug}`)
      }
      container.addEventListener('click', onPopupClick)

      const pauseSpin = () => {
        if (selectionOpen) return
        userInteracting = true
      }
      const resumeInteraction = () => {
        if (selectionOpen) return
        userInteracting = false
        lastTs = 0
      }
      map.on('mousedown', pauseSpin)
      map.on('touchstart', pauseSpin)
      map.on('dragstart', pauseSpin)
      map.on('zoomstart', pauseSpin)
      map.on('mouseup', resumeInteraction)
      map.on('touchend', resumeInteraction)
      map.on('dragend', resumeInteraction)
      map.on('zoomend', resumeInteraction)

      spinId = window.requestAnimationFrame(spin)

      setReady(true)

      ;(map as MapLibreMap & { __jmCleanup?: () => void }).__jmCleanup = () => {
        container.removeEventListener('click', onPopupClick)
      }
    }

    map.on('load', onLoad)
    map.on('error', (e) => {
      const msg = e.error?.message || 'Map failed to load'
      if (/Failed to fetch|CORS|NetworkError/i.test(msg)) {
        setError('Could not load the basemap. Check your network connection.')
      }
    })

    return () => {
      cancelled = true
      selectionOpen = true
      window.cancelAnimationFrame(spinId)
      const cleanup = (map as MapLibreMap & { __jmCleanup?: () => void }).__jmCleanup
      cleanup?.()
      popupRef.current?.remove()
      popupRef.current = null
      map.remove()
      mapRef.current = null
    }
    // Intentionally mount once; story data updates via the next effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined
    source?.setData(geojson)
  }, [geojson, ready])

  return (
    <div className={cn('relative isolate overflow-hidden bg-white', className)}>
      <div
        ref={containerRef}
        className="absolute inset-0 h-full w-full bg-white"
        aria-label="Interactive globe of impact stories"
      />
      {!ready && !error && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white text-[14px] text-[#595959]">
          Loading globe…
        </div>
      )}
      {error && (
        <div className="absolute inset-x-0 bottom-6 z-10 mx-auto max-w-md rounded-md border border-[#E5E5E5] bg-white/95 px-4 py-3 text-center text-[13px] text-[#404040] shadow-sm">
          {error}
        </div>
      )}
      <style>{`
        .jm-globe-popup .maplibregl-popup-content {
          padding: 0;
          border-radius: 10px;
          border: 1px solid #E5E5E5;
          box-shadow: 0 8px 28px rgba(26, 26, 26, 0.12);
          background: #fff;
          overflow: hidden;
        }
        .jm-globe-popup .maplibregl-popup-tip {
          border-top-color: #fff;
        }
        .jm-globe-popup .maplibregl-popup-close-button {
          font-size: 18px;
          color: #595959;
          padding: 4px 8px;
        }
        .jm-globe-card {
          padding: 12px 14px;
          max-width: 260px;
        }
        .jm-globe-card__meta {
          margin: 0 0 4px;
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: ${ACCENT};
        }
        .jm-globe-card__title {
          margin: 0;
          font-family: Newsreader, Georgia, serif;
          font-size: 16px;
          line-height: 1.3;
          color: #1A1A1A;
        }
        .jm-globe-card__btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          margin-top: 10px;
          padding: 8px 12px;
          border: 0;
          border-radius: 6px;
          background: ${ACCENT};
          color: #fff;
          font-size: 13px;
          font-weight: 600;
          line-height: 1;
          cursor: pointer;
        }
        .jm-globe-card__btn:hover {
          filter: brightness(0.95);
        }
        .jm-globe-card__btn:focus-visible {
          outline: 2px solid ${ACCENT};
          outline-offset: 2px;
        }
        .maplibregl-ctrl-attrib {
          background: rgba(255,255,255,0.75) !important;
          color: #737373;
          font-size: 10px;
        }
        .maplibregl-ctrl-attrib a { color: #595959; }
        .maplibregl-canvas {
          outline: none;
        }
      `}</style>
    </div>
  )
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function escapeAttr(value: string) {
  return escapeHtml(value).replace(/'/g, '&#39;')
}
