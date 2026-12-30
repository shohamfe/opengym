import { describe, it, expect } from 'vitest'
import { stepsOf, openStep, tick, nextUp, exDone } from './steps.js'
import { cleanSet } from './tech.js'

const set = (o = {}) => ({ w: 60, r: 8, done: false, ...o })
const ex = (n, o) => ({ id: '0025', sets: Array.from({ length: n }, () => set()), ...o })
const run = (es, idx, step = openStep(es[idx])) => { tick(es[idx], step); return nextUp(es, idx, step, 90) }

describe('workout steps', () => {
  it('goes set by set, then to the next exercise, then ends', () => {
    const es = [ex(2), ex(1)]
    expect(run(es, 0)).toEqual({ idx: 0, rest: 90 })
    expect(run(es, 0)).toEqual({ idx: 1, rest: 90 })
    expect(run(es, 1)).toBeNull()
  })
  it('comes back to an exercise that was skipped', () => {
    const es = [ex(1), ex(1)]
    expect(run(es, 1)).toEqual({ idx: 0, rest: 90 })
  })
  it('a superset alternates and rests after the round, also when one side has more sets', () => {
    const es = [ex(2, { sg: 'a' }), ex(1, { sg: 'a' })]
    expect(run(es, 0)).toEqual({ idx: 1, rest: 0 })
    expect(run(es, 1)).toEqual({ idx: 0, rest: 90 })
    expect(run(es, 0)).toBeNull()
  })
  it('drops run without rest, mini-sets after a few breaths, and the set is over after the last', () => {
    const es = [ex(1)]
    es[0].sets[0] = set({ tech: 'drop', parts: [{ w: 50, r: 6 }] })
    expect(stepsOf(es[0])).toEqual([{ i: 0, j: null }, { i: 0, j: 0 }])
    expect(run(es, 0)).toEqual({ idx: 0, rest: 0 })
    expect(exDone(es[0])).toBe(false)
    expect(run(es, 0)).toBeNull()
    es[0].sets[0] = set({ tech: 'myo', parts: [{ w: 50, r: 5 }] })
    expect(run(es, 0)).toEqual({ idx: 0, rest: 20 })
  })
  it('unticking a set reopens its parts', () => {
    const e = ex(1); e.sets[0] = set({ tech: 'drop', done: true, parts: [{ w: 50, r: 6, done: true }] })
    tick(e, { i: 0, j: null }, false)
    expect(openStep(e)).toEqual({ i: 0, j: null })
    expect(e.sets[0].parts[0].done).toBe(false)
  })
  it('finishing keeps only the parts that were done, without the marker', () => {
    expect(cleanSet(set({ tech: 'drop', done: true, parts: [{ w: 50, r: 6, done: true }, { w: 40, r: 5, done: false }] })).parts).toEqual([{ w: 50, r: 6 }])
    // logged before parts had a marker
    expect(cleanSet(set({ tech: 'drop', done: true, parts: [{ w: 50, r: 6 }] })).parts).toEqual([{ w: 50, r: 6 }])
  })
})
