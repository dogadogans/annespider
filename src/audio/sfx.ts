export type SfxName = 'move' | 'deal' | 'complete' | 'win' | 'hint' | 'undo'

let audioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return null
    audioCtx = new Ctx()
  }
  return audioCtx
}

function envelope(gain: GainNode, now: number, attack = 0.005, decay = 0.12) {
  gain.gain.cancelScheduledValues(now)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.22, now + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay)
}

export function playSfx(name: SfxName, muted: boolean) {
  if (muted) return
  const ctx = getAudioContext()
  if (!ctx) return

  // Ensure audio is running (some browsers start suspended)
  if (ctx.state === 'suspended') {
    void ctx.resume()
  }

  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = 'triangle'

  const base =
    name === 'move'
      ? 440
      : name === 'deal'
        ? 330
        : name === 'complete'
          ? 660
          : name === 'win'
            ? 880
            : name === 'hint'
              ? 520
              : 260

  // Tiny variations make it feel less sterile.
  const detune = (Math.random() - 0.5) * 12
  osc.frequency.setValueAtTime(base, now)
  osc.detune.setValueAtTime(detune, now)

  envelope(gain, now, 0.004, name === 'win' ? 0.35 : 0.12)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(now)
  osc.stop(now + (name === 'win' ? 0.45 : 0.14))
}

