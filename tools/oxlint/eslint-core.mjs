/**
 * ESLint core rules that Oxlint does not implement natively, re-exported as a JS plugin.
 * `no-restricted-syntax` is the one that matters: Oxlint has no ESQuery-selector rule.
 */
import { builtinRules } from 'eslint/use-at-your-own-risk'

const pick = names => Object.fromEntries(names.map(name => [name, builtinRules.get(name)]))

export default {
  meta: { name: 'eslint-js' },
  rules: pick(['no-restricted-syntax']),
}
