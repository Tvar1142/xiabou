import { BookOpen, Compass, Dumbbell, House, Languages, Settings as Cog } from 'lucide-react'
import { Component, useEffect, type ReactNode } from 'react'
import type { Mode } from './lib/practice'
import { useRoute } from './lib/route'
import { todayPlan } from './lib/stats'
import { useStore } from './lib/store'
import { WordProvider } from './components/word'
import { Chart } from './screens/Chart'
import { Dictionary } from './screens/Dictionary'
import { Ear, EarList } from './screens/Ear'
import { Home } from './screens/Home'
import { Learn } from './screens/Learn'
import { LessonScreen, Missing } from './screens/Lesson'
import { Library } from './screens/Library'
import { MyText } from './screens/MyText'
import { OpenNote, WriteNote } from './screens/Note'
import { Placement } from './screens/Placement'
import { Cards, Drill, Practice, TraceScreen } from './screens/Practice'
import { ProgressScreen } from './screens/Progress'
import { Settings } from './screens/Settings'
import { Tale, TaleList } from './screens/Tales'
import { Welcome } from './screens/Welcome'

const TABS = [['home', 'Home', House], ['learn', 'Learn', Compass], ['practice', 'Practice', Dumbbell], ['read', 'Read', BookOpen], ['dictionary', 'Dictionary', Languages]] as const

function useTheme() {
  const theme = useStore((s) => s.settings.theme), face = useStore((s) => s.settings.face), size = useStore((s) => s.settings.size)
  useEffect(() => {
    const root = document.documentElement, mq = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => root.classList.toggle('dark', theme === 'dark' || (theme === 'system' && (root.dataset.theme ? root.dataset.theme === 'dark' : mq.matches)))
    apply(); mq.addEventListener('change', apply)
    const ob = new MutationObserver(apply); ob.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => { mq.removeEventListener('change', apply); ob.disconnect() }
  }, [theme])
  useEffect(() => { document.documentElement.classList.toggle('kai', face === 'kai') }, [face])
  useEffect(() => {
    const st = document.documentElement.style
    st.setProperty('--zscale', String(size))
    // Writing-book cells are large already, so they grow less and still fit a phone.
    st.setProperty('--zcell', String(1 + (size - 1) * 0.3))
  }, [size])
}

function Shell({ tab, children }: { tab: string; children: ReactNode }) {
  const s = useStore(), due = todayPlan(s, Date.now()).cards
  return (
    <div className="mx-auto max-w-[1240px] min-[900px]:grid min-[900px]:grid-cols-[212px_minmax(0,1fr)]">
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] min-[900px]:sticky min-[900px]:top-0 min-[900px]:h-dvh min-[900px]:border-r min-[900px]:border-t-0 min-[900px]:bg-transparent min-[900px]:px-4 min-[900px]:py-7">
        <p className="mb-6 hidden px-3 min-[900px]:block"><span className="zh text-[2.1rem] leading-none text-jade-deep">小步</span></p>
        <ul className="mx-auto grid max-w-[620px] grid-cols-5 min-[900px]:flex min-[900px]:flex-col min-[900px]:gap-1">{TABS.map(([id, name, Icon]) => { const on = tab === id; return (
          <li key={id}><a href={'#' + id} aria-current={on ? 'page' : undefined} className={`relative flex min-h-[62px] flex-col items-center justify-center gap-0.5 text-[.86rem] font-bold min-[900px]:min-h-[50px] min-[900px]:flex-row min-[900px]:justify-start min-[900px]:gap-3 min-[900px]:rounded-2xl min-[900px]:px-3 min-[900px]:text-[1.08rem] ${on ? 'text-jade-deep min-[900px]:bg-mist' : 'text-soft'}`}><span className={`grid h-8 w-14 place-items-center rounded-full min-[900px]:w-auto ${on ? 'bg-mist' : ''}`}><Icon size={23} strokeWidth={on ? 2.4 : 2} /></span>{name}{id === 'practice' && due > 0 && <span className="absolute left-1/2 top-1 ml-2 grid h-5 min-w-5 place-items-center rounded-full bg-terra px-1 text-[.78rem] leading-none text-on-terra min-[900px]:static min-[900px]:ml-auto" aria-label={`${due} due`}>{due > 99 ? '99+' : due}</span>}</a></li>) })}
          <li className="hidden min-[900px]:block"><a href="#prefs" aria-current={tab === 'prefs' ? 'page' : undefined} className={`flex min-h-[50px] items-center gap-3 rounded-2xl px-3 text-[1.08rem] font-bold ${tab === 'prefs' ? 'bg-mist text-jade-deep' : 'text-soft'}`}><Cog size={23} /> Settings</a></li></ul>
      </nav>
      <main className="min-w-0 pb-[calc(66px+env(safe-area-inset-bottom))] min-[900px]:pb-6">{children}</main>
    </div>
  )
}

/** If a screen fails, say so and offer a way out. Saved progress is never touched. */
class Guard extends Component<{ children: ReactNode; at: string }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidUpdate(prev: { at: string }) { if (prev.at !== this.props.at && this.state.failed) this.setState({ failed: false }) }
  render() {
    if (!this.state.failed) return this.props.children
    return <main className="mx-auto max-w-[480px] px-5 py-24 text-center"><h1 className="text-2xl font-extrabold">This screen couldn’t open</h1><p className="mt-2 text-soft">Your progress is safe. Go home and try again.</p><a href="#home" className="btn btn-main mt-6">Go home</a></main>
  }
}

export default function App() {
  useTheme()
  const route = useRoute(), started = useStore((s) => s.started)
  useEffect(() => { if (route !== 'learn') window.scrollTo(0, 0) }, [route])
  const [head, ...rest] = route.split('-'), tail = rest.join('-')
  let page: ReactNode
  // A note opens for anyone, even before they have started the course.
  if (route.startsWith('note/')) page = <OpenNote code={route.slice(5)} />
  else if (!started && route !== 'placement' && route !== 'write') page = <Welcome />
  else switch (head) {
    case 'home': page = <Shell tab="home"><Home /></Shell>; break
    case 'learn': page = <Shell tab="learn"><Learn /></Shell>; break
    case 'practice': page = <Shell tab="practice"><Practice /></Shell>; break
    case 'read': page = <Shell tab="read"><Library /></Shell>; break
    case 'dictionary': page = <Shell tab="dictionary"><Dictionary /></Shell>; break
    case 'prefs': page = <Shell tab="prefs"><Settings /></Shell>; break
    case 'progress': page = <Shell tab="home"><ProgressScreen /></Shell>; break
    case 'write': page = <WriteNote />; break
    case 'tales': page = <TaleList />; break
    case 'tale': page = <Tale key={tail} id={Number(tail)} />; break
    case 'mine': page = <MyText />; break
    case 'chart': page = <Chart />; break
    case 'lesson': page = <LessonScreen key={tail} id={tail} />; break
    case 'drill': page = <Drill key={tail} mode={rest[0] as Mode} from={rest[1] ?? 'mine'} />; break
    case 'cards': page = <Cards key={tail} deck={tail} />; break
    case 'ear': page = tail ? <Ear key={tail} id={tail} /> : <EarList />; break
    case 'trace': page = <TraceScreen />; break
    case 'placement': page = <Placement />; break
    default: page = <Missing />
  }
  return <Guard at={route}><WordProvider>{page}</WordProvider></Guard>
}
