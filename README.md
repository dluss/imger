<div align="center">
  <img src="resources/icon-source.png" width="96" alt="IMGer icon" />
  <h1>IMGer</h1>
  <p><strong>Your images, engineered.</strong></p>
  <p>A local desktop studio for image processing, frame extraction, metadata, renaming, and authorized media downloads.</p>
</div>

<p align="center">
  <a href="https://github.com/dluss/imger/releases/latest"><strong>Download the latest release</strong></a>
  &nbsp;|&nbsp;
  <a href="#development">Development</a>
  &nbsp;|&nbsp;
  <a href="#privacy-and-security">Privacy and security</a>
</p>

![IMGer Midnight hero](src/renderer/public/hero-media-sculpture.webp)

## Why IMGer exists

Everyday media work often falls into an awkward gap. A task is too small for a heavyweight editor, but too private or repetitive for a random upload website. IMGer brings those jobs into one calm desktop workflow with explicit output folders and local processing wherever the job allows it.

## What IMGer does

- Compress, resize, convert, and batch-process images.
- Remove image backgrounds locally with precision hair, fur, soft-edge, and natural-shadow handling.
- Read HEIC and HEIF images and convert them to JPG, PNG, WebP, AVIF, GIF, or TIFF.
- Extract frames from video with a visual timeline, live preview, and exact timecode entry.
- Edit image metadata and create collision-safe batch names.
- Download individual videos from supported public sites using the maintained `yt-dlp` runtime.
- Opt in to Chrome, Edge, or Firefox cookies for media you are authorized to access.
- Remember themes, tool settings, and the output-folder behavior you choose.

Image and frame processing runs locally. Download support is intended only for media you own or have permission to save.

Background removal runs locally with the MIT-licensed BiRefNet Lite Matting model and ONNX Runtime. See `THIRD_PARTY_NOTICES.md` for attribution and shipped dependency licences.

The model weights (~224 MB) are too large for git, so they are published as a
release asset and downloaded on install. Installed users need no extra setup --
release builds bundle the model. From source, `npm ci` fetches it automatically;
`npm run fetch:model` retries if that download failed.

- ONNX export: https://github.com/dluss/imger/releases/tag/model-v1
- Upstream weights: https://huggingface.co/ZhengPeng7/BiRefNet_lite-matting
- Pinned upstream revision: `99c33412e3f58e1f33187abdc8c435c645243690`
- Expected SHA-256: `234f71260aacf1dd17922a0fcafbfd64c742e627150845bf90bb561e5cf2ec9b`

The download is checksum-verified, and the app verifies it again on load and
refuses to run a mismatched file. Set `IMGER_SKIP_MODEL_DOWNLOAD=1` to skip the
fetch; every feature except background removal works without the model.

## Themes

IMGer includes Midnight, Mineral Light, Graphite, Pearl Sage, Atelier Hikari, Atelier Yoru, and Aura. A theme changes the complete interface and its hero artwork, including controls, icons, elevation, and contrast.

| Atelier Hikari | Atelier Yoru |
| --- | --- |
| ![Atelier Hikari anime artwork](src/renderer/public/themes/atelier-light.webp) | ![Atelier Yoru anime artwork](src/renderer/public/themes/atelier-dark.webp) |

![Aura iridescent glass artwork](src/renderer/public/themes/aura.webp)

## Downloads

Download the latest version for your machine:

