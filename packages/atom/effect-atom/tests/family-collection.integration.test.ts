import { Atom } from '@systemfsoftware/effect-atom'
import { Gherkin, Given, it, makeFeature, Then, When } from '@systemfsoftware/effect-gherkin-spec'
import { Effect, Layer, Option, Predicate } from 'effect'

const Feature = makeFeature({ it })

/** Node puts the collector on the global scope under `--expose-gc`, which `vitest.node.config.ts` passes. */
const engineCollector = Effect.fromOption(
  Option.liftPredicate(Predicate.isFunction)(Reflect.get(globalThis, 'gc')),
)

const nextTurn = Effect.sleep('1 millis')

/** Asks for a member and keeps nothing of it but the engine's word on when it was cleaned up. */
const forgottenMember = (family: (id: number) => object) =>
  Effect.sync(() => {
    const seen = { cleanedUp: false }
    const member = family(1)
    const witness = new FinalizationRegistry<string>(() => {
      seen.cleanedUp = true
    })
    witness.register(member, 'member')
    return { ref: new WeakRef(member), seen, witness }
  })

Feature('A family under the garbage collector of the engine')
  .live('the garbage collector and finalization queue of V8')
  .withLayer(Layer.empty)
  .body(({ scenario }) => {
    scenario(
      'A member asked for again between the collection of its predecessor and the cleanup keeps its place',
      Gherkin.Do.pipe(
        Given('a family with one member nothing holds')('ctx', () =>
          Effect.gen(function*() {
            const collect = yield* engineCollector
            const family = Atom.family((id: number) => Atom.make(id * 10))
            const forgotten = yield* forgottenMember(family)
            yield* nextTurn
            return { collect, family, forgotten }
          })),
        When('it is collected, asked for again, and only then cleaned up')(
          'members',
          ({ ctx: { collect, family, forgotten } }) =>
            Effect.gen(function*() {
              const { collected, current } = yield* Effect.sync(() => {
                Reflect.apply(collect, undefined, [])
                return { collected: forgotten.ref.deref() === undefined, current: family(1) }
              })
              yield* nextTurn.pipe(Effect.repeat({ until: () => forgotten.seen.cleanedUp }))
              yield* Effect.repeat(nextTurn, { times: 10 })
              return { collected, kept: family(1) === current }
            }),
        ),
        Then('a later ask returns the member that replaced it')((s, expect) =>
          expect(s.members).toEqual({ collected: true, kept: true })
        ),
      ),
    )
  })
