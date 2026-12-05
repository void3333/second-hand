import { describe, expect, it } from 'vitest'
import cast from '../data/cast.json'
import { CAST_WITH_ART } from '../store/castArt.gen'
import { relationshipLine, residentRelationships } from './relationships'
import { expectCleanText } from './testText'

describe('amizades e rivalidades', () => {
  it('gera um grafo esparso, estável por semente e sem moradores que não têm retrato', () => {
    const graph = residentRelationships(1999, cast, CAST_WITH_ART)
    expect(graph).toEqual(residentRelationships(1999, [...cast].reverse(), CAST_WITH_ART))
    expect(graph.length).toBeLessThanOrEqual(CAST_WITH_ART.size)
    expect(new Set(graph.map(edge => edge.pair.join('/'))).size).toBe(graph.length)
    expect(new Set(graph.map(edge => edge.kind))).toEqual(new Set(['friend', 'rival']))
    for (const { kind, pair: [a, b] } of graph) {
      expect(a).not.toBe(b)
      expect(CAST_WITH_ART.has(a) && CAST_WITH_ART.has(b)).toBe(true)
      expect(graph.filter(edge => edge.kind === kind && edge.pair.includes(a))).toHaveLength(1)
      expect(graph.filter(edge => edge.kind === kind && edge.pair.includes(b))).toHaveLength(1)
    }
  })

  it('varia pelo menos 95% em 1.000 sementes e cita nomes do grafo nas falas', () => {
    const graphs = Array.from({ length: 1000 }, (_, seed) => residentRelationships(seed, cast, CAST_WITH_ART))
    expect(new Set(graphs.map(graph => JSON.stringify(graph))).size).toBeGreaterThanOrEqual(950)
    const graph = graphs[0]
    for (const id of CAST_WITH_ART) {
      const line = relationshipLine(0, id, graph, cast)
      expect(line).toEqual(relationshipLine(0, id, graph, cast))
      if (!line) continue
      expect(line.who).toBe(id)
      expect(graph.some(edge => edge.pair.includes(id) && edge.pair.includes(line.about))).toBe(true)
      expect(line.text).toContain(cast.find(resident => resident.id === line.about)?.name)
      expectCleanText(line.text)
    }
    expect(residentRelationships(1, [], CAST_WITH_ART)).toEqual([])
    expect(relationshipLine(1, 'fora-do-elenco', graph, cast)).toBeUndefined()
  })
})
