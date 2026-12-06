export interface StoryInput {
  readonly name: string
  readonly play?: () => void
  readonly tags?: readonly string[]
}

export interface Story {
  readonly input: { readonly args: Record<string, string> }
  extend(overrides: Partial<StoryInput>): Story
}

export interface MetaConfig {
  readonly title: string
  readonly tags?: readonly string[]
  readonly render?: () => null
}

export interface Meta {
  readonly title: string
  readonly tags?: readonly string[]
  story(input: StoryInput): Story
}

export type RowRecord<Names extends string> = { readonly [Name in Names]: StoryInput }

export interface Examples {
  examples<const Names extends string>(rows: readonly (StoryInput & { readonly name: Names })[]): RowRecord<Names>
}

export interface Feature {
  scenario(name: string): StoryInput
  story(name: string, input?: Partial<StoryInput>): Story
  scenarioOutline(name: string): Examples
}

const story = (input: StoryInput): Story => ({
  input: { args: {} },
  extend: (overrides) => story({ ...input, ...overrides }),
})

const rowsByName = <const Names extends string>(
  rows: readonly (StoryInput & { readonly name: Names })[],
): RowRecord<Names> => {
  const record = {} as Record<Names, StoryInput>
  for (const row of rows) record[row.name] = row
  return record
}

export const feature = (): Feature => ({
  scenario: (name) => ({ name }),
  story: (name, input) => story({ ...input, name }),
  scenarioOutline: () => ({ examples: rowsByName }),
})

export const preview = {
  meta: (config: MetaConfig): Meta => ({ ...config, story }),
}

export default preview
