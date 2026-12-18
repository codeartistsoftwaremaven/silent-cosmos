let audio: AudioContext | undefined
let gain: GainNode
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
