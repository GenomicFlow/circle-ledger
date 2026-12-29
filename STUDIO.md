# CircleLedger Studio source distribution

[Download the complete audited source ZIP](CircleLedger-Studio-source-2026-12-28.zip) (includes the original browser assets, Rust sources, compiled WASM, tests, and upstream notices).

SHA-256: `d563f1c4d3c1089ef4a7bb21dd34dfbbf8865183692e1780d567be8cd89999d5`.

Extract the archive and use the following guide.

This standalone source distribution corresponds to the public CircleLedger Studio prototype dated 2026-12-28. GenomicFlow maintains the project; the software was developed with AI coding assistance.

## Run locally

Requires a modern browser with Canvas, Web Workers, WebAssembly and Web Crypto. No package installation or server backend is required. From this directory, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open `http://localhost:8000` and choose **Load demo** (fictional data). Stop the server with Ctrl+C. The loopback server keeps local hosting on your computer. Do not send unpublished or confidential records in feedback.

## Layout

- `dist/index.html`: interface, interactive map, SVG generator and annotation coverage/comparison UI.
- `dist/batch-core.js`, `dist/batch-worker.js`: local multi-record bookkeeping and background computation.
- `dist/gpu-preview.js`: experimental visualization backend; Canvas is the supported fallback.
- `dist/rust-engine.js`: WebAssembly adapter with embedded binary.
- `rust-engine/src/lib.rs`: Rust implementation; `rust-engine/engine.mjs`: JS API; `rust-engine/circleledger.wasm`: corresponding compiled artifact.
- `tests/` and `rust-engine/tests/`: standalone synthetic regression tests.
- `dist/third-party/rust-std/`: Rust standard library copyright and license notices, retained as distributed.

## Reproduce the checks

Use Node.js 24 (no npm dependencies). Run from this directory:

```sh
node tests/batch.test.cjs
node tests/graphics.test.cjs
node rust-engine/tests/wasm-test.mjs
```

The tests do not fetch or require biological records. For the Rust compiler build and native tests see [rust-engine/README.md](rust-engine/README.md). If recompiling the WASM artifact, regenerate the embedded payload via `node rust-engine/embed.mjs` and repeat the tests. The packaged binary is the one embedded in the current Studio loader.

## Scope and limits

CircleLedger Studio visualizes supplied sequence coordinates and supplied annotations, provides vector export and audits exact sequence representations under a circular assumption. It does not infer a molecule's topology, identify plasmids, call genes, determine translation boundaries, or establish biological function. The ring is a coordinate visualization, not a physical 3D conformation. The demo is fictional. No independent biological validation or peer-reviewed publication is claimed. The GitHub root also contains a separate Python CLI.

Browser file processing is local; reports may contain file names, record identifiers and fingerprints. Treat reports as potentially identifying. Do not upload unpublished or confidential data to public issue reports. GPU rendering is experimental; actual GPU hardware compatibility varies.

## Citation and licensing

Please cite GenomicFlow (2026), *CircleLedger Studio* (prototype, 2026-12-28) [Computer software], https://github.com/GenomicFlow/circle-ledger. APA and BibTeX metadata are provided in the main repository and the app. No DOI or paper is assigned. This snapshot makes the source available for inspection; it does not add a license to the original CircleLedger code or grant additional rights. The included Rust third-party notices apply to their respective components only.

Feedback: https://github.com/GenomicFlow/circle-ledger/discussions/1
