# Part 3: Extension, loudness-matched lineups

Idea: the paper never checks whether loudness alone could explain accuracy. For every test clip we build a **hard lineup** of its 49 most loudness-similar distractors (8 Hz envelope, cosine) and compare it with an **easy lineup** (random distractors). A model that uses content should lose little; one that uses loudness should collapse. Predictions and the decision rule were committed first: [PREDICTIONS.md](PREDICTIONS.md). Results: [RESULTS.md](RESULTS.md).

## Metrics in plain words

- **F**: share of distractors the heard clip beats. 0.5 is chance, 1.0 perfect. F_easy on random lineups, F_hard on loudness-matched ones.
- **R** (retention) = (F_hard - 0.5) / (F_easy - 0.5): how much of its above-chance margin a model keeps on hard lineups. 1 = no loss, 0 = back to chance.
- **Anchors** calibrate R: R_loud is what a pure-loudness reader of the same accuracy keeps; R_even is a reader of the whole target. **p** places the model between them (0 = loudness, 1 = whole target).

## Result in one table (three seeds pooled)

| Model | F_easy | F_hard | R (kept) |
| --- | --- | --- | --- |
| wav2vec | 0.78 | 0.71 | 0.76 |
| Deep Mel | 0.70 | 0.62 | 0.59 |
| Envelope | 0.58 | 0.52 | 0.27 |

## How to read it

- All three lose accuracy when loudness is matched, so loudness contributes to every decoder, wav2vec included (it loses about a quarter of its margin).
- The order is the main finding: envelope (0.27, hard lineups near chance, as expected) < Deep Mel (0.59) < wav2vec (0.76). Stronger pretrained targets keep more, so they use more than loudness.
- The paper's lexical/semantic account predicted p above 0.67; wav2vec's p is 0.34 [0.20, 0.46], which excludes it. A loudness-only decoder predicted p near 0, also excluded.
- Caveats we report ourselves: the anchors are not validated (the envelope model, which reads only loudness, keeps 0.27 while the loudness anchor says 0.59), so the p zones are soft. R and the 50-clip top-10 do not depend on the anchors. Seed variation is large and is not in the intervals.
- Loudness-matched clips can also share speech rate and prosody, so the loss is "loudness-contour related", not strictly loudness.

## Code and results in this folder

Run from the project root as `python -m extension.<name>`. Outputs are in [results/](results/); the word, sound-file and window tables are in [inputs/](inputs/).

### Module map

| Stage | Modules |
| --- | --- |
| Audio only | `pool` (clips), `envelope`, `lineups`, `step_zero` (runs the three passes), `anchors` |
| Needs trained runs | `repo_hooks/export_pool_targets`, `repo_hooks/export_scores`, `repo_hooks/check_targets`, `repo_hooks/step_zero_inputs` |
| Analysis | `metrics`, `stats` (two-way bootstrap), `report`, `readout`, `diagnostics`, `exploratory_shuffled` |
| Demo data | `demo_export`, `make_demo_data` |
