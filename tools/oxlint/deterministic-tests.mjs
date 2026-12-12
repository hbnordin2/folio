/**
 * Deterministic-test rules: no sleep or clock decides a test's verdict. The two lists below are
 * what the rules read. File scoping lives in .oxlintrc.json.
 */
const DETERMINISTIC_TEST_POLICY = {
  clocks: ['now', 'hrtime'],
  durationFields: ['durationMs', 'elapsed', 'elapsedMs'],
}

const propertyOf = node => (node?.computed ? node.property?.value : node?.property?.name)
const callName = node => (node?.type === 'Identifier' ? node.name : propertyOf(node))
const browserEvaluation = node =>
  node.type === 'CallExpression' && ['evaluate', 'evaluateAll', 'waitForFunction'].includes(callName(node.callee))
const insideBrowserEvaluation = node => {
  for (let owner = node.parent; owner; owner = owner.parent) if (browserEvaluation(owner)) return true
  return false
}
const childrenOf = (node, source) =>
  (source.visitorKeys[node.type] ?? []).flatMap(key => {
    const child = node[key]
    return Array.isArray(child) ? child.filter(Boolean) : child === undefined || child === null ? [] : [child]
  })

/** Follow local aliases into assertions; reporting elapsed time remains permitted. */
export const deterministicVerdictRule = {
  meta: { type: /** @type {const} */ ('problem'), schema: [] },
  create(context) {
    const source = context.sourceCode
    const variableFor = node => {
      for (let scope = source.getScope(node); scope !== null; scope = scope.upper) {
        const variable = scope.set.get(node.name)
        if (variable !== undefined) return variable
      }
      return undefined
    }
    const dependsOnClock = (node, isDateControlled, seen = new Set()) => {
      if (node === undefined || node === null || seen.has(node)) return false
      seen.add(node)
      if (browserEvaluation(node))
        return node.arguments.some(argument => dependsOnClock(argument, isControlledClock(node, true, true), seen))
      if (
        isDateControlled &&
        node.type === 'MemberExpression' &&
        node.object?.name === 'Date' &&
        propertyOf(node) === 'now'
      )
        return false
      if (
        node.type === 'MemberExpression' &&
        ['performance', 'Date', 'process'].includes(node.object?.name) &&
        DETERMINISTIC_TEST_POLICY.clocks.includes(propertyOf(node))
      )
        return true
      if (node.type === 'CallExpression' && DETERMINISTIC_TEST_POLICY.clocks.includes(callName(node.callee)))
        return !(isDateControlled && node.callee.type === 'MemberExpression' && node.callee.object?.name === 'Date')
      if (node.type === 'MemberExpression' && DETERMINISTIC_TEST_POLICY.durationFields.includes(propertyOf(node)))
        return true
      if (node.type === 'Identifier') {
        const variable = variableFor(node)
        if (variable !== undefined && !seen.has(variable)) {
          seen.add(variable)
          for (const definition of variable.defs)
            if (
              ['Variable', 'FunctionName'].includes(definition.type) &&
              dependsOnClock(definition.node.init ?? definition.node.body, isDateControlled, seen)
            )
              return true
          for (const reference of variable.references)
            if (reference.isWrite() && dependsOnClock(reference.writeExpr, isDateControlled, seen)) return true
        }
      }
      return childrenOf(node, source).some(child => dependsOnClock(child, isDateControlled, seen))
    }
    const clockModeOf = (statement, browser, fixedDate) => {
      const expression = statement.type === 'ExpressionStatement' ? statement.expression : undefined
      const call = expression?.type === 'AwaitExpression' ? expression.argument : expression
      if (call?.type !== 'CallExpression') return undefined
      const name = callName(call.callee)
      if (!browser && ['useFakeTimers', 'useRealTimers'].includes(name)) return name === 'useFakeTimers'
      if (browser && propertyOf(call.callee.object) === 'clock') {
        if (name === 'pauseAt') return true
        if (name === 'setFixedTime') return fixedDate
        if (['install', 'resume'].includes(name)) return false
      }
      if (!['beforeEach', 'beforeAll'].includes(name)) return undefined
      const callback = call.arguments.find(argument => argument.body?.type === 'BlockStatement')
      return callback?.body.body
        .map(entry => clockModeOf(entry, browser, fixedDate))
        .findLast(mode => mode !== undefined)
    }
    const isControlledClock = (node, browser = insideBrowserEvaluation(node), fixedDate = false) => {
      for (let owner = node.parent; owner !== null && owner !== undefined; owner = owner.parent) {
        if (!['Program', 'BlockStatement'].includes(owner.type)) continue
        const mode = owner.body
          .filter(statement => statement.range[1] <= node.range[0])
          .map(statement => clockModeOf(statement, browser, fixedDate))
          .findLast(value => value !== undefined)
        if (mode !== undefined) return mode
      }
      return false
    }
    return {
      CallExpression(node) {
        const name = callName(node.callee)
        if (name === 'waitForTimeout')
          context.report({
            node,
            message: 'Observe the requested operation or resource completion instead of sleeping.',
          })
        if (name === 'waitForFunction' && dependsOnClock(node.arguments[0], isControlledClock(node, true, true)))
          context.report({
            node,
            message: 'A wall-clock predicate is a sleep. Await the real operation or drive controlled product time.',
          })
        if (name === 'setTimeout' && !isControlledClock(node)) {
          for (let owner = node.parent; owner !== null && owner !== undefined; owner = owner.parent) {
            if (owner.type !== 'NewExpression' || owner.callee.name !== 'Promise') continue
            const resolve = owner.arguments[0]?.params?.[0]?.name
            if (resolve && node.arguments[0]?.type === 'Identifier' && node.arguments[0].name === resolve)
              context.report({
                node,
                message: 'Resolving a promise after a real delay is a readiness sleep, not operation completion.',
              })
            break
          }
        }
        const isExpect = name === 'expect' || (['soft', 'poll'].includes(name) && node.callee.object?.name === 'expect')
        if (isExpect && dependsOnClock(node.arguments[0], isControlledClock(node, undefined, true)))
          context.report({
            node,
            message:
              'A real clock or duration cannot decide a test verdict. Assert behavior or owned work; control time when it is a product input.',
          })
      },
    }
  },
}

