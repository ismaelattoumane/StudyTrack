/** Fond sonore calme généré dans le navigateur (aucun fichier, aucune musique protégée) : nappe douce + léger bruit de pluie. */

const CHORD = [110, 164.81, 220, 261.63, 329.63, 392] // La mineur étalé
const FADE = 3

interface Running {
  ctx: AudioContext
  master: GainNode
  stop: () => void
}

let running: Running | null = null

function brownNoise(ctx: AudioContext): AudioBufferSourceNode {
  const len = ctx.sampleRate * 4
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
    d[i] = last * 3.5
  }
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  return src
}

/** Lance le fond sonore (à appeler après un geste de l'utilisateur). Renvoie false si l'audio est indisponible. */
export function startAmbient(volume = 0.5): boolean {
  if (running) return true
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return false
  const ctx = new AC()
  const master = ctx.createGain()
  master.gain.value = 0
  master.gain.linearRampToValueAtTime(volume * 0.25, ctx.currentTime + FADE)
  master.connect(ctx.destination)

  const stops: (() => void)[] = []

  const pad = ctx.createBiquadFilter()
  pad.type = 'lowpass'
  pad.frequency.value = 800
  pad.connect(master)
  CHORD.forEach((f, i) => {
    const osc = ctx.createOscillator()
    osc.type = i % 2 ? 'sine' : 'triangle'
    osc.frequency.value = f
    osc.detune.value = (i - 2.5) * 4
    const g = ctx.createGain()
    g.gain.value = 0.12
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.04 + i * 0.013
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 0.08
    lfo.connect(lfoGain).connect(g.gain)
    osc.connect(g).connect(pad)
    osc.start()
    lfo.start()
    stops.push(() => { osc.stop(); lfo.stop() })
  })

  const noise = brownNoise(ctx)
  const nf = ctx.createBiquadFilter()
  nf.type = 'lowpass'
  nf.frequency.value = 500
  const ng = ctx.createGain()
  ng.gain.value = 0.35
  noise.connect(nf).connect(ng).connect(master)
  noise.start()
  stops.push(() => noise.stop())

  running = {
    ctx,
    master,
    stop: () => {
      try {
        master.gain.cancelScheduledValues(ctx.currentTime)
        master.gain.setValueAtTime(master.gain.value, ctx.currentTime)
        master.gain.linearRampToValueAtTime(0, ctx.currentTime + 1)
      } catch {
        /* contexte déjà fermé */
      }
      window.setTimeout(() => {
        stops.forEach((s) => { try { s() } catch { /* déjà arrêté */ } })
        void ctx.close().catch(() => undefined)
      }, 1100)
    },
  }
  void ctx.resume().catch(() => undefined)
  return true
}

/** Vrai si le son joue vraiment (les navigateurs bloquent l'audio avant un premier toucher). */
export function ambientPlaying(): boolean {
  return running?.ctx.state === 'running'
}

export function resumeAmbient(): void {
  void running?.ctx.resume().catch(() => undefined)
}

export function setAmbientVolume(volume: number): void {
  if (running) running.master.gain.linearRampToValueAtTime(Math.max(0, Math.min(1, volume)) * 0.25, running.ctx.currentTime + 0.3)
}

export function stopAmbient(): void {
  running?.stop()
  running = null
}
