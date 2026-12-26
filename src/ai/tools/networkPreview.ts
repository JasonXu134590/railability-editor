import { planCandidates } from './networkCandidates'
import { strategies } from './networkPlan'
import type { Point } from '@railability/editor-sdk'
import type { AiToolDefinition } from '../types'
import { evaluateAesthetics } from './composition'
import { type SolverLineInput } from './octilinearSolver'

/**
 * A proposal is never a map edit.
 * - When explicit station coordinates are supplied, validates shared hub consistency and computes aesthetic metrics.
 * - When station coordinates are omitted (declarative topology), runs the octilinear layout solver across 3 variants
 *   and returns comparative aesthetic scores so the assistant can choose the cleanest composition before drawing.
 */
export const networkPreview: AiToolDefinition = {
  name: 'preview_network',
  mutates: false,
  description:
    'Compare candidate networks without editing. Supports both declarative topology (station names only — runs the octilinear solver across 3 variants and scores each) and explicit station anchors. Repeat the first stop for loops. Same names denote shared hubs.',
  parameters: {
    type: 'object',
    required: ['title', 'lines'],
    properties: {
      title: { type: 'string' },
      hints: {
        type: 'object',
        properties: {
          aspectRatio: { type: 'number', minimum: 1, description: 'Desired ratio of longer to shorter map side' },
          strategy: { type: 'string', enum: [...strategies] },
          centerExpansion: { type: 'number', minimum: 1, maximum: 3 },
          centerStation: { type: 'string' },
          spacing: { type: 'number' },
          corridorGap: { type: 'number' },
          foldThreshold: { type: 'number' },
        },
        additionalProperties: false,
      },
      lines: {
        type: 'array',
        minItems: 1,
        maxItems: 24,
        items: {
          type: 'object',
          required: ['name', 'stations'],
          properties: {
            name: { type: 'string' },
            priority: { type: 'number', minimum: 0, maximum: 100 },
            preferredMaxBends: { type: 'integer', minimum: 0 },
            northOf: { type: 'string', description: 'Name of line to the south' },
            southOf: { type: 'string', description: 'Name of E-W line to the north' },
            eastOf: { type: 'string', description: 'Name of N-S line to the west' },
            westOf: { type: 'string', description: 'Name of line to the east' },
            region: { type: 'string', enum: ['center', 'north', 'south', 'east', 'west', 'NE', 'NW', 'SE', 'SW'] },
            segments: {
              type: 'array',
              items: {
                type: 'object',
                required: ['orientation'],
                properties: {
                  from: { type: 'string' },
                  to: { type: 'string' },
                  orientation: { type: 'string', enum: ['E-W', 'N-S', 'NW-SE', 'NE-SW'] },
                },
                additionalProperties: false,
              },
            },
            orientation: { type: 'string', enum: ['E-W', 'N-S', 'NW-SE', 'NE-SW', 'ring'] },
            closed: { type: 'boolean' },
            stations: {
              type: 'array',
              minItems: 2,
              maxItems: 128,
              items: {
                oneOf: [
                  { type: 'string' },
                  {
                    type: 'object',
                    required: ['name'],
                    properties: {
                      name: { type: 'string' },
                      geo: {
                        type: 'array',
                        items: { type: 'number' },
                        minItems: 2,
                        maxItems: 2,
                        description: '[longitude,latitude]',
                      },
                      anchor: {
                        type: 'array',
                        items: { type: 'number' },
                        minItems: 2,
                        maxItems: 2,
                        description: 'Locked world position',
                      },
                      secondaryName: { type: 'string' },
                      position: { type: 'array', minItems: 2, maxItems: 2, items: { type: 'number' } },
                    },
                  },
                ],
              },
            },
          },
        },
      },
    },
  },
  async execute({ title, lines, hints }, ctx) {
    if (typeof title !== 'string' || !title.trim() || !Array.isArray(lines) || !lines.length || lines.length > 24)
      throw new Error('Expected a title and 1–24 lines')

    // Detect whether caller provided explicit positions on all stations
    const hasExplicitPositions = lines.every(
      (line) =>
        Array.isArray(line?.stations) &&
        line.stations.every((s: unknown) => typeof s === 'object' && s !== null && 'position' in s),
    )

    if (!hasExplicitPositions) {
      const candidates = await planCandidates(
        {
          lines: lines as SolverLineInput[],
          hints: (hints && typeof hints === 'object' ? hints : undefined) as Record<string, unknown>,
        },
        ctx?.signal,
      )
      const best = candidates[0]
      const transfers = new Map<string, Set<string>>()
      for (const line of lines) {
        for (const st of line.stations) {
          const name = (typeof st === 'string' ? st : st?.name)?.trim()
          if (!name) continue
          if (!transfers.has(name)) transfers.set(name, new Set())
          transfers.get(name)!.add(line.name)
        }
      }
      const transferList = [...transfers].filter(([, s]) => s.size > 1).map(([name, s]) => ({ name, lines: [...s] }))
      return {
        ok: true,
        summary: `${title} (best: ${best.variant} ${best.aesthetics.score}/100 ${best.aesthetics.grade})`,
        data: {
          stations: transfers.size,
          transfers: transferList,
          structure: {
            rings: best.lines.filter((l) => l.closed).map((l) => l.name),
            corridors: best.clusters.map((c) => c.name),
            hubs: transferList.filter((t) => t.lines.length >= 3),
          },
          recommendedVariant: best.variant,
          candidates: candidates.map((c) => ({
            variant: c.variant,
            aesthetics: c.aesthetics,
            clusters: c.clusters.length,
            bounds: c.bounds,
          })),
        },
      }
    }

    const anchors = new Map<string, { position: number[]; routes: Set<string> }>()
    const routes = new Set<string>()
    for (const line of lines) {
      if (
        typeof line?.name !== 'string' ||
        !line.name.trim() ||
        routes.has(line.name) ||
        !Array.isArray(line.stations) ||
        line.stations.length < 2 ||
        line.stations.length > 128
      )
        throw new Error('Invalid or duplicate route')
      routes.add(line.name)
      for (const [i, station] of line.stations.entries()) {
        const { name, position } = station ?? {}
        if (
          typeof name !== 'string' ||
          !name.trim() ||
          !Array.isArray(position) ||
          position.length !== 2 ||
          !position.every(Number.isFinite)
        )
          throw new Error('Expected station name and coordinates')
        if (i && String(position) === String(line.stations[i - 1].position))
          throw new Error('Coincident consecutive stations')
        const hub = anchors.get(name) ?? { position, routes: new Set<string>() }
        if (String(hub.position) !== String(position))
          throw new Error('Conflicting shared station coordinates: ' + name)
        hub.routes.add(line.name)
        anchors.set(name, hub)
      }
    }
    const transfers = [...anchors]
      .filter(([, a]) => a.routes.size > 1)
      .map(([name, a]) => ({ name, lines: [...a.routes] }))
    const batches = []
    for (let i = 0; i < lines.length; i += 6) batches.push(lines.slice(i, i + 6).map((l) => l.name))
    const aesthetics = evaluateAesthetics(
      lines.map((l, idx) => ({
        id: idx,
        points: l.stations.map((s: { position: Point }) => s.position),
        nodeIds: l.stations.map((s: { name: string }) => s.name),
      })),
    )
    return {
      ok: true,
      summary: `${title} (aesthetic ${aesthetics.score}/100 ${aesthetics.grade})`,
      data: { stations: anchors.size, transfers, batches, aesthetics },
    }
  },
}
