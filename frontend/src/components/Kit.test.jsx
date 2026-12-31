import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import Kit, { kitOf } from './Kit.jsx'
import { EXIDX } from '../lib/exercises.js'

const text = (id, w) => renderToStaticMarkup(<Kit ex={EXIDX[id]} w={w} unit="kg" />).match(/<p>(.*)<\/p>/)[1]

describe('lever machines', () => {
  it('draws plates where the machine takes plates', () => {
    expect(text('0576', 35)).toBe('25 + 10 kg on each side')   // chest press: the weight is one arm's
    expect(text('0604', 40)).toBe('20 kg on each side')        // shrug: the weight is the total
    expect(text('0606', 45)).toBe('25 + 20 kg')                // T-bar row: one post
    expect(text('0739', 120)).toBe('2 × 25 + 10 kg on each side')
  })
  it('keeps the pin where there is a stack', () => {
    expect(kitOf(EXIDX['0577'])).toBe('stack')
    expect(text('0585', 42.5)).toBe('Pin at 42.5 kg')
  })
})
