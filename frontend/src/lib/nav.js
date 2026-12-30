// Lets non-component modules (sheet flows) navigate. App registers the router's navigate.
import { morph } from './morph.js'

let _nav = () => {}
export const setNav = fn => { _nav = fn }
export const nav = to => _nav(to)
// Into and out of the running workout: the screen folds into the bar that brings it back, and
// unfolds from it. Without a bar on the other side it slides up or down (index.css).
export const foldNav = to => {
  const app = document.getElementById('app'), el = () => document.querySelector('.wk, .resume')
  if (location.hash === '#' + to) return _nav(to)
  morph('workout', el(), async () => {
    _nav(to)
    for (let i = 0; i < 40 && document.getElementById('app') === app; i++) await new Promise(r => setTimeout(r, 10))
    await new Promise(r => setTimeout(r, 20))   // the bar and the scroll follow in effects
  }, el)
}
// Back to wherever the user came from; a refresh/deep link has no in-app history, so go to `fallback`.
export const back = fallback => (window.history.state?.idx > 0 ? _nav(-1) : _nav(fallback))
