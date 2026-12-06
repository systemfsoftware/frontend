import { loadCsf } from 'storybook/internal/csf-tools'

export interface IndexEntry {
  readonly exportName: string
  readonly id: string
  readonly name: string
  readonly tags: readonly string[]
}

export type FixtureName = 'shape-a' | 'shape-b' | 'bare-scenario'

const fixturePath = {
  'shape-a': './shape-a.ts',
  'shape-b': './shape-b.ts',
  'bare-scenario': './bare-scenario.ts',
} as const satisfies Record<FixtureName, string>

const sources = import.meta.glob<string>(['./shape-a.ts', './shape-b.ts', './bare-scenario.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

const indexEntriesOf = (code: string): IndexEntry[] =>
  loadCsf(code, { fileName: 'fixture.ts', makeTitle: (title) => title })
    .parse()
    .indexInputs.map(({ exportName, __id, name, tags }) => ({
      exportName,
      id: __id ?? exportName,
      name: name ?? exportName,
      tags: tags ?? [],
    }))

const indexed = {
  'shape-a': indexEntriesOf(sources[fixturePath['shape-a']] ?? ''),
  'shape-b': indexEntriesOf(sources[fixturePath['shape-b']] ?? ''),
  'bare-scenario': indexEntriesOf(sources[fixturePath['bare-scenario']] ?? ''),
} as const satisfies Record<FixtureName, IndexEntry[]>

export const indexEntries = (fixture: FixtureName): IndexEntry[] => indexed[fixture]
