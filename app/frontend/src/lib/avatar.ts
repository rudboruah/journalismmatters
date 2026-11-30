/** Client-side resize + compress before upload (keeps payloads small, JPEG preferred). */
export async function fileToAvatarDataUrl(file: File, maxEdge = 512, quality = 0.86): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file')
  if (file.size > 8 * 1024 * 1024) throw new Error('Image must be under 8MB before resize')

  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not process image')
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  const dataUrl = canvas.toDataURL('image/jpeg', quality)
  if (dataUrl.length > 1_500_000) throw new Error('Image is still too large after compression')
  return dataUrl
}

/** Wider hero images for public stories (admin upload). */
export async function fileToStoryImageDataUrl(file: File): Promise<string> {
  return fileToAvatarDataUrl(file, 1600, 0.84)
}
