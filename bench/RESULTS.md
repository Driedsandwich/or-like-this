# Benchmark results

Seed `20261208`. The same 200 ambiguous sets and focused sentences are used for both versions.

| Metric | v1 | v2 |
| --- | ---: | ---: |
| A. A focused piece moves | 100/200 (50.00%) | 186/200 (93.00%) |
| A. Mean number of other pieces moved | 0.720 | 0.200 |
| B. First suggestion reduces legal count | 200/200 (100.00%) | 200/200 (100.00%) |
| B. Applied suggestions that reduce legal count | 553/553 (100.00%) | 560/560 (100.00%) |
| B. Cases reaching one layout | 200/200 | 200/200 |
| B. Median steps to one layout | 3 | 3 |
| B. P90 steps to one layout | 4 | 4 |

Reproduce from the `files/` directory.

```sh
node bench/run.js
```

The generator samples sentences satisfied by a seeded witness layout. It discards repeated sets
and cases with fewer than two legal layouts, then selects a focus uniformly from each set.
The simulated writer applies one suggestion at a time and focuses the added or replaced sentence.
Steps are summarized among resolved cases using the usual median and the nearest-rank P90.
Each suggestion is required to retain a shown layout and eliminate the other. The reduction
rate measures simulated edits. Human acceptance is unknown.
