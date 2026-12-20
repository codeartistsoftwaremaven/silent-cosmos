let audio: AudioContext | undefined
let gain: GainNode
let score: GainNode
let music = true,
  danger = false,
  bar = 0,
  timer: number | undefined
const chords = [
  [0, 7, 14, 15, 22],
  [3, 10, 14, 19, 26],
  [-5, 2, 10, 14, 19],
  [-2, 5, 12, 14, 21],
]
function phrase() {
  if (!audio || !music || document.hidden || audio.state !== 'running') return
  const tones = chords[bar % chords.length],
    beat = danger ? 0.52 : 0.77
  const play = (note: number, at: number, len: number, volume: number) => {
    const osc = audio!.createOscillator(),
      env = audio!.createGain(),
      start = audio!.currentTime + at * beat
    osc.frequency.value = 110 * Math.pow(2, note / 12)
    env.gain.setValueAtTime(0.0001, start)
    env.gain.exponentialRampToValueAtTime(volume, start + 0.16)
    env.gain.exponentialRampToValueAtTime(0.0001, start + len * beat)
    osc.connect(env).connect(score)
    osc.start(start)
    osc.stop(start + len * beat)
    osc.onended = () => {
      osc.disconnect()
      env.disconnect()
    }
  }
  play(tones[0] - 12, 0, 9, 0.075)
  play(tones[1], 0, 8, 0.043)
  const melody = bar % 2 ? [4, 3, 2, 1] : [1, 2, 4, 3]
  melody.forEach((n, i) => play(tones[n] + 12, i * 1.8, 4.5, 0.036))
  if (danger) for (let i = 0; i < 8; i++) play(tones[0] + (i % 2 ? 1 : 0), i, 0.85, 0.065)
  bar++
  timer = window.setTimeout(() => {
    timer = undefined
    phrase()
  }, beat * 8000)
}
export function soundtrack(enabled: boolean, urgent: boolean) {
  danger = urgent
  music = enabled
  if (!audio) return
  score.gain.setTargetAtTime(enabled && !document.hidden ? 1 : 0, audio.currentTime, 0.12)
  if (enabled && timer === undefined) phrase()
}
document.addEventListener('visibilitychange', () => soundtrack(music, danger))
function tone(freq: number, level: number, end = 0) {
  if (!audio) return
  const oscillator = audio.createOscillator(),
    env = audio.createGain(),
    t = audio.currentTime
  oscillator.frequency.value = freq
  env.gain.value = 0.0001
  env.gain.exponentialRampToValueAtTime(level, t + (end ? 0.012 : 2))
  oscillator.connect(env).connect(gain)
  oscillator.start()
  if (end) {
    env.gain.exponentialRampToValueAtTime(0.0001, t + end)
    oscillator.stop(t + end)
    oscillator.onended = () => {
      oscillator.disconnect()
      env.disconnect()
    }
  }
}
export function sound(volume: number, click = false) {
  if (!audio && volume && window.AudioContext) {
    audio = new AudioContext()
    gain = audio.createGain()
    gain.connect(audio.destination)
    score = audio.createGain()
    score.connect(gain)
    audio.onstatechange = () => soundtrack(music, danger)
    soundtrack(music, danger)
    tone(55, 0.065)
    tone(55.12, 0.065)
    tone(82.41, 0.026)
    tone(110.1, 0.022)
  }
  if (!audio) return
  if (audio.state === 'suspended' && volume) void audio.resume()
  gain.gain.setTargetAtTime(volume / 100, audio.currentTime, 0.03)
  if (volume && click) {
    tone(540, 0.085, 0.19)
    tone(810, 0.04, 0.3)
  }
}
