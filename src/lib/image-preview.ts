export const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

export function imageReady(image: HTMLImageElement) {
  return image.complete && image.naturalWidth > 0
}

export function scheduleImagePreview(image: HTMLImageElement, preview: HTMLImageElement) {
  if (imageReady(image)) return

  // Give the responsive image time to load from cache before requesting a thumbnail.
  const timer = setTimeout(() => {
    if (!preview.isConnected || imageReady(image)) return
    const {src, srcset} = preview.dataset
    if (srcset) preview.srcset = srcset
    if (src) preview.src = src
  }, 120)

  return () => clearTimeout(timer)
}
