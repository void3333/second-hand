import { describe, expect, it } from 'vitest'
import { DAY_PHASES } from '../sim'
import { phaseMusic, phaseSound } from './index'

describe('music and cues of the parts of the day', () => {
  it('every part has its own music; rushes keep their music in the rain', () => {
    const modes = DAY_PHASES.map((p) => phaseMusic(p.id, false))
    expect(new Set(modes).size).toBe(DAY_PHASES.length)
    expect(phaseMusic('almoco', true)).toBe('rush')
    expect(phaseMusic('manha', true)).toBe('rain')
  })
  it('a rush is announced; leaving it breathes out; night has its music box', () => {
    expect(phaseSound('manha', 'almoco')).toBe('rushIn')
    expect(phaseSound('tarde', 'fimTarde')).toBe('rushIn')
    expect(phaseSound('almoco', 'tarde')).toBe('calmIn')
    expect(phaseSound('fimTarde', 'noite')).toBe('night')
  })
})
