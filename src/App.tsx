import { useEffect, useReducer, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import './App.css'
import type { Mode, GameType } from './game/types'
import { LOCAL_STORAGE_KEYS } from './game/types'
import { createNewGame, gameReducer } from './game/state'
import { loadPersistedGame, savePersistedGame } from './game/persistence'
import { findHintMove, isStuck } from './game/hint'
import { playSfx } from './audio/sfx'
import { WinCascade } from './components/WinCascade'

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  const mm = minutes.toString().padStart(2, '0')
  const ss = seconds.toString().padStart(2, '0')
  return `${mm}:${ss}`
}

function App() {
  const [game, dispatch] = useReducer(gameReducer, undefined as never, () => {
    const persisted = loadPersistedGame()
    return persisted ?? createNewGame(1, 'spider')
  })

  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true
    const stored = window.localStorage.getItem(
      LOCAL_STORAGE_KEYS.hasSeenDedication,
    )
    return stored !== 'true'
  })

  const [youtubeOpen, setYoutubeOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true
    const stored = window.localStorage.getItem(
      LOCAL_STORAGE_KEYS.youtubePanelOpen,
    )
    return stored !== 'false'
  })

  const [youtubeEmbedPath, setYoutubeEmbedPath] = useState<string>(() => {
    if (typeof window === 'undefined') return 'embed/jfKfPfyJRdk'
    const stored = window.localStorage.getItem(LOCAL_STORAGE_KEYS.youtubeEmbed)
    return stored || 'embed/jfKfPfyJRdk'
  })

  const [youtubeInput, setYoutubeInput] = useState<string>('')

  const [muted, setMuted] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    const stored = window.localStorage.getItem(LOCAL_STORAGE_KEYS.muted)
    return stored === 'true'
  })

  const [drag, setDrag] = useState<{
    fromColumn: number
    fromIndex: number
    x: number
    y: number
    width: number
  } | null>(null)
  const [showWinModal, setShowWinModal] = useState(false)

  const [hoverColumn, setHoverColumn] = useState<number | null>(null)
  const [hint, setHint] = useState<{
    fromColumn: number
    fromIndex: number
    toColumn: number
  } | null>(null)
  const [stuckDismissed, setStuckDismissed] = useState(false)

  const stuck = isStuck(game)

  const prevGameRef = useRef(game)

  useEffect(() => {
    if (game.status === 'won') return
    const id = window.setInterval(() => {
      dispatch({ type: 'TICK_TIMER' })
    }, 1000)
    return () => window.clearInterval(id)
  }, [game.status])

  useEffect(() => {
    const t = window.setTimeout(() => {
      savePersistedGame(game)
    }, 250)
    return () => window.clearTimeout(t)
  }, [game])

  useEffect(() => {
    const prev = prevGameRef.current

    if (game.status === 'won' && prev.status !== 'won') {
      playSfx('win', muted)
      window.setTimeout(() => setShowWinModal(true), 5000)
    }

    if (game.completed.length > prev.completed.length) {
      playSfx('complete', muted)
    }

    if (game.stock.length < prev.stock.length) {
      playSfx('deal', muted)
    }

    if (game.moves > prev.moves) {
      playSfx('move', muted)
    } else if (game.moves < prev.moves) {
      playSfx('undo', muted)
    }

    prevGameRef.current = game
  }, [game, muted])

  useEffect(() => {
    if (!drag) return

    const handleMove = (event: MouseEvent) => {
      setDrag(current =>
        current
          ? {
            ...current,
            x: event.clientX,
            y: event.clientY,
          }
          : null,
      )
    }

    const handleUp = () => {
      if (hoverColumn != null && drag) {
        if (hoverColumn !== drag.fromColumn) {
          dispatch({
            type: 'MOVE_SEQUENCE',
            fromColumn: drag.fromColumn,
            fromIndex: drag.fromIndex,
            toColumn: hoverColumn,
          })
        }
      }
      setDrag(null)
      setHoverColumn(null)
    }

    window.addEventListener('mousemove', handleMove)
    window.addEventListener('mouseup', handleUp)
    return () => {
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseup', handleUp)
    }
  }, [drag, hoverColumn, dispatch])

  const handleNewGame = (mode: Mode, gameType: GameType) => {
    dispatch({ type: 'NEW_GAME', mode, gameType })
    setDrag(null)
    setHint(null)
    setStuckDismissed(false)
  }

  const handleIntroSelectMode = (mode: Mode, gameType: GameType) => {
    handleNewGame(mode, gameType)
    setShowIntro(false)
    window.localStorage.setItem(LOCAL_STORAGE_KEYS.hasSeenDedication, 'true')
  }

  const toggleYoutubePanel = () => {
    setYoutubeOpen(prev => {
      const next = !prev
      window.localStorage.setItem(
        LOCAL_STORAGE_KEYS.youtubePanelOpen,
        next ? 'true' : 'false',
      )
      return next
    })
  }

  const toggleMuted = () => {
    setMuted(prev => {
      const next = !prev
      window.localStorage.setItem(LOCAL_STORAGE_KEYS.muted, next ? 'true' : 'false')
      return next
    })
  }

  const buildEmbedPath = (value: string): string | null => {
    const trimmed = value.trim()
    if (!trimmed) return null

    // Raw 11-char video ID
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return `embed/${trimmed}`

    try {
      const url = new URL(trimmed)
      const isYoutube = url.hostname.includes('youtube.com')
      const isShort = url.hostname === 'youtu.be'

      const list = url.searchParams.get('list')
      const v = url.searchParams.get('v')

      // Playlist URL
      if (list && /^[a-zA-Z0-9_-]+$/.test(list)) {
        return `embed/videoseries?list=${list}`
      }

      // Standard watch URL with video id
      if (isYoutube && v && /^[a-zA-Z0-9_-]{11}$/.test(v)) {
        return `embed/${v}`
      }

      // Short link youtu.be/<id>
      if (isShort) {
        const id = url.pathname.slice(1)
        if (/^[a-zA-Z0-9_-]{11}$/.test(id)) return `embed/${id}`
      }
    } catch {
      // not a valid URL, ignore
    }
    return null
  }

  const handleYoutubeLoad = () => {
    const path = buildEmbedPath(youtubeInput)
    if (!path) return
    setYoutubeEmbedPath(path)
    window.localStorage.setItem(LOCAL_STORAGE_KEYS.youtubeEmbed, path)
    setYoutubeInput('')
  }

  const handleCardMouseDown = (
    columnIndex: number,
    cardIndex: number,
    event: React.MouseEvent<HTMLDivElement>,
  ) => {
    const card = game.tableau[columnIndex][cardIndex]
    if (!card || !card.faceUp) return

    setDrag({
      fromColumn: columnIndex,
      fromIndex: cardIndex,
      x: event.clientX,
      y: event.clientY,
      width: (event.currentTarget as HTMLElement).getBoundingClientRect().width,
    })
  }

  const handleHint = () => {
    const move = findHintMove(game)
    if (!move) {
      setStuckDismissed(false) // re-show stuck banner if dismissed
      return
    }
    playSfx('hint', muted)
    setHint(move)
    window.setTimeout(() => setHint(null), 1400)
  }

  return (
    <div className="app-root">
      {showIntro && (
        <div className="intro-overlay">
          <div className="intro-card">
            <h1>Anne&apos;s Spider</h1>
            <p>
              A Spider Solitaire table made just for you. Choose how tricky you
              want this round to be.
            </p>
            <div className="intro-options">
              <button onClick={() => handleIntroSelectMode(1, 'spider')}>1 Suit</button>
              <button onClick={() => handleIntroSelectMode(2, 'spider')}>2 Suits</button>
              <button onClick={() => handleIntroSelectMode(4, 'spider')}>4 Suits</button>
              <button onClick={() => handleIntroSelectMode(1, 'scorpion')}>Scorpion</button>
            </div>
          </div>
        </div>
      )}

      {!showIntro && game.status === 'won' && (
        <>
          <WinCascade completedSuitsCount={game.completed.length} isScorpion={game.gameType === 'scorpion'} />
          {showWinModal && (
            <div className="intro-overlay" style={{ zIndex: 300 }}>
              <motion.div
                className="intro-card"
                initial={{ scale: 0.5, y: -200, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                transition={{ type: 'spring', bounce: 0.5, duration: 0.8 }}
              >
                <h1 style={{ color: 'var(--accent)' }}>You Won!</h1>
                <p style={{ fontSize: '16px', lineHeight: '1.5', margin: '16px 0 24px', color: 'var(--text-main)' }}>
                  Incredible job! You beat {game.gameType === 'spider' ? 'Spider Solitaire' : 'Scorpion'} ({game.mode} Suit) in <strong style={{ color: 'var(--accent)' }}>{game.moves}</strong> moves and <strong style={{ color: 'var(--accent)' }}>{formatTime(game.timerSeconds)}</strong>.
                </p>
                <div className="intro-options">
                  <button style={{ transform: 'scale(1.1)' }} onClick={() => {
                    setShowWinModal(false)
                    handleNewGame(game.mode, game.gameType)
                  }}>Play Again</button>
                </div>
              </motion.div>
            </div>
          )}
        </>
      )}

      <header className="app-header">
        <div className="title-block" onClick={() => (window as any).debugWinCount = ((window as any).debugWinCount || 0) + 1}>
          <h1>Anne&apos;s Spider Solitaire</h1>
          {(window as any).debugWinCount >= 3 && (
            <button
              style={{ position: 'absolute', top: 10, right: 10, opacity: 0.1, fontSize: '10px' }}
              onClick={() => dispatch({ type: 'DEBUG_WIN' } as any)}
            >
              Win
            </button>
          )}
        </div>
        <div className="toolbar">
          <button onClick={() => handleNewGame(game.mode, game.gameType)}>New Game</button>
          <button onClick={() => dispatch({ type: 'UNDO' })}>Undo</button>
          <button onClick={handleHint}>Hint</button>
          <button onClick={toggleMuted}>{muted ? 'Unmute' : 'Mute'}</button>
          <div className="difficulty">
            <span>Difficulty:</span>
            <button onClick={() => handleNewGame(1, 'spider')}>1 Suit</button>
            <button onClick={() => handleNewGame(2, 'spider')}>2 Suits</button>
            <button onClick={() => handleNewGame(4, 'spider')}>4 Suits</button>
            <button onClick={() => handleNewGame(1, 'scorpion')}>Scorpion</button>
          </div>
          <div className="stats">
            <span>Moves: {game.moves}</span>
            <span>Time: {formatTime(game.timerSeconds)}</span>
          </div>
        </div>
      </header>

      <main className="layout">
        {drag && (
          <div
            className="drag-ghost"
            style={{
              left: `${drag.x}px`,
              top: `${drag.y}px`,
              width: `${drag.width}px`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            <div className="column-cards">
              {game.tableau[drag.fromColumn]
                .slice(drag.fromIndex)
                .map(card => (
                  <div
                    key={card.id}
                    className={[
                      'card',
                      card.faceUp ? 'card-face-up' : 'card-face-down',
                      'card-dragging',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {card.faceUp ? `${card.rank}` : ''}
                  </div>
                ))}
            </div>
          </div>
        )}
        {stuck && !stuckDismissed && (
          <div className="stuck-banner">
            <span>⚠️ No moves available{game.stock.length === 0 ? ' — game over!' : ' — fill empty columns first to deal'}</span>
            <button className="stuck-dismiss" onClick={() => setStuckDismissed(true)}>✕</button>
          </div>
        )}
        <section className="board-area">
          <div className={`top-row ${game.gameType === 'scorpion' ? 'top-row-scorpion' : ''}`}>
            <div
              className={`stock-pile-wrapper ${game.stock.length > 0 ? 'clickable' : ''}`}
              onClick={() => dispatch({ type: 'DEAL_STOCK' })}
            >
              {game.stock.map((deal, dealIndex) =>
                deal.map((card, idx) => (
                  <div
                    key={card.id}
                    className="card card-face-down stock-card"
                    style={{ left: dealIndex * 14, zIndex: dealIndex * 10 + idx }}
                  />
                ))
              )}
            </div>
            <div />
            <div className="completed-suits">
              {Array.from({ length: game.gameType === 'spider' ? 8 : 4 }).map((_, i) => {
                const suit = game.completed[i]
                return (
                  <div key={i} className="completed-slot">
                    {suit && (
                      <div className="card card-face-up completed-card">
                        {suit === 'spades' ? '♠️' : suit === 'hearts' ? '♥️' : suit === 'clubs' ? '♣️' : '♦️'}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
          <div className={`tableau ${game.gameType === 'scorpion' ? 'tableau-scorpion' : ''}`}>
            {game.tableau.map((column, colIndex) => (
              <div
                key={colIndex}
                className={`column-placeholder ${hint && hint.toColumn === colIndex && column.length === 0 ? 'card-hint-target' : ''}`}
                onMouseEnter={() => setHoverColumn(colIndex)}
              >
                <div className="column-cards">
                  {column.map((card, cardIndex) => {
                    const isBeingDragged =
                      drag &&
                      drag.fromColumn === colIndex &&
                      cardIndex >= drag.fromIndex

                    if (isBeingDragged) {
                      return null
                    }

                    const isHintSource = hint && hint.fromColumn === colIndex && hint.fromIndex === cardIndex;
                    const isHintTarget = hint && hint.toColumn === colIndex && cardIndex === column.length - 1;

                    return (
                      <motion.div
                        initial={game.moves === 0 ? { opacity: 0, y: -800 } : false}
                        animate={{
                          opacity: 1,
                          y: 0,
                          transition: {
                            delay: (colIndex + cardIndex * 10) * 0.02,
                            duration: 0.35,
                            ease: 'easeOut'
                          }
                        }}
                        key={card.id}
                        className={[
                          'card',
                          card.faceUp ? 'card-face-up' : 'card-face-down',
                          isHintSource ? 'card-hint-source' : isHintTarget ? 'card-hint-target' : ''
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onMouseDown={event => {
                          event.stopPropagation()
                          handleCardMouseDown(colIndex, cardIndex, event as unknown as React.MouseEvent<HTMLDivElement>)
                        }}
                      >
                        {card.faceUp ? `${card.rank}` : ''}
                      </motion.div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
        <aside
          className={`youtube-panel ${youtubeOpen ? '' : 'youtube-panel-collapsed'}`}
        >
          <div className="youtube-header">
            <h2>Music</h2>
            <button className="youtube-toggle" onClick={toggleYoutubePanel}>
              {youtubeOpen ? 'Hide' : 'Show'}
            </button>
          </div>
          <div className="youtube-controls">
            <input
              className="youtube-input"
              placeholder="Paste a YouTube link"
              value={youtubeInput}
              onChange={e => setYoutubeInput(e.target.value)}
            />
            <button className="youtube-load" onClick={handleYoutubeLoad}>
              Load
            </button>
          </div>
          <iframe
            className="youtube-frame"
            src={`https://www.youtube.com/${youtubeEmbedPath}`}
            title="YouTube music"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </aside>
      </main>
    </div>
  )
}

export default App
