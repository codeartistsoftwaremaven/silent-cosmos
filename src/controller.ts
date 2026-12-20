// Standard Gamepad layout. No synthetic mouse movement and no input when the tab is hidden.
export function controller() {
  let frame = 0,
    previous: boolean[] = []
  function poll() {
    const pad = Array.from(navigator.getGamepads()).find((p) => p?.mapping === 'standard')
    if (!pad) {
      frame = 0
      previous = []
      return
    }
    const buttons = pad.buttons.map((b) => b.pressed)
    const hit = (i: number) => buttons[i] && !previous[i]
    if (!document.hidden && document.hasFocus()) {
      const root = document.querySelector('[role=dialog]') ?? document.body
      const items = Array.from(
        root.querySelectorAll<HTMLElement>('button:enabled,input:enabled,select:enabled,[tabindex="0"]'),
      ).filter((e) => !e.closest('[inert]') && e.getClientRects().length)
      const index = items.indexOf(document.activeElement as HTMLElement)
      if (hit(1) || hit(9))
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }))
      else if (hit(0) && index >= 0) items[index].click()
      else if (hit(0) || hit(12) || hit(13) || hit(14) || hit(15)) {
        const step = hit(12) || hit(14) ? -1 : 1
        items[index < 0 ? 0 : (index + items.length + step) % items.length]?.focus()
      } else if (hit(2) || hit(3)) {
        const code = hit(2) ? 'KeyG' : 'KeyP'
        window.dispatchEvent(new KeyboardEvent('keydown', { key: code.slice(-1).toLowerCase(), code }))
      }
    }
    previous = buttons
    frame = requestAnimationFrame(poll)
  }
  const start = () => {
    if (!frame && typeof navigator.getGamepads === 'function') frame = requestAnimationFrame(poll)
  }
  window.addEventListener('gamepadconnected', start)
  start()
  return () => {
    window.removeEventListener('gamepadconnected', start)
    cancelAnimationFrame(frame)
  }
}
