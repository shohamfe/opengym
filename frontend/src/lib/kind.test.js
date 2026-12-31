import { describe, it, expect } from 'vitest'
import { kindOf, kindOfWorkout } from './kind.js'
import { starterRoutines } from './starter.js'

describe('workout colour', () => {
  it('reads push, pull and legs off the exercises', () => {
    expect(starterRoutines().map(kindOf)).toEqual(['push', 'pull', 'legs'])
  })
  it('a picked colour wins, and an empty or unknown routine still has one', () => {
    expect(kindOf({ kind: 'legs', ex: [{ id: '0025', sets: 4 }] })).toBe('legs')
    expect(kindOf({ kind: 'x', ex: [] })).toBe('push')
  })
  it('a workout follows its routine, a freestyle one its exercises', () => {
    const S = { routines: [{ id: 'a', kind: 'pull', ex: [] }] }
    const legs = [{ id: '0043', sets: [{ w: 60, r: 8, done: false }] }]
    expect(kindOfWorkout({ routineId: 'a', entries: legs }, S)).toBe('pull')
    expect(kindOfWorkout({ routineId: null, entries: legs }, S)).toBe('legs')
  })
})
