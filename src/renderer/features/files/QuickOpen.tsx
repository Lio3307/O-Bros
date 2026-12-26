import { PickerDialog } from '../../ui/molecules/PickerDialog'
import { useEffect, useMemo, useState } from 'react'
import { isPathInside, lastPathSegment, relativePathFrom } from '../../../shared/paths'
import type { SearchHit } from '../../../shared/types'
import { useLayoutStore } from '../../state/layoutStore'
import { useProjectsStore } from '../../state/projectsStore'
import { useRecentFilesStore } from '../../state/recentFilesStore'
import { useWorkspaceStore } from '../../state/workspaceStore'
import { FileTypeIcon } from '../../ui/organisms/FileTypeIcon'

const SEARCH_DEBOUNCE_MS = 120

export function QuickOpen() {
  const rootPath = useProjectsStore((state) => state.activeProjectPath)
  const closeQuickOpen = useLayoutStore((state) => state.closeQuickOpen)
  const openFileTab = useWorkspaceStore((state) => state.openFileTab)
  const showSection = useLayoutStore((state) => state.showSection)
  const recentPaths = useRecentFilesStore((state) => state.paths)

  const [query, setQuery] = useState('')
  const [foundHits, setFoundHits] = useState<SearchHit[]>([])

  const isQueryEmpty = query.trim() === ''

  const recentHits = useMemo<SearchHit[]>(() => {
    if (rootPath === null) {
      return []
    }
    return recentPaths
      .filter((path) => isPathInside(path, rootPath))
      .map((path) => ({ name: lastPathSegment(path), path }))
  }, [recentPaths, rootPath])

  const hits = isQueryEmpty ? recentHits : foundHits

  useEffect(() => {
    const trimmedQuery = query.trim()
    if (rootPath === null || trimmedQuery === '') {
      setFoundHits([])
      return
    }
    let isCurrent = true
    const timer = setTimeout(() => {
      window.api.files
        .search({ root: rootPath, query: trimmedQuery, mode: 'names' })
        .then((found) => {
          if (isCurrent) {
            setFoundHits(found)
          }
        })
        .catch(() => undefined)
    }, SEARCH_DEBOUNCE_MS)
    return () => {
      isCurrent = false
      clearTimeout(timer)
    }
  }, [query, rootPath])

  function openHit(hit: SearchHit): void {
    openFileTab(hit.path)
    showSection('projects')
    closeQuickOpen()
  }

  return (
    <PickerDialog
      label="Go to file"
      placeholder={rootPath === null ? 'Open a project folder first' : 'Go to file by name'}
      query={query}
      onQueryChange={setQuery}
      isDisabled={rootPath === null}
      items={hits}
      keyOf={(hit) => hit.path}
      onPick={openHit}
      onClose={closeQuickOpen}
      heading={isQueryEmpty ? 'Recently opened' : undefined}
      emptyText={isQueryEmpty ? 'Type to search. Files you open show up here.' : 'No files match.'}
      renderItem={(hit) => (
        <>
          <FileTypeIcon path={hit.path} size={16} />
          <span className="quick-open-name">{hit.name}</span>
          <span className="quick-open-path">{rootPath === null ? hit.path : relativePathFrom(hit.path, rootPath)}</span>
        </>
      )}
    />
  )
}
