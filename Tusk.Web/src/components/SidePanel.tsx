import ChevronLeft from '@mui/icons-material/ChevronLeft'
import ChevronRight from '@mui/icons-material/ChevronRight'
import { Box, IconButton } from '@mui/material'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'

const DEFAULT_WIDTH = 280
const MIN_WIDTH = 200
const MAX_WIDTH = 500
const KEYBOARD_STEP = 20
const DRAG_THRESHOLD = 4

interface PanelSettings {
  width: number
  hidden: boolean
}

interface SidePanelProps {
  name: string
  storageKey: string
  panel: ReactNode
  actions?: ReactNode
  children: ReactNode
}

const clampWidth = (width: number) =>
  Math.round(Math.max(MIN_WIDTH, Math.min(width, MAX_WIDTH, window.innerWidth / 2)))

function readSettings(storageKey: string): PanelSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}') as Partial<PanelSettings> | null
    return {
      width: Number.isFinite(saved?.width) ? clampWidth(Number(saved?.width)) : DEFAULT_WIDTH,
      hidden: saved?.hidden === true,
    }
  } catch {
    return { width: DEFAULT_WIDTH, hidden: false }
  }
}

function saveSettings(storageKey: string, settings: PanelSettings) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings))
  } catch {
    return
  }
}

function SidePanel({ name, storageKey, panel, actions, children }: SidePanelProps) {
  const [{ width, hidden }, setSettings] = useState(() => readSettings(storageKey))
  const [dragStart, setDragStart] = useState<{ x: number; width: number } | null>(null)
  const wasDragged = useRef(false)

  useEffect(() => {
    if (!dragStart) return

    const resize = (event: globalThis.PointerEvent) => {
      const distance = dragStart.x - event.clientX
      if (!wasDragged.current && Math.abs(distance) < DRAG_THRESHOLD) return
      wasDragged.current = true
      const settings = { width: clampWidth(dragStart.width + distance), hidden: false }
      setSettings(settings)
      saveSettings(storageKey, settings)
    }
    const stop = () => setDragStart(null)

    window.addEventListener('pointermove', resize)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    return () => {
      window.removeEventListener('pointermove', resize)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
  }, [dragStart, storageKey])

  const change = (settings: PanelSettings) => {
    setSettings(settings)
    saveSettings(storageKey, settings)
  }

  const startDrag = (event: PointerEvent) => {
    wasDragged.current = false
    if (event.button === 0 && !hidden) setDragStart({ x: event.clientX, width: clampWidth(width) })
  }

  const toggle = () => {
    if (!wasDragged.current) change({ width, hidden: !hidden })
    wasDragged.current = false
  }

  const resizeWithKeys = (event: KeyboardEvent) => {
    const step = { ArrowLeft: KEYBOARD_STEP, ArrowRight: -KEYBOARD_STEP }[event.key]
    if (step === undefined) return
    event.preventDefault()
    change({ width: clampWidth(width + step), hidden })
  }

  return (
    <Box
      component="main"
      sx={{
        display: 'flex',
        flexDirection: { xs: 'column', md: 'row' },
        gap: { xs: 3, md: 0 },
        p: { xs: 2, md: 0 },
        flexGrow: { md: 1 },
        height: { md: 0 },
        minHeight: { md: 600 },
      }}
    >
      <Box
        sx={{
          display: { xs: 'contents', md: 'flex' },
          flexDirection: 'column',
          flexGrow: 1,
          minWidth: 0,
          gap: 2,
          py: 3,
          pl: 3,
          pr: 1,
        }}
      >
        {children}
      </Box>
      <Box
        onPointerDown={startDrag}
        sx={{
          display: { xs: 'none', md: 'block' },
          position: 'relative',
          flexShrink: 0,
          width: 24,
          touchAction: 'none',
          userSelect: 'none',
        }}
      >
        {!hidden && (
          <Box
            role="separator"
            aria-label={`Resize ${name}`}
            aria-orientation="vertical"
            aria-valuenow={width}
            aria-valuemin={MIN_WIDTH}
            aria-valuemax={MAX_WIDTH}
            tabIndex={0}
            onKeyDown={resizeWithKeys}
            sx={{
              position: 'absolute',
              inset: 0,
              cursor: 'col-resize',
              outline: 'none',
              '&::before': {
                content: '""',
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: '50%',
                width: 2,
                transform: 'translateX(-50%)',
                bgcolor: dragStart ? 'primary.main' : 'divider',
              },
              '&:hover::before, &:focus-visible::before': { bgcolor: 'primary.main' },
            }}
          />
        )}
        <IconButton
          size="small"
          aria-label={`${hidden ? 'Show' : 'Hide'} ${name}`}
          onClick={toggle}
          onKeyDown={() => {
            wasDragged.current = false
          }}
          sx={{
            position: 'absolute',
            top: '50%',
            left: 0,
            transform: 'translateY(-50%)',
            width: 24,
            height: 24,
            p: 0,
            border: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
            '&:hover': { bgcolor: 'background.paper', borderColor: 'primary.main', color: 'primary.main' },
          }}
        >
          {hidden ? <ChevronLeft fontSize="small" /> : <ChevronRight fontSize="small" />}
        </IconButton>
      </Box>
      <Box
        data-hidden={hidden}
        sx={{
          display: { xs: 'flex', md: hidden ? 'none' : 'flex' },
          flexDirection: 'column',
          gap: 3,
          flexShrink: 0,
          width: { md: width },
          maxWidth: { md: '50vw' },
          overflowY: { md: 'auto' },
          py: { md: 3 },
          pl: { md: 1 },
          pr: { md: 3 },
        }}
      >
        {panel}
        {actions && <Box sx={{ mt: 'auto' }}>{actions}</Box>}
      </Box>
    </Box>
  )
}

export default SidePanel
