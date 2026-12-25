'use strict'

const preview = document.querySelector('#preview')
const previewImage = preview.querySelector('img')
const steps = preview.querySelectorAll('[data-step]')
const stage = preview.querySelector('.shot-stage')
const zoom = preview.querySelector('.zoom-shot')
let activeGallery

// Keep the point under the visitor’s finger in view when enlarging a screenshot.
function setZoom(enabled, point) {
  const box = stage.getBoundingClientRect()
  const x = point ? (point.clientX - box.left) / box.width : .5
  const y = point ? (point.clientY - box.top) / box.height : .5
  preview.classList.toggle('zoomed', enabled)
  zoom.setAttribute('aria-pressed', String(enabled))
  zoom.title = enabled ? '缩小截图' : '放大截图'
  zoom.setAttribute('aria-label', zoom.title)
  if (enabled) {
    stage.tabIndex = 0
    stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) * x
    stage.scrollTop = (stage.scrollHeight - stage.clientHeight) * y
  } else {
    stage.removeAttribute('tabindex')
    stage.scrollTop = stage.scrollLeft = 0
  }
}

zoom.addEventListener('click', () => setZoom(!preview.classList.contains('zoomed')))
// Touch screens scroll the enlarged image natively. Mouse users can drag it.
let drag
stage.addEventListener('pointerdown', event => {
  drag = null
  if (event.pointerType !== 'mouse' || event.button !== 0 || !preview.classList.contains('zoomed')) return
  drag = { x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop }
  stage.setPointerCapture(event.pointerId)
})
stage.addEventListener('pointermove', event => {
  if (!drag || !stage.hasPointerCapture(event.pointerId)) return
  const dx = event.clientX - drag.x
  const dy = event.clientY - drag.y
  if (!drag.moved && Math.hypot(dx, dy) < 4) return
  drag.moved = true
  stage.scrollLeft = drag.left - dx
  stage.scrollTop = drag.top - dy
})
stage.addEventListener('click', event => {
  if (!drag?.moved) setZoom(!preview.classList.contains('zoomed'), event)
  drag = null
})

// With scripts disabled every screenshot remains a normal link to the full image.
for (const gallery of document.querySelectorAll('.gallery')) {
  const shots = [...gallery.querySelectorAll('.shot')]
  const picker = document.createElement('div')
  picker.className = 'shot-picker'
  const buttons = shots.map((shot, index) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = shot.dataset.label
    button.addEventListener('click', () => select(index))
    picker.append(button)
    return button
  })
  let current = 0
  function select(index) {
    current = index
    for (const [i, shot] of shots.entries()) {
      shot.hidden = i !== current
      buttons[i].setAttribute('aria-pressed', String(i === current))
    }
  }
  if (shots.length > 1) gallery.append(picker)
  select(0)

  if (!preview.showModal) continue
  function show(index) {
    setZoom(false)
    select(index)
    const shot = shots[index]
    previewImage.src = shot.href
    previewImage.alt = shot.querySelector('img').alt
    preview.querySelector('#shot-name').textContent = shot.dataset.label
    preview.querySelector('.original').href = shot.href
    for (const button of steps) button.hidden = shots.length === 1
  }
  for (const [index, shot] of shots.entries()) {
    shot.setAttribute('aria-haspopup', 'dialog')
    shot.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
      event.preventDefault()
      activeGallery = {
        move(step) { show((current + step + shots.length) % shots.length) },
        restoreFocus() { shots[current].focus({ preventScroll: true }) },
      }
      show(index)
      preview.showModal()
    })
  }
}

for (const button of steps) {
  button.addEventListener('click', () => activeGallery.move(Number(button.dataset.step)))
}
preview.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
  if (event.target === stage && preview.classList.contains('zoomed')) return
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    activeGallery.move(event.key === 'ArrowLeft' ? -1 : 1)
  }
})
preview.addEventListener('click', event => {
  if (event.target === preview) preview.close()
})
preview.addEventListener('close', () => activeGallery.restoreFocus())
