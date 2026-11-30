/** Local fallbacks when remote/story images are missing or fail to load. */
export const PLACEHOLDER_IMAGES = [
  '/assets/placeholders/story-a.jpg',
  '/assets/placeholders/story-b.jpg',
] as const

export function placeholderForKey(key: string | number | null | undefined): string {
  const s = String(key ?? 'story')
  let hash = 0
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0
  }
  return PLACEHOLDER_IMAGES[hash % PLACEHOLDER_IMAGES.length]
}
