import { createElement } from 'react'

let announcement = ''

export const announce = (text: string): void => {
  announcement = text
}

export const Greeting = ({ name }: { readonly name: string }) => createElement('p', null, `Hello, ${name}`)

export const AnnouncedGreeting = () => createElement('p', { role: 'status' }, announcement)
