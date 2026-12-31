// Stats cards borrowed from GymMane: body measurements, progress photos (this phone only),
// strength balance and a shareable month recap.
import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { EXIDX } from '../lib/exercises.js'
import { fmtNum, fmtDate, todayISO, isoOf } from '../lib/format.js'
import { t, dateLocale } from '../lib/i18n.js'
import { confirmSheet } from '../sheets.jsx'
import { strengthBalance, monthRecap } from '../lib/extras.js'
import { photoList, photoAdd, photoDel, shrinkImage } from '../lib/photos.js'
import LineChart from '../components/LineChart.jsx'
import Icon from '../components/Icon.jsx'
import { Button, NumberField, Segmented, optionSheet } from '../components/ui.jsx'

/* ---------- body measurements ---------- */
export const MEASURES = ['chest', 'waist', 'hips', 'arm', 'thigh', 'calf', 'neck']
const MNAME = { chest: 'Chest', waist: 'Waist', hips: 'Hips', arm: 'Arm', thigh: 'Thigh', calf: 'Calf', neck: 'Neck' }

function MeasureSheet({ close }) {
  const st = useStore(s => s.S)
  const today = todayISO()
  const last = {}
  ;(st.measures || []).forEach(m => MEASURES.forEach(k => { if (m[k] > 0) last[k] = m[k] }))
  const cur = (st.measures || []).find(m => m.d === today) || {}
  const [v, setV] = useState(() => Object.fromEntries(MEASURES.map(k => [k, cur[k] ?? null])))
  const set = (k, x) => setV(o => ({ ...o, [k]: x == null ? null : Math.max(0, Math.round(x * 10) / 10) }))
  const save = () => {
    const row = { d: today }
    MEASURES.forEach(k => { if (v[k] > 0) row[k] = Math.round(v[k] * 10) / 10 })
    useStore.getState().update(s => {
      s.measures = (s.measures || []).filter(m => m.d !== today)
      if (Object.keys(row).length > 1) s.measures.push(row)
      s.measures.sort((a, b) => (a.d < b.d ? -1 : 1))
    })
    close()
  }
  // the last number shows faintly until you touch the row: only what you measured is saved
  return <>
    <h3>{t('Measurements')}</h3>
    {MEASURES.map(k => <div key={k} className="lrow meas">
      <span className="lrow-m">{t(MNAME[k])}</span>
      <button className="iconbtn" aria-label={t('Decrease {0}', t(MNAME[k]))} onClick={() => set(k, (v[k] ?? last[k] ?? 0) - 0.5)}><Icon name="minus" /></button>
      <NumberField nullable value={v[k]} onChange={x => set(k, x)} className="d" aria-label={t(MNAME[k]) + ' (cm)'} placeholder={last[k] ? fmtNum(last[k]) : '–'} />
      <button className="iconbtn" aria-label={t('Increase {0}', t(MNAME[k]))} onClick={() => set(k, (v[k] ?? last[k] ?? 0) + 0.5)}><Icon name="plus" /></button>
    </div>)}
    <div className="sheet-foot"><Button variant="primary" onClick={save}>{t('Save')}</Button></div>
  </>
}

export function MeasuresCard({ S }) {
  const rows = S.measures || []
  const has = MEASURES.filter(k => rows.some(m => m[k] > 0))
  const [k, setK] = useState(null)
  const ptsOf = k => rows.filter(m => m[k] > 0).map(m => ({ t: new Date(m.d + 'T12:00:00').getTime(), y: m[k], d: m.d }))
  return <section className="card">
    <div className="row between"><h2 style={{ margin: 0 }}>{t('Measurements')}</h2>
      <Button size="sm" variant="ink" icon="plus" onClick={() => useUI.getState().openSheet(close => <MeasureSheet close={close} />)}>{t('Log')}</Button></div>
    {has.length > 0 && <div className="tiles" style={{ marginTop: 16 }}>{has.map(x => {
      const p = ptsOf(x), d = Math.round((p[p.length - 1].y - p[0].y) * 10) / 10
      return <button key={x} className={'tile' + (k === x ? ' on' : '')} aria-expanded={k === x} onClick={() => setK(k === x ? null : x)}>
        <span className="l">{t(MNAME[x])}</span><span className="v">{fmtNum(p[p.length - 1].y)}<small> cm</small></span>
        <span className="small muted">{p.length > 1 ? t('{0} since {1}', signed(d), fmtDate(p[0].d)) : fmtDate(p[0].d)}</span></button>
    })}</div>}
    {k && has.includes(k) && <div className="chart" style={{ marginTop: 16 }}><LineChart points={ptsOf(k)} h={150} unit="cm" /></div>}
  </section>
}

