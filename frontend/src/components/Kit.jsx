import { platesPerSide } from '../lib/history.js'
import { fmtNum } from '../lib/format.js'
import { t } from '../lib/i18n.js'

// Real plate colours, [colour, height, width], biggest first.
const PLATE = {
  kg: { 25: ['#E5383B', 60, 15], 20: ['#3D63FF', 60, 14], 15: ['#FFC93C', 54, 12], 10: ['#17B07B', 46, 11], 5: ['#FFFFFF', 36, 9], 2.5: ['#E5383B', 28, 7], 1.25: ['#8D93A5', 22, 6] },
  lb: { 45: ['#3D63FF', 60, 15], 35: ['#FFC93C', 54, 13], 25: ['#17B07B', 48, 12], 10: ['#FFFFFF', 38, 10], 5: ['#E5383B', 30, 8], 2.5: ['#8D93A5', 22, 6] },
}
const KIT = {
  barbell: 'bar', 'olympic barbell': 'bar', 'ez barbell': 'bar', 'smith machine': 'bar', 'sled machine': 'pile',
  dumbbell: 'db', kettlebell: 'kb', cable: 'stack', 'leverage machine': 'stack',
}
const ONE_SIDE = /\b(one|single)[ -](arm|leg|hand)/, ONE_DB = /goblet|pullover|concentration|sumo|russian|swing|plate/
// "Leverage machine" covers both weight stacks and machines you load with plates. These are the
// plate-loaded ones, read off what the workout shows (3D figure, else the picture).
const LEVER = {
  // each arm (or leg) moves on its own and gets its own plates: the logged weight is one arm's
  arms: ['0576', '0579', '0581', '0587', '1299', '1300', '1479', '2287', '2318', '2736', '9014'],
  // one lever with plates on both ends: the logged weight is the total, like a leg press
  pile: ['0578', '0582', '0594', '0604', '2289', '9001'],
  // a single post, or one arm at a time
  post: ['0571', '0588', '0590', '0593', '0600', '0603', '0606', '1347', '1349', '1351', '1356', '2285', '2288', '3200'],
}
const LEVER_KIT = Object.fromEntries(Object.entries(LEVER).flatMap(([k, ids]) => ids.map(id => [id, k])))
/** How an exercise is loaded: bar, pile, arms, post (plates on a machine), db, kb, stack; anything else is a plain disc. */
export const kitOf = ex => LEVER_KIT[ex.id] || KIT[ex.eq] || 'disc'
// The bar's own weight. A Smith bar or a sled differs from gym to gym, so there only plates count.
const BAR = { 'ez barbell': { kg: 10, lb: 25 }, 'smith machine': { kg: 0, lb: 0 }, 'sled machine': { kg: 0, lb: 0 } }

const PINS = 13
const STACKS = [50, 75, 100, 150, 200, 300, 400, 600, 1000]
// Two decimals, unlike everywhere else: there is a 1.25 plate and no 1.3 one.
const kg2 = n => n.toLocaleString(undefined, { maximumFractionDigits: 2 })

// What to load for the set in front of you, drawn. `top`: the heaviest you have used here, which
// sizes the stack (nobody tells the app how big it is). The drawing keeps its place whatever the
// weight, 0 included, so nothing around it moves.
export default function Kit({ ex, w = 0, unit, perSide, top }) {
  const kit = kitOf(ex), u = unit === 'lb' ? 'lb' : 'kg'
  const n = fmtNum(w), one = ONE_SIDE.test(ex.n), none = t('No weight yet')
  if (kit === 'bar' || kit === 'pile' || kit === 'arms' || kit === 'post') {
    // platesPerSide halves a total, so a weight that already is one side's goes in doubled
    const bar = kit === 'bar' ? BAR[ex.eq]?.[u] : 0, p = platesPerSide(kit === 'arms' || kit === 'post' ? w * 2 : w, unit, bar), c = {}
    const plates = p?.plates || []
    plates.forEach(x => { c[x] = (c[x] || 0) + 1 })
    const txt = Object.keys(c).map(Number).sort((a, b) => b - a).map(x => (c[x] > 1 ? c[x] + ' × ' : '') + kg2(x)).join(' + ')
    const cap = !(w > 0) ? none : txt ? (kit === 'post' ? txt + ' ' + unit : t('{0} on each side', txt + ' ' + unit)) + (p.rest > 0 ? ' (+' + kg2(p.rest) + ')' : '') : bar === 0 ? n + ' ' + unit : t('Empty bar')
    const thick = Math.min(1, 62 / plates.reduce((a, x) => a + PLATE[u][x][2] + 1.5, 0))
    return <div className="kit">{kit === 'bar'
      ? <div className="bar-k"><b />{['l', 'r'].map(d => <div key={d} className={'side ' + d}>{plates.map((x, i) => <i key={i + '-' + x} style={{ height: PLATE[u][x][1], width: PLATE[u][x][2], background: PLATE[u][x][0] }} />)}</div>)}</div>
      : <div className="pile-k">{(kit === 'post' ? [1] : [1, 2]).map(k => <div key={k}>{plates.map((x, i) => <i key={i + '-' + x} style={{ width: PLATE[u][x][1] * 1.7, height: PLATE[u][x][2] * thick, background: PLATE[u][x][0] }} />)}</div>)}</div>}
      <p>{cap}</p></div>
  }
  if (kit === 'db' || kit === 'kb') {
    const two = !perSide && !one && (kit === 'db' ? !ONE_DB.test(ex.n) : /double/.test(ex.n))
    const h = Math.min(60, 30 + (unit === 'lb' ? w / 2.2 : w) * .8)
    const head = <span className="d" style={{ height: h }}>{n}</span>
    return <div className={'kit' + (w > 0 ? '' : ' zero')}><div className="db-k">{(two ? [1, 2] : [1]).map(k => kit === 'db' ? <div key={k}>{head}<b />{head}</div>
      : <div key={k} className="kb" style={{ transform: `scale(${.6 + h / 150})` }}><span className="d">{n}</span></div>)}</div>
      <p>{!(w > 0) ? none : two ? t('{0} in each hand', n + ' ' + unit) : kit === 'db' ? t('One dumbbell, {0}', n + ' ' + unit) : t('One kettlebell, {0}', n + ' ' + unit)}</p></div>
  }
  if (kit === 'disc') return <div className={'kit' + (w > 0 ? '' : ' zero')}><div className="disc-k"><span className="d">{n}</span></div><p>{w > 0 ? n + ' ' + unit : none}</p></div>
  const two = perSide && !one, need = Math.max((top || 0) * 1.2, w)
  const at = Math.min(PINS, w / ((STACKS.map(x => x * (u === 'lb' ? 2 : 1)).find(x => x >= need) || need) / PINS))   // where the pin is, in plates
  return <div className={'kit' + (w > 0 ? '' : ' zero')}><div className="st-k">{(two ? [1, 2] : [1]).map(k => <div key={k}>
    <div className="stack-k" style={{ width: two ? 52 : 104 }}>{Array.from({ length: PINS }, (_, i) => <i key={i} className={w > 0 && i < Math.max(1, Math.round(at)) ? 'on' : ''} />)}</div>
    <div className="pin" style={{ '--at': Math.max(0, at - 1) }}><i /><span className="d">{n}</span></div>
  </div>)}</div>
    <p>{!(w > 0) ? none : two ? t('{0} on each side, set both pins', n + ' ' + unit) : t('Pin at {0}', n + ' ' + unit)}</p></div>
}
