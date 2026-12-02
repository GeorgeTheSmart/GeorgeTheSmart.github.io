import Hero from '../sections/Hero'
import About from '../sections/About'
import Work from '../sections/Work'
import Engine from '../sections/Engine'
import Process from '../sections/Process'
import Contact from '../sections/Contact'

export default function Home({ ready }: { ready: boolean }) {
  return (
    <main>
      <Hero ready={ready} />
      <About />
      <Work />
      <Engine />
      <Process />
      <Contact />
    </main>
  )
}
