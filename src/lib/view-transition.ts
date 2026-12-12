import {browser} from '$app/env'
import {onNavigate, type OnNavigate} from '$app/navigation'
import {onDestroy} from 'svelte'
import type {Action} from 'svelte/action'

type NavigationEvent = {navigation: OnNavigate}
type TransitionNode = HTMLElement | SVGElement

type TransitionActionContext = NavigationEvent & {node: TransitionNode; isInViewport: boolean}

export interface TransitionActionOptions {
  name: string | ((context: TransitionActionContext) => string)
  classes?: string[] | ((context: TransitionActionContext) => string[] | undefined)
  shouldApply?: boolean | ((context: TransitionActionContext) => boolean)
  applyImmediately?: boolean | ((context: TransitionActionContext) => boolean)
}

type TransitionActionParameter = string | TransitionActionOptions
type NavigationCallback = (event: NavigationEvent) => void

const beforeTransitionCallbacks = new Set<NavigationCallback>()
const afterNavigationCallbacks = new Set<NavigationCallback>()
const transitionFinishedCallbacks = new Set<() => void>()
const transitionThumbnails = new WeakMap<ViewTransition, HTMLCanvasElement>()
let navigationHookRegistered = false

function isReturningToPostList(navigation: OnNavigate) {
  return (
    navigation.type === 'popstate' &&
    navigation.delta < 0 &&
    navigation.from?.route.id === '/[category]/[slug]' &&
    ['/', '/[category]', '/search'].includes(navigation.to?.route.id ?? '')
  )
}

function shouldUseViewTransitions(navigation: OnNavigate) {
  if (!document.startViewTransition) return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  if (navigation.type === 'popstate' && /iPhone|iPad|iPod/.test(navigator.userAgent)) return false

  const navigatorInfo = navigator as Navigator & {deviceMemory?: number; hardwareConcurrency?: number}

  if (navigatorInfo.deviceMemory && navigatorInfo.deviceMemory <= 2) return false
  if (navigatorInfo.hardwareConcurrency && navigatorInfo.hardwareConcurrency <= 2) return false

  return true
}

function dispatch(callbacks: Set<NavigationCallback>, navigation: OnNavigate) {
  for (const callback of callbacks) callback({navigation})
}

function finishTransition() {
  for (const callback of transitionFinishedCallbacks) callback()
  transitionFinishedCallbacks.clear()
}

function addTransitionCleanup(cleanup: () => void) {
  let pending = true
  const trackedCleanup = () => {
    if (!pending) return

    pending = false
    transitionFinishedCallbacks.delete(trackedCleanup)
    cleanup()
  }

  transitionFinishedCallbacks.add(trackedCleanup)

  return trackedCleanup
}

function capturePostThumbnail(navigation: OnNavigate) {
  if (navigation.to?.route.id !== '/[category]/[slug]') return

  const path = CSS.escape(navigation.to.url.pathname)
  const image = document.querySelector<HTMLImageElement>(`img[data-post-thumbnail="${path}"]`)
  if (!image?.complete || !image.naturalWidth || !image.naturalHeight) return

  // Copy the ready thumbnail at its native size so the new page can paint it immediately.
  const thumbnail = document.createElement('canvas')
  thumbnail.width = image.naturalWidth
  thumbnail.height = image.naturalHeight
  thumbnail.setAttribute('aria-hidden', 'true')
  const context = thumbnail.getContext('2d')
  if (!context) return
  context.drawImage(image, 0, 0)
  return thumbnail
}

export function takeTransitionThumbnail(transition: ViewTransition) {
  const thumbnail = transitionThumbnails.get(transition)
  transitionThumbnails.delete(transition)
  return thumbnail
}

function registerNavigationHook() {
  if (!browser || navigationHookRegistered) return

  navigationHookRegistered = true
  let fadeTransition: ViewTransition | undefined

  onNavigate((navigation) => {
    if (navigation.shallow) return
    if (!shouldUseViewTransitions(navigation)) return

    const fadeOnly = isReturningToPostList(navigation)
    const root = document.documentElement
    root.classList.toggle('view-transition-fade-only', fadeOnly)

    return new Promise<void>((resolve) => {
      if (!fadeOnly) dispatch(beforeTransitionCallbacks, navigation)

      const thumbnail = fadeOnly ? undefined : capturePostThumbnail(navigation)
      const viewTransition = document.startViewTransition!(async () => {
        resolve()
        await navigation.complete
        if (!fadeOnly) dispatch(afterNavigationCallbacks, navigation)
      })

      if (thumbnail) transitionThumbnails.set(viewTransition, thumbnail)

      fadeTransition = fadeOnly ? viewTransition : undefined

      if (fadeOnly) {
        const clearFade = () => {
          if (fadeTransition !== viewTransition) return
          fadeTransition = undefined
          root.classList.remove('view-transition-fade-only')
        }
        viewTransition.ready.then(clearFade, clearFade)
      } else {
        viewTransition.finished.then(finishTransition, finishTransition)
      }
    })
  })
}

