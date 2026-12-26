import type { ReactNode } from 'react'
import { DisclosureChevron } from '../atoms/DisclosureChevron'
import './moreDetails.css'

interface MoreDetailsProps {
  label?: string
  children: ReactNode
}

export function MoreDetails({ label = 'More details', children }: MoreDetailsProps) {
  return (
    <details className="more-details">
      <summary>
        <DisclosureChevron isOpen={false} />
        {label}
      </summary>
      <div className="more-details-content">{children}</div>
    </details>
  )
}
