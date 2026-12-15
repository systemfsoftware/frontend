import recommended from '@systemfsoftware/oxlint-config-frontend'
import { defineConfig } from 'oxlint'

export default defineConfig({
  extends: [recommended],
  overrides: [
    {
      files: ['tests/**'],
      rules: {
        'effecttsgo/missed-pipeable-opportunity': 'off',
        'typescript/no-meaningless-void-operator': 'off',
      },
    },
  ],
})
