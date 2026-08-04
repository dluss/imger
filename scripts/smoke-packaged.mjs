import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

function findFiles(directory, name, results = []) {
  if (!fs.existsSync(directory)) return results
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name)
    if (entry.isDirectory()) findFiles(fullPath, name, results)
    else if (entry.name === name) results.push(fullPath)
  }
  return results
}

const root = process.cwd()
const asarPath = findFiles(path.join(root, 'dist'), 'app.asar')[0]
if (!asarPath) throw new Error('No packaged app.asar found. Build an unpacked application first.')

const resourcesDir = path.dirname(asarPath)
const executable = process.platform === 'darwin'
  ? path.join(path.dirname(resourcesDir), 'MacOS', 'IMGer')
  : path.join(path.dirname(resourcesDir), 'IMGer.exe')
if (!fs.existsSync(executable)) throw new Error(`Packaged executable not found: ${executable}`)

const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'imger-packaged-smoke-'))
const clipPath = path.join(temporaryDirectory, 'clip.mp4')
const framePath = path.join(temporaryDirectory, 'frame.jpg')
const heicSamplePath = process.env.IMGER_HEIC_SMOKE ?? ''
const script = `
  const fs = require('fs');
  const cp = require('child_process');
  const { Worker } = require('worker_threads');
  const heicDecoderPath = ${JSON.stringify(path.join(asarPath, 'node_modules', 'heic-decode'))};
  const decodeHeic = require(heicDecoderPath);
  let ffmpeg = require(${JSON.stringify(path.join(asarPath, 'node_modules', 'ffmpeg-static'))});
  ffmpeg = ffmpeg.replace(/([\\\\/])app\\.asar([\\\\/])/i, '$1app.asar.unpacked$2');
  if (!fs.existsSync(ffmpeg)) throw new Error('Physical FFmpeg missing: ' + ffmpeg);
  const clip = ${JSON.stringify(clipPath)};
  const frame = ${JSON.stringify(framePath)};
  let result = cp.spawnSync(ffmpeg, ['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=blue:s=64x64:d=0.25','-c:v','libx264','-pix_fmt','yuv420p','-y',clip]);
  if (result.status !== 0) throw new Error(String(result.stderr));
  const probe = cp.spawnSync(ffmpeg, ['-hide_banner','-i',clip]);
  const durationMatch = String(probe.stderr).match(/Duration:\\s*(\\d+):(\\d{2}):(\\d{2}(?:\\.\\d+)?)/i);
  if (!durationMatch) throw new Error('FFmpeg could not inspect the packaged test clip duration.');
  const duration = Number(durationMatch[1]) * 3600 + Number(durationMatch[2]) * 60 + Number(durationMatch[3]);
  if (!(duration > 0)) throw new Error('Packaged duration probe returned an invalid value: ' + duration);
  result = cp.spawnSync(ffmpeg, ['-hide_banner','-loglevel','error','-i',clip,'-frames:v','1','-y',frame]);
  if (result.status !== 0 || !fs.existsSync(frame)) throw new Error(String(result.stderr));
  const heicSample = ${JSON.stringify(heicSamplePath)};
  const verifyHeic = heicSample ? new Promise((resolve, reject) => {
    const worker = new Worker(
      "const { parentPort, workerData } = require('worker_threads'); const decode = require(workerData.decoderPath); parentPort.once('message', async input => { try { const image = await decode({ buffer: Buffer.from(input) }); parentPort.postMessage({ width: image.width, height: image.height }); } catch (error) { parentPort.postMessage({ error: String(error) }); } });",
      { eval: true, workerData: { decoderPath: heicDecoderPath } }
    );
    worker.once('message', value => {
      worker.terminate();
      if (value.error) reject(new Error(value.error));
      else resolve(value.width + 'x' + value.height);
    });
    worker.once('error', reject);
    worker.postMessage(fs.readFileSync(heicSample));
  }) : Promise.resolve('ready');
  verifyHeic.then(heic => {
    console.log('node=' + process.versions.node + ' ffmpeg=' + ffmpeg + ' duration=' + duration + ' frame=' + fs.statSync(frame).size + ' heic=' + heic);
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
`

try {
  const result = spawnSync(executable, ['-e', script], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    encoding: 'utf8',
    timeout: 30_000,
  })
  if (result.status !== 0) throw new Error(result.stderr || result.stdout || `Smoke process exited ${result.status}`)
  process.stdout.write(result.stdout)
} finally {
  fs.rmSync(temporaryDirectory, { recursive: true, force: true })
}
