import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { back } from '../lib/nav.js'
import { MONTHS_LONG } from '../lib/format.js'
import { WorkoutRow, dayWorkoutsSheet } from '../sheets.jsx'
import Icon from '../components/Icon.jsx'
import Buddy from '../components/Buddy.jsx'
import Month from '../components/Month.jsx'

export default function History() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const months = new Map()
  ;[...S.workouts].reverse().forEach(w => { const ym = w.d.slice(0, 7); months.set(ym, [...(months.get(ym) || []), w]) })
  const year = new Date().getFullYear()
  return <div className="col">
    <div className="hdr" style={{ justifyContent: 'flex-start', marginTop: 0 }}><button className="iconbtn" onClick={() => back('/stats')} aria-label={t('Back')}><Icon name="chevronLeft" /></button><h1>{t('History')}</h1></div>
    {S.workouts.length ? <>
      <section className="card"><Month S={S} start={S.workouts.at(-1).d + 'T12:00:00'} onDay={(iso, ws) => dayWorkoutsSheet(iso, ws)} /></section>
      {[...months].map(([ym, ws]) => <section key={ym} className="sect-b">
        <h2 className="h sect-h">{t(MONTHS_LONG[+ym.slice(5) - 1])}{+ym.slice(0, 4) !== year && ' ' + ym.slice(0, 4)}</h2>
        {ws.map(w => <WorkoutRow key={w.id} w={w} onClick={() => nav('/history/' + w.id)} />)}
      </section>)}
    </> : <div className="empty"><Buddy kind="pull" mood="rest" size={230} /><h2>{t('No workouts yet')}</h2></div>}
  </div>
}
