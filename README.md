# CircleLedger

[**Open CircleLedger Studio**](https://genomicflow.github.io/circle-ledger/) · [**Download the current Studio source (ZIP)**](CircleLedger-Studio-source-2026-12-29.zip) · [**Run locally and reproduce tests**](STUDIO.md)

![CircleLedger illustrative fictional coordinate map](social-preview.png)

The full Studio source is publicly available for inspection, including HTML/JS, Rust/WASM, synthetic tests and third-party notices. No new project license is implied.

[**Two practical tutorials**](GUIDE.md) · [**Share feedback**](https://github.com/GenomicFlow/circle-ledger/discussions/1)

The Studio web prototype offers an interactive map of supplied GenBank annotations, editable SVG and PNG exports, annotation coverage and comparison views, and local Rust/WebAssembly batch fingerprinting. Start with **30-sec challenge** or **Load demo**: both use fictional data. Exports retain software attribution metadata, with optional visible credit. It does not infer physical circularity, plasmid identity, functional annotations or true start/stop codons. The existing Python CLI is documented below.

If you use CircleLedger in a publication or thesis, please cite: GenomicFlow (2026), *CircleLedger Studio* [Computer software], https://github.com/GenomicFlow/circle-ledger. No paper or DOI has been assigned.

**The same circle should have the same fingerprint.**

CircleLedger is a small, dependency-free Python utility for reproducible record bookkeeping. It identifies exactly equivalent circular DNA records even when their written starting position or strand differs. This is a prototype for detecting redundant records, not a biological interpretation engine.

### Quick start

Requirements: Python 3.10+ and a plain-text FASTA file. Nothing to install.

```bash
python circle_ledger.py toy.fasta
```

Save the JSON report:

```bash
python circle_ledger.py toy.fasta > report.json
```

All example sequences are invented, tiny DNA strings for illustrating the algorithm; they are not biological samples. The included [example report](report.json) is generated from the [example input](toy.fasta).

| Input record | Fictional sequence | Result |
| --- | --- | --- |
| toy_a | AACGTAG | Group A |
| toy_b | GTAGAAC | Group A: rotated |
| toy_c | CTACGTT | Group A: reverse complement |
| toy_d | AACGTCG | Group B: distinct |
| toy_e | ATATAT | Group C |
| toy_f | TATATA | Group C: rotated |

These six records yield three distinct canonical fingerprints, two duplicate groups and three redundant records. The group labels above are for illustration; the report instead uses SHA-256 fingerprints. Output contains record identifiers and group counts, not the input sequences.

### Input contract

- One **complete circular** DNA sequence per FASTA record. The program does not infer circularity: verify this externally before running it.
- Unique FASTA identifiers (the first whitespace-delimited token after `>`); sequence lines may wrap.
- Standard DNA IUPAC letters `ACGTRYSWKMBDHVN` in lower or upper case. Ambiguous symbols are matched **literally**, not as wildcards; an N is not interchangeable with A.
- Files containing empty records, duplicate identifiers, invalid symbols, or a sequence before a header fail with a nonzero exit code and no JSON report.
- Use `-` instead of a filename to accept FASTA from standard input.

### How it works

The same circular sequence can be written from any starting position, in either strand orientation. CircleLedger takes the lexicographically smallest rotation in each orientation, then the smaller of those two strings. A two-candidate minimal-rotation algorithm skips provably inferior positions instead of enumerating all rotations. This makes canonicalization **O(n)** time and O(n) auxiliary memory for a sequence of length n, including periodic strings. SHA-256 deterministically fingerprints the canonical ASCII sequence. Duplicate groups are organized by digest and sorted independently of input record order. The program retains identifiers and digest groups, not all sequences.

The digest scheme is versioned in the report. Within this scheme, equal circle strings produce equal hashes. SHA-256 is practical for fingerprinting, but a hash match is not a mathematical guarantee against all possible collisions.

### What the report means

- `record_count`: number of FASTA records.
- `fingerprint_count`: distinct digests.
- `duplicate_group_count`: number of fingerprints shared by two or more records.
- `redundant_record_count`: count of records beyond one per digest.
- `groups`: member identifiers, sequence length, digest and group size.

### Related work

Origin- and strand-invariant circular sequence checksums are established techniques. See [SEGUID v2](https://doi.org/10.1371/journal.pone.0346164) and [circKit](https://github.com/Benjamin-Lee/circkit). CircleLedger packages exact comparison and duplicate reporting into a standalone, dependency-free bookkeeping CLI; it is not a new biological algorithm. Its SHA-256 digest scheme is distinct from SEGUID and is not interchangeable with it.

### Scope and limits

- Exact equivalence only: a substitution, insertion, deletion or unresolved character may change the result.
- Do not use the circular fingerprint to compare linear sequence records, to infer circularity, or to classify biological function, risk, resistance, phenotype, ancestry or relatedness. No alignments, protein prediction or biological annotations are performed.
- Matching fingerprints don't imply the records or samples are interchangeable. Metadata and experimental provenance matter.
- No network calls, telemetry or external dependencies. Runs locally. Record identifiers may still contain private information, and digests can be compared against other known sequences. Do not treat reports as anonymized data.

### Tests

```bash
python -m unittest -v
```

The test suite checks all binary sequences of lengths 1–9, 3,000 seeded randomized IUPAC examples against a brute-force rotation oracle, strand/rotation invariance, ambiguous bases, a long periodic-prefix input, malformed FASTA, stable report ordering and the CLI with both files and stdin. Validated with Python 3.12.16; other Python versions have not yet been individually tested.

Maintained under the GenomicFlow project. Prototype code and fictional samples developed with ChatGPT.
