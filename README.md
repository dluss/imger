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
- Read HEIC and HEIF images and convert them to JPG, PNG, WebP, AVIF, GIF, or TIFF.
- Extract frames from video with a visual timeline, live preview, and exact timecode entry.
- Edit image metadata and create collision-safe batch names.
- Download individual videos from supported public sites using the maintained `yt-dlp` runtime.
- Opt in to Chrome, Edge, or Firefox cookies for media you are authorized to access.
- Remember themes, tool settings, and the output-folder behavior you choose.

Image and frame processing runs locally. Download support is intended only for media you own or have permission to save.

## Themes

IMGer includes Midnight, Mineral Light, Graphite, Pearl Sage, Atelier, and Crimson. A theme changes the complete interface and its hero artwork, including controls, icons, elevation, and contrast.

| Mineral Light | Atelier | Crimson |
| --- | --- | --- |
| ![Mineral Light artwork](src/renderer/public/themes/light.webp) | ![Atelier anime artwork](src/renderer/public/themes/anime.webp) | ![Crimson artwork](src/renderer/public/themes/crimson.webp) |

## Downloads

Download the installer for your machine from [GitHub Releases](https://github.com/dluss/imger/releases/latest).

| Platform | File | Hardware |
| --- | --- | --- |
| Windows | `IMGer-Setup-<version>.exe` | Windows x64 |
| Windows portable | `IMGer <version>.exe` | Windows x64 |
| macOS Apple silicon | `IMGer-<version>-arm64.dmg` | M1, M2, M3, M4, and newer Apple chips |
| macOS Intel | `IMGer-<version>-x64.dmg` | Intel Macs |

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

`package.json` is the version source for the application and artifact filenames. The Git tag must match it exactly.

```bash
npm version 1.1.9 --no-git-tag-version
npm run check
git add .
git commit -m "release: prepare v1.1.9"
git tag v1.1.9
git push origin main v1.1.9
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
