import {onNavigate, type OnNavigate} from '$app/navigation'

const postRoute = '/[category]/[slug]'
const listRoutes = new Set(['/', '/[category]', '/search'])

export function isLowPowerDevice() {
  const {deviceMemory, hardwareConcurrency} = navigator as Navigator & {deviceMemory?: number}
  return (deviceMemory ?? Infinity) <= 2 || (hardwareConcurrency ?? Infinity) <= 2
}

function shouldAnimate(navigation: OnNavigate) {
  return (
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
    !isLowPowerDevice() &&
    !(navigation.type === 'popstate' && /iPhone|iPad|iPod/.test(navigator.userAgent))
  )
}

function findPostLink(pathname: string) {
  return document.querySelector(`a.post-list-item[href="${CSS.escape(pathname)}"]`)
}

export function setupViewTransition() {
  let clearPrevious: (() => void) | undefined

  onNavigate((navigation) => {
    if (navigation.shallow) return
    clearPrevious?.()
    if (!shouldAnimate(navigation)) return

    const {from, to} = navigation
    const fromPost = from?.route.id === postRoute
    const toPost = to?.route.id === postRoute
    const toList = listRoutes.has(to?.route.id ?? '')
    const fadeOnly = fromPost && toList && navigation.type === 'popstate' && navigation.delta < 0
    const root = document.documentElement

    root.classList.toggle('view-transition-fade-only', fadeOnly)
    const outgoing = toPost && listRoutes.has(from?.route.id ?? '') ? findPostLink(to.url.pathname) : null
    outgoing?.classList.add('transitioning-post')

    // Two different articles must not share a title or image in the old snapshot.
    const switchingPosts = fromPost && toPost && from.url.pathname !== to.url.pathname
    root.classList.toggle('switching-posts', switchingPosts)

    return new Promise<void>((resolve) => {
      let returningLink: Element | null = null
      const transition = document.startViewTransition(async () => {
        outgoing?.classList.remove('transitioning-post')
        root.classList.remove('switching-posts')
        resolve()
        await navigation.complete
        if (fromPost && toList && !fadeOnly) {
          returningLink = findPostLink(from.url.pathname)
          returningLink?.classList.add('transitioning-post')
        }
      })

      const cleanup = () => {
        if (clearPrevious !== cleanup) return
        clearPrevious = undefined
        returningLink?.classList.remove('transitioning-post')
        root.classList.remove('view-transition-fade-only', 'switching-posts')
      }
      clearPrevious = cleanup
      transition.finished.then(cleanup, cleanup)
    })
  })
}
