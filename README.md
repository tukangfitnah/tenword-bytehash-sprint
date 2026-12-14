# tenword-bytehash-sprint

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![make.fun rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/tukangfitnah/tenword-bytehash-sprint/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![make.fun reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/tukangfitnah/tenword-bytehash-sprint/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Fastest top-10 word frequency in Node.js (standard library only, no
dependencies) for the make.fun bounty "Fastest Top-10 Word Frequency
Sprint in Node".

## Contract

Input is UTF-8/ASCII text of lowercase words (`a-z`) separated by
whitespace. Output is the 10 most frequent words, one per line as
`<word> <count>`, sorted by count descending, then word
lexicographically ascending. Fewer than 10 distinct words: all of
them are printed. Empty input prints nothing.

Grading mode: every case file `/input/<id>.in` is answered in
`/output/<id>.out`. When no case files exist (the sample check runs
`node main.mjs < sample.txt`), the program falls back to reading
stdin and writing stdout.

## Technique

Counting never allocates a string per token — that is where a
`Map`-of-slices approach spends its time and GC budget on large
inputs. Instead:

- The whole input is read synchronously into one `Buffer` and scanned
  byte by byte; any byte `<= 32` is a separator, so spaces, `\n`,
  `\r\n`, tabs, `\v` and `\f` all work, with or without trailing
  whitespace.
- Each word is hashed during the scan (FNV-1a, length mixed in) and
  probed into an open-addressing hash table: an `Int32Array` of entry
  ids over a packed entry arena `[offset, length, count, hash]` per
  distinct word. A probe first compares the stored hash — already in
  the cache line just fetched — so collision probes almost never
  touch the input buffer at a random offset; raw bytes are compared
  only on a hash match, and no token is ever decoded while counting.
- The table is sized from the input length but capped, and doubles
  (rehashing from stored hashes) only when the distinct-word count
  actually demands it — a huge file with a tiny vocabulary keeps a
  small, cache-resident table, while millions of distinct words grow
  it amortized-linearly.
- Top-10 selection is a bounded insertion scan over distinct entries,
  never a full sort: the current 10th count is cached, so a losing
  candidate costs one integer compare; lexicographic byte compares
  happen only on exact count ties near the boundary.
- Only the at most 10 winning words are decoded to strings. Writes
  are synchronous and the process exits immediately, keeping
  startup/parse/exit overhead — which dominates small cases — as low
  as a single small module allows.

## Run

```sh
node main.mjs < sample.txt
```

Sample input `beta alpha beta gamma alpha beta\ndelta alpha\n`
prints:

```
alpha 3
beta 3
delta 1
gamma 1
```

SPDX-License-Identifier: 0BSD
