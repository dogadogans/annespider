# Anne's Spider
tagline: A pixel art Spider Solitaire made with love, for mom.
version: v1.0

---

## Overview

A fully playable Spider Solitaire web app built as a personal gift. Pixel art card designs, a warm dedication screen on first load, an embedded YouTube side panel so she can put on her music without leaving the game, a hint button for when she's stuck, and small sound effects that make the game feel alive. Supports all 3 difficulty modes (1, 2, 4 suits) because that's how she plays.

Lives at a URL she can bookmark and open anytime in her browser. No install, no account.

---

## Appetite

**1-2 weeks** — split roughly as:
- Days 1–3: Game logic (the hardest part, do this first)
- Days 4–5: UI layout + pixel art card integration
- Day 6: YouTube side panel + hint system
- Day 7: Sound effects + dedication screen
- Days 8–10: Buffer for bugs, playtesting, and Aseprite finishing touches

---

## The Problem

She plays Spider Solitaire every day, probably on some generic Windows app or a random website full of ads. She also always has music on separately. This gives her a version that's hers — with a card deck no one else has, and her music right there.

---

## Core Feature (MVP only)

A fully playable Spider Solitaire game with pixel art cards, all 3 difficulty modes, a YouTube iframe side panel, a hint system, and UI sound effects. Shipped to a URL she can bookmark.

---

## Screens & Flows

### 1. Dedication Screen (first load only)
- Shown once on first visit, stored in localStorage so it doesn't repeat
- Warm, personal message — her name, a note from you
- Single "Play" button to enter the game
- Sets the tone: this was made for her

### 2. Game Screen (main screen)
**Layout:**
- Left ~75%: the game board
- Right ~25%: YouTube side panel (collapsible)

**Game board contains:**
- 10 tableau columns
- Stock pile (bottom left)
- Completed suit display (bottom right, 8 slots)
- Toolbar: New Game, Undo, Hint, difficulty selector (1 / 2 / 4 suits)
- Move counter + timer (simple, non-pressuring)

**Hint system:**
- Hint button in toolbar
- Highlights one valid move: briefly glows the source card and target column
- Scans tableau for any legal move and surfaces the first one found
- No penalty for using it — this is a gift, not a competition

**YouTube side panel:**
- Embedded YouTube iframe
- Default loads youtube.com so she can search herself
- Toggle button to collapse/expand (so it doesn't eat screen space mid-game)
- Panel state remembered across sessions (localStorage)

### 3. Win Screen (overlay)
- Triggered when all 8 suit runs are completed
- Celebratory pixel art moment — confetti or a simple animation
- Her name + "You won!" 
- Play Again button

---

## Tech Stack

**Framework: React + Vite**
- Why: Game state in Spider is complex enough that React's state management will save a lot of pain vs. vanilla JS DOM juggling. You already know React from Next.js work.
- Learning value: You'll learn how to model complex game state as data structures — a foundational game dev concept.
- Alternative: Vanilla JS + Canvas (more "game dev" but much harder to debug for a first game)

**Styling: CSS Modules or plain CSS (no Tailwind)**
- Why: Tailwind isn't great for game UIs with pixel-perfect positioning. CSS custom properties + CSS Modules will give you full control.
- Learning value: You'll write real layout CSS for a non-standard UI (not a typical web page).

**Animation: Framer Motion**
- Why: Card deal animations, flip animations, and the win screen. You've used it before.
- Keep it light — don't let animation scope creep.

**Pixel Art Cards: Aseprite → PNG sprites**
- Design in Aseprite (use AI image gen for visual reference/style guide, draw yourself)
- Export as individual PNGs or a sprite sheet
- Cards: 52 unique front faces + 1 card back + 4 suit symbols
- Size: 40×56px or 48×68px — standard pixel art card proportions

**Sound Effects: Howler.js + custom audio files**
- Why: Howler.js is a tiny, well-supported audio library for the web. Handles playback, volume, and muting cleanly.
- Sounds needed: card place, card flip, deal from stock, completed suit run, win fanfare, hint ping
- Source: freesound.org (you've used this before) — filter for pixel/retro/8-bit sounds to match the card aesthetic
- Keep a mute toggle in the toolbar — she might not always want them


- Same workflow you already know. Deploy from GitHub.
- Custom domain optional (could be nice as a gift detail — annesaraneapp.vercel.app or similar)

**No backend. No database.** Everything lives in localStorage:
- Game state (so she can close and resume)
- Panel collapse state
- "Has seen dedication screen" flag

---

## Game Logic Notes (the hard part — read before starting)

Spider Solitaire state is a data problem. Model it correctly upfront and everything else follows.

**Core data structures to design on Day 1:**

```ts
gameState: {
  tableau: [ [cards], [cards], ... ] // 10 columns
  stock: [ [cards], [cards], ... ]   // 5 groups of 10 cards
  completed: [ suit, suit, ... ]     // max 8
  history: [ gameState snapshots ]   // for undo
  mode: 1 | 2 | 4                   // suit count
  moves: number
  timer: number
}

card: {
  suit: 'spades' | 'hearts' | 'clubs' | 'diamonds'
  rank: 1–13
  faceUp: boolean
  id: string // unique ID for React keys
}
```

**Rules to implement:**
- A card or sequence can move if the sequence is consecutive descending rank (suit doesn't matter in Spider)
- In 1-suit mode: any sequence moves freely
- In 2-suit / 4-suit mode: sequences must be same-suit to move as a group
- Completed run = K down to A, same suit → removed from board
- Deal from stock: 1 card per column (10 cards total), only when all columns are non-empty
- Win = 8 completed suit runs

**Rabbit hole alert:** Auto-complete (when remaining moves are obvious, the game plays itself out). This is complex to detect — **cut it from v1**. She can finish the last obvious moves herself.

---

## What's Out (v1)

- Auto-complete / auto-finish detection
- Statistics / win tracking
- Mobile support (she plays on desktop)
- Multiple themes or card decks
- Accounts / cloud save
- Difficulty beyond 3 modes

---

## Rabbit Holes

| Risk | How to handle |
|---|---|
| Game logic bugs (invalid moves, undo corruption) | Build and test logic in isolation before touching UI. Write a few manual test cases. |
| Pixel art cards taking too long | Timebox Aseprite to 2 days max. Ship with placeholder flat-color cards if needed, swap in pixel art after. |
| YouTube iframe blocked in some browsers | Test on Chrome + Firefox early. Iframe works fine on desktop for youtube.com. |
| Undo stack getting too large | Cap history at 50 moves — enough for any real undo need |
| Framer Motion card animations getting complex | Start with no animation, add as last step. Don't block game logic on it. |
| Hint algorithm missing edge cases | Hint only needs to find *one* valid move, not the *best* move. Keep it simple. |
| Sound files not loading or delaying | Preload all sounds on app init via Howler. Test early — audio on web can be finicky. |

---

## Done Condition

- All 3 difficulty modes are fully playable from start to win
- Pixel art cards are visible (even if not all fully finished in Aseprite)
- Hint button highlights a valid move
- Sound effects play on card interactions (with mute toggle)
- Dedication screen appears on first load
- YouTube side panel opens, collapses, and remembers its state
- Game state saves to localStorage (she can close and resume)
- Deployed to a URL she can bookmark
- You've sat with her and watched her play it once

---

## V2 Parking Lot

- Auto-complete for end-game
- Win statistics + streak tracking
- More card back designs
- Mobile layout
- Animated card dealing on new game

