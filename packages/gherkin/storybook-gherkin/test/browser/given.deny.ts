import { capture, control, Given } from '../../src/index.js'

const denyHandler = (): void => {
  // @ts-expect-error a Given takes a registered control, never a step handler
  Given`the user ${capture('user')} has an account`(() => {})
}

const wrongCaptures = control('the wrong captures', (caps: { accountId: number }) => {
  void caps
})

const denyMismatchedControl = (): void => {
  // @ts-expect-error the control's captures do not match the Given holes
  Given`the user ${capture('user')} has an account`(wrongCaptures)
}

void denyHandler
void denyMismatchedControl
