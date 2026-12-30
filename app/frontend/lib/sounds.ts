import { useEffect, useState } from "react"

// Background sounds for studying. They're made here from random noise, so there's nothing to download and
// nobody's recording to pay for.
export type SoundId = "rain" | "waves" | "fire" | "deep"
export const SOUNDS: { id: SoundId; label: string }[] = [
  { id: "rain", label: "Rain" },
  { id: "waves", label: "Waves" },
  { id: "fire", label: "Fireplace" },
  { id: "deep", label: "Deep noise" },
]

const SECONDS: Record<SoundId, number> = { rain: 12, waves: 24, fire: 16, deep: 12 }
const FADE_SECONDS = 1
// How loud every sound is on average, before the volume slider.
const LOUDNESS = 0.15

const random = () => Math.random() * 2 - 1

/** Noise with more low than high sounds in it, like steady rain. */
function pinkNoise() {
  let a = 0, b = 0, c = 0
  return () => {
    const white = random()
    a = 0.99765 * a + white * 0.099046
    b = 0.963 * b + white * 0.2965164
    c = 0.57 * c + white * 1.0526913
    return (a + b + c + white * 0.1848) * 0.2
  }
}

/** Noise that's nearly all low sounds, like being inside a plane. */
function brownNoise() {
  let last = 0
  return () => {
    last = (last + 0.02 * random()) / 1.02
    return last * 3.5
  }
}

/** Takes out the lowest sounds. */
function withoutLows(next: () => number, rate: number, hertz: number) {
  const keep = 1 / (1 + (2 * Math.PI * hertz) / rate)
  let last = 0, out = 0
  return () => {
    const value = next()
    out = keep * (out + value - last)
    last = value
    return out
  }
}

/** Adds short sounds at random moments: drops of rain, or the crackle of a fire. */
function sprinkle(samples: Float32Array, rate: number, perSecond: number, one: (loud: number) => { seconds: number; at: (t: number) => number }) {
  const count = Math.round((samples.length / rate) * perSecond)
  for (let n = 0; n < count; n++) {
    // Most are quiet and a few are loud.
    const { seconds, at } = one(Math.random() ** 3)
    const from = Math.floor(Math.random() * samples.length)
    const length = Math.min(Math.floor(seconds * rate), samples.length - from)
    for (let i = 0; i < length; i++) samples[from + i] += at(i / rate)
  }
}

const MAKERS: Record<SoundId, (samples: Float32Array, rate: number) => void> = {
  rain(samples, rate) {
    const noise = withoutLows(pinkNoise(), rate, 500)
    for (let i = 0; i < samples.length; i++) samples[i] = noise()
    sprinkle(samples, rate, 60, (loud) => {
      const pitch = 1500 + Math.random() * 3500
      return { seconds: 0.03, at: (t) => loud * 0.5 * Math.sin(2 * Math.PI * pitch * t) * Math.exp(-t * 200) }
    })
  },
  waves(samples, rate) {
    const wash = pinkNoise()
    const deep = brownNoise()
    for (let i = 0; i < samples.length; i++) {
      // A wave every 12 seconds, with a smaller one in between. Both fit the length exactly, so the loop has no jump.
      const turn = (i / rate / 12) * 2 * Math.PI
      const swell = 0.5 - 0.5 * Math.cos(turn)
      const small = 0.5 - 0.5 * Math.cos(turn * 2 + 1)
      samples[i] = wash() * (0.08 + 0.8 * swell ** 3 + 0.2 * small ** 2) + deep() * 0.25
    }
  },
  fire(samples, rate) {
    const rumble = brownNoise()
    const hiss = withoutLows(pinkNoise(), rate, 1500)
    for (let i = 0; i < samples.length; i++) samples[i] = rumble() * 0.4 + hiss() * 0.08
    sprinkle(samples, rate, 12, (loud) => {
      const fade = 150 + Math.random() * 500
      return { seconds: 0.03, at: (t) => loud * 0.6 * random() * Math.exp(-t * fade) }
    })
  },
  deep(samples) {
    const noise = brownNoise()
    for (let i = 0; i < samples.length; i++) samples[i] = noise()
  },
}

/** One side (left or right) of a sound that can repeat for ever without a click where it starts again. */
export function makeSound(id: SoundId, rate: number): Float32Array<ArrayBuffer> {
  const length = SECONDS[id] * rate
  const fade = FADE_SECONDS * rate
  const raw = new Float32Array(length + fade)
  MAKERS[id](raw, rate)

  // What comes after the end is blended into the start, so the end runs straight on into it.
  const loop = raw.slice(0, length)
  for (let i = 0; i < fade; i++) {
    const part = i / fade
    loop[i] = raw[i] * Math.sqrt(part) + raw[length + i] * Math.sqrt(1 - part)
  }

  let sum = 0, peak = 0
  for (const value of loop) {
    sum += value * value
    peak = Math.max(peak, Math.abs(value))
  }
  // Never so loud that the peaks crackle.
  const gain = Math.min(LOUDNESS / Math.sqrt(sum / length), 0.95 / peak)
  for (let i = 0; i < length; i++) loop[i] *= gain
  return loop
}

