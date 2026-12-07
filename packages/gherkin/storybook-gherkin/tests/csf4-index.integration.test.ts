import * as NodeFileSystem from '@effect/platform-node/NodeFileSystem'
import { Gherkin, Given, it, makeFeature, Then } from '@systemfsoftware/effect-gherkin-spec'
import { Effect } from 'effect'
import { FileSystem } from 'effect/FileSystem'
import { loadCsf } from 'storybook/internal/csf-tools'

const Feature = makeFeature({ it })

const fixturePath = `${import.meta.dirname}/__fixtures__/csf4-index/journey.stories.ts`

const indexedFile = Effect.gen(function*() {
  const fs = yield* FileSystem
  const source = yield* fs.readFileString(fixturePath)
  return loadCsf(source, { fileName: fixturePath, makeTitle: (title) => title }).parse()
})

const indexedStories = Effect.map(indexedFile, (file) => file.stories)

Feature('A CSF4 journey file is indexed by Storybook 11')
  .withLayer(NodeFileSystem.layer)
  .live('the Storybook CSF parser schedules its own host timers while it indexes')
  .body(({ scenario }) => {
    scenario(
      'A scenario, an outline row and a tagged story each become one meta.story export',
      Gherkin.Do.pipe(
        Given('the fixture journey file')('stories', () => indexedStories),
        Then('the indexer reports exactly those exports as factory stories')((s, expect) => {
          const indexed = s.stories
            .map((story) => ({ exportName: story.exportName, factory: story.factory }))
            .sort((left, right) => left.exportName.localeCompare(right.exportName))
          return expect(indexed).toEqual([
            { exportName: 'EmptyCart', factory: true },
            { exportName: 'GreetsTheVisitor', factory: true },
            { exportName: 'TaggedSmoke', factory: true },
          ])
        }),
      ),
    )

    scenario(
      'A story id is derived from the meta title and the export name',
      Gherkin.Do.pipe(
        Given('the fixture journey file')('stories', () => indexedStories),
        Then('the indexer reports the title and export name in every id')((s, expect) => {
          const ids = s.stories.map((story) => story.id)
          ids.sort()
          return expect(ids).toEqual([
            'conformance-csf4journey--empty-cart',
            'conformance-csf4journey--greets-the-visitor',
            'conformance-csf4journey--tagged-smoke',
          ])
        }),
      ),
    )

    scenario(
      'A literal tags annotation beside the scenario is read statically',
      Gherkin.Do.pipe(
        Given('the fixture journey file')('stories', () => indexedStories),
        Then('the tagged export carries its tag and the others carry none')((s, expect) => {
          const tags = s.stories
            .map((story) => ({ exportName: story.exportName, tags: story.tags }))
            .sort((left, right) => left.exportName.localeCompare(right.exportName))
          return expect(tags).toEqual([
            { exportName: 'EmptyCart', tags: undefined },
            { exportName: 'GreetsTheVisitor', tags: undefined },
            { exportName: 'TaggedSmoke', tags: ['smoke'] },
          ])
        }),
      ),
    )

    scenario(
      'The meta tag reaches every indexed story',
      Gherkin.Do.pipe(
        Given('the fixture journey file')('indexed', () => indexedFile),
        Then('the meta carries !manifest and every story inherits it')((s, expect) => {
          const metaTags = s.indexed.meta.tags ?? []
          const effective = s.indexed.stories
            .map((story) => ({
              exportName: story.exportName,
              manifest: [...metaTags, ...(story.tags ?? [])].includes('!manifest'),
            }))
            .sort((left, right) => left.exportName.localeCompare(right.exportName))
          return expect({ meta: metaTags, effective }).toEqual({
            meta: ['!manifest'],
            effective: [
              { exportName: 'EmptyCart', manifest: true },
              { exportName: 'GreetsTheVisitor', manifest: true },
              { exportName: 'TaggedSmoke', manifest: true },
            ],
          })
        }),
      ),
    )

    scenario(
      'A bare scenario export under a factory meta is skipped without an error',
      Gherkin.Do.pipe(
        Given('the fixture journey file')('stories', () => indexedStories),
        Then('the indexer reports no story for the bare export')((s, expect) => {
          const stories = s.stories.map((story) => story.exportName)
          return expect(stories).not.toContain('BareScenario')
        }),
      ),
    )
  })
