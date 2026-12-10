/* eslint-disable */
// README screens captured by capture-screenshots.cjs, in order.
// Sample media: the app's own theme artwork, converted by the caller.
const THEMES = {
  midnight: 'Midnight High-contrast monochrome',
  hikari: 'Atelier Hikari Minimal glass pavilion',
  yoru: 'Atelier Yoru Minimal nocturnal pavilion',
  aura: 'Aura Dichroic glass ribbon',
  mineral: 'Mineral Light Clean silver and warm white',
}

async function useTheme(d, theme) {
  await d.click('Settings')
  await d.click(THEMES[theme])
  await d.sleep(800)
}

module.exports = {
  async home(d) {
    await d.click('Home')
    await d.shot('home')
  },

  async removeBackground(d) {
    await d.click('Remove BG')
    await d.addFiles(['portrait-hair.png', 'dog-fur.png', 'perfume-glass.png'])
    await d.click('Fine detail Hair, fur, translucent edges')
    await d.click('Pick output folder')
    await d.click('Remove BG', { prefix: true, nth: 1 })
    await d.waitFor('3 done', 240000)
    await d.shot('remove-background')
    await d.click('Clear all')
  },

  // A download in progress, shot every 1.5 s as download-1..5; copy the best
  // mid-download frame to download.png before composing. Uses Big Buck Bunny (Blender Foundation, CC BY 3.0),
  // so the capture shows a film that anyone may download and share.
  async download(d) {
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    await d.click('Download')
    await d.click('Click to choose output folder').catch(() => d.click('Change output folder'))
    await d.setInput('input[placeholder="Paste URL here..."]', 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', 0, { submit: false })
    await pause(30000) // first run fetches the downloader and the video details
    await d.click('Download video', { prefix: true })
    for (const [index, wait] of [1500, 1500, 1500, 1500, 1500].entries()) {
      await pause(wait)
      await d.shot(`download-${index + 1}`)
    }
    await d.click('Cancel').catch(() => {})
  },

  async compress(d) {
    await d.click('Compress')
    await d.addFiles(['pavilion-morning.jpg', 'aura-glass-sculpture.jpg', 'film-sculpture.png', 'pavilion-night.jpg', 'mineral-light.jpg', 'soft-dark.jpg'])
    await d.setInput('input[type=range]', 75)
    await d.click('Process', { prefix: true })
    await d.waitFor('6 done', 120000)
    await d.shot('compress')
    await d.click('Clear all')
  },

  async extractFrame(d) {
    await d.click('Extract Frame')
    await d.addFiles(['glass-sculpture-orbit.mp4'])
    await d.js(`(() => {
      const input = [...document.querySelectorAll('input')].find((el) => /^\\d\\d:\\d\\d:/.test(el.value));
      input?.setAttribute('data-capture', 'timecode');
    })()`)
    await d.setInput('input[data-capture=timecode]', '00:00:05.000')
    await d.sleep(2500)
    await d.shot('extract-frame')
    await d.click('Clear all')
  },

  async themes(d) {
    for (const theme of ['hikari', 'aura', 'yoru', 'mineral']) {
      await useTheme(d, theme)
      await d.click('Home')
      await d.sleep(1200)
      await d.shot(`theme-${theme}`)
    }
    await useTheme(d, 'midnight')
  },
}

// Edge-style comparison for picking README examples (not part of "all").
module.exports.compareEdges = async function compareEdges(d) {
  for (const [style, label] of [['balanced', 'Balanced Best default for most images'], ['clean', 'Clean cut Products and graphic assets']]) {
    await d.click('Remove BG')
    await d.addFiles(['dog-fur.png', 'perfume-glass.png'])
    await d.click(label)
    await d.click('Pick output folder').catch(() => {}) // already chosen on later passes
    await d.click('Remove BG', { prefix: true, nth: 1 })
    await d.waitFor('2 done', 240000)
    await d.click('Clear all')
    const fs = require('node:fs'), path = require('node:path')
    const dir = path.join(process.argv[process.argv.length - 2], 'processed')
    for (const name of ['dog-fur', 'perfume-glass']) {
      const files = fs.readdirSync(dir).filter((f) => f.startsWith(name + '-cutout') && !f.includes('.'+style)).sort((a, b) => fs.statSync(path.join(dir, b)).mtimeMs - fs.statSync(path.join(dir, a)).mtimeMs)
      fs.renameSync(path.join(dir, files[0]), path.join(dir, `${name}.${style}.png`))
    }
  }
}

// Ad-hoc cutout trial: CUT_FILES=a.png,b.png CUT_STYLE="<edge style label>" (not part of "all").
module.exports.cutoutTrial = async function cutoutTrial(d) {
  const files = process.env.CUT_FILES.split(',')
  await d.click('Remove BG')
  await d.addFiles(files)
  await d.click(process.env.CUT_STYLE)
  await d.click('Pick output folder').catch(() => {})
  await d.click('Remove BG', { prefix: true, nth: 1 })
  await d.waitFor(`${files.length} done`, 240000)
  await d.click('Clear all')
}
