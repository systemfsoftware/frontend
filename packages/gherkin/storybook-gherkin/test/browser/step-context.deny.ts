import { Then } from '../../src/Steps.js'

const denyLoaded = (): void => {
  Then`the page is loaded`((ctx) => {
    // @ts-expect-error a step never sees loader output
    void ctx.loaded
  })
}

const denyArgs = (): void => {
  Then`the page receives its args`((ctx) => {
    // @ts-expect-error a step never sees the story args
    void ctx.args
  })
}

const denyParameters = (): void => {
  Then`the page receives its parameters`((ctx) => {
    // @ts-expect-error a step never sees the story parameters
    void ctx.parameters
  })
}

const denyCanvasElement = (): void => {
  Then`the page has a canvas element`((ctx) => {
    // @ts-expect-error a step never sees the raw canvas element
    void ctx.canvasElement
  })
}

const denyPlayContext = (): void => {
  Then`the page has a play context`((ctx) => {
    // @ts-expect-error a step never sees the raw play context
    void ctx.context
  })
}

void denyLoaded
void denyArgs
void denyParameters
void denyCanvasElement
void denyPlayContext
