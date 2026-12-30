import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { DAYN, DAYS, uid, exCount, weekOrder } from '../lib/format.js'
import { t } from '../lib/i18n.js'
import { kindOf, KINDS } from '../lib/kind.js'
import { fitTitle } from '../lib/fit.js'
import { dayAssignSheet, loadStarterPlan, planToolsSheet } from '../sheets.jsx'
import { aiSheet } from '../ai-sheets.jsx'
import { routineSheet } from './RoutineEdit.jsx'
import Icon from '../components/Icon.jsx'
import Buddy from '../components/Buddy.jsx'
import { Button, Row, Switch } from '../components/ui.jsx'

export default function Plan() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const days = weekOrder(S.weekStart)

  const addRoutine = () => {
    // a colour you don't have yet, so the week stays easy to tell apart
    const used = S.routines.map(kindOf), kind = KINDS.find(k => !used.includes(k)) || KINDS[S.routines.length % 3]
    const r = { id: uid(), name: t('New workout'), kind, ex: [] }
    update(s => { s.routines.push(r) })
    nav('/plan/r/' + r.id)
    routineSheet(r.id, true)
  }

  return <div className="col">
    <div className="hdr" style={{ marginTop: 0 }}><h1>{t('Plan')}</h1>
      <div className="row" style={{ gap: 8 }}>
        <button className="iconbtn" onClick={aiSheet} aria-label={t('Build with AI')}><Icon name="sparkles" /></button>
        <button className="iconbtn" onClick={planToolsSheet} aria-label={t('Share your plan')}><Icon name="more" /></button>
      </div></div>

    {S.routines.length > 0 && <div className="week">{days.map(d => {
      const r = S.routines.find(x => x.id === S.week[d])
      return <button key={d} className={'pday' + (r ? ' k-' + kindOf(r) : '')} onClick={() => dayAssignSheet(d)} aria-label={t(DAYN[d]) + ', ' + (r ? r.name : t('Rest'))}>
        <span>{t(DAYS[d])}</span>{r ? <Buddy kind={kindOf(r)} mood="mini" /> : <i />}</button>
    })}</div>}

    {!S.routines.length && <section className="hero full k-push" style={{ gap: 18 }}>
      <Buddy kind="push" /><h2 style={{ fontSize: 32 }}>{t('No workouts yet')}</h2>
      <div className="stack"><Button variant="primary" onClick={loadStarterPlan}>{t('Use Push / Pull / Legs')}</Button></div>
    </section>}

    {S.routines.map(r => {
      const on = days.filter(d => S.week[d] === r.id)
      return <button key={r.id} className={'rtcard k-' + kindOf(r)} onClick={() => nav('/plan/r/' + r.id)}>
        <span className="txt"><span className="d" dir="auto" style={{ fontSize: fitTitle(r.name, 190, 34, 3) }}>{r.name}</span>{exCount(r.ex.length)}</span>
        <span className="pill">{on.length ? on.map(d => t(DAYS[d])).join(', ') : t('No day yet')}</span>
        <Buddy kind={kindOf(r)} />
      </button>
    })}
    <Button icon="plus" onClick={addRoutine}>{t('New workout')}</Button>

    {S.routines.length > 0 && <div className="sect-b"><Row icon="shuffle" title={t('Missed a day? Do that workout next')}>
      <Switch checked={!!S.rotate} onChange={v => update(s => { s.rotate = v || undefined })} /></Row></div>}
  </div>
}
