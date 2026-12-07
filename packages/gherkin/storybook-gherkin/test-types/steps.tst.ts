import { And, capture, control, Given } from '@systemfsoftware/storybook-gherkin'
import type { ThenContext, WhenContext } from '@systemfsoftware/storybook-gherkin'
import { describe, expect, it } from 'tstyche'

describe('step contexts', () => {
  it('Should_HideTheStoryPlumbing_When_AThenStepReadsItsContext', () => {
    expect<ThenContext>().type.not.toHaveProperty('loaded')
    expect<ThenContext>().type.not.toHaveProperty('args')
    expect<ThenContext>().type.not.toHaveProperty('parameters')
    expect<ThenContext>().type.not.toHaveProperty('canvasElement')
    expect<ThenContext>().type.not.toHaveProperty('context')
    expect<ThenContext>().type.toHaveProperty('canvas')
  })

  it('Should_OfferExpect_When_AnAndContinuesAThen', () => {
    expect(And`the greeting names the user`).type.toBeCallableWith((ctx: ThenContext) => {
      return ctx.expect(true).toBe(true)
    })
  })

  it('Should_HideTheStoryPlumbing_When_AWhenStepReadsItsContext', () => {
    expect<WhenContext>().type.not.toHaveProperty('args')
    expect<WhenContext>().type.not.toHaveProperty('loaded')
    expect<WhenContext>().type.toHaveProperty('userEvent')
  })
})

describe('Given', () => {
  const given = Given`the user ${capture('user')} has an account`
  const matchingCaptures = control('the user has an account', (caps: { user: string }) => {
    void caps
  })
  const wrongCaptures = control('the wrong captures', (caps: { accountId: number }) => {
    void caps
  })

  it('Should_AcceptAControl_When_ItsCapturesMatchTheHoles', () => {
    expect(given).type.toBeCallableWith(matchingCaptures)
  })

  it('Should_RefuseAStepHandler_When_AGivenIsWritten', () => {
    expect(given).type.not.toBeCallableWith(() => {})
  })

  it('Should_RefuseAControl_When_ItsCapturesDoNotMatchTheHoles', () => {
    expect(given).type.not.toBeCallableWith(wrongCaptures)
  })
})
