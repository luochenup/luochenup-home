// The snow sits between the fixed scenery and the site's interactive content.
(() => {
  const toggle = document.querySelector('.snow-toggle')
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx || !toggle) return

  canvas.className = 'snowfall'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.append(canvas)

  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const key = 'luochen:snow'
  let enabled = true
  try { enabled = localStorage.getItem(key) !== 'false' } catch { /* Storage is optional. */ }

  const flakes = []
  let width, height, frame, previous
  let elapsed = 0

  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(4_000_000 / (width * height)))
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.fillStyle = '#f2f8ff'

    // Keep positions relative to the viewport so rotation preserves the snow.
    const count = Math.min(680, Math.round(width * height / 2400))
    flakes.splice(count)
    while (flakes.length < count) {
      const depth = Math.random()
      flakes.push({
        x: Math.random(), y: Math.random(),
        radius: 1.1 + depth * 0.9,
        speed: 24 + depth ** 2 * 32,
        phase: Math.random() * Math.PI * 2,
        sway: 0.6 + Math.random() * 0.8,
      })
    }
  }

  function draw(now) {
    frame = requestAnimationFrame(draw)
    if (!width || !height || now - previous < 1000 / 30 - 1) return
    const dt = Math.min(now - previous, 80) / 1000
    previous = now
    elapsed += dt
    const wind = 2.5 * Math.sin(elapsed * 0.45)
    ctx.clearRect(0, 0, width, height)

    for (const flake of flakes) {
      const phase = elapsed * flake.sway + flake.phase
      flake.x = (flake.x + (wind + Math.sin(phase) * 6) * dt / width + 1) % 1
      flake.y += flake.speed * dt / height
      if (flake.y >= 1) {
        flake.y -= 1
        flake.x = Math.random()
      }
      const y = flake.y * height
      ctx.globalAlpha = (0.25 + flake.radius * 0.17) * Math.min(1, y / 72, (height - y) / 28)
      ctx.beginPath()
      ctx.ellipse(flake.x * width, y, flake.radius * 0.85, flake.radius, phase, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  function update() {
    toggle.hidden = motion.matches
    toggle.title = enabled ? '关闭飘雪' : '开启飘雪'
    toggle.setAttribute('aria-pressed', String(enabled))
    canvas.hidden = !enabled || motion.matches
    cancelAnimationFrame(frame)
    window.removeEventListener('resize', resize)
    if (canvas.hidden || document.hidden) return
    resize()
    window.addEventListener('resize', resize)
    previous = 0
    frame = requestAnimationFrame(draw)
  }

  toggle.addEventListener('click', () => {
    enabled = !enabled
    try { localStorage.setItem(key, String(enabled)) } catch { /* Keep the in-page setting. */ }
    update()
  })
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return
    enabled = event.newValue !== 'false'
    update()
  })
  document.addEventListener('visibilitychange', update)
  motion.addEventListener('change', update)
  update()
})()
