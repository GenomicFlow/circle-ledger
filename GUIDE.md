# Circular DNA sequence comparison and interactive GenBank visualization

CircleLedger is a GenomicFlow prototype for exact sequence-representation bookkeeping and inspecting existing annotations. [Open Studio online](https://genomicflow.github.io/circle-ledger/) · [Local launch instructions](STUDIO.md) · [Source and Python CLI](https://github.com/GenomicFlow/circle-ledger) · [Share feedback](https://github.com/GenomicFlow/circle-ledger/discussions/1).

## 1. Compare exact circular DNA sequence representations

When a complete circular DNA sequence has already been established independently, its written starting position and strand can differ between files. CircleLedger canonicalizes these representations and groups identical fingerprints.

1. Download [circle_ledger.py](circle_ledger.py) and the fictional [toy.fasta](toy.fasta). Open a terminal in that folder with Python 3.10+.
2. Run `python circle_ledger.py toy.fasta > report.json`.
3. Open `report.json`. The bundled input has six invented strings, three distinct fingerprints, two duplicate groups and three redundant records. For example, `AACGTAG`, `GTAGAAC` and `CTACGTT` are the same fictional circular string represented at different origins or strands.
4. Review the `groups` and retain record provenance. A matching SHA-256 digest is practical evidence of exact representation equivalence, not proof that samples are interchangeable. The Studio also provides local Rust/WASM batch fingerprinting.

Assumptions: one independently established complete circular sequence per FASTA record, unique identifiers, IUPAC letters; ambiguous letters match literally. This is exact bookkeeping, not sequence alignment, similarity scoring, topology prediction or plasmid classification. Reports may contain identifying names and fingerprints.

## 2. Explore existing GenBank annotations interactively and export SVG

1. Open [CircleLedger Studio](https://genomicflow.github.io/circle-ledger/) or [run locally](STUDIO.md), then select **Load demo** to explore the fictional sample.
2. Inspect the interactive map, select an annotated feature and navigate its display. The app visualizes supplied feature coordinates and annotations; it can also show annotation coverage and intervals not covered by supplied annotations.
3. Try the editable SVG and PNG exports. SVG stays vector-based for editing and figure layout; PNG is a raster snapshot.
4. When testing your own GenBank file, remember that the circular map is a coordinate visualization, not a physical 3D conformation. The prototype does not call genes, resolve biological start/stop codons, identify plasmids or infer intergenic function. The browser processes files locally; do not share confidential inputs or identifying report fields publicly.

## Help improve CircleLedger

Which feature labels are hard to inspect? Did SVG export work in your browser? Which single workflow improvement matters most? Please share browser/version and reproducible steps with fictional inputs in [Discussion #1](https://github.com/GenomicFlow/circle-ledger/discussions/1). See [source distribution and tests](STUDIO.md) for reproducibility. Prototype developed with AI coding assistance; no biological validation or peer-reviewed paper claimed.
