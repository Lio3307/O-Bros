import { CircleAlert, TriangleAlert } from 'lucide-react'
import { cn } from '../../ui/cn'
import './problems.css'

interface ProblemCountsProps {
  errors: number
  warnings: number
}

export function ProblemCounts({ errors, warnings }: ProblemCountsProps) {
  return (
    <span className="problem-counts">
      <span className={cn('problem-count', errors > 0 && 'problem-error')} title={`${errors} error${errors === 1 ? '' : 's'}`}>
        <CircleAlert size={14} />
        {errors}
      </span>
      <span className={cn('problem-count', warnings > 0 && 'problem-warning')} title={`${warnings} warning${warnings === 1 ? '' : 's'}`}>
        <TriangleAlert size={14} />
        {warnings}
      </span>
    </span>
  )
}
