import type {
  Card,
  GameAction,
  GameState,
  GameType,
  Mode,
  TableauColumn,
} from './types'

const HISTORY_LIMIT = 50

let nextCardId = 1

function createCardId() {
  const id = `c_${nextCardId}`
  nextCardId += 1
  return id
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    tableau: state.tableau.map(col => [...col]),
    stock: state.stock.map(deal => [...deal]),
    completed: [...state.completed],
    history: [...state.history],
  }
}

export function createEmptyGameState(mode: Mode, gameType: GameType): GameState {
  return {
    tableau: Array.from({ length: gameType === 'spider' ? 10 : 7 }, () => [] as TableauColumn),
    stock: [],
    completed: [],
    history: [],
    mode,
    gameType,
    moves: 0,
    timerSeconds: 0,
    status: 'idle',
  }
}

function buildDeck(mode: Mode, gameType: GameType): Card[] {
  // Spider uses 104 cards, Scorpion uses 52 cards.
  const suits: ('spades' | 'hearts' | 'clubs' | 'diamonds')[] =
    mode === 1 ? ['spades'] : mode === 2 ? ['spades', 'hearts'] : ['spades', 'hearts', 'clubs', 'diamonds']

  const cards: Card[] = []
  const copiesPerRank = gameType === 'spider' ? 8 : 4;

  for (let rank = 1 as Card['rank']; rank <= 13; rank++) {
    for (let copy = 0; copy < copiesPerRank; copy++) {
      const suit = suits[copy % suits.length]
      cards.push({
        suit,
        rank: rank as Card['rank'],
        faceUp: false,
        id: createCardId(),
      })
    }
  }

  return shuffle(cards)
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function initialDeal(mode: Mode, gameType: GameType): GameState {
  const state = createEmptyGameState(mode, gameType)
  const deck = buildDeck(mode, gameType)

  const tableau: TableauColumn[] = []

  if (gameType === 'spider') {
    for (let col = 0; col < 10; col++) {
      tableau.push([])
      const cardsInColumn = col < 4 ? 6 : 5
      for (let i = 0; i < cardsInColumn; i++) {
        const card = deck.pop()
        if (card) tableau[col].push(card)
      }
    }
    for (const column of tableau) {
      if (column.length > 0) {
        column[column.length - 1] = { ...column[column.length - 1], faceUp: true }
      }
    }
  } else {
    // Scorpion: 7 columns × 7 cards. In columns 0-3, the first 3 cards are face-down.
    for (let col = 0; col < 7; col++) {
      tableau.push([])
      for (let i = 0; i < 7; i++) {
        const card = deck.pop()
        if (!card) break
        const faceUp = col >= 4 || i >= 3
        tableau[col].push({ ...card, faceUp })
      }
    }
  }

  const stock: Card[][] = []
  if (gameType === 'spider') {
    while (deck.length > 0) {
      const deal: Card[] = []
      for (let i = 0; i < 10 && deck.length > 0; i++) {
        const card = deck.pop()
        if (card) deal.push(card)
      }
      if (deal.length) stock.push(deal)
    }
  } else {
    if (deck.length > 0) {
      stock.push(deck)
    }
  }

  return {
    ...state,
    tableau,
    stock,
    status: 'in_progress',
  }
}

function pushHistory(prev: GameState, next: GameState): GameState {
  const snapshot: Omit<GameState, 'history'> = {
    tableau: prev.tableau.map(col => [...col]),
    stock: prev.stock.map(deal => [...deal]),
    completed: [...prev.completed],
    mode: prev.mode,
    gameType: prev.gameType,
    moves: prev.moves,
    timerSeconds: prev.timerSeconds,
    status: prev.status,
  }

  const history = [...prev.history, snapshot]
  if (history.length > HISTORY_LIMIT) {
    history.shift()
  }

  return { ...next, history }
}

function isDescendingSequence(cards: Card[]): boolean {
  if (cards.length === 0) return false
  for (let i = 0; i < cards.length - 1; i++) {
    if (cards[i].rank !== cards[i + 1].rank + 1) {
      return false
    }
  }
  return true
}

function isSameSuit(cards: Card[]): boolean {
  if (cards.length === 0) return false
  const suit = cards[0].suit
  return cards.every(c => c.suit === suit)
}

function tryCompleteRuns(state: GameState): GameState {
  const next = cloneState(state)

  for (let colIndex = 0; colIndex < next.tableau.length; colIndex++) {
    const column = next.tableau[colIndex]
    if (column.length < 13) continue

    const tail = column.slice(-13)
    if (!isDescendingSequence(tail) || !isSameSuit(tail) || tail[0].rank !== 13 || tail[12].rank !== 1) {
      continue
    }

    const suit = tail[0].suit
    next.tableau[colIndex] = column.slice(0, column.length - 13)
    next.completed = [...next.completed, suit]

    const newColumn = next.tableau[colIndex]
    if (newColumn.length > 0) {
      const top = newColumn[newColumn.length - 1]
      if (!top.faceUp) {
        newColumn[newColumn.length - 1] = { ...top, faceUp: true }
      }
    }
  }

  if (next.completed.length === 8) {
    next.status = 'won'
  }

  return next
}

function applyMoveSequence(
  state: GameState,
  fromColumn: number,
  fromIndex: number,
  toColumn: number,
): GameState {
  if (fromColumn === toColumn) return state
  if (
    fromColumn < 0 ||
    fromColumn >= state.tableau.length ||
    toColumn < 0 ||
    toColumn >= state.tableau.length
  ) {
    return state
  }

  const sourceCol = state.tableau[fromColumn]
  const targetCol = state.tableau[toColumn]
  if (fromIndex < 0 || fromIndex >= sourceCol.length) return state

  const moving = sourceCol.slice(fromIndex)
  if (moving.length === 0) return state
  if (!moving[0].faceUp) return state

  if (state.gameType === 'spider') {
    if (!isDescendingSequence(moving)) return state

    if (state.mode === 2 || state.mode === 4) {
      if (!isSameSuit(moving)) return state
    }
  }

  if (targetCol.length > 0) {
    const targetTop = targetCol[targetCol.length - 1]
    if (state.gameType === 'scorpion') {
      if (targetTop.suit !== moving[0].suit || targetTop.rank !== moving[0].rank + 1) {
        return state
      }
    } else {
      if (targetTop.rank !== moving[0].rank + 1) {
        return state
      }
    }
  } else {
    if (state.gameType === 'scorpion') {
      if (moving[0].rank !== 13) return state
    }
  }

  const next = cloneState(state)
  const newSource = next.tableau[fromColumn].slice(0, fromIndex)
  const newTarget = [...next.tableau[toColumn], ...moving]

  next.tableau[fromColumn] = newSource
  next.tableau[toColumn] = newTarget

  if (newSource.length > 0) {
    const top = newSource[newSource.length - 1]
    if (!top.faceUp) {
      newSource[newSource.length - 1] = { ...top, faceUp: true }
    }
  }

  next.moves = state.moves + 1

  const withRunCheck = tryCompleteRuns(next)
  return pushHistory(state, withRunCheck)
}

function dealFromStock(state: GameState): GameState {
  if (state.stock.length === 0) return state

  if (state.gameType === 'spider') {
    const allNonEmpty = state.tableau.every(col => col.length > 0)
    if (!allNonEmpty) return state
  }

  const next = cloneState(state)
  const deal = next.stock[next.stock.length - 1]
  next.stock = next.stock.slice(0, next.stock.length - 1)

  for (let i = 0; i < deal.length; i++) {
    const card = deal[i]
    if (!card) continue
    next.tableau[i] = [
      ...next.tableau[i],
      {
        ...card,
        faceUp: true,
      },
    ]
  }

  next.moves = state.moves + 1

  const withRunCheck = tryCompleteRuns(next)
  return pushHistory(state, withRunCheck)
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'NEW_GAME':
      return initialDeal(action.mode, action.gameType)

    case 'UNDO': {
      const last = state.history[state.history.length - 1]
      if (!last) return state
      const history = state.history.slice(0, -1)
      return { ...last, history }
    }

    case 'TICK_TIMER':
      if (state.status !== 'in_progress') return state
      return { ...state, timerSeconds: state.timerSeconds + 1 }

    case 'MOVE_SEQUENCE':
      return applyMoveSequence(state, action.fromColumn, action.fromIndex, action.toColumn)

    case 'DEAL_STOCK':
      return dealFromStock(state)

    case 'DEBUG_WIN':
      return { ...state, status: 'won', completed: ['spades', 'spades', 'spades', 'spades', 'spades', 'spades', 'spades', 'spades'] }

    default:
      return state
  }
}

export function createNewGame(mode: Mode, gameType: GameType): GameState {
  return initialDeal(mode, gameType)
}

