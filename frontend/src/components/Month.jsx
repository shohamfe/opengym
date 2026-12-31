import { useState } from 'react'
import { effectiveRoutine } from '../lib/history.js'
import { fmtDur, todayISO, isoOf, weekOrder, DAYS, MONTHS_LONG } from '../lib/format.js'
import { kindOf, kindOfWorkout } from '../lib/kind.js'
import { t } from '../lib/i18n.js'
import Icon from './Icon.jsx'
import { Face } from './Buddy.jsx'

// A month of days: trained ones wear their workout's colour and a smile, planned ones (`plan`) a dot.
export default function Month({ S, start, onDay, plan }) {
  const [cur, setCur] = useState(() => { const d = start ? new Date(start) : new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const y = cur.getFullYear(), m = cur.getMonth(), today = todayISO()
  const byDay = {}
  S.workouts.forEach(w => (byDay[w.d] = byDay[w.d] || []).push(w))
  const days = Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => isoOf(new Date(y, m, i + 1, 12)))
  const ws = days.flatMap(d => byDay[d] || [])
  const sum = f => ws.reduce((a, w) => a + f(w), 0)
  return <div className="month">
    <div className="row between">
      <button className="iconbtn" onClick={() => setCur(new Date(y, m - 1, 1))} aria-label={t('Previous month')}><Icon name="chevronLeft" /></button>
      <div style={{ textAlign: 'center' }}><h3>{t(MONTHS_LONG[m])} {y}</h3>
        <p className="small muted">{ws.length ? [t(ws.length === 1 ? '{0} workout' : '{0} workouts', ws.length), fmtDur(sum(w => Math.max(0, (w.end || w.start) - w.start)))].join(', ') : t('No workouts this month')}</p></div>
      <button className="iconbtn" onClick={() => setCur(new Date(y, m + 1, 1))} aria-label={t('Next month')}><Icon name="chevronRight" /></button>
    </div>
    <div className="cal-grid">
      {weekOrder(S.weekStart).map(d => <div key={d} className="cal-h">{t(DAYS[d])}</div>)}
      {Array.from({ length: (cur.getDay() - S.weekStart + 7) % 7 }, (_, i) => <span key={'e' + i} />)}
      {days.map((iso, i) => {
        const w = byDay[iso], r = plan && !w && iso >= today && effectiveRoutine(S, iso)
        const kind = w ? kindOfWorkout(w[w.length - 1], S) : r ? kindOf(r) : null
        return <button key={iso} disabled={!w && !plan} className={'cal-d' + (w ? ' done' : '') + (iso === today ? ' today' : '') + (kind ? ' k-' + kind : '')} onClick={() => onDay(iso, w)}
          aria-label={[i + 1 + ' ' + t(MONTHS_LONG[m]), w ? w.map(x => x.name).join(', ') : r ? t('Planned') + ' ' + r.name : ''].filter(Boolean).join(', ')}>
          {i + 1}{w ? <Face size={22} /> : r && <i />}</button>
      })}
    </div>
  </div>
}
