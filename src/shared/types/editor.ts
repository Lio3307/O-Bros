export type LintSeverity = 'error' | 'warning'

export interface LintDiagnostic {
  message: string
  severity: LintSeverity
  ruleCode: string | null
  helpText: string | null
  line: number
  column: number
  length: number
}

export interface LintRequest {
  filePath: string
  content: string
  rootPath: string | null
}

export interface LintResult {
  diagnostics: LintDiagnostic[]
  errorMessage: string | null
}

export interface FormatRequest {
  filePath: string
  content: string
}

export interface FormatResult {
  formatted: string | null
  errorMessage: string | null
}
