import { useEffect } from 'react'
import { TLink } from '../components/Transition'
import { sceneTarget } from '../lib/store'

export default function NotFound() {
  useEffect(() => { sceneTarget.mode = 3; sceneTarget.colorA.set('#ff2e88'); sceneTarget.colorB.set('#ff5a1f') }, [])
  return (
    <main className="notfound section" id="main" tabIndex={-1}>
      <h1 className="big-title">404: lost in <em className="serif">space</em></h1>
      <TLink to="/" className="pill" label="Home">Take me home</TLink>
    </main>
  )
}