function createActionContext(navigation: OnNavigate, node: TransitionNode): TransitionActionContext {
  let visible: boolean | undefined
  return {
    navigation,
    node,
    // Most transitions only inspect the destination route. Avoid forcing layout for them.
    get isInViewport() {
      if (visible === undefined) {
        const {top, bottom} = node.getBoundingClientRect()
        visible = top < window.innerHeight && bottom > 0
      }
      return visible
    },
  }
}

function resolveOption<T>(value: T | ((context: TransitionActionContext) => T), context: TransitionActionContext) {
  return typeof value === 'function' ? (value as (context: TransitionActionContext) => T)(context) : value
}

function applyTransitionName(node: TransitionNode, options: TransitionActionOptions, context: TransitionActionContext) {
  const name = resolveOption(options.name, context)
  const classes = options.classes ? resolveOption(options.classes, context) : undefined

  node.style.setProperty('view-transition-name', name)

  if (classes?.length) document.documentElement.classList.add(...classes)

  return addTransitionCleanup(() => {
    node.style.removeProperty('view-transition-name')
    if (classes?.length) document.documentElement.classList.remove(...classes)
  })
}

export function setupViewTransition() {
  registerNavigationHook()

  const componentCleanups = new Set<() => void>()
  const pendingTransitionCleanups = new Set<() => void>()

  const transition: Action<TransitionNode, TransitionActionParameter> = (node, initialOptions) => {
    let options = initialOptions
    let activeCleanup: (() => void) | undefined
    const actionCleanups = new Set<() => void>()

    const clearListeners = () => {
      for (const cleanup of actionCleanups) cleanup()

      actionCleanups.clear()
      activeCleanup?.()
      activeCleanup = undefined
      node.style.removeProperty('view-transition-name')
    }

    const setup = () => {
      clearListeners()

      if (typeof options === 'string') {
        node.style.setProperty('view-transition-name', options)
        return
      }

      const objectOptions = options

      const beforeTransition: NavigationCallback = ({navigation}) => {
        const context = createActionContext(navigation, node)

        const shouldApply =
          objectOptions.shouldApply === undefined ? true : resolveOption(objectOptions.shouldApply, context)

        if (shouldApply) activeCleanup = applyTransitionName(node, objectOptions, context)
      }

      const afterNavigation: NavigationCallback = ({navigation}) => {
        const context = createActionContext(navigation, node)

        const applyImmediately =
          objectOptions.applyImmediately === undefined ? false : resolveOption(objectOptions.applyImmediately, context)

        if (applyImmediately) activeCleanup = applyTransitionName(node, objectOptions, context)
      }

      beforeTransitionCallbacks.add(beforeTransition)
      afterNavigationCallbacks.add(afterNavigation)
      actionCleanups.add(() => beforeTransitionCallbacks.delete(beforeTransition))
      actionCleanups.add(() => afterNavigationCallbacks.delete(afterNavigation))
    }

    setup()

    return {
      update(nextOptions) {
        options = nextOptions
        setup()
      },
      destroy: clearListeners,
    }
  }

  function classes(resolveClasses: string[] | ((event: NavigationEvent) => string[] | undefined)) {
    const beforeTransition: NavigationCallback = (event) => {
      const classNames = typeof resolveClasses === 'function' ? resolveClasses(event) : resolveClasses

      if (!classNames?.length) return

      document.documentElement.classList.add(...classNames)

      let cleanup: () => void

      cleanup = addTransitionCleanup(() => {
        pendingTransitionCleanups.delete(cleanup)
        document.documentElement.classList.remove(...classNames)
      })

      pendingTransitionCleanups.add(cleanup)
    }

    beforeTransitionCallbacks.add(beforeTransition)
    componentCleanups.add(() => beforeTransitionCallbacks.delete(beforeTransition))
  }

  onDestroy(() => {
    for (const cleanup of componentCleanups) cleanup()
    for (const cleanup of pendingTransitionCleanups) cleanup()
  })

  return {transition, classes}
}
