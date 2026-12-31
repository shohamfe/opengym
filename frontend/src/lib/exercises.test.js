import { describe, it, expect } from 'vitest'
import { EXDB, searchExercises, setMachine, machineOf, exOr } from './exercises.js'

describe('searchExercises by machine number', () => {
  const machines = { '0603': 12, '0576': '12', '0179': '1', '0150': '12A' }
  const ids = q => searchExercises(EXDB, q, { machines }).map(e => e.id)
  it('puts every exercise on that machine first, with or without #', () => {
    expect(ids('12').slice(0, 2).sort()).toEqual(['0576', '0603'])
    expect(ids('#12')).toEqual(ids('12').slice(0, 2))
    expect(ids('1')[0]).toBe('0179')   // whole number only: 1 is not 12
    expect(ids('1').slice(0, 2)).not.toContain('0603')
  })
  it('letters: any case, and 12 is not 12A', () => {
    expect(ids('12a')[0]).toBe('0150')
    expect(ids('12')).not.toContain('0150')
  })
  it('still finds by text, and works with no numbers saved', () => {
    expect(ids('barbell bench press')).toContain('0025')
    expect(searchExercises(EXDB, '45', {}).length).toBeGreaterThan(0)
    expect(ids('')).toHaveLength(EXDB.length)
  })
})

it('setMachine saves one form of the number, and an empty one clears it', () => {
  const S = {}
  setMachine(S, '0739', ' #12 a'); expect(S.machines).toEqual({ '0739': '12A' })
  setMachine(S, '0739', ' '); expect(S.machines).toEqual({})
})

it('a number only shows on machines, and not when it is off in Settings', () => {
  const machines = { '0739': '7', '0025': '8', '0294': '9' }
  const of = (id, S = {}) => machineOf({ machines, ...S }, exOr(id))
  expect(of('0739')).toBe('7')
  expect(of('0150')).toBe('')
  expect([of('0025'), of('0294'), of('0003')]).toEqual([null, null, null])   // barbell, dumbbell, bodyweight
  expect(of('0739', { machineNos: false })).toBe(null)
  expect(searchExercises(EXDB, '7', { machines, machineNos: false }).map(e => e.id)).not.toContain('0739')
})
