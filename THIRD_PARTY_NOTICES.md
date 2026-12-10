# Third-party notices

IMGer includes and uses open-source software. The notices below cover the
components that are particularly relevant to distributed application builds;
the complete JavaScript dependency graph is recorded in `package-lock.json`.

## BiRefNet Lite Matting

- Project: https://github.com/ZhengPeng7/BiRefNet
- Model: https://huggingface.co/ZhengPeng7/BiRefNet_lite-matting
- Pinned model revision: `99c33412e3f58e1f33187abdc8c435c645243690`
- Packaged ONNX SHA-256: `234f71260aacf1dd17922a0fcafbfd64c742e627150845bf90bb561e5cf2ec9b`
- License: MIT
- Copyright (c) 2024 ZhengPeng

The ONNX artifact is an export of the official model weights. The MIT license
permits use, modification, distribution, sublicensing, and sale provided that
the copyright and permission notice are retained. The complete BiRefNet MIT
license is available at https://github.com/ZhengPeng7/BiRefNet/blob/main/LICENSE.

## ONNX Runtime

- Project: https://github.com/microsoft/onnxruntime
- License: MIT
- Copyright (c) Microsoft Corporation

## Sharp

- Project: https://github.com/lovell/sharp
- License: Apache-2.0
- Copyright (c) 2013-present Lovell Fuller and contributors

IMGer uses Sharp unmodified. As required by Apache-2.0 section 4, the full
Apache-2.0 license text is distributed with the packaged application (the
Sharp package's own `LICENSE` file is retained inside the unpacked
`node_modules/sharp` resources). Sharp does not ship a NOTICE file, so there
is no additional attribution text to reproduce.

Sharp's prebuilt binaries bundle libvips and its transitive native libraries,
which carry their own licenses (the prebuilt `@img/sharp-libvips-*` and
`@img/sharp-win32-*` packages are distributed under LGPL-3.0-or-later, and
separate terms for aom, cairo, exif, expat, fontconfig, freetype, fribidi,
glib, harfbuzz, heif, highway, imagequant, lcms, mozjpeg, pango, pixman, png,
rsvg, tiff, webp, xml2 and zlib-ng). Those libraries are redistributed
unmodified, their license texts are shipped inside the corresponding
`@img/sharp-*` packages in the application resources, and the authoritative
listing is documented at https://sharp.pixelplumbing.com/install/#licensing.

libvips is used as a shared library through Sharp's prebuilt bindings and is
not statically linked into IMGer's own code.

## Electron

- Project: https://github.com/electron/electron
- License: MIT
- Copyright (c) Electron contributors and Chromium contributors

Electron distributions also contain Chromium and related third-party notices.
Those notices remain included in packaged Electron resources.

## FFmpeg

- License: GPL-3.0-or-later
- Project: https://ffmpeg.org/ (see https://ffmpeg.org/legal.html)

IMGer invokes FFmpeg as a separate executable and does not link it into its own
process; the two communicate only over a process boundary. IMGer's own license
therefore does not apply to the FFmpeg binary, and nothing in it restricts any
right you have under the GPL with respect to that binary. The unmodified FFmpeg
binary is redistributed as supplied by `ffmpeg-static`, and its GPL license text
is shipped beside it in the packaged application.

### Written offer for FFmpeg source code

The FFmpeg binary distributed with IMGer is unmodified. Its complete
corresponding source code, together with the scripts used to control
compilation and installation, is available from:

- https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.1.1
- and the platform builders linked from that release.

If those URLs become unavailable, you may request the corresponding source by
opening an issue on the IMGer repository, and it will be provided for at least
three years from the date of distribution, in accordance with GPL-3.0 section 6.

## yt-dlp

- Project: https://github.com/yt-dlp/yt-dlp
- License: Unlicense (public domain)

IMGer does not bundle yt-dlp. When the download tool needs it, IMGer
fetches the official, unmodified yt-dlp release binary from the project's
GitHub releases and runs it as a separate process.

## libheif-js

- Project: https://github.com/catdad-experiments/libheif-js
- License: LGPL-3.0

IMGer uses `libheif-js` through `heic-decode` for optional HEIC decoding. Its
license and source remain included with the distributed package. IMGer does not
modify libheif-js.
