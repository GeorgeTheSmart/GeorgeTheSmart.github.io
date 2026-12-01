import { useLayoutEffect, type RefObject } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { sceneTarget } from './store'

/** Sets the 3D scene layout while the section is in the middle of the viewport. */
export function useSceneMode(ref: RefObject<HTMLElement | null>, mode: number, colors?: [string, string]) {
  useLayoutEffect(() => {
    if (!ref.current) return
    const apply = () => {
      sceneTarget.mode = mode
      if (colors) {
        sceneTarget.colorA.set(colors[0])
        sceneTarget.colorB.set(colors[1])
      }
    }
    const st = ScrollTrigger.create({
      trigger: ref.current,
      start: 'top 55%',
      end: 'bottom 45%',
      onEnter: apply,
      onEnterBack: apply,
    })
    return () => st.kill()
  }, [ref, mode, colors])
}

/** gsap.context bound to a ref; cleans up on unmount. */
export function useGsap(ref: RefObject<HTMLElement | null>, fn: (self: gsap.Context) => void, deps: unknown[] = []) {
  useLayoutEffect(() => {
    if (!ref.current) return
    const ctx = gsap.context(fn, ref.current)
    return () => ctx.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
