import { feature, preview } from './preview.js'

const f = feature()
const meta = preview.meta({ title: 'Csf4 Index/Shape B', render: () => null })

export default meta

export const Scenario = f.story('the greeting names the person')

const Outline = f.scenarioOutline('a greeting names the user it addresses').examples([
  { name: 'Alice is greeted by name' },
])

export const OutlineRow = f.story(Outline['Alice is greeted by name'].name)

export const Tagged = f.story('a tagged scenario', { tags: ['smoke'] })
