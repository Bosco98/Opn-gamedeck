import type { lastLight } from './light/run.ts'
import { wake, quiet, effects } from './audio.ts'
import './style.css'
import { createStage } from './view/stage.ts'
import { race, step, type Skier } from './sim/world.ts'
import { finish, tangent } from './sim/course.ts'
import { Keys } from './input.ts'
import { createClock } from './loop.ts'
declare global {
  interface Window {
    deckScreen: () => string
  }
}
const keys = new Keys(),
  clock = createClock()
const panel = document.querySelector('main')!,
  hud = document.querySelector('header')!
let state = 'loading',
  run = race(false, false),
  before = run.skiers,
  dirty = true
window.deckScreen = () => state
let light: typeof lastLight | undefined
let sunset = false
async function launch(): Promise<void> {
  state = 'loading'
  panel.textContent = 'Loading Last Light…'
  try {
    light = (await import('./light/run.ts')).lastLight
    sunset = true
    resumeLight(true)
  } catch (error) {
    console.error(error)
    menu('title', 'Last Light', 'The course could not load.', [['Main menu', home]])
  }
}
function resumeLight(restart: boolean) {
  state = 'play'
  panel.hidden = true
  light?.begin(restart)
}
function retryLight() {
  resumeLight(true)
}
type Action = [string, () => void]
function menu(which: string, heading: string, text: string, items: Action[]) {
  if (sunset) light?.stop()
  quiet()
  state = which
  dirty = true
  keys.reset()
  panel.hidden = false
  hud.hidden = true
  panel.innerHTML = '<b>Fjordrush    /    Alpine descent</b><h1></h1><p></p>'
  panel.querySelector('h1')!.innerHTML = heading
  panel.querySelector('p')!.textContent = text
  for (const [label, click] of items) {
    const button = document.createElement('button')
    button.id = 'choice-' + label.toLowerCase().replaceAll(' ', '-')
    button.textContent = label
    button.setAttribute('aria-label', label)
    button.onclick = click
    panel.append(button)
  }
  const guide = document.createElement('small')
  guide.textContent =
    'A D  Carve   ·   W  Tuck   ·   S  Brake   ·   Space  Jump\nP2  Arrows + Enter   /   Pad  Stick + A   /   Esc  Pause'
  panel.append(guide)
  panel.querySelector('button')?.focus()
}
function select() {
  menu(
    'title',
    'Crown <span>Run</span>',
    'Link gates to multiply points. Aim for the center. Jump the orange ribbons. Earn gold at 2,000.',
    [
      ['Solo', () => start(false, true)],
      ['Two players', () => start(true, true)],
      ['Back', home],
    ],
  )
}
function home() {
  if (sunset) light?.stop()
  sunset = false
  run = race(false, false)
  before = run.skiers
  menu(
    'title',
    'Fjord<span>rush</span>',
    'Last Light · Solo sunset descent. Carve through 14 gates. Each miss adds 1.5 seconds.',
    [
      [
        'Last Light',
        () => {
          void launch()
        },
      ],
      ['Time trial', () => start(false, false)],
      ['Split screen', () => start(true, false)],
      ['Crown Run', select],
    ],
  )
}
function resume() {
  if (sunset) return resumeLight(false)
  wake()
  clock.reset()
  panel.hidden = true
  hud.hidden = false
  state = 'play'
  keys.reset()
}
function start(pair: boolean, crowns: boolean) {
  run = race(pair, crowns)
  before = run.skiers
  hud.innerHTML =
    '<section><output></output><strong></strong><aside></aside><i></i><em></em><meter max="1470"></meter></section>'.repeat(
      run.skiers.length,
    )
  resume()
}
function retry() {
  if (sunset) return retryLight()
  start(run.skiers.length === 2, run.crowns)
}
function pause() {
  menu(
    'pause',
    'Paused',
    sunset
      ? 'Last Light · Release steering to hold your line. Tuck on straights and brake before tight turns.'
      : run.crowns
        ? 'Chain up to four clean gates. Aim for the center to earn an extra 65 points.'
        : 'Tuck to go faster. Brake before a tight bend. A clean landing gives you speed.',
    [
      ['Resume', resume],
      ['Restart', retry],
      ['Main menu', home],
    ],
  )
}
function results() {
  const { skiers, crowns } = run
  const sorted = [...skiers].sort((a, b) => (crowns ? b.score - a.score : 0) || a.time - b.time)
  const winner = sorted[0]
  const medal =
    winner.score >= 2000 ? 'Gold' : winner.score >= 1400 ? 'Silver' : winner.score >= 800 ? 'Bronze' : 'Finish'
  const headline = skiers.length > 1 ? 'P' + (skiers.indexOf(winner) + 1) + ' wins' : crowns ? medal : 'Finish'
  const details = skiers.map(
    (p, i) => 'P' + (i + 1) + '   ' + p.time.toFixed(2) + ' s   /   ' + p.hits + ' gates   /   ' + p.score + ' pts',
  )
  if (skiers.length === 1) {
    const id = 'nordvik-1-' + String(crowns)
    const value = crowns ? winner.score : winner.time
    try {
      const old = localStorage.getItem(id)
      if (!old || (crowns ? value > Number(old) : value < Number(old))) {
        localStorage.setItem(id, String(value))
        details.push('Personal best')
      } else details.push('Best   ' + Number(old).toFixed(crowns ? 0 : 2) + (crowns ? ' pts' : ' s'))
    } catch {
      details.push('Records unavailable')
    }
  }
  menu('results', headline, details.join('\n'), [
    ['Race again', retry],
    ['Main menu', home],
  ])
}
function instruments(p: Skier, i: number) {
  const [score, hint, status, speed, progress, meter] = Array.from(hud.children[i].children)
  const next = run.flags[p.next],
    d = next ? next.s - p.s : 0
  const diff = next ? next.x - p.x : 0
  const arrow = Math.abs(diff) < 0.9 ? '' : diff < 0 ? '←  ' : '→  '
  const now = next?.vault && d * Math.hypot(1, tangent(p.s)) < p.speed * 0.64 && Math.abs(diff) < 2.4 && !p.air
  score.textContent =
    'P' + (i + 1) + '   /   ' + (run.crowns ? p.score + ' pts' : Math.max(0, p.time || run.elapsed).toFixed(2) + ' s')
  hint.textContent = p.time
    ? 'Finished'
    : next
      ? now
        ? 'Jump now'
        : arrow + (next.vault ? 'Jump   ' : 'Carve   ') + Math.ceil(d) + ' m'
      : 'Finish'
  hint.classList.toggle('hot', !!next?.vault)
  status.textContent = p.time
    ? ''
    : run.elapsed < 0
      ? String(Math.ceil(-run.elapsed))
      : p.until > run.elapsed
        ? p.note
        : p.draft
          ? 'Draft'
          : ''
  speed.textContent = Math.round(p.speed * 3.6) + ' km/h'
  progress.textContent = p.hits + ' / 16   ·   ' + Math.ceil(finish - p.s) + ' m'
  if (meter instanceof HTMLMeterElement) meter.value = p.s
}
function tick() {
  if (state !== 'play') return
  before = run.skiers.map((p) => ({ ...p }))
  step(
    run,
    run.skiers.map((_, i) => keys.read(i)),
  )
  if (run.elapsed > 0) run.skiers.forEach((p, i) => effects(p, before[i]))
  if (run.skiers.every((p) => p.time)) results()
}
addEventListener('keydown', (e) => {
  if (e.repeat || state === 'loading') return
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (state === 'play') pause()
    else if (state === 'pause') resume()
    else home()
  } else if (state === 'play' && sunset) {
    if (e.code === 'KeyR') retryLight()
    else light?.press(e.code)
  } else if (state === 'play') keys.press(e.code)
  else {
    const buttons = Array.from(panel.querySelectorAll('button'))
    const i = buttons.findIndex((b) => b === document.activeElement)
    if (e.code === 'Enter' || e.code === 'Space') buttons[Math.max(0, i)]?.click()
    else if (e.code.startsWith('Arrow'))
      buttons[(i + buttons.length + (['ArrowUp', 'ArrowLeft'].includes(e.code) ? -1 : 1)) % buttons.length]?.focus()
  }
  if (['Escape', 'Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
    e.preventDefault()
})
addEventListener('keyup', (e) => {
  keys.release(e.code)
  light?.release(e.code)
})
addEventListener('blur', () => {
  keys.reset()
  if (sunset && state === 'play') pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'play') pause()
})
async function boot() {
  const stage = await createStage(document.querySelector('canvas')!)
  stage.resize()
  home()
  addEventListener('resize', () => {
    stage.resize()
    dirty = true
  })
  let last = performance.now()
  function frame(t: number) {
    if (sunset && light) {
      if (state === 'play') {
        const result = light.frame(t)
        if (result)
          menu('results', 'Last Light', result, [
            ['Race again', retryLight],
            ['Main menu', home],
          ])
      }
      last = t
      requestAnimationFrame(frame)
      return
    }
    const active = state === 'play'
    const blend = active ? clock.advance((t - last) / 1000, tick) : 1
    last = t
    if (active || dirty) {
      stage.draw(run, before, blend, state === 'title')
      if (active) run.skiers.forEach(instruments)
      dirty = false
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
void boot().catch((error: unknown) => {
  console.error(error)
  panel.textContent = 'Could not load the mountain. Reload to try again.'
})
