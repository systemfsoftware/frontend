import { createElement } from 'react'

export const Greeting = ({ name }: { readonly name: string }) => createElement('p', null, `Hello, ${name}`)
