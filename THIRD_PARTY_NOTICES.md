# Third-Party Notices

This repository incorporates components from the following third-party open-source project.

## BoardUI (Free Components)

- Source: https://github.com/BoardUI/boardui (https://boardui.com)
- License: MIT License
- Scope: Kriri uses only the free MIT-licensed BoardUI components. No BoardUI Pro components or commercial templates are included in this repository.

```text
MIT License

Copyright (c) BoardUI contributors (https://github.com/BoardUI/boardui)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## TinyASR (WebAssembly Runtime & Models)

- Source: https://github.com/dkaraush/tinyasr
- Pinned commit: `c2e03f26442ab2e4b9e14c3919a85eede2f86d84` (`2026-12-29`)
- Model hub: https://huggingface.co/TelegramMessenger/TinyASR
- Pinned model commit: `0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239` (`2026-12-29`)
- License: Apache License, Version 2.0 (full license text included at [frontend/public/tinyasr/LICENSE](frontend/public/tinyasr/LICENSE))
- Scope: Single-threaded WebAssembly binaries (`tinyasr-relaxed.wasm`, `tinyasr.wasm`) and on-demand INT4 model packs (`*.tzf.gz`, `silero_vad.onnx.gz`, `tinypar.tpar.gz`, `tinylid.bin.gz`) for optional local on-device speech transcription.

### TinyASR Upstream Component & Dataset Attributions

- **YODAS v3 (ESPnet):** Models were trained primarily on YODAS v3 (https://huggingface.co/datasets/espnet/yodas3), licensed under **CC BY 3.0** (https://creativecommons.org/licenses/by/3.0/). See the dataset card for per-source attribution.
- **Silero VAD:** Voice activity detection uses Silero VAD (https://github.com/snakers4/silero-vad), licensed under the **MIT License**.
- **kotib.ai:** The Uzbek model (`uz.tzf.gz`) was trained in collaboration with [kotib.ai](https://kotib.ai/), which contributed to dataset collection and benchmarking.
