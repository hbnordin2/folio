/**
 * Folio's local lint rules, loaded by Oxlint as a JS plugin.
 *
 * `no-inline-disable` holds the repo policy that a rule exception lives in `.oxlintrc.json`
 * with its reason, never in source. Oxlint honours both the `eslint-` and `oxlint-` spellings
 * of a directive, so both are matched, in line and block comments alike.
 */
const DIRECTIVE = /^\s*(?:eslint|oxlint)-(?:disable|enable)(?:-next-line|-line)?(?:\s|$)/u

const noInlineDisable = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      inline:
        'Rule exceptions live in .oxlintrc.json `overrides`, scoped by path and carrying a reason. Inline disable directives are not allowed.',
    },
  },
  create(context) {
    const checkComments = () => {
      for (const comment of context.sourceCode.getAllComments()) {
        if (DIRECTIVE.test(comment.value)) context.report({ loc: comment.loc, messageId: 'inline' })
      }
    }
    return { Program: checkComments }
  },
}

export default { meta: { name: 'folio' }, rules: { 'no-inline-disable': noInlineDisable } }
