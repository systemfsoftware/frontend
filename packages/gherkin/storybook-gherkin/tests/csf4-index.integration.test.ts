import { Gherkin, Given, it, makeFeature, Then } from '@systemfsoftware/effect-gherkin-spec'
import { Effect, Layer } from 'effect'

import { indexEntries } from './__fixtures__/csf4-index/indexer.js'

const Feature = makeFeature({ it })

Feature('The Storybook 11 indexer accepts the CSF4 story shape v7 emits')
  .withLayer(Layer.empty)
  .body(({ scenario }) => {
    scenario(
      'A meta.story export is indexed with an export-name id and the bare scenario export beside it is skipped',
      Gherkin.Do.pipe(
        Given('the shape A and bare scenario fixture files')(
          'indexed',
          () => Effect.succeed({ shapeA: indexEntries('shape-a'), bare: indexEntries('bare-scenario') }),
        ),
        Then('every meta.story export appears in the index and the bare export does not')((s, expect) =>
          expect({ shapeA: s.indexed.shapeA, bare: s.indexed.bare }).toEqual({
            shapeA: [
              { exportName: 'Scenario', id: 'csf4-index-shape-a--scenario', name: 'Scenario', tags: [] },
              { exportName: 'OutlineRow', id: 'csf4-index-shape-a--outline-row', name: 'Outline Row', tags: [] },
              { exportName: 'Tagged', id: 'csf4-index-shape-a--tagged', name: 'Tagged', tags: ['smoke'] },
            ],
            bare: [{ exportName: 'Indexed', id: 'csf4-index-bare--indexed', name: 'Indexed', tags: [] }],
          })
        ),
      ),
    )

    scenario(
      'A story-constructor export is indexed but carries no static name or tags',
      Gherkin.Do.pipe(
        Given('the shape B fixture file')('entries', () => Effect.succeed(indexEntries('shape-b'))),
        Then('each index entry takes its name from the export and no tags')((s, expect) =>
          expect(s.entries).toEqual([
            { exportName: 'Scenario', id: 'csf4-index-shape-b--scenario', name: 'Scenario', tags: [] },
            { exportName: 'OutlineRow', id: 'csf4-index-shape-b--outline-row', name: 'Outline Row', tags: [] },
            { exportName: 'Tagged', id: 'csf4-index-shape-b--tagged', name: 'Tagged', tags: [] },
          ])
        ),
      ),
    )
  })
