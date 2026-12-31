import { useNavigate, useParams } from 'react-router-dom'
import { back } from '../lib/nav.js'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { exOr } from '../lib/exercises.js'
import { cap, uid, exCount, weekOrder, DAYS } from '../lib/format.js'
import { t } from '../lib/i18n.js'
import { cleanupSg, exLine, reorder, swapConfig } from '../lib/history.js'
import { kindOf, muscleColor } from '../lib/kind.js'
import { loadOfRoutine } from '../lib/muscles.js'
import { bodyOf } from '../lib/profile.js'
import { labelOf } from '../lib/pregnancy.js'
import { POLICIES_FOR, POLICY_NAME, POLICY_DESC } from '../lib/progression.js'
import { KindPicker, exercisePicker, exConfigSheet, confirmSheet } from '../sheets.jsx'
import { Thumb, MachineNo } from '../components/Media.jsx'
import { PgBadge } from '../components/Pregnancy.jsx'
import Icon from '../components/Icon.jsx'
import Head from '../components/Head.jsx'
import BodyMap from '../components/BodyMap.jsx'
import { Button, Row, SelectRow, Switch, TextField } from '../components/ui.jsx'

const linked = (ex, i) => !!ex[i]?.sg && ex[i + 1]?.sg === ex[i].sg
function LinkRow({ rid, i, toggle }) {
  const on = useStore(s => linked(s.S.routines.find(x => x.id === rid)?.ex || [], i))
  return <Row icon="link" title={t('Superset with the next one')}><Switch checked={on} onChange={toggle} /></Row>
}

