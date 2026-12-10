import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

// Runs the packaged app's bundled runtime (Electron as Node) through every
// native component the app depends on. Each stage runs in its own process so
// a hard crash (a signal, not an exception) names the component that caused
// it, and every stage runs even after an earlier one fails.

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
const paths = {
  clip: path.join(temporaryDirectory, 'clip.mp4'),
  frame: path.join(temporaryDirectory, 'frame.jpg'),
  ffmpeg: path.join(resourcesDir, 'ffmpeg', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'),
  sharp: path.join(asarPath, 'node_modules', 'sharp'),
  ort: path.join(asarPath, 'node_modules', 'onnxruntime-node'),
  heicDecoder: path.join(asarPath, 'node_modules', 'heic-decode'),
  model: path.join(resourcesDir, 'models', 'birefnet-lite-matting.onnx'),
  heicSample: process.env.IMGER_HEIC_SMOKE ?? '',
}

// Shared by every stage. step() writes straight to fd 2 so progress survives a
// native crash that would lose buffered stdio.
const prelude = `
  const fs = require('fs');
  const P = ${JSON.stringify(paths)};
  const step = (message) => fs.writeSync(2, '  - ' + message + '\\n');
  const SIZE = 1024, PLANE = SIZE * SIZE;
  function syntheticInput() {
    const input = new Float32Array(PLANE * 3);
    for (let i = 0; i < input.length; i++) input[i] = ((i * 2654435761) % 1000) / 500 - 1;
    return input;
  }
  async function runModel(ort, options) {
    step('creating inference session');
    const session = await ort.InferenceSession.create(P.model, options);
    step('running inference');
    const output = await session.run({ input_image: new ort.Tensor('float32', syntheticInput(), [1, 3, SIZE, SIZE]) });
    const matte = output.output_image || Object.values(output)[0];
    if (!matte || matte.data.length !== PLANE) throw new Error('model returned an invalid matte');
    step('inference ok');
    return matte.data.length;
  }
  function finish(promise) {
    Promise.resolve(promise).then(
      (value) => { if (value !== undefined) console.log(String(value)); },
      (error) => { console.error(error && error.stack || String(error)); process.exitCode = 1; }
    );
  }
`

// The app's real configuration: inference runs in a worker thread with full
// graph optimisation (see background.processor.ts).
const appSessionOptions = "{ executionProviders: ['cpu'], graphOptimizationLevel: 'all' }"

const stages = [
  ['ffmpeg', `
    const cp = require('child_process');
    if (!fs.existsSync(P.ffmpeg)) throw new Error('Physical FFmpeg missing: ' + P.ffmpeg);
    step('encoding a test clip');
    let result = cp.spawnSync(P.ffmpeg, ['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=blue:s=64x64:d=0.25','-c:v','libx264','-pix_fmt','yuv420p','-y',P.clip]);
    if (result.status !== 0) throw new Error(String(result.stderr));
    const probe = cp.spawnSync(P.ffmpeg, ['-hide_banner','-i',P.clip]);
    const match = String(probe.stderr).match(/Duration:\\s*(\\d+):(\\d{2}):(\\d{2}(?:\\.\\d+)?)/i);
    if (!match) throw new Error('FFmpeg could not inspect the test clip duration.');
    const duration = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
    if (!(duration > 0)) throw new Error('invalid duration ' + duration);
    step('extracting a frame');
    result = cp.spawnSync(P.ffmpeg, ['-hide_banner','-loglevel','error','-i',P.clip,'-frames:v','1','-y',P.frame]);
    if (result.status !== 0 || !fs.existsSync(P.frame)) throw new Error(String(result.stderr));
    console.log('duration=' + duration + ' frame=' + fs.statSync(P.frame).size);
  `],
  ['sharp', `
    step('loading sharp');
    const sharp = require(P.sharp);
    step('resizing the frame');
    finish(sharp(P.frame).resize(SIZE, SIZE, { fit: 'fill' }).removeAlpha().raw().toBuffer().then((data) => 'bytes=' + data.length));
  `],
  ['heic', `
    step('loading heic-decode');
    const decoderPath = P.heicDecoder;
    require(decoderPath);
    if (!P.heicSample) { console.log('ready'); } else {
      const { Worker } = require('worker_threads');
      finish(new Promise((resolve, reject) => {
        const worker = new Worker(
          "const { parentPort, workerData } = require('worker_threads'); const decode = require(workerData.decoderPath); parentPort.once('message', async input => { try { const image = await decode({ buffer: Buffer.from(input) }); parentPort.postMessage({ width: image.width, height: image.height }); } catch (error) { parentPort.postMessage({ error: String(error) }); } });",
          { eval: true, workerData: { decoderPath } }
        );
        worker.once('message', (value) => { worker.terminate(); value.error ? reject(new Error(value.error)) : resolve(value.width + 'x' + value.height); });
        worker.once('error', reject);
        worker.postMessage(fs.readFileSync(P.heicSample));
      }));
    }
  `],
  ['onnxruntime load', `
    step('loading onnxruntime-node');
    const ort = require(P.ort);
    console.log('backends ok, Tensor=' + typeof ort.Tensor);
  `],
  ['model, main thread, basic options', `
    if (!fs.existsSync(P.model)) throw new Error('Packaged BiRefNet model is missing.');
    finish(runModel(require(P.ort), { executionProviders: ['cpu'] }));
  `],
  ['model, main thread, app options', `
    finish(runModel(require(P.ort), ${appSessionOptions}));
  `],
  ['model, worker thread, app options (as the app runs it)', `
    const { Worker } = require('worker_threads');
    step('starting worker');
    finish(new Promise((resolve, reject) => {
      const worker = new Worker(${JSON.stringify(prelude)} + "const { parentPort } = require('worker_threads'); runModel(require(P.ort), ${appSessionOptions}).then(n => parentPort.postMessage({ n }), e => parentPort.postMessage({ error: String(e && e.stack || e) }));", { eval: true });
      worker.once('message', (value) => { worker.terminate(); value.error ? reject(new Error(value.error)) : resolve('matte=' + value.n); });
      worker.once('error', reject);
    }));
  `],
  ['sharp + model in one process', `
    step('loading sharp');
    const sharp = require(P.sharp);
    finish(sharp(P.frame).resize(64, 64).raw().toBuffer().then(() => runModel(require(P.ort), ${appSessionOptions})));
  `],
]

// Diagnostic variants: reported, never fail the run. They isolate which part
// of onnxruntime's CPU execution a platform-specific crash comes from.
const diagnosticStages = [
  ['variant: single thread', `
    finish(runModel(require(P.ort), { executionProviders: ['cpu'], intraOpNumThreads: 1, interOpNumThreads: 1, executionMode: 'sequential' }));
  `],
  ['variant: no memory arena', `
    finish(runModel(require(P.ort), { executionProviders: ['cpu'], enableCpuMemArena: false, enableMemPattern: false }));
  `],
  ['variant: no graph optimisation', `
    finish(runModel(require(P.ort), { executionProviders: ['cpu'], graphOptimizationLevel: 'disabled' }));
  `],
]

function describe(result) {
  if (result.error) return result.error.message
  if (result.signal) return `killed by ${result.signal}`
  return `exited ${result.status}`
}

const runAsNode = { ...process.env, ELECTRON_RUN_AS_NODE: '1' }
let stageIndex = 0
function writeStage(body) {
  const file = path.join(temporaryDirectory, `stage-${stageIndex++}.js`)
  fs.writeFileSync(file, prelude + body)
  return file
}

// On macOS, rerun the first stage that died from a signal under lldb, which
// prints the crashing thread's stack even when no crash report is written.
function printNativeBacktrace(name, file) {
  const lldb = spawnSync('xcrun', ['--find', 'lldb'], { encoding: 'utf8' })
  if (lldb.status !== 0) return void process.stdout.write('  (lldb not available)\n')
  process.stdout.write(`\n[backtrace of "${name}" under lldb]\n`)
  const result = spawnSync(lldb.stdout.trim(), [
    '--batch',
    '-o', 'process handle SIGPIPE SIGUSR1 SIGUSR2 -n false -p true -s false',
    '-o', 'run',
    '-k', 'thread backtrace -c 60',
    '-k', 'register read pc lr',
    '-k', 'kill',
    '--', executable, file,
  ], { env: runAsNode, encoding: 'utf8', timeout: 300_000 })
  process.stdout.write(`${result.stdout}${result.stderr}`)
}

const results = []
let backtraced = false
try {
  for (const [name, body, diagnostic] of [
    ...stages,
    ...diagnosticStages.map(([name, body]) => [name, body, true]),
  ]) {
    process.stdout.write(`\n[${name}]\n`)
    const file = writeStage(body)
    const result = spawnSync(executable, [file], { env: runAsNode, encoding: 'utf8', timeout: 180_000 })
    if (result.stderr) process.stdout.write(result.stderr)
    const ok = result.status === 0
    if (result.stdout.trim()) process.stdout.write(`  ${result.stdout.trim()}\n`)
    process.stdout.write(ok ? '  PASS\n' : `  FAIL: ${describe(result)}\n`)
    results.push({ name, ok, diagnostic, reason: ok ? '' : describe(result) })
    if (!ok && result.signal && !backtraced && process.platform === 'darwin') {
      backtraced = true
      printNativeBacktrace(name, file)
    }
  }
} finally {
  fs.rmSync(temporaryDirectory, { recursive: true, force: true })
}

process.stdout.write(`\nnode runtime: ${executable} (${process.platform}-${process.arch})\n`)
for (const { name, ok, diagnostic, reason } of results) {
  const label = ok ? 'PASS' : diagnostic ? 'info' : 'FAIL'
  process.stdout.write(`${label}  ${name}${reason ? ` (${reason})` : ''}\n`)
}
const failed = results.filter((result) => !result.ok && !result.diagnostic)
if (failed.length) {
  console.error(`\n${failed.length} packaged smoke stage(s) failed.`)
  process.exit(1)
}
