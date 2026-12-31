import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { BODYPARTS, allExercises, searchExercises, equipmentOf } from '../lib/exercises.js'
import { bestWeightFor } from '../lib/history.js'
import { cap, fmtNum } from '../lib/format.js'
import { t } from '../lib/i18n.js'
import { Thumb, MachineNo } from '../components/Media.jsx'
import { exerciseDetailSheet, addToRoutineSheet, customExSheet } from '../sheets.jsx'
import Icon from '../components/Icon.jsx'
import Buddy from '../components/Buddy.jsx'
import { Button, SearchField, optionSheet } from '../components/ui.jsx'
import { PgBadge } from '../components/Pregnancy.jsx'

export default function Library() {
  const S = useStore(s => s.S)
  const [q, setQ] = useState('')
  const [bp, setBp] = useState('')
  const [eq, setEq] = useState('')
  const [shown, setShown] = useState(40)
  const base = searchExercises(allExercises(S).filter(e => !bp || e.bp === bp), q, S)
  const eqOpts = equipmentOf(base)
  // Drop the equipment filter if the search narrowed it away, so you never hit a dead end.
  const eqOn = eqOpts.includes(eq) ? eq : ''
  const f = eqOn ? base.filter(e => e.eq === eqOn) : base
  const search = v => { setQ(v); setShown(40) }
  const part = b => { setBp(b); setEq(''); setShown(40) }

  return <div className="col" style={{ gap: 12 }}>
    <div className="hdr" style={{ margin: '4px 0 6px' }}><h1>{t('Exercises')}</h1></div>
    <SearchField autoCorrect="off" autoCapitalize="off" spellCheck={false} aria-label={t('Search')} placeholder={t(S.machineNos === false ? 'Search' : 'Name or machine number')}
      value={q} onChange={e => search(e.target.value)} onClear={() => search('')} />
    <div className="chips">
      {eqOpts.length > 1 && <button className={'chip' + (eqOn ? ' on' : '')} onClick={() => optionSheet({ title: t('Equipment'), value: eqOn, onChange: v => { setEq(v); setShown(40) },
        options: [{ value: '', label: t('Any equipment') }, ...eqOpts.map(x => ({ value: x, label: <span className="capitalize">{t(x)}</span> }))] })}><Icon name="filter" />{eqOn ? t(eqOn) : t('Equipment')}</button>}
      <button className={'chip nocap' + (!bp ? ' on' : '')} aria-pressed={!bp} onClick={() => part('')}>{t('All')}</button>
      {BODYPARTS.map(b => <button key={b} className={'chip' + (bp === b ? ' on' : '')} aria-pressed={bp === b} onClick={() => part(b)}>{t(b)}</button>)}
    </div>
    {f.length ? <div className="sect-b">{f.slice(0, shown).map(e => {
      const best = bestWeightFor(S, e.id)
      return <div key={e.id} className="row" style={{ gap: 0 }}>
        <button className="lrow tap exrow" onClick={() => exerciseDetailSheet(e)}>
          <Thumb ex={e} />
          <span className="lrow-m"><span className="lrow-t exn">{cap(e.n)}</span><span className="lrow-s tags"><PgBadge id={e.id} /><MachineNo id={e.id} /><span className="exn">{cap(t(e.tg || e.bp))}, {t(e.eq)}</span></span></span>
          {best > 0 && <b className="d" style={{ fontSize: 18 }} aria-label={t('Best') + ' ' + fmtNum(best) + ' ' + S.unit}>{fmtNum(best)}</b>}
        </button>
        <button className="addb" aria-label={t('Add {0} to a workout', e.n)} onClick={() => addToRoutineSheet(e)}><Icon name="plus" /></button>
      </div>
    })}</div> : <div className="empty"><Buddy kind="pull" mood="rest" size={190} /><h2>{t('Nothing called “{0}”', q.trim())}</h2></div>}
    {f.length > shown && <Button onClick={() => setShown(s => s + 40)}>{t('Show more')}</Button>}
    <Button icon="plus" onClick={() => customExSheet(null, ex => exerciseDetailSheet(ex), q.trim())}>{t('Create your own exercise')}</Button>
  </div>
}
