const IMG = import.meta.glob('../assets/buddy/*.webp', { eager: true, import: 'default', query: '?url' })
const src = (kind, face) => IMG[`../assets/buddy/${kind}-${face}.webp`]

// The gym-gear character of a workout: a kettlebell (pull), a plate (push), a dumbbell (legs).
// mood: open | rest | cheer | mini (the small still one for lists).
export default function Buddy({ kind = 'pull', mood = 'open', size, className = '', style }) {
  return <span className={'bd ' + mood + ' ' + className} style={{ ...(size && { width: size, height: size }), ...style }} aria-hidden="true">
    {mood !== 'mini' && <span className="sh" />}
    <span className="fig">
      <img src={src(kind, mood)} alt="" draggable={false} />
      {mood === 'open' && <img className="blink" src={src(kind, 'blink')} alt="" draggable={false} />}
    </span>
  </span>
}

// The same smile, for a day that is done.
export const Face = ({ size = 30 }) => <svg className="face" viewBox="0 0 30 20" width={size} height={size * 2 / 3} aria-hidden="true">
  <ellipse cx="9" cy="7" rx="2.6" ry="3.6" fill="currentColor" /><ellipse cx="21" cy="7" rx="2.6" ry="3.6" fill="currentColor" />
  <path d="M10 13q5 5 10 0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
