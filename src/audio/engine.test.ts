import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Sfx } from './engine'

/** Minimal fake of the WebAudio graph: counts buffer sources started. */
function makeFake(endAtOnce = false) {
  const stats = { sources: 0, started: 0 }
  const param = () => ({ value: 0, setValueAtTime: () => undefined, setTargetAtTime: () => undefined, cancelScheduledValues: () => undefined })
  const node = () => ({ connect: () => undefined, disconnect: () => undefined })
  class FakeCtx {
    currentTime = 0
    sampleRate = 8000
    state = 'running'
    destination = node()
    resume = () => Promise.resolve()
    suspend = () => Promise.resolve()
    createGain = () => ({ ...node(), gain: param() })
    createDynamicsCompressor = () => ({ ...node(), threshold: { value: 0 }, ratio: { value: 0 } })
    createBiquadFilter = () => ({ ...node(), type: '', frequency: param() })
    decodeAudioData = () => Promise.reject(new Error('no data in tests'))
    createBufferSource = () => {
      stats.sources++
      const src = {
        ...node(), buffer: null, loop: false, playbackRate: param(), stop: () => undefined, onended: null as null | (() => void),
        start() {
          stats.started++
          // Short sounds: optionally end right away so voices do not pile up in a long test.
          if (endAtOnce) src.onended?.()
        },
      }
      return src
    }
  }
  return { FakeCtx, stats }
}

const ALL: readonly Sfx[] = ['click', 'tick', 'type', 'coin', 'cash', 'buy', 'snap', 'pickup', 'error', 'combo', 'goal', 'rankup', 'day', 'counter', 'walked', 'inspect', 'inspectBad', 'repair', 'scrap', 'win', 'lose', 'start', 'bell', 'star1', 'star2', 'star3', 'open', 'close', 'save', 'autosave', 'load', 'pause', 'resume', 'night', 'page', 'swell', 'boot', 'plastic', 'metal', 'voice', 'stCommon', 'stUncommon', 'stRare', 'stEpic', 'stLegendary', 'rushIn', 'calmIn', 'oddity', 'achSmall', 'achMid', 'achBig', 'achSecret', 'alarm', 'ouch', 'slowmo']

async function loaded(endAtOnce = false) {
  const { FakeCtx, stats } = makeFake(endAtOnce)
  vi.stubGlobal('window', { AudioContext: FakeCtx })
  const engine = await import('./engine')
  engine.unlock()
  engine.__loadForTest(engine.ALL_SFX_FILES, () => ({ duration: 1 }) as unknown as AudioBuffer)
  return { engine, stats }
}

describe('audio engine (recorded samples only)', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.unstubAllGlobals()
  })

  it('does nothing without WebAudio (node, old browsers)', async () => {
    const engine = await import('./engine')
    expect(() => {
      engine.unlock()
      engine.play('click')
      engine.setMusicMode('calm')
      engine.setAmbientPlace('garage')
    }).not.toThrow()
    expect(engine.isReady()).toBe(false)
  })

  it('nothing plays before its recording is loaded (no synthesized fallback)', async () => {
    const { FakeCtx, stats } = makeFake()
    vi.stubGlobal('window', { AudioContext: FakeCtx })
    const engine = await import('./engine')
    engine.unlock()
    expect(engine.play('cash')).toBe(false)
    expect(stats.started).toBe(0)
  })

  it('every effect has recordings and plays once loaded', async () => {
    const { engine, stats } = await loaded(true)
    let now = 0
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => (now += 1000))
    for (const name of ALL) expect(engine.play(name), name).toBe(true)
    expect(stats.started).toBeGreaterThanOrEqual(ALL.length)
    clock.mockRestore()
  })

  it('every sample file the effects use is in the list the game loads', async () => {
    const { engine } = await loaded()
    expect(engine.ALL_SFX_FILES.length).toBeGreaterThan(50)
    for (const f of engine.ALL_SFX_FILES) expect(engine.sfxUrl(f)).toMatch(/audio\/sfx\/[\w-]+\.wav$/)
  })

  it('priority: UI noise yields first, important sounds keep the last voices', async () => {
    const engine = await import('./engine')
    expect(engine.admits(0, 13, 28)).toBe(true)
    expect(engine.admits(0, 14, 28)).toBe(false)
    expect(engine.admits(1, 22, 28)).toBe(false)
    expect(engine.admits(2, 27, 28)).toBe(true)
    expect(engine.priorityOf('click')).toBe(0)
    expect(engine.priorityOf('stLegendary')).toBe(2)
  })

  it('with the voices busy, a click is dropped but a rarity stinger still plays', async () => {
    const { engine } = await loaded()
    let now = 0
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now)
    // Fake voices never end, so the count only grows past the UI and normal shares.
    for (let i = 0; i < 12 && engine.voices() < 23; i++) {
      now += 100
      engine.play('cash')
    }
    expect(engine.voices()).toBeGreaterThanOrEqual(14)
    now += 100
    expect(engine.play('click')).toBe(false)
    expect(engine.play('stRare')).toBe(true)
    clock.mockRestore()
  })

  it('the same sound never stacks on itself; muted effects never play', async () => {
    const { engine, stats } = await loaded()
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => 1000)
    expect(engine.play('goal')).toBe(true)
    expect(engine.play('goal')).toBe(false)
    engine.setLevels(0.5, 0)
    const before = stats.started
    expect(engine.play('cash')).toBe(false)
    expect(stats.started).toBe(before)
    clock.mockRestore()
  })
})
