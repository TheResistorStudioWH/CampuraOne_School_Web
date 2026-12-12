import { useEffect, useRef } from 'react'

// Keep the center clear and draw only when the size or system palette changes.
export default function DotField() {
  const canvas = useRef(null)
  useEffect(() => {
    const element = canvas.current
    const context = element.getContext('2d')
    if (!context) return
    function draw() {
      const { clientWidth: width, clientHeight: height } = element
      if (!width || !height) return
      const scale = Math.min(window.devicePixelRatio || 1, 2)
      element.width = width * scale
      element.height = height * scale
      context.scale(scale, scale)
      context.fillStyle = getComputedStyle(element).color
      const columns = Math.ceil(width / 10)
      const rows = 44
      for (let row = 0; row < rows; row++) {
        const depth = row / (rows - 1)
        for (let col = -2; col <= columns + 2; col++) {
          const u = col / columns
          const x = u * width + 12 * Math.sin(6 * u + 3 * depth)
          const wave = .16 * Math.cos(9 * u + depth * 4) + .07 * Math.sin(19 * u - depth * 3)
          const y = height * (.46 + wave + .64 * depth + .22 * Math.sin(Math.PI * u))
          const fade = Math.min(1, Math.abs(u - .5) * 2.8)
          context.globalAlpha = (.12 + .58 * Math.sin(Math.PI * depth)) * fade
          context.beginPath()
          context.arc(x, y, .68 + .66 * depth, 0, Math.PI * 2)
          context.fill()
        }
      }
    }
    const observer = new ResizeObserver(draw)
    const scheme = window.matchMedia('(prefers-color-scheme: dark)')
    observer.observe(element)
    scheme.addEventListener('change', draw)
    return () => {
      observer.disconnect()
      scheme.removeEventListener('change', draw)
    }
  }, [])
  return <canvas className="dot-field" ref={canvas} aria-hidden="true" />
}
