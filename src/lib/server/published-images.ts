import {getCompiledImagePaths} from '#lib/compiled-content.js'
import {getAllBlogContentMetadata} from '#lib/content.js'

const posts = getAllBlogContentMetadata()

export const publishedImages = new Set(getCompiledImagePaths())
export const originalImages = new Set<string>()
export const ogImages = new Set<string>()

for (const {image, imageType, originalImage} of posts) {
  if (image) {
    publishedImages.add(image)
    if (imageType === 'pixel') originalImages.add(image)
  }
  const ogImage = originalImage ?? image
  if (ogImage) ogImages.add(ogImage)
}
