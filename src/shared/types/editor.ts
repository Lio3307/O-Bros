export type LintSeverity = 'error' | 'warning'

export interface LintDiagnostic {
  source: string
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
  hasFormatter: boolean
  folderToTrust: string | null
  formatted: string | null
  errorMessage: string | null
}
