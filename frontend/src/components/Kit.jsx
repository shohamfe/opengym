import { platesPerSide } from '../lib/history.js'
import { fmtNum } from '../lib/format.js'
import { t } from '../lib/i18n.js'

// Real plate colours, [colour, height, width], biggest first.
const PLATE = {
  kg: { 25: ['#E5383B', 60, 15], 20: ['#3D63FF', 60, 14], 15: ['#FFC93C', 54, 12], 10: ['#17B07B', 46, 11], 5: ['#FFFFFF', 36, 9], 2.5: ['#E5383B', 28, 7], 1.25: ['#8D93A5', 22, 6] },
  lb: { 45: ['#3D63FF', 60, 15], 35: ['#FFC93C', 54, 13], 25: ['#17B07B', 48, 12], 10: ['#FFFFFF', 38, 10], 5: ['#E5383B', 30, 8], 2.5: ['#8D93A5', 22, 6] },
}
const BAR = /^(olympic )?barbell$/, STACK = /^(cable|leverage machine)$/
const ONE_SIDE = /\b(one|single)[ -](arm|leg|hand)/, ONE_DB = /goblet|pullover|concentration|sumo|russian|swing|plate/
/** How an exercise is loaded: bar, db, stack, or null when there is nothing worth drawing. */
export const kitOf = ex => BAR.test(ex.eq) ? 'bar' : ex.eq === 'dumbbell' ? 'db' : STACK.test(ex.eq) ? 'stack' : null

const PINS = 13
// What to load for the set in front of you, drawn. `top`: the heaviest you have used here, so
// the pin has somewhere to go (nobody tells the app how big the stack is).
export default function Kit({ ex, w, unit, perSide, step, top }) {
  const kit = kitOf(ex)
  if (!kit || !(w > 0)) return null
  const kg = fmtNum(w), one = ONE_SIDE.test(ex.n)
  if (kit === 'bar') {
    const p = platesPerSide(w, unit), n = {}
    p?.plates.forEach(x => { n[x] = (n[x] || 0) + 1 })
    const txt = Object.keys(n).map(Number).sort((a, b) => b - a).map(x => (n[x] > 1 ? n[x] + ' × ' : '') + fmtNum(x)).join(' + ')
    const side = dir => <div className={'side ' + dir}>{p?.plates.map((x, i) => {
      const [c, h, wd] = PLATE[unit === 'lb' ? 'lb' : 'kg'][x]
      return <i key={i + '-' + x} style={{ height: h, width: wd, background: c }} />
    })}</div>
    return <div className="kit"><div className="bar-k"><b />{side('l')}{side('r')}</div>
      <p>{txt ? t('{0} on each side', txt + ' ' + unit) + (p.rest > 0 ? ' (+' + fmtNum(p.rest) + ')' : '') : t('Empty bar')}</p></div>
  }
  if (kit === 'db') {
    const two = !perSide && !one && !ONE_DB.test(ex.n)
    const kgs = unit === 'lb' ? w / 2.2 : w, h = Math.min(60, 30 + kgs * .8)
    const head = <span className="d" style={{ height: h }}>{kg}</span>
    return <div className="kit"><div className="db-k">{(two ? [1, 2] : [1]).map(k => <div key={k}>{head}<b />{head}</div>)}</div>
      <p>{two ? t('{0} in each hand', kg + ' ' + unit) : t('One dumbbell, {0}', kg + ' ' + unit)}</p></div>
  }
  const two = perSide && !one
  const plate = Math.max(step, Math.max(top || 0, w) * 1.2 / PINS)
  const lvl = Math.min(PINS, Math.max(1, Math.round(w / plate)))
  return <div className="kit"><div className="st-k">{(two ? [1, 2] : [1]).map(k => <div key={k}>
    <div className="stack-k" style={{ width: two ? 52 : 104 }}>{Array.from({ length: PINS }, (_, i) => <i key={i} className={i < lvl ? 'on' : ''} />)}</div>
    <div className="pin" style={{ transform: `translateY(${(lvl - 1) * 6.7}px)` }}><i /><span className="d">{kg}</span></div>
  </div>)}</div>
    <p>{two ? t('{0} on each side, set both pins', kg + ' ' + unit) : t('Pin at {0}', kg + ' ' + unit)}</p></div>
}
