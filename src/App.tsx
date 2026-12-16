import { useEffect, useRef, useState } from 'react'
import BackgroundPanel from './components/BackgroundPanel'
import DropOverlay from './components/DropOverlay'
import ExportBar from './components/ExportBar'
import Footer from './components/Footer'
import Header from './components/Header'
import Hero from './components/Hero'
import ModelStatus from './components/ModelStatus'
import Stage from './components/Stage'
import Thumbnails from './components/Thumbnails'
import { ToastProvider } from './components/Toast'
import { getEngineModule, preloadModel, preloadModelOnce } from './state/engineStore'
import { useTheme } from './state/theme'
import { useWorkspace } from './state/useWorkspace'

function isEditable(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el || !el.tagName) return false
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
}

function hasFiles(e: DragEvent): boolean {
  return Array.from(e.dataTransfer?.types ?? []).includes('Files')
}

/**
 * Pre-warming policy for the model download (~tens of MB):
 *  - the first image added always starts it (see useWorkspace);
 *  - hovering/focusing/dragging over the dropzone or the window starts it too (clear intent);
 *  - after ~2.5 s idle we prefetch only on a fast, non-metered connection, where the browser
 *    reports it (`navigator.connection`: 4g and not saveData). Where the API is missing
 *    (Safari/Firefox) we never download without intent.
 */
function useIdlePrefetch() {
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { effectiveType?: string; saveData?: boolean } }).connection
    if (!conn || conn.saveData || conn.effectiveType !== '4g') return
    const t = window.setTimeout(preloadModel, 2500)
    return () => window.clearTimeout(t)
  }, [])
}

function Shell() {
  const { mode, cycle } = useTheme()
  const { state, pending, selected, actions } = useWorkspace()
  const [dragging, setDragging] = useState(false)
  const { items, selectedId } = state
  const hasItems = items.length > 0

  // Load the (small) engine module right after first paint so its status can be shown.
  useEffect(() => {
    void getEngineModule()
  }, [])
  useIdlePrefetch()

  // Keep the latest handlers reachable from the stable window listeners.
  const live = useRef({ actions, selectedId })
  useEffect(() => {
    live.current = { actions, selectedId }
  })

  useEffect(() => {
    let depth = 0
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      depth += 1
      setDragging(true)
      preloadModelOnce()
    }
    const onOver = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
    }
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return
      depth = Math.max(0, depth - 1)
      if (depth === 0) setDragging(false)
    }
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      depth = 0
      setDragging(false)
      void live.current.actions.addFiles(Array.from(e.dataTransfer?.files ?? []))
    }
    const onPaste = (e: ClipboardEvent) => {
      if (isEditable(e.target)) return
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'))
      if (files.length === 0) return
      e.preventDefault()
      void live.current.actions.addFiles(files)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Delete' && !e.ctrlKey && !e.metaKey && !e.altKey && !isEditable(e.target) && live.current.selectedId) {
        e.preventDefault()
        live.current.actions.remove(live.current.selectedId)
      }
    }
    window.addEventListener('dragenter', onEnter)
    window.addEventListener('dragover', onOver)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('drop', onDrop)
    window.addEventListener('paste', onPaste)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('dragenter', onEnter)
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('drop', onDrop)
      window.removeEventListener('paste', onPaste)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  const index = selected ? items.findIndex((i) => i.id === selected.id) : 0
  const showWorkspace = hasItems

  return (
    <div className="app">
      <Header theme={mode} onToggleTheme={cycle} />
      <ModelStatus />
      <main className="main" id="contenido">
        {showWorkspace && selected ? (
          <div className="workspace container">
            <div className="workspace__stage">
              <Stage
                item={selected}
                index={index}
                total={items.length}
                onPrev={() => actions.selectRelative(-1)}
                onNext={() => actions.selectRelative(1)}
                onRemove={() => actions.remove(selected.id)}
                onRetry={() => actions.retry(selected.id)}
              />
            </div>
            <div className="workspace__thumbs">
              <Thumbnails items={items} selectedId={selectedId} pending={pending} onSelect={actions.select} onRemove={actions.remove} onFiles={(f) => void actions.addFiles(f)} />
            </div>
            <div className="workspace__panel">
              <BackgroundPanel
                background={selected.background}
                itemCount={items.length}
                onChange={(bg) => actions.setBackground(selected.id, bg)}
                onApplyAll={actions.setBackgroundAll}
              />
            </div>
            <div className="workspace__export">
              <ExportBar item={selected} items={items} format={state.format} onFormat={actions.setFormat} />
            </div>
          </div>
        ) : (
          <Hero onFiles={(f) => void actions.addFiles(f)} onSample={(s) => void actions.addSample(s)} onIntent={preloadModelOnce} dragging={dragging} busy={pending > 0} />
        )}
      </main>
      <Footer />
      <DropOverlay visible={dragging && hasItems} />
    </div>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  )
}