let context: AudioContext | undefined
let playing: { id: SoundId; source: AudioBufferSourceNode; volume: GainNode } | undefined
const made = new Map<SoundId, AudioBuffer>()

/** Browsers only allow sound after a click, so call this from one before anything has to be heard. */
export function wakeSound() {
  context ??= new AudioContext()
  if (context.state !== "running") void context.resume()
  return context
}

/**
 * After a refresh, sound is off again until the student does something on the page. This switches it back on then,
 * so the bell still rings. Returns how to stop.
 */
export function wakeSoundOnTouch() {
  const wake = () => { if (context?.state !== "running") wakeSound() }
  // Different browsers count different ones.
  const events = ["pointerdown", "pointerup", "touchend", "keydown"]
  for (const event of events) document.addEventListener(event, wake, { passive: true })
  return () => { for (const event of events) document.removeEventListener(event, wake) }
}

export function playSound(id: SoundId, volume: number) {
  const audio = wakeSound()
  stopSound()

  let buffer = made.get(id)
  if (!buffer) {
    buffer = audio.createBuffer(2, SECONDS[id] * audio.sampleRate, audio.sampleRate)
    buffer.copyToChannel(makeSound(id, audio.sampleRate), 0)
    buffer.copyToChannel(makeSound(id, audio.sampleRate), 1)
    made.set(id, buffer)
  }

  const source = new AudioBufferSourceNode(audio, { buffer, loop: true })
  const gain = new GainNode(audio, { gain: 0 })
  gain.gain.linearRampToValueAtTime(loudnessAt(volume), audio.currentTime + 0.6)
  source.connect(gain).connect(audio.destination)
  source.start()
  playing = { id, source, volume: gain }
}

export function stopSound() {
  if (!context || !playing) return
  const { source, volume } = playing
  playing = undefined
  volume.gain.cancelScheduledValues(context.currentTime)
  volume.gain.setTargetAtTime(0, context.currentTime, 0.1)
  source.stop(context.currentTime + 0.6)
}

export function setSoundVolume(volume: number) {
  if (!context || !playing) return
  playing.volume.gain.cancelScheduledValues(context.currentTime)
  playing.volume.gain.setTargetAtTime(loudnessAt(volume), context.currentTime, 0.05)
}

// Ears hear small changes better when it's quiet, so the slider (0 to 100) isn't a straight line.
const loudnessAt = (volume: number) => (volume / 100) ** 2

const VOLUME_KEY = "room-volume"
let leaving: ReturnType<typeof setTimeout> | undefined

/**
 * The background sound in the study room. It plays on between the list of PDFs and the reader, and stops when the
 * student goes anywhere else, since there's no button for it there.
 */
export function useRoomSound() {
  const [on, setOn] = useState(() => playing?.id)
  const [volume, setVolume] = useState(() => {
    const saved = Number(localStorage.getItem(VOLUME_KEY) ?? 50)
    return saved >= 0 && saved <= 100 ? saved : 50
  })

  useEffect(() => {
    // The browser's Back button takes the room away and puts it straight back, so only stop if it stays away.
    clearTimeout(leaving)
    return () => { leaving = setTimeout(stopSound) }
  }, [])

  const toggle = (id: SoundId) => {
    if (on === id) stopSound()
    else playSound(id, volume)
    setOn(on === id ? undefined : id)
  }

  const changeVolume = (to: number) => {
    setVolume(to)
    setSoundVolume(to)
    try {
      localStorage.setItem(VOLUME_KEY, String(to))
    } catch { /* It just won't be remembered. */ }
  }

  return { on, volume, toggle, changeVolume }
}

export type RoomSound = ReturnType<typeof useRoomSound>

/** Two soft bells, for when a session or a break is over. */
export function chime() {
  if (!context || context.state !== "running") return
  const now = context.currentTime
  for (const [note, after] of [[659.25, 0], [880, 0.35]]) {
    const bell = new OscillatorNode(context, { frequency: note })
    const gain = new GainNode(context, { gain: 0 })
    gain.gain.setValueAtTime(0, now + after)
    gain.gain.linearRampToValueAtTime(0.25, now + after + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, now + after + 1.6)
    bell.connect(gain).connect(context.destination)
    bell.start(now + after)
    bell.stop(now + after + 1.7)
  }
}
