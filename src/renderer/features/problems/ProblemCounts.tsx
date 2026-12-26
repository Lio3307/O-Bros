import { CircleAlert, TriangleAlert } from 'lucide-react'
import { cn } from '../../ui/helpers/cn'
import './problems.css'
import { pluralize } from '../../../shared/pluralize'

interface ProblemCountsProps {
  errors: number
  warnings: number
}

export function ProblemCounts({ errors, warnings }: ProblemCountsProps) {
  return (
    <span className="problem-counts">
      <span className={cn('problem-count', errors > 0 && 'problem-error')} title={pluralize(errors, 'error', 'errors')}>
        <CircleAlert size={14} />
        {errors}
      </span>
      <span className={cn('problem-count', warnings > 0 && 'problem-warning')} title={pluralize(warnings, 'warning', 'warnings')}>
        <TriangleAlert size={14} />
        {warnings}
      </span>
    </span>
  )
}
