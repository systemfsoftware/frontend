import preview from '../../.storybook/preview.js'
import { Greeting } from './greeting.js'

const meta = preview.meta({
  title: 'StorybookGherkin/ComponentGreeting',
  component: Greeting,
  args: { name: 'alice' },
})

export default meta

export const ComponentGreetsBob = meta.story({
  name: 'the component greets Bob',
  args: { name: 'Bob' },
})