<!-- downloads:start -->
| Platform | Download | Hardware |
| --- | --- | --- |
| Windows installer | [IMGer-Setup-1.2.0.exe](https://github.com/dluss/imger/releases/download/v1.2.0/IMGer-Setup-1.2.0.exe) | Windows 10 and 11, x64 |
| Windows portable | [IMGer.1.2.0.exe](https://github.com/dluss/imger/releases/download/v1.2.0/IMGer.1.2.0.exe) | Windows 10 and 11, x64, no install |
| macOS Apple silicon | [IMGer-1.2.0-arm64.dmg](https://github.com/dluss/imger/releases/download/v1.2.0/IMGer-1.2.0-arm64.dmg) | M1, M2, M3, M4, and newer Apple chips |
| macOS Intel | [IMGer-1.2.0-x64.dmg](https://github.com/dluss/imger/releases/download/v1.2.0/IMGer-1.2.0-x64.dmg) | Intel Macs |
<!-- downloads:end -->

Release notes and older versions are on [GitHub Releases](https://github.com/dluss/imger/releases).

### Verifying a download

Release files are built by GitHub Actions from the tagged commit in this repository and are never uploaded by hand. You can check that yourself:

- **Checksum.** Each release includes `SHA256SUMS.txt`. Compare it with your file's hash: `certutil -hashfile <file> SHA256` on Windows, `shasum -a 256 <file>` on macOS.
- **Build provenance.** With the [GitHub CLI](https://cli.github.com/), `gh attestation verify <file> --repo dluss/imger` confirms the file was produced by this repository's release workflow. Available from v1.2.1.
- **Malware scan.** Upload any file to [VirusTotal](https://www.virustotal.com/) to scan it with more than 70 antivirus engines.

The builds are not code-signed yet, so the first launch needs one confirmation. On Windows, SmartScreen shows "Windows protected your PC": choose **More info**, then **Run anyway**. On macOS, see below.

### Opening an unsigned Mac build

The release workflow signs and notarizes Mac builds when Apple credentials are configured. It otherwise produces an explicit unsigned fallback with Hardened Runtime disabled so the app remains launchable.

For an unsigned build, move IMGer to Applications and try to open it once. Then open **System Settings > Privacy & Security**, scroll to Security, and choose **Open Anyway**. Only approve builds downloaded from this repository. Do not disable Gatekeeper globally. See [macOS distribution](docs/MACOS_SIGNING.md) for release details.

## Development

Requirements:

- Node.js 22.12 or newer
- npm

```bash
npm ci
npm run dev
```

`npm ci` downloads the BiRefNet model (~224 MB) once; later installs reuse it.

Quality checks:

```bash
npm run check
npm audit --audit-level=high
```

Local packages:

```bash
npm run dist:win
npm run dist:mac:arm64
npm run dist:mac:x64
```

Unsigned local Mac packages are also available when Developer ID credentials are not installed:

```bash
npm run dist:mac:arm64:unsigned
npm run dist:mac:x64:unsigned
```

The macOS commands must run on macOS. Signed CI configuration is documented in [macOS distribution](docs/MACOS_SIGNING.md).

## Releasing and versioning

`package.json` is the version source for the application and artifact filenames. The Git tag must match it exactly. `npm version` also rewrites the download links above to the new version, and CI refuses a release whose README links don't match.

```bash
npm version 1.2.0 --no-git-tag-version
npm run check
git add .
git commit -m "release: prepare v1.2.0"
git tag v1.2.0
git push origin main v1.2.0
```

CI validates the tag, tests every target, smoke-tests the packaged media runtime, and creates a draft GitHub Release. A mismatched tag fails before packaging.

## Privacy and security

- Stable preferences are stored locally in Electron renderer storage.
- Active file queues, download history, URLs, custom filenames, and file contents are not restored between launches.
- Browser-cookie support is explicit opt-in. IMGer stores only the selected browser name and never copies or logs cookie contents.
- Output is written only to a destination selected by the user.
- Vulnerabilities should be reported privately using the process in [SECURITY.md](SECURITY.md).

## Project structure

```text
src/main       Electron lifecycle, IPC, media tools, processors
src/preload    Context-isolated renderer bridge
src/renderer   React interface and persistent preferences
src/shared     Typed main, preload, and renderer contract
scripts        Release and packaged-runtime checks
```

Bug reports and focused feature requests are welcome in [GitHub Issues](https://github.com/dluss/imger/issues). See [SUPPORT.md](SUPPORT.md) for ways to support the public project.

## Licence

IMGer is proprietary software. Copyright © 2026 Daniil ([@dluss](https://github.com/dluss)). All rights reserved.
Use is governed by [LICENSE](LICENSE); redistribution, modification, and resale
of IMGer itself are not permitted.

Bundled third-party components keep their own licences, which take precedence
over IMGer's terms for those components. In particular the bundled FFmpeg
executable is GPL-3.0-or-later and is invoked as a separate process; a written
offer for its corresponding source is included. See
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for the full list.
