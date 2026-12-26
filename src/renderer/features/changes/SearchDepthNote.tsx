import { useLoaded } from '../../ui/helpers/useLoaded'
import { Info } from 'lucide-react'
import { MAX_REPOSITORIES_FOUND } from '../../../shared/repositorySearch'
import { useLayoutStore } from '../../state/layoutStore'
import { Button } from '../../ui/atoms/Button'
import { pluralize } from '../../../shared/pluralize'

function levelsText(depth: number): string {
  return pluralize(depth, 'folder level', 'folder levels')
}

export function SearchDepthNote({ foundCount }: { foundCount: number }) {
  const [depth] = useLoaded(() => window.api.projects.searchDepth(), null)

  if (depth === null) {
    return null
  }
  const isCut = foundCount >= MAX_REPOSITORIES_FOUND
  return (
    <div className="search-depth-note">
      <Info size={14} />
      <span className="muted">
        {isCut
          ? `The search stopped after ${MAX_REPOSITORIES_FOUND} repositories, so some may be missing. Open a folder above to look inside it.`
          : `Only folders that hold a git repository are listed, looking up to ${levelsText(depth)} down. Folders without one, or with one deeper than that, are left out.`}
      </span>
      <Button variant="link" onClick={() => useLayoutStore.getState().openSettingsPage('folders')}>
        Change how deep to look
      </Button>
    </div>
  )
}