export default function RoutineEdit() {
  const nav = useNavigate()
  const { id } = useParams()
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const r = S.routines.find(x => x.id === id)
  const listRef = useRef(null)
  const [drag, setDrag] = useState(null)   // { from, to, y0, dy, h, mids } while a grip is held
  useEffect(() => { if (!r) nav('/plan', { replace: true }) }, [!!r])
  if (!r) return null

  const edit = fn => update(s => { fn(s.routines.find(x => x.id === id).ex) })
  // Rows are keyed by index, so send focus after the moved exercise or a second press undoes the first.
  const move = (i, dir) => {
    edit(ex => reorder(ex, i, i + dir))
    const j = Math.max(0, Math.min(r.ex.length - 1, i + dir))
    requestAnimationFrame(() => listRef.current?.children[j]?.querySelectorAll('.sr-move button')[dir < 0 ? 0 : 1]?.focus())
  }
  // Target = how many other rows' midpoints the dragged row's centre has passed.
  const dragAt = (d, y) => { const dy = y - d.y0, c = d.mids[d.from] + dy; return { ...d, dy, to: d.mids.filter((m, k) => k !== d.from && m < c).length } }
  const grip = i => ({
    onClick: ev => ev.stopPropagation(),
    onPointerDown: ev => {
      ev.stopPropagation(); ev.currentTarget.setPointerCapture(ev.pointerId)
      const rows = [...listRef.current.children].map(n => n.getBoundingClientRect())
      setDrag({ from: i, to: i, y0: ev.clientY, dy: 0, h: rows[i].height + 8, mids: rows.map(b => b.top + b.height / 2) })
    },
    onPointerMove: ev => { if (!drag) return; ev.preventDefault(); const y = ev.clientY; setDrag(d => d && dragAt(d, y)) },
    onPointerUp: ev => { if (!drag) return; const { from, to } = dragAt(drag, ev.clientY); setDrag(null); if (from !== to) edit(x => reorder(x, from, to)) },
    onPointerCancel: () => setDrag(null),
  })
  const shiftOf = i => !drag ? 0 : i === drag.from ? drag.dy
    : drag.from < drag.to ? (i > drag.from && i <= drag.to ? -drag.h : 0) : (i >= drag.to && i < drag.from ? drag.h : 0)
  // Swap opens the picker, then the config prefilled from this row; the row changes only on Save.
  // `done` closes the swap picker(s) underneath once the row changes, so they can't swap it again.
  const openRow = (i, ex, cfg, done) => exConfigSheet(ex, cfg, c => { done?.(); edit(x => { x[i] = { ...c, id: ex.id, sg: x[i].sg } }) }, () => { done?.(); edit(x => { x.splice(i, 1); cleanupSg(x) }) }, r,
    () => { const p = exercisePicker(n => openRow(i, n, swapConfig(cfg, ex, n), () => { p.close(); done?.() }), { like: ex }) },
    i < r.ex.length - 1 && <LinkRow rid={id} i={i} toggle={() => toggleLink(i + 1)} />)
  // i and the exercise above it
  const toggleLink = i => edit(ex => {
    const cur = ex[i], prev = ex[i - 1]
    if (cur.sg && prev.sg && cur.sg === prev.sg) delete cur.sg
    else { const gid = prev.sg || ('sg' + uid()); prev.sg = gid; cur.sg = gid }
    cleanupSg(ex)
  })

  const load = loadOfRoutine(r)
  const avoid = r.ex.filter(e => labelOf(e.id, S) === 'avoid').length
  const on = weekOrder(S.weekStart).filter(d => S.week[d] === id).map(d => t(DAYS[d]))

  return <>
    <Head kind={kindOf(r)} title={r.name} sub={[exCount(r.ex.length), ...(on.length ? [on.join(', ')] : [])].join(', ')}
      onBack={() => back('/plan')} icon="more" label={t('Workout options')} onAction={() => routineSheet(id)} />
    <div className="col">
      {avoid > 0 && <div className="progline warn pgline"><Icon name="warn" /><span>
        {avoid === 1 ? t('1 exercise is usually avoided in pregnancy') : t('{0} exercises are usually avoided in pregnancy', avoid)}</span></div>}
      {r.ex.length ? <div className={'list rxs' + (drag ? ' reordering' : '')} ref={listRef}>{r.ex.map((e, i) => {
        // An unresolvable id is shown rather than skipped: hiding it left an entry you
        // could neither see nor delete, but that still turned up in the workout.
        const ex = exOr(e.id)
        return <div key={i} className={drag?.from === i ? 'dragging' : undefined} style={drag ? { transform: `translateY(${shiftOf(i)}px)` } : undefined}>
          <div className="item">
            <button className="rxo" onClick={() => openRow(i, ex, e)}>
              <Thumb ex={ex} />
              <span className="grow"><span className="tt exn">{cap(ex.n)}</span><span className="ss"><PgBadge id={e.id} /><MachineNo id={e.id} />{exLine(e, S.unit)}</span></span>
            </button>
            {r.ex.length > 1 && <>
              <div className="grip" aria-hidden="true" {...grip(i)}><Icon name="grip" /></div>
              {/* Visually hidden until tabbed to: the keyboard / screen-reader way to reorder. */}
              <div className="sr-move">
                <button className="iconbtn" aria-label={t('Move {0} up', ex.n)} onClick={() => move(i, -1)}><Icon name="chevronUp" /></button>
                <button className="iconbtn" aria-label={t('Move {0} down', ex.n)} onClick={() => move(i, 1)}><Icon name="chevronDown" /></button>
              </div></>}
          </div>
          {linked(r.ex, i) && <span className="sspill"><Icon name="link" />{t('Superset')}</span>}
        </div>
      })}</div> : <p className="empty"><b className="d" style={{ fontSize: 26, color: 'var(--label)' }}>{t('Nothing here yet')}</b></p>}
      <Button variant="ink" onClick={() => { const p = exercisePicker(ex => exConfigSheet(ex, null, cfg => { p.close(); edit(x => { x.push({ id: ex.id, ...cfg }) }) }, null, r)) }} icon="plus">{t('Add exercise')}</Button>
      {r.ex.length > 0 && <>
        <section className="card"><h2>{t('Muscles in this workout')}</h2>
          <BodyMap colors={Object.fromEntries(Object.keys(load).map(m => [m, muscleColor(m)]))} body={bodyOf(S)} /></section>
        <div className="sect-b">
          <SelectRow icon="chartLine" title={t('Progression')} sheetTitle={t('Progression')}
            value={r.prog || 'linear'} onChange={v => update(s => { s.routines.find(x => x.id === id).prog = v })}
            options={POLICIES_FOR.reps.map(p => ({ value: p, label: t(POLICY_NAME[p]), subtitle: t(POLICY_DESC[p]) }))} />
        </div></>}
    </div>
  </>
}

/* name, colour and character, delete */
export const routineSheet = (id, fresh) => useUI.getState().openSheet(close => <RoutineSheet id={id} fresh={fresh} close={close} />)
function RoutineSheet({ id, fresh, close }) {
  const r = useStore(s => s.S.routines.find(x => x.id === id))
  const update = useStore(s => s.update)
  if (!r) return null
  const set = fn => update(s => { fn(s.routines.find(x => x.id === id)) })
  return <>
    <h3>{fresh ? t('New workout') : t('Name and colour')}</h3>
    <TextField defaultValue={fresh ? '' : r.name} placeholder={t('Workout name')} aria-label={t('Workout name')} maxLength={60}
      onChange={e => set(x => { x.name = e.target.value.trim() || t('Workout') })} />
    <KindPicker value={kindOf(r)} onChange={k => set(x => { x.kind = k })} />
    {fresh ? <Button variant="primary" onClick={close}>{t('Done')}</Button>
      : <Row icon="trash" danger title={t('Delete workout')} onClick={() => { close(); confirmSheet({
        title: t('Delete this workout?'), message: t('“{0}” and its exercises will be removed.', r.name), confirmText: t('Delete'), danger: true,
        onConfirm: () => update(s => {
          s.routines = s.routines.filter(x => x.id !== id)
          Object.keys(s.week).forEach(k => { if (s.week[k] === id) delete s.week[k] })
          Object.keys(s.dayPlan).forEach(k => { if (s.dayPlan[k] === id) delete s.dayPlan[k] })
        })
      }) }} />}
  </>
}
