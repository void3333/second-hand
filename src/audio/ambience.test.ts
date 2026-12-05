import { describe, expect, it } from 'vitest'
import { SILENT, ambientMix } from './ambience'

describe('ambience mix', () => {
  it('is silent outside the shop (menus, intro)', () => {
    expect(ambientMix(null, 'day')).toBe(SILENT)
  })
  it('each place sounds different: garage fan and radio, Rua 7 traffic, gallery crowd', () => {
    const garage = ambientMix('garage', 'day')
    const shop = ambientMix('shop', 'day')
    const gallery = ambientMix('gallery', 'day')
    expect(garage.fan).toBeGreaterThan(shop.fan)
    expect(garage.radio).toBeGreaterThan(gallery.radio)
    expect(shop.street).toBeGreaterThan(garage.street)
    expect(gallery.crowd).toBeGreaterThan(shop.crowd)
    expect(gallery.street).toBeLessThan(garage.street)
  })
  it('the hour changes it: birds by day, crickets and a calmer street at night', () => {
    const day = ambientMix('garage', 'day')
    const night = ambientMix('garage', 'night')
    expect(day.birds).toBeGreaterThan(0)
    expect(day.crickets).toBe(0)
    expect(night.birds).toBe(0)
    expect(night.crickets).toBeGreaterThan(0)
    expect(night.street).toBeLessThan(day.street)
  })
  it('indoors (gallery) barely hears the birds and crickets', () => {
    expect(ambientMix('gallery', 'night').crickets).toBeLessThan(ambientMix('garage', 'night').crickets / 2)
  })
  it('every level stays between 0 and 1', () => {
    for (const place of ['garage', 'shop', 'gallery'] as const)
      for (const part of ['day', 'evening', 'night'] as const)
        for (const v of Object.values(ambientMix(place, part))) expect(v >= 0 && v <= 1).toBe(true)
  })
})
