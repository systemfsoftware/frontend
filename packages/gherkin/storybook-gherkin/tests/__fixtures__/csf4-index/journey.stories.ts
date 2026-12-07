import { capture, control, feature, Given, Then, When } from '@systemfsoftware/storybook-gherkin'

import preview from './preview.js'

const meta = preview.meta({
  title: 'Conformance/Csf4Journey',
  tags: ['!manifest'],
})

const f = feature(meta, {})

const visitorArrives = control('the visitor arrives', () => {})

export default meta

const greetsTheVisitor = () =>
  f.scenario(
    'the greeting names the visitor',
    { with: { visitor: 'Ada' } },
    Given`the visitor ${capture('visitor')} arrives`(visitorArrives),
    When`the page greets ${capture('visitor')}`(() => {}),
    Then`the greeting names ${capture('visitor')}`((ctx) => ctx.expect(true).toBe(true)),
  )

export const GreetsTheVisitor = meta.story(greetsTheVisitor())

const Outline = f
  .scenarioOutline(
    'a greeting names the visitor it addresses',
    Given`the visitor ${capture('visitor')} arrives`(visitorArrives),
    When`the page greets ${capture('visitor')}`(() => {}),
    Then`the greeting names ${capture('visitor')}`((ctx) => ctx.expect(true).toBe(true)),
  )
  .examples([{ name: 'the empty cart', visitor: 'Grace' }])

export const EmptyCart = meta.story(Outline['the empty cart']!)

export const TaggedSmoke = meta.story({
  ...greetsTheVisitor(),
  tags: ['smoke'],
})

export const BareScenario = greetsTheVisitor()
