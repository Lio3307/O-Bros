interface ShowMoreRowProps {
  hiddenCount: number
  nextCount: number
  onShowMore: () => void
  indent?: number
}

export function ShowMoreRow({ hiddenCount, nextCount, onShowMore, indent }: ShowMoreRowProps) {
  if (hiddenCount === 0) {
    return null
  }
  return (
    <button type="button" className="row show-more-row" style={{ paddingLeft: indent }} onClick={onShowMore}>
      <span>
        Show {Math.min(hiddenCount, nextCount).toLocaleString()} more ({hiddenCount.toLocaleString()} not shown)
      </span>
    </button>
  )
}
