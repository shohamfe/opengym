import { it, expect } from 'vitest'
import { fitTitle } from './fit.js'

it('keeps short names big and shrinks long ones', () => {
  expect(fitTitle('Push Day', 200, 54)).toBe(54)
  expect(fitTitle('Upper body strength', 200, 54)).toBeLessThan(40)
  expect(fitTitle('Donaudampfschifffahrt', 200, 54)).toBe(20)
  expect(fitTitle('', 200, 54)).toBe(54)
})
