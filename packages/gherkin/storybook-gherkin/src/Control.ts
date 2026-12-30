import { Match } from 'effect'
import { dual } from 'effect/Function'

const CONTROL_TAG = 'Control'
export const ControlTag = { _tag: CONTROL_TAG } as const
export type ControlTag = typeof ControlTag

export interface Control<Caps> extends ControlTag {
  readonly name: string
  readonly apply: (caps: Caps) => void | Promise<void>
}

const controlImpl = <Caps>(
  name: string,
  apply: (caps: Caps) => void | Promise<void>,
): Control<Caps> => ({ ...ControlTag, name, apply })

export const control: {
  <Caps>(name: string, apply: (caps: Caps) => void | Promise<void>): Control<Caps>
  <Caps>(apply: (caps: Caps) => void | Promise<void>): (name: string) => Control<Caps>
} = dual(2, controlImpl)

type AnyValue<V = unknown> = V

const isNonNullObject = (value: AnyValue): value is object => {
  if (typeof value !== 'object') return false
  return value !== null
}

const hasControlTag = (value: object): boolean => Reflect.get(value, '_tag') === CONTROL_TAG
const hasApply = (value: object): boolean => typeof Reflect.get(value, 'apply') === 'function'

export const isControl = (value: AnyValue): value is Control<AnyValue> =>
  Match.value(value).pipe(
    Match.when(isNonNullObject, (object) =>
      Match.value(object).pipe(
        Match.when(hasControlTag, () => hasApply(object)),
        Match.orElse(() => false),
      )),
    Match.orElse(() => false),
  )
