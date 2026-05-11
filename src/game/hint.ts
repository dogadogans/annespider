import type { GameState } from './types'

export type HintMove = {
  fromColumn: number
  fromIndex: number
  toColumn: number
}

function isDescending(cards: { rank: number }[]) {
  for (let i = 0; i < cards.length - 1; i++) {
    if (cards[i].rank !== cards[i + 1].rank + 1) return false
  }
  return true
}

function isSameSuit(cards: { suit: string }[]) {
  if (cards.length === 0) return false
  const suit = cards[0].suit
  return cards.every(c => c.suit === suit)
}

function canMoveSequence(state: GameState, fromCol: number, fromIdx: number, toCol: number) {
  if (fromCol === toCol) return false
  const source = state.tableau[fromCol]
  const target = state.tableau[toCol]
  const moving = source.slice(fromIdx)
  if (moving.length === 0) return false
  if (!moving[0].faceUp) return false

  if (state.gameType === 'spider') {
    if (!isDescending(moving)) return false
    if ((state.mode === 2 || state.mode === 4) && moving.length > 1 && !isSameSuit(moving)) {
      return false
    }
  }

  if (target.length === 0) {
    if (state.gameType === 'scorpion') {
      return moving[0].rank === 13;
    }
    return true
  }

  const top = target[target.length - 1]
  if (state.gameType === 'scorpion') {
    return top.suit === moving[0].suit && top.rank === moving[0].rank + 1
  } else {
    return top.rank === moving[0].rank + 1
  }
}

export function findHintMove(state: GameState): HintMove | null {
  // Scan all columns and all possible starting indices for valid moves.
  for (let fromCol = 0; fromCol < state.tableau.length; fromCol++) {
    const col = state.tableau[fromCol]

    for (let fromIdx = col.length - 1; fromIdx >= 0; fromIdx--) {
      if (!col[fromIdx].faceUp) continue

      // For Spider: only try this index if it starts a valid descending run
      // (the slice from fromIdx to end must be descending).
      if (state.gameType === 'spider') {
        const seq = col.slice(fromIdx)
        if (!isDescending(seq)) continue
      }

      for (let toCol = 0; toCol < state.tableau.length; toCol++) {
        if (canMoveSequence(state, fromCol, fromIdx, toCol)) {
          return { fromColumn: fromCol, fromIndex: fromIdx, toColumn: toCol }
        }
      }
    }
  }

  return null
}

/** Returns true when there are no valid moves AND no stock deals available. */
export function isStuck(state: GameState): boolean {
  if (state.status !== 'in_progress') return false
  if (findHintMove(state) !== null) return false

  if (state.stock.length > 0) {
    // Spider requires all columns non-empty to deal
    if (state.gameType === 'spider') {
      const canDeal = state.tableau.every(col => col.length > 0)
      if (canDeal) return false
    } else {
      return false
    }
  }

  return true
}

