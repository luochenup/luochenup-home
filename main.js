'use strict'

const root = document.documentElement
const notice = document.querySelector('.notice')
let noticeTimer
function notify(message) {
  clearTimeout(noticeTimer)
  notice.textContent = message
  noticeTimer = setTimeout(() => { notice.textContent = '' }, 3200)
}

// Keep the time local to Zhengzhou, even when the visitor is overseas.
const clock = document.querySelector('#clock')
const localTime = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
})
let clockTimer
function updateTime() {
  clearTimeout(clockTimer)
  if (document.hidden) return
  clock.textContent = localTime.format(new Date())
  clockTimer = setTimeout(updateTime, 1000 - Date.now() % 1000)
}
updateTime()
document.addEventListener('visibilitychange', updateTime)

const landscape = document.querySelector('.landscape')
const switcher = document.querySelector('.switcher')
const worlds = [
  { id: 'orbit', title: '星环之夜' },
  { id: 'dusk', title: '落日归途' },
  { id: 'aurora', title: '极光雪境' },
]
const sourcePicture = landscape.querySelector('picture')
let current = sourcePicture
let shown = 0
let requested = 0
let pending

// Reuse the same art-direction breakpoints without downloading the other sizes.
function pictureFor(id) {
  const picture = document.createElement('picture')
  picture.className = 'scene'
  for (const original of sourcePicture.querySelectorAll('source')) {
    const source = original.cloneNode()
    source.srcset = original.srcset.replace('orbit-', id + '-')
    picture.append(source)
  }
  const img = new Image()
  img.alt = ''
  picture.append(img)
  img.src = sourcePicture.querySelector('img').getAttribute('src').replace('orbit-', id + '-')
  return picture
}

async function changeScene(step) {
  requested = (requested + step + worlds.length) % worlds.length
  pending?.remove()
  pending = null
  switcher.removeAttribute('aria-busy')
  if (shown === requested) return

  const world = worlds[requested]
  const picture = pictureFor(world.id)
  pending = picture
  switcher.setAttribute('aria-busy', 'true')
  landscape.append(picture)
  try {
    await picture.querySelector('img').decode()
  } catch {
    if (pending !== picture) return
    picture.remove()
    requested = shown
    pending = null
    switcher.removeAttribute('aria-busy')
    notify('风景未能加载，请稍后重试')
    return
  }
  if (pending !== picture) return
  const previous = current
  // Keep the previous opaque layer beneath the fade so the sky never flashes.
  picture.getBoundingClientRect()
  picture.classList.add('visible')
  current = picture
  shown = requested
  pending = null
  root.dataset.world = world.id
  switcher.querySelector('.scene-name').textContent = world.title
  switcher.querySelector('b').textContent = String(shown + 1).padStart(2, '0')
  switcher.removeAttribute('aria-busy')
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) previous.remove()
  else setTimeout(() => previous.remove(), 850)
}

switcher.hidden = false
switcher.querySelector('.prev').addEventListener('click', () => changeScene(-1))
switcher.querySelector('.next').addEventListener('click', () => changeScene(1))
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || document.querySelector('dialog[open]')) return
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault()
    changeScene(event.key === 'ArrowRight' ? 1 : -1)
  }
})

let touchStart
document.addEventListener('touchcancel', () => { touchStart = null }, { passive: true })
document.addEventListener('touchstart', event => {
  const point = event.touches[0]
  touchStart = event.touches.length === 1 && point.clientX > 30 && point.clientX < innerWidth - 30
    && !event.target.closest('a, button, dialog') ? point : null
}, { passive: true })
document.addEventListener('touchend', event => {
  if (!touchStart) return
  const dx = event.changedTouches[0].clientX - touchStart.clientX
  const dy = event.changedTouches[0].clientY - touchStart.clientY
  touchStart = null
  if (Math.abs(dx) > Math.max(60, 2 * Math.abs(dy)) && !document.querySelector('dialog[open]')) {
    changeScene(dx < 0 ? 1 : -1)
  }
}, { passive: true })

