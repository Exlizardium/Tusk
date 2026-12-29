import { useCallback, useRef, type ReactNode } from 'react'
import { useBeforeUnload, useBlocker } from 'react-router'
import { UnsavedChangesContext } from '../unsavedChanges'
import DiscardDialog from './DiscardDialog'

function UnsavedChangesGuard({ children }: { children: ReactNode }) {
  const unsavedForms = useRef(0)
  const blocker = useBlocker(({ nextLocation }) => unsavedForms.current > 0 && nextLocation.pathname !== '/login')

  useBeforeUnload((event) => {
    if (unsavedForms.current > 0) event.preventDefault()
  })

  const track = useCallback(() => {
    unsavedForms.current += 1
    return () => {
      unsavedForms.current -= 1
    }
  }, [])

  return (
    <UnsavedChangesContext value={track}>
      {children}
      <DiscardDialog
        open={blocker.state === 'blocked'}
        onKeep={() => blocker.reset?.()}
        onDiscard={() => blocker.proceed?.()}
      />
    </UnsavedChangesContext>
  )
}

export default UnsavedChangesGuard
