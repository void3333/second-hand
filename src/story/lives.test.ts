import { describe, expect, it } from 'vitest'
import { CHATS, LIFE_EVENTS, LIVES, NPC_IDS, lifeNotes, visitorsToday, weekdayOf, whereabouts } from './lives'

describe('lives and routines', () => {
  it('1 Sep 1999 is a Wednesday and weekdays cycle', () => {
    expect(weekdayOf(1)).toBe(3)
    expect(weekdayOf(5)).toBe(0)
    expect(weekdayOf(8)).toBe(3)
  })

  it('people come on their weekdays and are away during life events', () => {
    // Day 5 = Sunday: nobody visits. Day 6 = Monday: Tigrão.
    expect(visitorsToday(5)).toEqual([])
    expect(visitorsToday(6)).toContain('rival-tigrao')
    // Marta visits Tuesdays (day 7), but is sick on days 20-26: day 21 is a Tuesday.
    expect(visitorsToday(7)).toContain('dona-marta')
    expect(weekdayOf(21)).toBe(2)
    expect(visitorsToday(21)).not.toContain('dona-marta')
    expect(whereabouts('dona-marta', 21).text).toMatch(/Resfriada/)
  })

  it('whereabouts always explains where someone is, with a sane return time', () => {
    for (const id of NPC_IDS) {
      for (let day = 1; day <= 122; day++) {
        const w = whereabouts(id, day)
        expect(w.text.length).toBeGreaterThan(3)
        const m = /Volta em (\d+) dia/.exec(w.text)
        if (m) expect(Number(m[1])).toBeGreaterThanOrEqual(1)
        if (m) expect(Number(m[1])).toBeLessThanOrEqual(7)
      }
    }
  })

  it('life events announce themselves on the first day only', () => {
    for (const e of LIFE_EVENTS) {
      expect(lifeNotes(e.from)).toContain(e.news)
      expect(lifeNotes(e.from + 1)).not.toContain(e.news)
    }
  })

  it('every person has a life, and chats are ordered by affinity', () => {
    for (const id of NPC_IDS) {
      expect(LIVES[id].visits.length).toBeGreaterThan(0)
      const chats = CHATS.filter((c) => c.chat === id)
      expect(chats.length).toBeGreaterThanOrEqual(2)
      expect(chats[0]!.affinity?.who).toBe(id)
    }
    const ids = CHATS.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
