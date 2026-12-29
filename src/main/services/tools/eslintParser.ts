import type { LintDiagnostic } from '../../../shared/types'

const ESLINT_ERROR = 2

interface EslintMessage {
  ruleId: string | null
  severity: number
  message: string
  line?: number
  column?: number
  endLine?: number
  endColumn?: number
}

interface EslintFileReport {
  messages: EslintMessage[]
}

function lengthOf({ line, column = 1, endLine, endColumn }: EslintMessage): number {
  return endLine === line && endColumn !== undefined ? endColumn - column : 1
}

export function parseEslintReport(output: string): LintDiagnostic[] {
  const report = JSON.parse(output) as EslintFileReport[]
  return report
    .flatMap((file) => file.messages)
    .flatMap((item) =>
      item.line === undefined
        ? []
        : [
            {
              source: 'eslint',
              message: item.message,
              severity: item.severity === ESLINT_ERROR ? ('error' as const) : ('warning' as const),
              ruleCode: item.ruleId,
              helpText: null,
              line: item.line,
              column: item.column ?? 1,
              length: lengthOf(item)
            }
          ]
    )
}
