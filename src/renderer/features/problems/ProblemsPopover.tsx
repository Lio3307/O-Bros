import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react'
import { lastPathSegment, parentPath, relativePathFrom } from '../../../shared/paths'
import type { LintSeverity } from '../../../shared/types'
import { useEditorNavigationStore } from '../../state/editorNavigationStore'
import { countProblems, useProblemsStore, type ProblemItem } from '../../state/problemsStore'
import { useProjectsStore } from '../../state/projectsStore'
import { cn } from '../../ui/helpers/cn'
import { FileTypeIcon } from '../../ui/organisms/FileTypeIcon'
import { ProblemCounts } from './ProblemCounts'
import './problems.css'

const SEVERITY_ORDER: Record<LintSeverity, number> = { error: 0, warning: 1 }

function byPlaceInFile(first: ProblemItem, second: ProblemItem): number {
  return SEVERITY_ORDER[first.severity] - SEVERITY_ORDER[second.severity] || first.line - second.line || first.column - second.column
}

function errorCount(problems: ProblemItem[]): number {
  return problems.filter((problem) => problem.severity === 'error').length
}

function folderLabel(filePath: string, projectPath: string | null): string {
  const folder = parentPath(filePath)
  return projectPath === null ? folder : relativePathFrom(folder, projectPath)
}

interface FileProblemsProps {
  filePath: string
  problems: ProblemItem[]
  showsCounts: boolean
  onNavigate: () => void
}

function FileProblems({ filePath, problems, showsCounts, onNavigate }: FileProblemsProps) {
  const goTo = useEditorNavigationStore((state) => state.goTo)
  const projectPath = useProjectsStore((state) => state.activeProjectPath)
  const errors = errorCount(problems)

  return (
    <section className="problems-file">
      <h3 className="problems-file-head" title={filePath}>
        <FileTypeIcon path={filePath} />
        <span className="problems-file-name">{lastPathSegment(filePath)}</span>
        <span className="muted problems-file-folder">{folderLabel(filePath, projectPath)}</span>
        {showsCounts && <ProblemCounts errors={errors} warnings={problems.length - errors} />}
      </h3>
      {[...problems].sort(byPlaceInFile).map((problem, index) => {
        const Icon = problem.severity === 'error' ? CircleAlert : TriangleAlert
        return (
          <button
            key={`${problem.line}-${problem.column}-${index}`}
            type="button"
            className="problem-row"
            title={`Go to line ${problem.line}`}
            onClick={() => {
              goTo({ path: filePath, line: problem.line, column: problem.column })
              onNavigate()
            }}
          >
            <Icon size={14} className={cn('problem-icon', problem.severity === 'error' ? 'problem-error' : 'problem-warning')} />
            <span className="problem-message">{problem.message}</span>
            <span className="muted problem-position">
              {problem.line}:{problem.column}
            </span>
          </button>
        )
      })}
    </section>
  )
}

export function ProblemsPopover({ onNavigate }: { onNavigate: () => void }) {
  const byFile = useProblemsStore((state) => state.byFile)
  const { errors, warnings } = countProblems(byFile)
  const filePaths = Object.keys(byFile).sort(
    (first, second) => errorCount(byFile[second]) - errorCount(byFile[first]) || lastPathSegment(first).localeCompare(lastPathSegment(second))
  )

  return (
    <div className="status-popover problems-popover" role="dialog" aria-label="Problems in open files">
      <header className="problems-header">
        <span>Problems in open files</span>
        {filePaths.length > 0 && <ProblemCounts errors={errors} warnings={warnings} />}
      </header>
      {filePaths.length === 0 ? (
        <div className="problems-empty">
          <CircleCheck size={20} />
          <p>Nothing to fix</p>
          <p className="muted">JavaScript and TypeScript files are checked while they are open in the editor.</p>
        </div>
      ) : (
        <div className="problems-body">
          {filePaths.map((filePath) => (
            <FileProblems key={filePath} filePath={filePath} problems={byFile[filePath]} showsCounts={filePaths.length > 1} onNavigate={onNavigate} />
          ))}
        </div>
      )}
    </div>
  )
}
