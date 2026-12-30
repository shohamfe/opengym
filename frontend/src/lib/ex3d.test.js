import { existsSync } from 'node:fs'
import { expect, it } from 'vitest'
import { EX3D } from './ex3d.js'
import { EXIDX } from './exercises.js'

it('every 3D entry is a known exercise with both bodies on disk', () => {
  const bad = Object.entries(EX3D).filter(([id, [clip]]) =>
    !EXIDX[id] || !['male', 'female'].every(s => existsSync(`public/3d/clips/${clip}-${s}.bin`)))
  expect(bad).toEqual([])
})
