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

// Shirfine — Illusionary Daytime (幻昼). Fetch and play only after a click.
const sound = document.querySelector('.sound')
const music = document.querySelector('#ambient-music')
let musicEnabled = false
let playAttempt = 0
music.volume = 0.25

function updateSound() {
  const action = musicEnabled ? '暂停' : '播放'
  sound.setAttribute('aria-pressed', String(musicEnabled))
  sound.setAttribute('aria-label', action + '环境音乐：幻昼 · Shirfine')
  sound.title = action + '《幻昼》· Shirfine'
}
function stopMusic() {
  musicEnabled = false
  ++playAttempt
  music.pause()
  updateSound()
}
async function playMusic() {
  const attempt = ++playAttempt
  try {
    if (music.error) music.load()
    await music.play()
    if (!musicEnabled || document.hidden) music.pause()
  } catch {
    // A later pause or play request owns the state when an old request settles.
    if (attempt !== playAttempt) return
    stopMusic()
    notify('《幻昼》暂时无法播放，请稍后重试')
  }
}
if (music.canPlayType('audio/mpeg')) sound.hidden = false
sound.addEventListener('click', () => {
  if (musicEnabled) return stopMusic()
  musicEnabled = true
  updateSound()
  playMusic()
})
music.addEventListener('error', () => {
  if (!musicEnabled) return
  stopMusic()
  notify('《幻昼》暂时无法播放，请稍后重试')
})
document.addEventListener('visibilitychange', () => {
  if (!musicEnabled) return
  if (document.hidden) {
    ++playAttempt
    music.pause()
  } else playMusic()
})
window.addEventListener('pagehide', stopMusic)
