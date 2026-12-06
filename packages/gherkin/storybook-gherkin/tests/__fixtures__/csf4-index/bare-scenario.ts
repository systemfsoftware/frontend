import { feature, preview } from './preview.js'

const f = feature()
const meta = preview.meta({ title: 'Csf4 Index/Bare', render: () => null })

export default meta

export const Indexed = meta.story(f.scenario('the greeting is indexed'))

export const Silent = f.scenario('the greeting is never indexed')
