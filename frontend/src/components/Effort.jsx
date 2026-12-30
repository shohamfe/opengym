import { useStore } from '../store/useStore.js'
import { EFFORT, effortOf } from '../lib/history.js'
import { t } from '../lib/i18n.js'

// warm-ups and failure sets never ask: the tag already says it
export const asksEffort = (S, e, s) => effortOf(S) !== 'none' && !!s?.done && !('min' in s) && !('sec' in s) && s.tech !== 'warmup' && s.tech !== 'fail'

// "How many more could you have done?" for one finished set. Tapping the chosen answer clears it.
export default function Effort({ idx, i, title }) {
  const S = useStore(s => s.S)
  const s = S.active?.entries[idx]?.sets[i]
  const kind = effortOf(S)
  if (!s || kind === 'none') return null
  const f = EFFORT[kind].f
  const opts = kind === 'rpe' ? [6, 7, 8, 9, 10] : [0, 1, 2, 3, 4]
  const label = v => kind === 'rpe' ? (v === 6 ? '≤6' : v) : v === 4 ? '4+' : v
  const pick = v => useStore.getState().update(st => { const x = st.active.entries[idx].sets[i]; if (x[f] === v) delete x[f]; else x[f] = v })
  const q = title || (kind === 'rpe' ? t('How hard was it, out of 10?') : t('How many more could you have done?'))
  return <div className="eff"><p>{q}</p>
    <div role="radiogroup" aria-label={q}>{opts.map(v => <button key={v} role="radio" aria-checked={s[f] === v} className="d" onClick={() => pick(v)}>{label(v)}</button>)}</div>
  </div>
}
