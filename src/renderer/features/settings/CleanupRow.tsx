import type { ReactNode } from 'react'
import { RowText } from '../../ui/molecules/RowText'
import { Button } from '../../ui/atoms/Button'
import { LoadingText } from '../../ui/molecules/LoadingText'

interface CleanupRowProps {
  title: string
  description: string
  amount: string | null
  buttonLabel: string
  effect: string
  isDisabled: boolean
  onClean: () => void | Promise<unknown>
}

const MEASURING: ReactNode = <LoadingText text="Measuring" size={12} />

export function CleanupRow({ title, description, amount, buttonLabel, effect, isDisabled, onClean }: CleanupRowProps) {
  return (
    <div className="table-row cleanup-row">
      <RowText title={title}>
        <span className="muted">{description}</span>
      </RowText>
      <span className="cleanup-amount">{amount ?? MEASURING}</span>
      <Button variant="outline" title={`${buttonLabel}: ${effect}`} disabled={isDisabled} onClick={onClean}>
        {buttonLabel}
      </Button>
    </div>
  )
}
