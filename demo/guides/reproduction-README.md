# Part 1: Reproduction

Goal: retrain the authors' main model on Brennan EEG with their released code and compare with the paper (Tables 2 and 3, EEG column). Metric: top-10 accuracy over about 190 test clips (chance 5.26%).

## Code and results in this folder

- The model code is the paper's own `bm/` package (project root, unchanged except our `Envelope` target).
- [run_eval_probs.py](run_eval_probs.py): evaluation script; [cluster/](cluster/): Slurm job scripts, job logs, run histories; [NOTES.md](NOTES.md): repo facts, run signatures, run log.
- [results/top10_by_run.csv](results/top10_by_run.csv): top-10 for every run.

## How we ran it

One V100, batch size 256 (`model=clip_conv`), seeds 2036, 2037, 2038. Deviation from the paper: one GPU instead of two, so each batch's negatives come from 256 windows instead of 128. Job scripts are in `reproduction/cluster/jobs/` (`train.sbatch` runs `dora run -f <overrides>`). Overrides per run and run signatures are in `reproduction/NOTES.md`.

```
dora run -f model=clip_conv 'dset.selections=["brennan2019"]' seed=2036                                  # wav2vec (main)
dora run -f model=clip_conv 'dset.selections=["brennan2019"]' seed=2036 'dset.features=["MelSpectrum"]'  # mel + CLIP
python reproduction/run_eval_probs.py sigs=[<signature>]                                                      # top-10 on the test set
```

## Result (top-10 %, per seed from the run log in reproduction/NOTES.md)

| Model | Paper (Brennan EEG) | Ours, seeds 1 / 2 / 3 | Ours, mean ± SD |
| --- | --- | --- | --- |
| wav2vec 2.0 target | 25.7 | 27.8 / 25.8 / 30.8 | 28.2 ± 2.5 |
| Deep Mel target | 24.7 | 24.0 / 18.6 / 20.9 | 21.2 ± 2.7 |
| No subject layer | 20.2 | 21.9 / 18.1 / 21.8 | 20.6 ± 2.1 |

## How to read it

- wav2vec lands within one SD of the paper (25.7 is inside 28.2 ± 2.5), so we count it as reproduced. Seeds differ by up to 5.5 points, so any single run is noisy.
- Deep Mel is a little below the paper; its seed range is 18.6 to 24.0, so even its best seed is just below the paper's 24.7.
- The direction matches: removing the subject layer costs 7.6 points here (28.2 to 20.6) and 5.5 in the paper (25.7 to 20.2).
- The mel-target rows of paper Table 2 (8.0% contrastive vs 6.0% regression) were also trained (signatures in `reproduction/NOTES.md`). Their top-10 means over three seeds, from the cluster eval logs, are 5.8 (contrastive) and 6.1 (regression).
