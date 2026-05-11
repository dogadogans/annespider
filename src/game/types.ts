export type Suit = 'spades' | 'hearts' | 'clubs' | 'diamonds'

export type Mode = 1 | 2 | 4

export type GameType = 'spider' | 'scorpion'

export type Card = {
  suit: Suit
  rank: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13
  faceUp: boolean
  id: string
}

export type TableauColumn = Card[]

export type StockDeal = Card[]

export type CompletedRun = Suit

export type GameStatus = 'idle' | 'in_progress' | 'won'

export type GameState = {
  tableau: TableauColumn[] // length 10
  stock: StockDeal[] // up to 5 deals of 10 cards
  completed: CompletedRun[] // up to 8
  history: Omit<GameState, 'history'>[] // capped elsewhere
  mode: Mode
  gameType: GameType
  moves: number
  timerSeconds: number
  status: GameStatus
}

export type GameAction =
  | { type: 'NEW_GAME'; mode: Mode; gameType: GameType }
  | { type: 'UNDO' }
  | { type: 'TICK_TIMER' }
  | {
    type: 'MOVE_SEQUENCE'
    fromColumn: number
    fromIndex: number
    toColumn: number
  }
  | { type: 'DEAL_STOCK' }
  | { type: 'DEBUG_WIN' }

export type PersistedGame = {
  state: GameState
  lastUpdated: number
}

export const LOCAL_STORAGE_KEYS = {
  hasSeenDedication: 'anne_spider_has_seen_dedication',
  youtubePanelOpen: 'anne_spider_youtube_panel_open',
  youtubeEmbed: 'anne_spider_youtube_embed',
  muted: 'anne_spider_muted',
  persistedGame: 'anne_spider_game_state',
} as const

