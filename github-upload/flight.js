(() => {
  const $ = selector => document.querySelector(selector)
  const flight = $('.flight')
  const pin = $('.pin')
  const hero = $('.hero')
  const scrim = $('.scrim')
  const horizon = $('.horizon')
  const title = $('h1')
  const heroUI = hero.querySelectorAll('header,small,.actions,footer')
  const passage = $('.passage')
  const track = $('.track i')
  const system = $('.system')
  const systemUI = $('.system-ui')
  const starMap = $('.map')
  const fx = $('.fx')
  const ctx = fx.getContext('2d')
  const enabled = matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 560px)')
  const compact = matchMedia('(max-aspect-ratio:1/1),(max-width:760px)')
  const clamp = t => Math.max(0, Math.min(1, t))
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a))
    return t * t * (3 - 2 * t)
  }
  let w, h, travel, frame, lastProgress, paused = false
  let grains = []
  const colors = ['#e6ccff','#fff8ff','#b87dff','#9563f9','#cfbaff','#dbc2ff']

  // Sample the real glyphs once per layout. Seeded particles follow the same
  // paths in both scroll directions, without reading the framebuffer on scroll.
  function sampleTitle() {
    const bounds = title.getBoundingClientRect()
    const first = title.firstElementChild
    const style = getComputedStyle(first)
    const raster = document.createElement('canvas')
    raster.width = Math.ceil(bounds.width)
    raster.height = Math.ceil(bounds.height)
    if (!raster.width || !raster.height) return
    const pen = raster.getContext('2d', {willReadFrequently:true})
    pen.font = style.fontSize + ' Anton'
    pen.letterSpacing = style.letterSpacing
    const metrics = pen.measureText('MULDYS')
    const baseline = (raster.height + metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2
    for (const part of title.children) {
      pen.fillText(part.textContent, part.offsetLeft - first.offsetLeft, baseline)
    }
    const pixels = pen.getImageData(0,0,raster.width,raster.height).data
    const origin = pin.getBoundingClientRect()
    const left = bounds.left - origin.left
    const top = bounds.top - origin.top
    const count = w < 700 ? 1250 : 2800
    grains = []
    let seed = 43
    function random(){
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    for (let i=0; i<count*5 && grains.length<count; i++) {
      const x = Math.floor(random()*raster.width)
      const y = Math.floor(random()*raster.height)
      if (pixels[4*(y*raster.width + x)+3] < 128) continue
      grains.push({
        x:left+x, y:top+y,
        start:.026 + .159*(1-x/raster.width) + (random()-.5)*.021,
        duration:.122 + random()*.103,
        drift:random()-.5, scatter:random()-.5,
        size:.55 + random()**2*(w < 700 ? 1.5 : 2.45),
        color:colors[Math.floor(random()*colors.length)]
      })
    }
  }

  function disintegrate(p, cx, cy) {
    // Wipe from the nearest edge of DYS towards MUL.
    const edge = 100*(1-(p-.026)/.159)
    title.style.maskImage = p < .013 ? '' :
      'linear-gradient(90deg,black '+(edge-7)+'%,transparent '+(edge+7)+'%)'
    title.style.visibility = p > .20 ? 'hidden' : ''
    if (p <= .015 || p >= .42) return
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const span = Math.min(w,h)
    for (const point of grains) {
      const t = (p-point.start)/point.duration
      if (t <= 0 || t >= 1) continue
      const path = t*t*(2-t)
      const arc = Math.sin(Math.PI*t)
      const curl = arc*span
      const x = point.x + (cx-point.x)*path + curl*(point.scatter*.19 + (w<h ? .22 : .035))
      const y = point.y + (cy-point.y)*path + curl*(point.drift*.27 - .16 + t*.25)
      const size = point.size*(1-.5*t)
      ctx.globalAlpha = (.65+.32*arc)*(1-smooth(.79,1,t))
      ctx.fillStyle = point.color
      ctx.fillRect(x,y,size,size)
    }
    ctx.restore()
  }

  function freeze(value) {
    if (paused === value) return
    paused = value
    window.dispatchEvent(new CustomEvent('flightpause',{detail:value}))
  }

  function draw() {
    frame = 0
    if (!travel) return
    const p = clamp(window.scrollY/travel)
    if (p === lastProgress) return
    lastProgress = p
    freeze(p > 0)
    const fade = 1 - smooth(.005,.108,p)
    if (p > .005) title.classList.add('assembled')
    hero.classList.toggle('leaving',p>.005)
    hero.inert = p > .09
    hero.style.visibility = p >= .56 ? 'hidden' : ''
    hero.style.opacity = 1-smooth(.408,.56,p)
    for(const element of heroUI) element.style.opacity = fade
    scrim.style.opacity = 1-smooth(0,.27,p)

    // Translate around the shader's own optical center, then enter the shadow.
    const portrait = w <= h
    const shift = smooth(.02,.36,p)
    const dx = (portrait ? -.01 : -.248)*w*shift
    const dy = (portrait ? .18 : .01)*h*shift
    // When the center moves from 74.8% to 50%, the right edge must still
    // cover the viewport. In portrait the limiting edge is the top.
    const zoom = 1 + (portrait ? .58 : 1)*shift + 4.1*clamp((p-.29)/.27)**2.25
    horizon.style.transform = p === 0 ? '' :
      'translate3d('+dx+'px,'+dy+'px,0) scale('+zoom+')'

    if (p <= .015 || p >= .83) fx.style.visibility = 'hidden'
    else fx.style.visibility = ''
    ctx.clearRect(0,0,w,h)
    disintegrate(p,(portrait ? .51 : .748)*w+dx,(portrait ? .32 : .49)*h+dy)
    window.drawWarp(ctx,w,h,(p-.36)/.47)
    const arrive = smooth(.645,.96,p)
    system.style.visibility = p <= .645 ? 'hidden' : ''
    system.style.opacity = smooth(.645,.826,p)
    starMap.style.transform = arrive === 1 ? '' : 'scale('+(.11+.89*arrive)+')'
    starMap.style.willChange = p > .52 && p < .96 ? 'transform' : ''
    systemUI.style.opacity = smooth(.816,.964,p)
    system.inert = p < .90
    passage.hidden = p <= .09 || p >= .90
    track.style.transform = 'scaleX('+p+')'
  }
  function queueDraw() {
    if (travel && !frame) frame = requestAnimationFrame(draw)
  }
  function layout() {
    const animate = enabled.matches && !!ctx && typeof window.drawWarp === 'function'
    flight.classList.toggle('flying',animate)
    lastProgress = undefined
    travel = animate ? flight.offsetHeight-pin.offsetHeight : 0
    if (!animate) {
      freeze(false)
      hero.classList.remove('leaving')
      for (const el of [hero,system,horizon,starMap,systemUI,scrim,title,...heroUI]) {
        el.removeAttribute('style')
      }
      hero.inert = system.inert = false
      passage.hidden = true
      return
    }
    w = pin.clientWidth
    h = pin.clientHeight
    const ratio = Math.min(1.5,devicePixelRatio,Math.sqrt(1150000/(w*h)))
    fx.width = Math.round(w*ratio)
    fx.height = Math.round(h*ratio)
    fx.style.visibility = ''
    ctx.setTransform(fx.width/w,0,0,fx.height/h,0,0)
    sampleTitle()
    draw()
  }
  addEventListener('scroll',queueDraw,{passive:true})
  enabled.addEventListener('change',layout)
  new ResizeObserver(layout).observe(pin)
  layout()
  document.fonts.ready.then(layout)

  const dialog = $('#detail')
  const pointer = $('#orbit')
  const planets = [...document.querySelectorAll('.planet')]
  let chosen
  function aim() {
    if (!chosen) return
    const size = chosen.offsetWidth
    const W = system.clientWidth
    const H = system.clientHeight
    const vertical = compact.matches
    const diameter = vertical ? Math.min(W*.58,H*.58) : Math.min(W*.33,H*.6)
    chosen.style.setProperty('--dx', (W*(.5)-chosen.offsetLeft)+'px')
    chosen.style.setProperty('--dy', (H*(.5)-chosen.offsetTop)+'px')
    chosen.style.setProperty('--zoom',diameter/size)
  }
  new ResizeObserver(aim).observe(system)
  function inspect(planet) {
    $('#projects').scrollIntoView({behavior:'instant'})
    if (travel) draw()
    chosen = planet
    aim()
    chosen.setAttribute('aria-expanded','true')
    system.classList.add('picked')
    dialog.append(pointer)
    dialog.showModal()
    dialog.scrollTop = 0
  }
  for(const planet of planets) {
    planet.setAttribute('aria-expanded','false')
    planet.addEventListener('click',()=>inspect(planet))
  }
  dialog.addEventListener('close',()=>{
    document.body.append(pointer)
    chosen.setAttribute('aria-expanded','false')
    chosen = null
    system.classList.remove('picked')
  })
  dialog.addEventListener('click',e=>{
    if (e.target === dialog || e.target.closest('.close')) dialog.close()
  })
})()
