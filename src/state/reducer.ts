import type { Background, ExportFormat, Item, MaskResult } from '../types'

export interface WorkspaceState {
  items: Item[]
  selectedId: string | null
  format: ExportFormat
  /** Background given to newly added items (follows the user's last choice). */
  defaultBackground: Background
}

export type Action =
  | { type: 'add'; items: Item[] }
  | { type: 'select'; id: string }
  | { type: 'selectRelative'; delta: number }
  | { type: 'remove'; id: string }
  | { type: 'processing'; id: string }
  | { type: 'done'; id: string; mask: MaskResult }
  | { type: 'fail'; id: string; error: string }
  | { type: 'retry'; id: string }
  | { type: 'background'; id: string; background: Background }
  | { type: 'backgroundAll'; background: Background }
  | { type: 'format'; format: ExportFormat }

export const initialState: WorkspaceState = {
  items: [],
  selectedId: null,
  format: 'image/png',
  defaultBackground: { kind: 'transparent' },
}

function patch(state: WorkspaceState, id: string, changes: Partial<Item>): WorkspaceState {
  if (!state.items.some((i) => i.id === id)) return state
  return { ...state, items: state.items.map((i) => (i.id === id ? { ...i, ...changes } : i)) }
}

export function reducer(state: WorkspaceState, action: Action): WorkspaceState {
  switch (action.type) {
    case 'add': {
      const added = action.items.map((i) => ({ ...i, background: state.defaultBackground }))
      return {
        ...state,
        items: [...state.items, ...added],
        selectedId: state.selectedId ?? added[0]?.id ?? null,
      }
    }
    case 'select':
      return state.items.some((i) => i.id === action.id) ? { ...state, selectedId: action.id } : state
    case 'selectRelative': {
      const n = state.items.length
      if (n === 0) return state
      const idx = state.items.findIndex((i) => i.id === state.selectedId)
      const next = (((idx < 0 ? 0 : idx) + action.delta) % n + n) % n
      return { ...state, selectedId: state.items[next].id }
    }
    case 'remove': {
      const idx = state.items.findIndex((i) => i.id === action.id)
      if (idx < 0) return state
      const items = state.items.filter((i) => i.id !== action.id)
      let selectedId = state.selectedId
      if (selectedId === action.id) selectedId = items[Math.min(idx, items.length - 1)]?.id ?? null
      return { ...state, items, selectedId }
    }
    case 'processing':
      return patch(state, action.id, { status: 'processing', error: undefined })
    case 'done':
      return patch(state, action.id, { status: 'done', mask: action.mask, error: undefined })
    case 'fail':
      return patch(state, action.id, { status: 'error', error: action.error })
    case 'retry':
      return patch(state, action.id, { status: 'queued', error: undefined })
    case 'background':
      return {
        ...patch(state, action.id, { background: action.background }),
        defaultBackground: action.background,
      }
    case 'backgroundAll':
      return {
        ...state,
        items: state.items.map((i) => ({ ...i, background: action.background })),
        defaultBackground: action.background,
      }
    case 'format':
      return { ...state, format: action.format }
  }
}
