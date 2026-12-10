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
    await d.addFiles(['soft-dark.jpg', 'aura-glass-sculpture.jpg', 'film-sculpture.png'])
    await d.click('Pick output folder')
    await d.click('Remove BG', { prefix: true, nth: 1 })
    await d.waitFor('3 done', 240000)
    await d.shot('remove-background')
    await d.click('Clear all')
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
