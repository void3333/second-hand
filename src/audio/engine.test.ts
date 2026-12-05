import { beforeEach, describe, expect, it, vi } from 'vitest'

/** Minimal fake of the WebAudio graph: counts nodes and rejects nonsense values like the real one. */
function makeFake() {
  const stats = { oscillators: 0, sources: 0, started: 0, bad: [] as string[] }
  const param = (name: string) => ({
    value: 0,
    setValueAtTime: (v: number) => { if (!Number.isFinite(v)) stats.bad.push(`${name}=${v}`) },
    exponentialRampToValueAtTime: (v: number, t: number) => {
      if (!(v > 0) || !Number.isFinite(t)) stats.bad.push(`${name} ramp ${v}@${t}`)
    },
    setTargetAtTime: () => undefined,
  })
  const node = () => ({ connect: () => undefined, disconnect: () => undefined })
  class FakeCtx {
    currentTime = 0
    sampleRate = 8000
    state = 'running'
    destination = node()
    resume = () => Promise.resolve()
    suspend = () => Promise.resolve()
    createGain = () => ({ ...node(), gain: param('gain') })
    createDynamicsCompressor = () => ({ ...node(), threshold: { value: 0 }, ratio: { value: 0 } })
    createBiquadFilter = () => ({ ...node(), type: '', frequency: param('freq') })
    createBuffer = (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) })
    createOscillator = () => {
      stats.oscillators++
      return { ...node(), type: '', frequency: param('osc'), start: () => stats.started++, stop: () => undefined, onended: null }
    }
    createBufferSource = () => {
      stats.sources++
      return { ...node(), buffer: null, start: () => stats.started++, stop: () => undefined, onended: null }
    }
  }
  return { FakeCtx, stats }
}

describe('audio engine (fake WebAudio)', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('does nothing without WebAudio (node, old browsers)', async () => {
    const engine = await import('./engine')
    expect(() => {
      engine.unlock()
      engine.play('click')
      engine.setMusicMode('calm')
    }).not.toThrow()
    expect(engine.isReady()).toBe(false)
  })

  it('every effect runs with valid parameters, and the music schedules ahead', async () => {
    const { FakeCtx, stats } = makeFake()
    vi.stubGlobal('window', { AudioContext: FakeCtx })
    const engine = await import('./engine')
    engine.unlock()
    expect(engine.isReady()).toBe(true)
    const names = ['click', 'coin', 'cash', 'buy', 'snap', 'pickup', 'error', 'combo', 'goal', 'rankup', 'day', 'counter', 'walked', 'inspect', 'inspectBad', 'repair', 'scrap', 'win', 'lose', 'type', 'tick', 'start'] as const
    for (const n of names) engine.play(n)
    expect(stats.bad).toEqual([])
    expect(stats.started).toBeGreaterThan(0)
    const before = stats.started
    engine.setMusicMode('calm')
    expect(stats.started).toBeGreaterThan(before)
    expect(stats.bad).toEqual([])
    engine.setMusicMode('off')
    vi.unstubAllGlobals()
  })

  it('caps simultaneous voices (a click flood cannot pile up forever)', async () => {
    const { FakeCtx, stats } = makeFake()
    vi.stubGlobal('window', { AudioContext: FakeCtx })
    const engine = await import('./engine')
    engine.unlock()
    for (let i = 0; i < 200; i++) engine.play('cash')
    expect(stats.oscillators + stats.sources).toBeLessThanOrEqual(40)
    vi.unstubAllGlobals()
  })

  it('priority: UI noise yields first, important sounds keep the last voices', async () => {
    const engine = await import('./engine')
    expect(engine.admits(0, 13, 28)).toBe(true)
    expect(engine.admits(0, 14, 28)).toBe(false)
    expect(engine.admits(1, 22, 28)).toBe(false)
    expect(engine.admits(2, 27, 28)).toBe(true)
    expect(engine.admits(2, 28, 28)).toBe(false)
    expect(engine.priorityOf('click')).toBe(0)
    expect(engine.priorityOf('stLegendary')).toBe(2)
  })

  it('with the voices busy, a click is dropped but a rarity stinger still plays', async () => {
    const { FakeCtx } = makeFake()
    vi.stubGlobal('window', { AudioContext: FakeCtx })
    let now = 0
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now)
    const engine = await import('./engine')
    engine.unlock()
    // Fake voices never end, so the count only grows: fill past the UI and normal shares.
    for (let i = 0; i < 6 && engine.voices() < 23; i++) {
      now += 100
      engine.play('cash')
      engine.play('coin')
    }
    expect(engine.voices()).toBeGreaterThanOrEqual(14)
    now += 100
    expect(engine.play('click')).toBe(false)
    expect(engine.play('stRare')).toBe(true)
    clock.mockRestore()
    vi.unstubAllGlobals()
  })

  it('the same sound never stacks on itself', async () => {
    const { FakeCtx } = makeFake()
    vi.stubGlobal('window', { AudioContext: FakeCtx })
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => 1000)
    const engine = await import('./engine')
    engine.unlock()
    expect(engine.play('goal')).toBe(true)
    expect(engine.play('goal')).toBe(false)
    expect(engine.play('stEpic')).toBe(true)
    clock.mockRestore()
    vi.unstubAllGlobals()
  })

  it('new effects, stingers and the ambience run with valid parameters', async () => {
    const { FakeCtx, stats } = makeFake()
    vi.stubGlobal('window', { AudioContext: FakeCtx })
    let now = 0
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => (now += 1000))
    const engine = await import('./engine')
    engine.unlock()
    for (const n of ['plastic', 'metal', 'voice', 'stCommon', 'stUncommon', 'stRare', 'stEpic', 'stLegendary'] as const) engine.play(n)
    engine.setAmbientPlace('garage')
    engine.setAmbientPart('night')
    engine.setAmbientPlace('gallery')
    engine.setAmbientPlace(null)
    expect(stats.bad).toEqual([])
    clock.mockRestore()
    vi.unstubAllGlobals()
  })

  it('does not play when the effects volume is zero', async () => {
    const { FakeCtx, stats } = makeFake()
    vi.stubGlobal('window', { AudioContext: FakeCtx })
    const engine = await import('./engine')
    engine.unlock()
    engine.setLevels(0.5, 0)
    engine.play('cash')
    expect(stats.oscillators).toBe(0)
    vi.unstubAllGlobals()
  })
})
