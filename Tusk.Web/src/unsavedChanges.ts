import { createContext, useContext, useEffect } from 'react'

export type TrackUnsavedChanges = () => () => void

export const UnsavedChangesContext = createContext<TrackUnsavedChanges | null>(null)

export function useUnsavedChanges(hasUnsavedChanges: boolean) {
  const track = useContext(UnsavedChangesContext)
  if (!track) throw new Error('useUnsavedChanges needs an UnsavedChangesGuard around the form.')

  useEffect(() => (hasUnsavedChanges ? track() : undefined), [hasUnsavedChanges, track])
}
