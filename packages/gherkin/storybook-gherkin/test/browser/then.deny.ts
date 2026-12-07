import { Then } from '../../src/index.js'
import type { Witness } from '../../src/index.js'

const emptyWitness = (): Witness =>
  // @ts-expect-error an empty value is not the witness an assertion helper mints
  undefined

const denyEmptyHandler = (): void => {
  // @ts-expect-error a Then must return the witness an assertion helper mints
  Then`the page loads`(() => {})
}

const denyVoidHandler = (): void => {
  // @ts-expect-error a Then that returns nothing asserts nothing
  Then`the page loads`((): void => {})
}

const denyUnsettledWitness = (): void => {
  // @ts-expect-error a promise that resolves to nothing is not a witness
  Then`the page loads`(() => Promise.resolve())
}

const denyEmptyEventually = (): void => {
  Then`the page loads`((ctx) =>
    // @ts-expect-error an eventually callback must return the witness an assertion mints
    ctx.eventually(() => {})
  )
}

void emptyWitness
void denyEmptyHandler
void denyVoidHandler
void denyUnsettledWitness
void denyEmptyEventually
