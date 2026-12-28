#!/usr/bin/env python3
"""Exact circular-DNA record equivalence for reproducible sequence bookkeeping."""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path
from typing import Iterable, Iterator

ALPHABET = frozenset("ACGTRYSWKMBDHVN")
COMPLEMENT = str.maketrans("ACGTRYSWKMBDHVN", "TGCAYRSWMKVHDBN")
SCHEME = "circle-ledger/v1:sha256:min-rotation-or-reverse-complement:iupac-literal"


def validate_sequence(sequence: str) -> str:
    if sequence and not sequence.isascii():
        raise ValueError("sequence contains a non-IUPAC DNA character")
    sequence = sequence.upper()
    if not sequence:
        raise ValueError("empty sequence")
    if set(sequence) - ALPHABET:
        raise ValueError("sequence contains a non-IUPAC DNA character")
    return sequence


def minimum_rotation(sequence: str) -> str:
    """Return lexicographically minimal cyclic rotation in O(n) time and space."""
    if not sequence:
        raise ValueError("empty sequence")
    doubled = sequence + sequence
    n = len(sequence)
    i, j, k = 0, 1, 0
    while i < n and j < n and k < n:
        a, b = doubled[i + k], doubled[j + k]
        if a == b:
            k += 1
        elif a > b:
            i += k + 1
            if i <= j:
                i = j + 1
            k = 0
        else:
            j += k + 1
            if j <= i:
                j = i + 1
            k = 0
    start = min(i, j)
    return doubled[start:start+n]


def canonical_sequence(sequence: str) -> str:
    """Normalize case, circular origin and strand; compare ambiguity codes literally."""
    sequence = validate_sequence(sequence)
    return min(minimum_rotation(sequence), minimum_rotation(sequence.translate(COMPLEMENT)[::-1]))


def fingerprint(sequence: str) -> str:
    """Stable SHA-256 digest; the canonical sequence itself is not reported."""
    return hashlib.sha256(canonical_sequence(sequence).encode("ascii")).hexdigest()


def read_fasta(lines: Iterable[str]) -> Iterator[tuple[str, str]]:
    """Read plain FASTA; unique first-token identifiers, strict DNA characters."""
    seen: set[str] = set()
    name: str | None = None
    parts: list[str] = []

    for line_number, raw in enumerate(lines, 1):
        line = raw.strip()
        if not line:
            continue
        if line.startswith(">"):
            if name is not None:
                if not parts:
                    raise ValueError(f"record {name!r} is empty")
                yield name, "".join(parts)
            fields = line[1:].split()
            if not fields:
                raise ValueError(f"line {line_number}: missing FASTA identifier")
            name = fields[0]
            if name in seen:
                raise ValueError(f"line {line_number}: duplicate identifier {name!r}")
            seen.add(name)
            parts = []
        else:
            if name is None:
                raise ValueError(f"line {line_number}: expected FASTA header before sequence")
            try:
                parts.append(validate_sequence(line))
            except ValueError as exc:
                raise ValueError(f"line {line_number}, record {name!r}: {exc}") from exc
    if name is None:
        raise ValueError("no FASTA records")
    if not parts:
        raise ValueError(f"record {name!r} is empty")
    yield name, "".join(parts)


def summarize(records: Iterable[tuple[str, str]]) -> dict:
    groups: dict[str, dict] = {}
    count = 0
    seen: set[str] = set()
    for name, sequence in records:
        if not isinstance(name, str) or not name:
            raise ValueError("missing record identifier")
        if name in seen:
            raise ValueError(f"duplicate identifier {name!r}")
        seen.add(name)
        digest = fingerprint(sequence)
        group = groups.setdefault(digest, {"sha256": digest, "length_nt": len(sequence), "members": []})
        if group["length_nt"] != len(sequence):
            raise RuntimeError("digest collision: conflicting lengths")
        group["members"].append(name)
        count += 1
    if not count:
        raise ValueError("no sequence records")
    result = []
    for digest, group in sorted(groups.items()):
        group["members"].sort()
        group["size"] = len(group["members"])
        result.append(group)
    return {
        "fingerprint_scheme": SCHEME,
        "record_count": count,
        "fingerprint_count": len(result),
        "duplicate_group_count": sum(group["size"] > 1 for group in result),
        "redundant_record_count": count - len(result),
        "groups": result,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("fasta", help="FASTA of whole circular DNA sequences; '-' reads standard input")
    args = parser.parse_args(argv)
    try:
        if args.fasta == "-":
            report = summarize(read_fasta(sys.stdin))
        else:
            with Path(args.fasta).open(encoding="utf-8-sig") as file:
                report = summarize(read_fasta(file))
        print(json.dumps(report, indent=2, ensure_ascii=True))
    except (OSError, UnicodeError, ValueError, RuntimeError) as exc:
        print(f"circle-ledger: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
