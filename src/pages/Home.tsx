import Hero from '../sections/Hero'
import About from '../sections/About'
import Story from '../sections/Story'
import StoryRail from '../components/StoryRail'
import Process from '../sections/Process'
import Contact from '../sections/Contact'

export default function Home({ ready }: { ready: boolean }) {
  return (
    <main id="main" tabIndex={-1}>
      <Hero ready={ready} />
      <About />
      <Story />
      <Process />
      <Contact />
      <StoryRail />
    </main>
  )
}
