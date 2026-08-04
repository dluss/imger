<div align="center">
  <img src="resources/icon-source.png" width="96" alt="IMGer icon" />
  <h1>IMGer</h1>
  <p><strong>Your images, engineered.</strong></p>
  <p>A private desktop studio for image processing, frame extraction, metadata, renaming, and authorized media downloads.</p>
</div>

<p align="center">
  <a href="https://github.com/dluss/imger/releases/latest"><strong>Download the latest release</strong></a>
  ·
  <a href="#development">Development</a>
  ·
  <a href="#privacy">Privacy</a>
</p>

![IMGer Midnight hero](src/renderer/public/hero-media-sculpture.webp)

## What IMGer does

- Compress, resize, convert, and batch-process images.
- Read HEIC/HEIF images and convert them to JPG, PNG, WebP, AVIF, GIF, or TIFF.
- Extract frames from video with a visual timeline and exact timecode entry.
- Edit image metadata and create collision-safe batch names.
- Download individual videos from supported public sites using the maintained `yt-dlp` runtime.
- Opt in to Chrome, Edge, or Firefox cookies for media you are authorized to access.
- Keep five complete themes, output-folder preferences, and tool settings between launches.

Image and frame processing runs locally. Download support is intended only for media you own or have permission to save.

## Themes

IMGer includes Midnight, Mineral Light, Graphite, Pearl Sage, and Atelier. A theme changes the complete interface rather than only recoloring the hero.

| Mineral Light | Atelier |
| --- | --- |
| ![Mineral Light artwork](src/renderer/public/themes/light.webp) | ![Atelier anime artwork](src/renderer/public/themes/anime.webp) |

## Downloads

Download the installer for your machine from [GitHub Releases](https://github.com/dluss/imger/releases/latest).

| Platform | File | Hardware |
| --- | --- | --- |
| Windows | `IMGer-Setup-<version>.exe` | Windows x64 |
| Windows portable | `IMGer <version>.exe` | Windows x64 |
| macOS Apple silicon | `IMGer-<version>-arm64.dmg` | M1, M2, M3, M4, and later Apple chips |
| macOS Intel | `IMGer-<version>-x64.dmg` | Intel Macs |

Tagged macOS releases are required to be Developer ID signed and notarized. The release workflow stops instead of publishing an unsigned DMG when Apple credentials are unavailable. Older unsigned builds can produce a macOS “damaged” or unidentified-developer warning; use a current notarized release rather than disabling Gatekeeper.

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

The macOS commands must run on macOS and require signing credentials. GitHub Actions requires the secrets documented in [macOS signing and notarization](docs/MACOS_SIGNING.md); unsigned distributable DMGs are intentionally no longer produced.

## Releasing and versioning

`package.json` is the version source for the application and artifact filenames. The Git tag must match it exactly.

```bash
npm version 1.1.8 --no-git-tag-version
npm run check
git add .
git commit -m "release: prepare v1.1.8"
git tag v1.1.8
git push origin main v1.1.8
```

CI runs `check:release-version`, tests every target, smoke-tests the packaged media runtime, and creates a draft GitHub Release. A mismatched tag fails before packaging, preventing releases such as `v1.1.6` from containing `1.1.2` artifacts.

## Privacy

- Stable preferences are stored locally in Electron renderer storage.
- Active file queues, download history, URLs, and custom filenames are not restored between launches.
- Browser-cookie support is explicit opt-in. IMGer stores only the selected browser name and never copies or logs cookie contents.
- Output is written only to a destination selected by the user.

## Project structure

```text
src/main       Electron lifecycle, IPC, media tools, processors
src/preload    context-isolated renderer bridge
src/renderer   React interface and persistent preferences
src/shared     typed main/preload/renderer contract
scripts        release and packaged-runtime checks
```

Bug reports and focused feature requests are welcome in [GitHub Issues](https://github.com/dluss/imger/issues).