const canPan = matchMedia('(hover: hover) and (pointer: fine) and (min-aspect-ratio: 4/5) and (prefers-reduced-motion: no-preference)')
document.addEventListener('pointermove', event => {
  if (!canPan.matches || event.pointerType !== 'mouse') return
  const x = (0.5 - event.clientX / innerWidth) * 14
  const y = (0.5 - event.clientY / innerHeight) * 9
  landscape.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'
})
document.documentElement.addEventListener('pointerleave', () => { landscape.style.transform = '' })

// Modified clicks, disabled JS and older browsers keep the links' native actions.
for (const link of document.querySelectorAll('[data-dialog]')) {
  const dialog = document.getElementById(link.dataset.dialog)
  if (!dialog.showModal) continue
  link.setAttribute('aria-haspopup', 'dialog')
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
    event.preventDefault()
    dialog.showModal()
  })
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close()
  })
  const copy = dialog.querySelector('[data-copy]')
  if (!copy) continue
  const address = dialog.querySelector('.address span')
  const feedback = dialog.querySelector('.feedback')
  dialog.addEventListener('close', () => { feedback.textContent = '' })
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(address.textContent)
      feedback.textContent = '地址已复制'
    } catch {
      const selection = window.getSelection()
      selection.selectAllChildren(address)
      feedback.textContent = '地址已选中，请手动复制'
    }
  })
}

// A quiet, locally synthesised pad with a higher bell voice. Only start on demand.
const sound = document.querySelector('.sound')
const AudioEngine = window.AudioContext || window.webkitAudioContext
const chords = [[45, 52, 59, 60, 76], [41, 48, 57, 64, 72], [48, 55, 59, 64, 79], [43, 50, 57, 62, 74]]
let music
function playMusic() {
  const ctx = new AudioEngine()
  const volume = ctx.createGain()
  volume.gain.value = 0.17
  volume.connect(ctx.destination)
  let index = 0
  let next = ctx.currentTime + 0.04
  function schedule() {
    if (next > ctx.currentTime + 1) return
    next = Math.max(next, ctx.currentTime)
    chords[index].forEach((note, n) => {
      const bell = n === 4
      const start = next + (bell ? 2.25 : n * 0.13)
      const oscillator = ctx.createOscillator()
      oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12)
      const envelope = ctx.createGain()
      envelope.gain.setValueAtTime(0, start)
      envelope.gain.linearRampToValueAtTime(bell ? 0.09 : 0.17, start + (bell ? 0.08 : 2.4))
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + (bell ? 5.5 : 10))
      oscillator.connect(envelope).connect(volume)
      oscillator.start(start)
      oscillator.stop(start + 10.1)
    })
    index = (index + 1) % chords.length
    next += 6
  }
  schedule()
  const timer = setInterval(schedule, 500)
  return { ctx, volume, timer }
}
function stopMusic() {
  if (!music) return
  const { ctx, volume, timer } = music
  music = null
  clearInterval(timer)
  volume.gain.setTargetAtTime(0, ctx.currentTime, 0.07)
  setTimeout(() => ctx.close(), 400)
  sound.setAttribute('aria-pressed', 'false')
  sound.title = '播放环境音乐'
}
if (AudioEngine) {
  sound.hidden = false
  sound.addEventListener('click', async () => {
    if (music) return stopMusic()
    try {
      music = playMusic()
      sound.setAttribute('aria-pressed', 'true')
      sound.title = '关闭环境音乐'
      await music.ctx.resume()
    } catch {
      stopMusic()
      notify('当前浏览器无法播放环境音乐')
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (!music) return
    const state = document.hidden ? music.ctx.suspend() : music.ctx.resume()
    state.catch(stopMusic)
  })
  window.addEventListener('pagehide', stopMusic)
}
