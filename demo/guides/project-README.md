# Matching Minds to Sounds: what does a contrastive brain decoder actually decode?

Hasita Chowdary Meka and Ardhra Ann Denny, CS 7150 Deep Learning, Northeastern University.

We study Défossez et al. (2023), *Decoding speech perception from non-invasive brain recordings* (Nature Machine Intelligence), on the Brennan and Hale (2019) EEG dataset. The paper's decoder picks which 3-second clip a person heard, out of hundreds, from EEG alone. Our question: **does it use what was said, or only how loud it was?**

| Part | Question | Guide | Frozen numbers |
| --- | --- | --- | --- |
| 1. Reproduction | Do the authors' code and our one-GPU runs match the paper's EEG numbers? | [reproduction/](reproduction/README.md) | in the guide |
| 2. Ablations | Which credited ingredient matters: contrastive loss, pretrained target, subject layer, scalp region? Includes a loudness-only (envelope) target. | [ablations/](ablations/README.md) | [ablations/RESULTS.md](ablations/RESULTS.md) |
| 3. Extension | Do the decoders survive lineups where every wrong clip has a similar loudness contour? | [extension/](extension/README.md) | [extension/RESULTS.md](extension/RESULTS.md) |

## Layout

```
reproduction/  Part 1: run_eval_probs.py, cluster/ (job scripts, logs), NOTES.md, results/
ablations/     Part 2: probes.py, run_probes.py, read_probes.py, results/, RESULTS.md
extension/     Part 3: lineup pipeline (pool, envelope, lineups, anchors, metrics, stats, readout ...),
               repo_hooks/ (the only code that talks to bm), inputs/, results/, PREDICTIONS.md, RESULTS.md
bm/            the paper's code (Meta brainmagick), unchanged except our `Envelope` target in bm/features/audio.py
paper/         the paper's own README and table notebooks
demo/          interactive demo: data + lineup-core.js (index.html still to write)
tests/         synthetic end-to-end checks (no data needed)
docs/          data-format notes
archive/       course starter template
```

## Run the checks (no GPU, no EEG data)

```
pip install numpy scipy pandas matplotlib
python tests/test_synthetic.py
python tests/test_cli_and_hooks.py     # last step needs Node 18+
```

Not included: the Brennan EEG data (Deep Blue, record bg257f92t), the preprocessing cache, model checkpoints. Training needs the upstream environment (`requirements.txt`, Python 3.8) and a GPU. License: upstream CC BY-NC 4.0.
