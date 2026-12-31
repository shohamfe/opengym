import confetti from 'canvas-confetti'

let disc, bell
const shapes = () => {
  disc ||= confetti.shapeFromPath({ path: 'M10 0a10 10 0 1 0 0 20a10 10 0 1 0 0-20zM10 7a3 3 0 1 1 0 6a3 3 0 1 1 0-6z' })
  bell ||= confetti.shapeFromPath({ path: 'M0 2h5v5h10v-5h5v12h-5v-5h-10v5h-5z' })
}
// The end of a workout: paper, plates and dumbbells from both bottom corners.
export function celebrate() {
  shapes()
  const shot = (x, angle, n, startVelocity) => {
    const o = { origin: { x, y: .98 }, angle, startVelocity, spread: 34, gravity: 1, decay: .912, ticks: 240, zIndex: 150, disableForReducedMotion: true }
    confetti({ ...o, particleCount: n, scalar: 1.7, shapes: ['square'], colors: ['#FFFFFF', '#FFB340', '#8BE3B8', '#FF5A33'] })
    confetti({ ...o, particleCount: Math.round(n / 3), scalar: 2, shapes: [disc, bell], colors: ['#17141F', '#3F66FF', '#FF5A33'] })
  }
  setTimeout(() => { shot(0, 72, 26, 64); shot(1, 108, 26, 64) }, 380)
  setTimeout(() => { shot(0, 64, 12, 48); shot(1, 116, 12, 48) }, 620)
}

// One exercise done: a small puff from the button that finished it.
export function puff(el) {
  shapes()
  const r = el?.getBoundingClientRect()
  const origin = r ? { x: (r.left + r.width / 2) / innerWidth, y: r.top / innerHeight } : { y: .85 }
  const o = { origin, spread: 80, startVelocity: 34, ticks: 130, decay: .9, zIndex: 150, disableForReducedMotion: true }
  confetti({ ...o, particleCount: 18, scalar: 1.1, shapes: ['square'], colors: ['#FFFFFF', '#FFB340', '#8BE3B8', '#FF5A33'] })
  confetti({ ...o, particleCount: 8, scalar: 1.5, shapes: [disc, bell], colors: ['#17141F', '#3F66FF', '#FF5A33'] })
}
