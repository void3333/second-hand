import { describe, expect, it } from 'vitest'
import { resolveResume } from './save'
import type { SaveData, SessionData } from './save'

const base: SessionData = { screen: 'title', modal: null, summary: null, dayMark: null, dialog: null, introIndex: 0, ending: null, endGame: null, minutes: null }
const save = { game: { day: 1 } } as unknown as SaveData

describe('resolveResume', () => {
  it('opens the title with no session', () => {
    expect(resolveResume(null, save, 5).screen).toBe('title')
  })
  it('resumes playing (with its open window) when there is a save', () => {
    const r = resolveResume({ ...base, screen: 'playing', modal: 'news' }, save, 5)
    expect(r.screen).toBe('playing')
    expect(r.modal).toBe('news')
  })
  it('falls back to the title when playing has no save', () => {
    expect(resolveResume({ ...base, screen: 'playing' }, null, 5).screen).toBe('title')
  })
  it('drops a summary window that has no summary data', () => {
    expect(resolveResume({ ...base, screen: 'playing', modal: 'summary' }, save, 5).modal).toBeNull()
  })
  it('keeps the intro slide, clamped to the slide count', () => {
    expect(resolveResume({ ...base, screen: 'intro', introIndex: 3 }, null, 5).introIndex).toBe(3)
    expect(resolveResume({ ...base, screen: 'intro', introIndex: 99 }, null, 5).introIndex).toBe(4)
  })
  it('ended needs the ending and the final state', () => {
    expect(resolveResume({ ...base, screen: 'ended' }, null, 5).screen).toBe('title')
    const full = { ...base, screen: 'ended' as const, ending: 'prosper', endGame: save.game }
    expect(resolveResume(full, null, 5).screen).toBe('ended')
  })
})