const numericLiteral = node => node?.type === 'Literal' && typeof node.value === 'number'
const keyOf = node => node.key?.name ?? node.key?.value

/**
 * Timeouts are set once per test size in the runner configs. A per-test timeout drifts and is
 * raised whenever it bites; zero lets a hang hold a runner.
 */
export const testTimeoutRule = {
  meta: { type: /** @type {const} */ ('problem'), schema: [] },
  create: context => ({
    CallExpression(node) {
      const name = callName(node.callee)
      const owner = node.callee.type === 'MemberExpression' ? node.callee.object : undefined
      if (
        (name === 'setTimeout' && ['test', 'testInfo', 'info'].includes(owner?.name)) ||
        (name === 'slow' && owner?.name === 'test')
      )
        context.report({
          node,
          message: 'Timeouts are set per test size in the runner config. Remove the per-test timeout.',
        })
      if (
        name === 'configure' &&
        node.arguments[0]?.type === 'ObjectExpression' &&
        node.arguments[0].properties.some(property => keyOf(property) === 'timeout')
      )
        context.report({
          node,
          message: 'Timeouts are set per test size in the runner config. Remove the describe-level timeout.',
        })
    },
    Property(node) {
      const call = node.parent?.parent
      const describeLevel = call?.type === 'CallExpression' && callName(call.callee) === 'configure'
      if (keyOf(node) === 'timeout' && numericLiteral(node.value) && node.value.value !== 0 && !describeLevel)
        context.report({
          node,
          message:
            'A literal wait decides the verdict by machine speed. Remove it (assertions stop at the 60 s assertion limit), or use `timeout: 0` to wait up to the test limit.',
        })
    },
  }),
}

export const runnerDeadlineRule = {
  meta: { type: /** @type {const} */ ('problem'), schema: [] },
  create: context => ({
    Property(node) {
      const name = keyOf(node)
      if (name === 'test' && node.value.type === 'ObjectExpression') {
        for (const key of ['testTimeout', 'hookTimeout']) {
          const configured = node.value.properties.some(
            property => property.type === 'Property' && keyOf(property) === key,
          )
          if (!configured)
            context.report({
              node,
              message: `Declare ${key} for this test size; the runner default is not a deliberate limit.`,
            })
        }
      }
      if (['testTimeout', 'hookTimeout'].includes(name) && numericLiteral(node.value) && node.value.value === 0)
        context.report({
          node,
          message: 'Zero disables the timeout, so a stuck test holds the runner. Set the size limit.',
        })
      if (name === 'timeout' && numericLiteral(node.value) && node.value.value === 0)
        context.report({
          node,
          message: 'Zero disables the timeout, so a stuck test holds the runner. Set the size limit.',
        })
    },
  }),
}

export default {
  meta: { name: 'deterministic-test' },
  rules: {
    verdict: deterministicVerdictRule,
    'test-timeout': testTimeoutRule,
    'runner-deadline': runnerDeadlineRule,
  },
}
