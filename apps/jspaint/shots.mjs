// Run on the disposable node left up by: node scripts/try.mjs jspaint --stay
import { at, visitor, people, until, finish } from '../../scripts/browser.mjs'

const app = 'jspaint'
const [asha] = people(app)
const page = await visitor(app, asha.session)
await page.goto(at(app))
await page.getByRole('button', { name: 'Holm account: Asha' }).waitFor()
// A fictional illustration, drawn at low resolution and enlarged without smoothing.
await page.locator('canvas.main-canvas').evaluate(async (canvas) => {
  const art = document.createElement('canvas')
  art.width = 128
  art.height = 76
  const ctx = art.getContext('2d')
  const box = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h) }
  const shape = (color, points) => {
    ctx.fillStyle = color
    ctx.beginPath()
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
    ctx.fill()
  }
  box('#e28d88', 0, 0, 128, 44)
  box('#f0aa91', 0, 17, 128, 23)
  box('#ffc69c', 0, 28, 128, 15)
  for (let y = -10; y <= 10; y++) {
    const w = Math.floor(Math.sqrt(121 - y * y))
    box('#ffe4ab', 42 - w, 30 + y, 2 * w + 1, 1)
  }
  for (const [x, y, w] of [[3, 13, 24], [16, 16, 12], [63, 8, 19], [103, 20, 22], [89, 24, 23], [5, 30, 14]]) box('#f6b59b', x, y, w, 2)
  shape('#6e6082', [[0, 42], [0, 38], [8, 34], [21, 39], [30, 39], [36, 42], [109, 42], [118, 37], [128, 39], [128, 45], [0, 45]])
  box('#4b6184', 0, 44, 128, 32)
  box('#3c5377', 0, 55, 128, 21)
  box('#30476b', 0, 68, 128, 8)
  for (const [x, y, w] of [[5, 48, 14], [37, 46, 11], [30, 50, 30], [36, 54, 23], [25, 59, 12], [46, 61, 23], [15, 66, 16], [51, 70, 19], [75, 55, 14], [0, 73, 21]]) box(y < 55 ? '#dc9a92' : '#6b7899', x, y, w, 1)
  shape('#273951', [[59, 76], [70, 68], [77, 67], [83, 60], [92, 59], [97, 54], [105, 53], [115, 59], [128, 62], [128, 76]])
  shape('#45686b', [[73, 68], [83, 60], [92, 59], [97, 54], [105, 53], [115, 59], [128, 62], [128, 65], [114, 63], [105, 63], [99, 61], [93, 64], [84, 63]])
  shape('#f5dcc3', [[92, 56], [94, 28], [102, 28], [105, 56]])
  shape('#bf5450', [[93, 36], [103, 36], [104, 43], [93, 43]])
  box('#b34d4b', 90, 25, 16, 3)
  shape('#364256', [[89, 25], [98, 17], [107, 25]])
  box('#3a4159', 94, 25, 9, 7)
  box('#ffe49e', 95, 25, 7, 4)
  box('#685271', 98, 25, 1, 4)
  box('#56516a', 97, 49, 3, 7)
  for (const [x, y] of [[64, 22], [74, 17], [71, 24]]) {
    shape('#6e6082', [[x, y], [x + 2, y + 1], [x + 4, y], [x + 2, y + 2]])
  }
  const large = document.createElement('canvas')
  large.width = 1024
  large.height = 608
  const scaled = large.getContext('2d')
  scaled.imageSmoothingEnabled = false
  scaled.drawImage(art, 0, 0, large.width, large.height)
  const png = await new Promise(resolve => large.toBlob(resolve, 'image/png'))
  const transfer = new DataTransfer()
  transfer.items.add(new File([png], 'Lighthouse at dusk.png', { type: 'image/png' }))
  canvas.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }))
})
await until(() => page.title().then(title => title.startsWith('Lighthouse at dusk.png')), 'lighthouse opened in Paint')
await page.mouse.move(1240, 120)
await page.screenshot({ path: new URL('listing/editor.png', import.meta.url).pathname })
await finish()
