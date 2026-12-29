import { expect, it } from 'vitest'
import { parseEslintReport } from './eslintParser'

const REAL_REPORT = JSON.stringify([
  {
    filePath: 'E:\\app\\src\\check.ts',
    messages: [
      { ruleId: '@typescript-eslint/no-unused-vars', severity: 1, message: "'unused' is assigned a value but never used.", line: 1, column: 7, endLine: 1, endColumn: 13 },
      { ruleId: null, fatal: true, severity: 2, message: 'Parsing error: Variable declaration expected.', line: 2, column: 6 },
      { ruleId: null, fatal: false, severity: 1, message: 'File ignored by default because it is located under the node_modules directory.' }
    ]
  }
])

it('reads problems from a real ESLint report and leaves out notices without a place', () => {
  expect(parseEslintReport(REAL_REPORT)).toEqual([
    { source: 'eslint', message: "'unused' is assigned a value but never used.", severity: 'warning', ruleCode: '@typescript-eslint/no-unused-vars', helpText: null, line: 1, column: 7, length: 6 },
    { source: 'eslint', message: 'Parsing error: Variable declaration expected.', severity: 'error', ruleCode: null, helpText: null, line: 2, column: 6, length: 1 }
  ])
})
