/* eslint-disable */
// Captures README screenshots from the real, built app.
//
//   npm run build
//   npx electron scripts/capture-screenshots.cjs <samplesDir> <outDir> [scenario]
//
// Runs with a throwaway profile (your settings are untouched), answers the
// app's file dialogs with files from <samplesDir>, drives the UI by clicking
// visible labels, and writes PNGs to <outDir>.
const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
const { app, dialog, BrowserWindow } = require('electron')

const [samplesDir, outDir, scenario = 'all'] = process.argv.slice(-3).length === 3
  ? process.argv.slice(-3)
  : [...process.argv.slice(-2), 'all']
const sample = (name) => path.join(path.resolve(samplesDir), name)
fs.mkdirSync(outDir, { recursive: true })
const outputFolder = path.join(path.resolve(outDir), 'processed')
fs.mkdirSync(outputFolder, { recursive: true })

app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'imger-capture-')))
app.commandLine.appendSwitch('force-device-scale-factor', '1.5')

let nextFiles = []
dialog.showOpenDialog = async (_win, options = {}) => {
  const props = (options && options.properties) || []
  if (props.includes('openDirectory')) return { canceled: false, filePaths: [outputFolder] }
  return { canceled: false, filePaths: nextFiles }
}
dialog.showMessageBox = async () => ({ response: 0, checkboxChecked: false })

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const DISPLAY_FOLDER = 'C:\\Users\\you\\Pictures\\IMGer'

function driver(win) {
  const js = (code) => win.webContents.executeJavaScript(code, true)
  return {
    js,
    sleep,
    async click(label, { within = 'body', nth = 0, prefix = false } = {}) {
      const ok = await js(`(() => {
        const want = ${JSON.stringify(label)};
        const root = document.querySelector(${JSON.stringify(within)}) || document.body;
        const all = [...root.querySelectorAll('button, [role=button], a, label, [role=tab], [role=radio]')];
        const hits = all.filter((el) => {
          const text = (el.innerText || '').trim().replace(/\\s+/g, ' ');
          return text === want || (${prefix} && text.startsWith(want + ' ')) || el.getAttribute('aria-label') === want || el.getAttribute('title') === want;
        });
        const el = hits[${nth}];
        if (!el) return false;
        el.scrollIntoView({ block: 'center' });
        el.click();
        return true;
      })()`)
      if (!ok) throw new Error(`No clickable element labelled "${label}"`)
      await sleep(500)
    },
    async addFiles(names, label = 'Browse files') {
      nextFiles = names.map(sample)
      await this.click(label)
      await sleep(2500)
    },
    // Sets a React-controlled input the way a user edit would.
    async setInput(selector, value, nth = 0, { submit = true } = {}) {
      const ok = await js(`(() => {
        const el = document.querySelectorAll(${JSON.stringify(selector)})[${nth}];
        if (!el) return false;
        const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
        setter.call(el, ${JSON.stringify(String(value))});
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        if (${submit}) el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        el.blur();
        return true;
      })()`)
      if (!ok) throw new Error(`No input matching ${selector}`)
      await sleep(800)
    },
    async waitFor(text, timeout = 120000) {
      const start = Date.now()
      while (Date.now() - start < timeout) {
        if (await js(`document.body.innerText.includes(${JSON.stringify(text)})`)) return
        await sleep(500)
      }
      throw new Error(`Timed out waiting for "${text}"`)
    },
    async shot(name) {
      await sleep(700)
      // Show a neutral output path instead of the capture machine's temp folder.
      // A MutationObserver keeps it replaced when React re-renders the status bar.
      await js(`(() => {
        const from = ${JSON.stringify(outputFolder)};
        const to = ${JSON.stringify(DISPLAY_FOLDER)};
        const scrub = () => {
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (node.nodeValue.includes(from)) node.nodeValue = node.nodeValue.split(from).join(to);
          }
        };
        if (!window.__captureScrub) {
          window.__captureScrub = new MutationObserver(scrub);
          window.__captureScrub.observe(document.body, { subtree: true, childList: true, characterData: true });
        }
        scrub();
      })()`)
      await sleep(200)
      const image = await win.webContents.capturePage()
      fs.writeFileSync(path.join(outDir, `${name}.png`), image.toPNG())
      console.log(`captured ${name}.png ${image.getSize().width}x${image.getSize().height}`)
    },
    async texts() {
      return js(`[...document.querySelectorAll('button, [role=button], label, h1, h2, h3')].map((el) => (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ')).filter(Boolean)`)
    },
  }
}

const scenarios = require('./capture-scenarios.cjs')

app.on('browser-window-created', (_event, win) => {
  win.webContents.once('did-finish-load', async () => {
    try {
      win.setSize(1280, 820)
      win.center()
      await sleep(4500) // splash screen
      const d = driver(win)
      const run = scenario === 'all' ? Object.keys(scenarios).filter((name) => !['compareEdges', 'cutoutTrial'].includes(name)) : scenario.split(',')
      for (const name of run) {
        console.log(`-- ${name}`)
        await scenarios[name](d)
      }
    } catch (error) {
      console.error(error)
      process.exitCode = 1
    } finally {
      app.exit(process.exitCode || 0)
    }
  })
})

require(path.join(__dirname, '..', 'out', 'main', 'index.js'))
