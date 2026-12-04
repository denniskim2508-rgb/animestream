// Renders the installable-app icons from the same gradient mark as favicon.svg.
// Run with: node scripts/generate-icons.mjs
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

const OUT_DIR = 'public/icons'

// radius: rounded-rect corner radius (% of the canvas). glyphScale: how much of
// the canvas the "A" takes up (maskable icons need everything in the safe zone).
const targets = [
  { file: 'icon-192.png', size: 192, radius: 22, glyphScale: 1 },
  { file: 'icon-512.png', size: 512, radius: 22, glyphScale: 1 },
  { file: 'icon-512-maskable.png', size: 512, radius: 0, glyphScale: 0.62 },
  { file: 'apple-touch-icon.png', size: 180, radius: 0, glyphScale: 0.92 },
]

function markup({ radius, glyphScale }) {
  const rect = radius
    ? `<rect width="100" height="100" rx="${radius}" fill="url(#g)"/>`
    : `<rect width="100" height="100" fill="url(#g)"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#7c3aed"/>
      <stop offset="1" stop-color="#06b6d4"/>
    </linearGradient>
  </defs>
  ${rect}
  <g transform="translate(50 50) scale(${glyphScale}) translate(-50 -50)">
    <text x="50" y="67" font-family="Arial Black, Arial, sans-serif" font-weight="900"
      font-size="54" fill="#ffffff" text-anchor="middle">A</text>
  </g>
</svg>`
}

await mkdir(OUT_DIR, { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage()

for (const target of targets) {
  await page.setViewportSize({ width: target.size, height: target.size })
  await page.setContent(
    `<html><body style="margin:0;padding:0;background:transparent">${markup(target)}</body></html>`,
  )
  await page.screenshot({
    path: `${OUT_DIR}/${target.file}`,
    omitBackground: target.radius > 0,
    clip: { x: 0, y: 0, width: target.size, height: target.size },
  })
  console.log(`wrote ${OUT_DIR}/${target.file} (${target.size}x${target.size})`)
}

await browser.close()