/* ---------- progress photos (kept on this phone only) ---------- */
export function PhotosCard() {
  const [list, setList] = useState(null)
  const [cmp, setCmp] = useState(false)
  const reload = () => photoList().then(setList).catch(() => setList([]))
  useEffect(() => { reload() }, [])
  const add = async e => {
    const f = e.target.files && e.target.files[0]
    e.target.value = ''
    if (!f) return
    try { await photoAdd(todayISO(), await shrinkImage(f)); reload() } catch { useUI.getState().toast(t('Could not save the photo')) }
  }
  const del = p => confirmSheet({ title: t('Delete this photo?'), confirmText: t('Delete'), danger: true, onConfirm: () => photoDel(p.id).then(reload) })
  if (!list) return null
  const first = list[0], last = list[list.length - 1]
  const file = <input type="file" accept="image/*" hidden onChange={add} />
  return <section className="card">
    <div className="row between"><h2 style={{ margin: 0 }}>{t('Progress photos')}</h2>
      {list.length > 0 && <label className="btn sm ink" style={{ cursor: 'pointer' }}><Icon name="plus" />{t('Add')}{file}</label>}</div>
    {!list.length && <label className="addphoto"><Icon name="camera" />{t('Add your first photo')}{file}</label>}
    {list.length > 1 && <Segmented className="ph-seg" value={cmp} onChange={setCmp} options={[{ value: false, label: t('All photos') }, { value: true, label: t('Before and after') }]} />}
    {cmp && list.length > 1
      ? <div className="photo-cmp">{[first, last].map(p => <figure key={p.id}><img src={p.url} alt={fmtDate(p.d, true)} /><figcaption className="small muted">{fmtDate(p.d, true)}</figcaption></figure>)}</div>
      : list.length > 0 && <div className="photo-grid" style={{ marginTop: list.length > 1 ? 0 : 16 }}>{[...list].reverse().map(p => <button key={p.id} className="photo-cell" onClick={() => del(p)} aria-label={t('Delete photo from {0}', fmtDate(p.d, true))}>
        <img src={p.url} alt="" /><span>{fmtDate(p.d, true)}</span></button>)}</div>}
    <p className="small muted" style={{ textAlign: 'center', marginTop: 12 }}>{t('Photos stay on this phone')}</p>
  </section>
}

/* ---------- strength balance ---------- */
export function BalanceCard({ S }) {
  const rows = strengthBalance(S)
  if (!rows) return null
  const lag = rows.filter(r => r.behind).sort((a, b) => a.pct - b.pct)[0]
  return <section className="card">
    <h2 style={{ marginBottom: 6 }}>{t('Strength balance')}</h2>
    <p className="muted">{lag
      ? t('{0} is lagging: about {1} to catch up', t(lag.name), fmtNum(lag.gap) + ' ' + S.unit)
      : t('Your main lifts are in balance')}</p>
    <div className="mrows">{rows.map(r => <BarRow key={r.key} name={t(r.name)} value={fmtNum(r.e1rm) + ' ' + S.unit} pct={r.pct} color={r.behind ? 'var(--hard)' : undefined} />)}</div>
  </section>
}
export const BarRow = ({ name, value, pct, color }) => <div className="mrow"><p><span>{name}</span><span>{value}</span></p><span className="bar"><i style={{ width: pct + '%', background: color }} /></span></div>
export const signed = n => (n > 0 ? '+' : '') + fmtNum(n)

/* ---------- month recap ---------- */
const ymOf = d => isoOf(d).slice(0, 7)
function prevYM() { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return ymOf(d) }
const monthName = ym => new Date(ym + '-15T12:00:00').toLocaleDateString(dateLocale(), { month: 'long', year: 'numeric' })

const INK = '#17141f'
function drawRecap(S, ym, r) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350
  const g = c.getContext('2d')
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim()
  g.fillStyle = css('--sky'); g.fillRect(0, 0, 1080, 1350)
  g.fillStyle = INK
  g.font = '700 44px Figtree, sans-serif'; g.fillText('openGym', 90, 140)
  g.font = '900 104px Gabarito, sans-serif'; g.fillText(monthName(ym), 90, 270)
  const cells = [
    [r.n, t('Workouts')], [r.sets, t('Sets')],
    [fmtNum(r.vol), t('Volume') + ' (' + S.unit + ')'], [Math.round(r.min / 60 * 10) / 10 + ' h', t('Time trained')],
    [r.prs, t('PRs')], [r.days, t('Days trained')],
  ]
  cells.forEach(([v, l], i) => {
    const x = 90 + (i % 2) * 460, y = 460 + Math.floor(i / 2) * 230
    g.font = '900 124px Gabarito, sans-serif'; g.fillText(String(v), x, y)
    g.font = '600 40px Figtree, sans-serif'; g.fillText(l, x, y + 60)
  })
  if (r.topEx) {
    g.font = '600 40px Figtree, sans-serif'; g.fillText(t('Most trained'), 90, 1180)
    g.font = '800 60px Gabarito, sans-serif'; g.fillText(((EXIDX[r.topEx] || {}).n || '').replace(/^./, ch => ch.toUpperCase()), 90, 1250, 900)
  }
  return new Promise(res => c.toBlob(res, 'image/png'))
}

export function RecapCard({ S }) {
  const months = [ymOf(new Date()), prevYM()]
  const [ym, setYm] = useState(months[0])
  const r = monthRecap(S, ym)
  const share = async () => {
    const blob = await drawRecap(S, ym, r)
    const file = new File([blob], `opengym-${ym}.png`, { type: 'image/png' })
    if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {})
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click()
  }
  const name = m => new Date(m + '-15T12:00:00').toLocaleDateString(dateLocale(), { month: 'long' })
  return <section className="card sky recap">
    <div className="row between">
      <button className="row" style={{ gap: 6 }} aria-label={t('Month recap') + ', ' + name(ym)} onClick={() => optionSheet({ title: t('Month recap'), value: ym, onChange: setYm, options: months.map(m => ({ value: m, label: monthName(m) })) })}>
        <h2>{name(ym)}</h2><Icon name="chevronDown" /></button>
      <button className="iconbtn" disabled={!r.n} onClick={share} aria-label={t('Share')}><Icon name="upload" /></button>
    </div>
    <div className="recap-n">{[
      [r.n, t(r.n === 1 ? 'workout' : 'workouts')], [Math.round(r.min / 6) / 10, t('hours')],
      [r.vol >= 10000 ? fmtNum(r.vol / 1000) + 'k' : fmtNum(r.vol), t('{0} lifted', S.unit)], [r.prs, t(r.prs === 1 ? 'personal record' : 'personal records')],
    ].map(([v, l]) => <p key={l}><span className="d">{v}</span>{l}</p>)}</div>
  </section>
}
