import { feature, preview } from './preview.js'

const f = feature()
const meta = preview.meta({ title: 'Csf4 Index/Shape A', render: () => null })

export default meta

export const Scenario = meta.story(f.scenario('the greeting names the person'))

const Outline = f.scenarioOutline('a greeting names the user it addresses').examples([
  { name: 'Alice is greeted by name' },
])

export const OutlineRow = meta.story(Outline['Alice is greeted by name'])

export const Tagged = meta.story({ ...f.scenario('a tagged scenario'), tags: ['smoke'] })
