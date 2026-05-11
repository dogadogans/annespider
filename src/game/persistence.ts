import type { GameState } from './types'
import { LOCAL_STORAGE_KEYS } from './types'

type PersistedV1 = {
  v: 1
  state: GameState
  savedAt: number
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isGameState(value: unknown): value is GameState {
  if (!isObject(value)) return false
  if (!Array.isArray(value.tableau) || value.tableau.length !== 10) return false
  if (!Array.isArray(value.stock)) return false
  if (!Array.isArray(value.completed)) return false
  if (value.mode !== 1 && value.mode !== 2 && value.mode !== 4) return false
  if (typeof value.moves !== 'number') return false
  if (typeof value.timerSeconds !== 'number') return false
  if (value.status !== 'idle' && value.status !== 'in_progress' && value.status !== 'won') return false
  if (!Array.isArray(value.history)) return false
  return true
}

export function loadPersistedGame(): GameState | null {
  if (typeof window === 'undefined') return null
  const raw = window.localStorage.getItem(LOCAL_STORAGE_KEYS.persistedGame)
  if (!raw) return null

  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isObject(parsed)) return null

    // Back-compat: allow raw GameState stored directly.
    if (isGameState(parsed)) return parsed

    if (parsed.v !== 1) return null
    if (!isGameState(parsed.state)) return null
    return parsed.state
  } catch {
    return null
  }
}

export function savePersistedGame(state: GameState) {
  if (typeof window === 'undefined') return

  const payload: PersistedV1 = {
    v: 1,
    state: {
      ...state,
      // Undo history can grow; keep saves lightweight.
      history: [],
    },
    savedAt: Date.now(),
  }

  window.localStorage.setItem(
    LOCAL_STORAGE_KEYS.persistedGame,
    JSON.stringify(payload),
  )
}

