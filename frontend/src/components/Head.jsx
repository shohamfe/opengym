import { t } from '../lib/i18n.js'
import { fitTitle } from '../lib/fit.js'
import Icon from './Icon.jsx'
import Buddy from './Buddy.jsx'

// The coloured top of one workout's page, planned or done: name, one line, its character.
export default function Head({ kind, mood, title, sub, onBack, icon, label, onAction, children }) {
  return <div className={'pheadw k-' + kind}><i className="edge" /><header className="phead">
    <div className="row between">
      <button className="iconbtn" onClick={onBack} aria-label={t('Back')}><Icon name="chevronLeft" /></button>
      <button className="iconbtn" onClick={onAction} aria-label={label}><Icon name={icon} /></button>
    </div>
    <div className="txt"><h1 dir="auto" style={{ fontSize: fitTitle(title, 200, 46, 3) }}>{title}</h1><p>{sub}</p></div>
    {children}
    <Buddy kind={kind} mood={mood} />
  </header></div>
}
