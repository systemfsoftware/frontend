import { waitFor } from 'storybook/test'
import type { Assertion } from 'vitest'

import { ForeignWitness } from './Errors.schema.js'

export const witnessTag: unique symbol = Symbol.for('@systemfsoftware/storybook-gherkin/Witness')

export interface Witness {
  readonly [witnessTag]: string
}

export type ThenResult = Witness | readonly [Witness, ...Witness[]]
export type ThenReturn = ThenResult | Promise<ThenResult>

export type WitnessAssertion<T> = {
  readonly [K in keyof Assertion<Promise<void>, T>]: WitnessMember<Assertion<Promise<void>, T>[K]>
}

/** A member of a wrapped assertion: a nested assertion, an async matcher, or a plain value. */
export type WitnessMember<M> = M extends Assertion<infer _R, infer V> ? WitnessAssertion<V>
  : M extends (...args: infer A) => infer R ? R extends Promise<void> ? (...args: A) => Promise<Witness>
    : M
  : M

export type WitnessExpect = <T>(actual: T, message?: string) => WitnessAssertion<T>

/**
 * Retries until the callback stops throwing, then answers the witness. The
 * callback must return the witness an assertion mints, so an eventual `Then`
 * with no assertion in it does not compile.
 */
export type WitnessEventually = (fn: () => Witness | Promise<Witness>) => Promise<Witness>

/** The assertion function a Then wraps, such as Vitest or Storybook `expect`. */
export type RealExpect = <A = unknown>(actual: A, message?: string) => object

type MemberValue = object | Scalar | Callable

type Scalar = string | number | bigint | boolean | symbol | null | undefined

type Reflected<A = unknown> = A

type Callable = (this: object, ...args: MemberValue[]) => MemberValue

const nonceOf = new WeakMap<object, string>()

let nonceCount = 0

const nextNonce = (): string => {
  nonceCount += 1
  return `step-${nonceCount}`
}

const nonceFor = (scope: object): string => {
  const nonce = nonceOf.get(scope)
  if (nonce === undefined) throw new TypeError('A Then context was built without a witness scope')
  return nonce
}

const witnessOf = (nonce: string): Witness => Object.freeze({ [witnessTag]: nonce })

const isWitness = (value: Reflected): value is Witness =>
  isObject(value) && typeof Reflect.get(value, witnessTag) === 'string'

const beginWitnessScope = <C extends object>(scope: C): C => {
  nonceOf.set(scope, nextNonce())
  return scope
}

function wrapAssertion<T>(assertion: object, nonce: string): WitnessAssertion<T>
function wrapAssertion(assertion: object, nonce: string): object
function wrapAssertion(assertion: object, nonce: string): object {
  return new Proxy(assertion, {
    get: (target: object, property: PropertyKey) => {
      const member: Reflected = Reflect.get(target, property)
      return wrapRaw(member, target, nonce)
    },
  })
}

const wrapRaw = (member: Reflected, target: object, nonce: string): MemberValue =>
  isCallable(member) ? wrapCallable(member, target, nonce) : wrapNonCallable(member, nonce)

const isCallable = (member: Reflected): member is Callable => typeof member === 'function'

const isObject = (member: Reflected): member is object => typeof member === 'object' && member !== null

const isScalar = (member: Reflected): member is Scalar => !isObject(member) && !isCallable(member)

const wrapNonCallable = (member: Reflected, nonce: string): MemberValue =>
  isObject(member) ? wrapAssertion(member, nonce) : scalarMember(member)

const scalarMember = (member: Reflected): MemberValue => {
  if (!isScalar(member)) throw new TypeError('an assertion member is neither a callable nor a value')
  return member
}

const wrapCallable =
  (callable: Callable, target: object, nonce: string): Callable => (...args: MemberValue[]): MemberValue => {
    const result: MemberValue = Reflect.apply(callable, target, args)
    return Promise.resolve(result).then(() => witnessOf(nonce))
  }

const thenExpect =
  (scopeOf: () => object, real: RealExpect): WitnessExpect => <T>(actual: T, message?: string): WitnessAssertion<T> =>
    wrapAssertion<T>(real(actual, message), nonceFor(scopeOf()))

const thenEventually = (scopeOf: () => object): WitnessEventually => (fn) =>
  waitFor(fn).then(() => witnessOf(nonceFor(scopeOf())))

const asReturned = (value: ThenResult | undefined): readonly (ThenResult | undefined)[] =>
  Array.isArray(value) ? value : [value]

const witnessMatches = (item: ThenResult | undefined, nonce: string): boolean =>
  isWitness(item) && item[witnessTag] === nonce

const violationFor = (foreign: boolean, step: string): ForeignWitness | undefined =>
  foreign ? ForeignWitness.make({ step }) : undefined

const thenReturnViolation = (
  scope: object,
  value: ThenResult | undefined,
  step: string,
): ForeignWitness | undefined => {
  const returned = asReturned(value)
  if (returned.length === 0) return ForeignWitness.make({ step })
  const nonce = nonceFor(scope)
  return violationFor(returned.some((item) => !witnessMatches(item, nonce)), step)
}

/** The witness helpers a Then context uses to start a scope, wrap expect, wait eventually, and check a violation. */
export interface WitnessHelpers {
  readonly begin: <C extends object>(scope: C) => C
  readonly expect: (scopeOf: () => object, real: RealExpect) => WitnessExpect
  readonly eventually: (scopeOf: () => object) => WitnessEventually
  readonly violation: (scope: object, value: ThenResult | undefined, step: string) => ForeignWitness | undefined
}

export const Witness: WitnessHelpers = {
  begin: beginWitnessScope,
  expect: thenExpect,
  eventually: thenEventually,
  violation: thenReturnViolation,
}
