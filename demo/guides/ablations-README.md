# Part 2: Ablations (and the envelope model)

The paper credits three ingredients. We remove each one on EEG, add a loudness-only target (the *envelope* model), and test whether decoding relies on one scalp region. Full numbers and tables: [RESULTS.md](RESULTS.md). Three training seeds each.

| Ingredient | Change | Top-10 (chance 5.26%) |
| --- | --- | --- |
| Contrastive loss | wav2vec target, regression (MSE) loss | 5.26 ± 0.01% (exactly chance) vs 28.2 ± 2.5% |
| Pretrained speech target | envelope (1 channel) / Deep Mel / wav2vec | 10.7 ± 1.9% / 21.2 ± 2.7% / 28.2 ± 2.5% |
| Subject layer | trained without it | 20.6 ± 2.1% vs 28.2% |

## Code and results in this folder

- Training ablations use the authors' code with overrides: `optim.loss=mse`, `dset.features=['Envelope']`, `simpleconv.subject_layers=false` (see [../reproduction/NOTES.md](../reproduction/NOTES.md)); run histories are in [../reproduction/cluster/](../reproduction/cluster/).
- Evaluation-only probes (subject-layer swap, scalp-region removal), run from the project root: `python -m ablations.run_probes swap|regions`, then `python -m ablations.read_probes`. Code: [probes.py](probes.py), [run_probes.py](run_probes.py), [read_probes.py](read_probes.py); they need a small attention patch (NOTES R7) and the lineups from [../extension/](../extension/README.md).
- Outputs: [results/](results/) (`probes.json`, `fig_probes.png`, `attention_map.png`, `sensor_layout.npz`, `probe_conditions.json`).

## How to read it

- **Contrastive loss is essential.** With regression the model learns nothing usable: accuracy equals chance. Picking the right clip against negatives is what makes decoding work.
- **A better target helps, but loudness alone gets you something.** The envelope model reaches 10.7%, about twice chance, so loudness carries real signal in EEG. wav2vec adds about 17 points on top, so most of the accuracy needs more than loudness.
- **The subject layer matters on EEG.** Swapping in another participant's layer drops top-10 from 28.9% to 15.9%: the layer holds participant-specific information.
- **No single scalp region is needed** (each removal costs at most 4% of the margin, no more than random patches). This does not rule out eye or muscle artifacts, because training used spatial dropout and EEG spreads such signals across sensors.
