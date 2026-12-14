(() => {
  // All distances use the half-diagonal of the viewport, including in portrait mode.
  const smooth = (from, to, p) => {
    const t = Math.min(1, Math.max(0, (p - from) / (to - from)))
    return t * t * (3 - 2 * t)
  }

  let seed = 815
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const palette = [[118,46,255], [153,94,255], [98,143,255], [230,135,255], [228,214,255]]
  const stars = Array.from({length: 1750}, () => {
    const angle = random() * Math.PI * 2
    return {
      x: Math.cos(angle), y: Math.sin(angle), z: random() * 1.36,
      radius: .006 + random() ** 2 * .31,
      exposure: .04 + random() ** 2 * .30,
      size: .52 + random() ** 3 * 2.8,
      light: .32 + random() ** 1.7 * .68,
      color: Math.floor(random() ** 1.45 * palette.length)
    }
  })

  // Bake luminous streaks once. The leading edge is narrow, with a much softer tail.
  const streaks = palette.map(rgb => {
    const c = document.createElement('canvas')
    c.width = 192
    c.height = 24
    const g = c.getContext('2d')
    const pixels = g.createImageData(c.width, c.height)
    for (let x = 0; x < c.width; x++) {
      const t = x / c.width
      const light = t ** .88 * (1 - smooth(.955, 1, t))
      for (let y = 0; y < c.height; y++) {
        const d = ((y - 11.5) / (.25 + .75 * t)) ** 2
        const glow = Math.exp(-d * .032)
        const core = Math.exp(-d * .56)
        const i = (y * c.width + x) * 4
        for (let k = 0; k < 3; k++) pixels.data[i+k] = rgb[k] + (255-rgb[k]) * core * t ** 3 * .66
        pixels.data[i+3] = 255 * light * (.28 * glow + core)
      }
    }
    g.putImageData(pixels, 0, 0)
    return c
  })
  function bloom(ctx, x, y, stops) {
    ctx.save()
    ctx.scale(x, y)
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    for (const [radius, color] of stops) gradient.addColorStop(radius, color)
    ctx.fillStyle = gradient
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }

  window.drawWarp = (ctx, width, height, p) => {
    if (!(p > 0 && p < 1)) return
    const radius = Math.hypot(width, height) * .5
    const intensity = smooth(0, .35, p) * (1 - smooth(.68, 1, p))
    const speed = smooth(0, .5, p) * (1 - smooth(.55, 1, p))
    const travel = 1.7 * smooth(-.08, 1.12, p)
    const scale = Math.max(.7, radius / 870)
    ctx.save()
    ctx.translate(width * .5, height * .5)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = intensity
    const glow = radius * (.5 + .35 * speed)
    bloom(ctx, glow, glow, [
      [0, '#ce91ff'], [.04, '#792ee6cc'], [.17, '#6326c966'], [.46, '#43219038'], [1, '#30117800']
    ])
    const count = width < 600 ? 820 : stars.length
    for (let i = 0; i < count; i++) {
      const s = stars[i]
      // Perspective projection at both ends of a shutter interval.
      const z = (s.z + 2.72 - travel) % 1.36 - .36
      const tail = s.radius / (z + s.exposure * speed)
      if (tail < 0 || tail > 1 || z > .985) continue
      if (Math.abs(s.x * tail * radius) > width / 2 + 20 || Math.abs(s.y * tail * radius) > height / 2 + 20) continue
      const head = s.radius / Math.max(z, .001)
      const length = Math.max(2, (Math.min(head, 1.35) - tail) * radius)
      // Keep subpixel trails antialiased as they approach the vanishing point.
      const thickness = scale * s.size * (3 + 16 * Math.min(head, 1))
      const breadth = Math.max(8, thickness)
      const fade = smooth(.985, .71, z) * smooth(-.35, 0, z)
      ctx.globalAlpha = intensity * s.light * fade * thickness / breadth
      ctx.save()
      ctx.transform(s.x, s.y, -s.y, s.x, 0, 0)
      ctx.drawImage(streaks[s.color], tail * radius, -breadth / 2, length, breadth)
      ctx.restore()
    }
    ctx.globalAlpha = intensity * speed
    bloom(ctx, radius * .15, radius * .15, [
      [0, '#ffffffff'], [.035, '#ebccff'], [.13, '#927affaa'], [.32, '#734ffd52'], [1, '#27006800']
    ])
    bloom(ctx, radius * .45, radius * .012, [
      [0, '#ffffff'], [.12, '#a580ff88'], [.4, '#a36fff18'], [1, '#42108000']
    ])
    ctx.restore()
  }
})()
