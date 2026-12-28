from __future__ import annotations

import itertools
import json
import random
import subprocess
import sys
import unittest
from pathlib import Path

import circle_ledger as qc

ROOT = Path(__file__).resolve().parent
SCRIPT = ROOT / "circle_ledger.py"


def brute_rotation(s):
    return min(s[i:] + s[:i] for i in range(len(s)))


def reverse_complement(s):
    # Independent reference, independent of production translation table.
    table = dict(zip("ACGTRYSWKMBDHVN", "TGCAYRSWMKVHDBN"))
    return "".join(table[c] for c in reversed(s))


class CircularTests(unittest.TestCase):
    def test_exhaustive_rotation(self):
        for length in range(1, 10):
            for chars in itertools.product("AT", repeat=length):
                sequence = "".join(chars)
                self.assertEqual(qc.minimum_rotation(sequence), brute_rotation(sequence))

    def test_random_oracle(self):
        rng = random.Random(12345)
        for _ in range(3000):
            sequence = "".join(rng.choices(sorted(qc.ALPHABET), k=rng.randint(1, 100)))
            expected = min(brute_rotation(sequence), brute_rotation(reverse_complement(sequence)))
            self.assertEqual(qc.canonical_sequence(sequence), expected)
            i = rng.randrange(len(sequence))
            shifted = sequence[i:] + sequence[:i]
            self.assertEqual(qc.fingerprint(sequence), qc.fingerprint(shifted))
            self.assertEqual(qc.fingerprint(sequence), qc.fingerprint(reverse_complement(shifted)))

    def test_edges(self):
        for seq in ("AAAAA", "A", "TATATA", "NNNN", "AGTTA", "RYSWKMBDHVN"):
            self.assertEqual(qc.minimum_rotation(seq), brute_rotation(seq))
        self.assertEqual(qc.fingerprint("acgt"), qc.fingerprint("ACGT"))
        self.assertNotEqual(qc.fingerprint("ACNT"), qc.fingerprint("ACGT"))
        for seq in ("", "U", "AC-GT", "A C", "ACGT.", "ß", "ſ"):
            with self.assertRaises(ValueError):
                qc.canonical_sequence(seq)

    def test_large_periodic(self):
        # Adversarial long repeated prefix; avoids a quadratic enumeration.
        seq = "A" * 100_000 + "C"
        self.assertEqual(qc.minimum_rotation("C" + "A" * 100_000), seq)

    def test_fasta_validation(self):
        invalid = ["", "A\n", ">\nA\n", ">a\n", ">a\nA\n>a\nT\n", ">a\nACZ\n", ">a\nA C\n"]
        for document in invalid:
            with self.subTest(document=document), self.assertRaises(ValueError):
                list(qc.read_fasta(document.splitlines()))
        self.assertEqual(list(qc.read_fasta(">a comment\nac\nGT\n\n>b\nT\n".splitlines())),
                         [("a", "ACGT"), ("b", "T")])

    def test_report_order(self):
        records = [("a", "AACGTAG"), ("b", "GTAGAAC"), ("c", "AACGTCG")]
        report = qc.summarize(records)
        self.assertEqual(report, qc.summarize(reversed(records)))
        self.assertEqual(report["record_count"], 3)
        self.assertEqual(report["fingerprint_count"], 2)
        self.assertEqual(report["duplicate_group_count"], 1)
        self.assertEqual(report["redundant_record_count"], 1)
        self.assertEqual({tuple(group["members"]) for group in report["groups"]}, {("a","b"),("c",)})

    def test_cli_fasta_and_stdin(self):
        example = ROOT / "toy.fasta"
        run = subprocess.run([sys.executable, str(SCRIPT), str(example)], text=True,
                             capture_output=True, check=True)
        report = json.loads(run.stdout)
        self.assertEqual(report["record_count"], 6)
        self.assertEqual(report["fingerprint_count"], 3)
        self.assertEqual(report["redundant_record_count"], 3)
        self.assertEqual(report["duplicate_group_count"], 2)
        self.assertEqual({tuple(g["members"]) for g in report["groups"]},
                         {("toy_a","toy_b","toy_c"), ("toy_d",), ("toy_e","toy_f")})
        stdin_run = subprocess.run([sys.executable, str(SCRIPT), "-"], text=True,
                                   input=example.read_text(), capture_output=True, check=True)
        self.assertEqual(stdin_run.stdout, run.stdout)

    def test_cli_rejects_malformed_without_report(self):
        run = subprocess.run([sys.executable, str(SCRIPT), "-"], text=True,
                             input=">x\nA\n>y\n?\n", capture_output=True)
        self.assertEqual(run.returncode, 2)
        self.assertEqual(run.stdout, "")
        self.assertIn("non-IUPAC DNA character", run.stderr)


if __name__ == "__main__":
    unittest.main()
