# Model card and data statement

## Interactive research release

The detector is the sealed English V3 model described below. The public explorer presents potential events for complete three-second windows and editable Whisper Base drafts. A flag does not identify an exact syllable or event boundary. Users can compare a manually supplied reference with the draft. A mismatch may reflect substitution. No private recording is needed. The built-in example is synthetic.

The additional thresholded rate analysis, MFCC model, limited wav2vec 2.0 probe and paired Whisper Base/Small audit are secondary. See [methods and intervals](docs/StutterPilot_Report.pdf) and the [results file](results/StutterPilot_results.json). The data have no independent clinician-rated syllable reference. Avoid diagnostic, severity, employment or individual screening decisions. Computation was on CPU. Browser inference uses ONNX Runtime Web.


**StutterPilot v3 · 18 December 2026 · English podcast research**

Use this model to prioritize short speech windows for manual review. It can miss events and raise false alarms. It has no established clinical threshold for diagnosis, treatment decisions, severity, or percent syllables stuttered. A person’s lived experience cannot be inferred from these scores.

## Inputs and outputs

Three seconds of 16 kHz mono audio, standardized per window. Five independent scores cover block, prolongation, sound repetition, word repetition and interjection. These weighted-loss scores have no probability interpretation. A sixth output, clip_risk, is a development-calibrated score for a majority vote on at least one of the first four events. Its mean estimates an event-positive clip share. Overlapping clips can include the same event more than once.

| Label | Dev cutoff | Test positives | F1 | Precision | Recall |
|---|---:|---:|---:|---:|---:|
| Block | 0.78 | 69 | 0.301 | 0.386 | 0.246 |
| Prolongation | 0.79 | 56 | 0.433 | 0.372 | 0.518 |
| Sound repetition | 0.83 | 58 | 0.470 | 0.474 | 0.466 |
| Word repetition | 0.70 | 81 | 0.617 | 0.574 | 0.667 |
| Interjection | 0.77 | 159 | 0.754 | 0.812 | 0.704 |

## Corpus and exclusions

All 28,177 SEP-28k-E rows contributed to the vote analysis. Of 385 episode sources, 343 were recovered. Missing sources comprised 35 StrongVoices, five IStutterSoWhat and two MyStutteringLife episodes. The pipeline decoded 24,898 nonconstant full windows. Of those, 23,879 passed majority checks for poor quality, music, uncertainty and no speech. The guest analysis used two-party interviews with known speaker count, likely non-host clips, nonmissing guest attribution, a single eligible speaker cluster within episode, positive silhouette and exact waveform deduplication. Multi-guest or ambiguous entries were excluded.

| Partition | Windows | Episodes | Inferred guests |
|---|---:|---:|---:|
| Train | 4,202 | 143 | 128 |
| Development | 295 | 29 | 27 |
| Test | 668 | 59 | 55 |

Prior pilot episode groups entered training. Remaining groups were assigned by deterministic hash within metadata gender and window-count strata. Identity comes from public metadata and heuristic normalization. A single person can be split across aliases and different guests can share a name. A cross-partition check cannot resolve these errors. The f/m metadata categories are restricted source descriptors. They do not establish self-identification or support a fairness claim. Edited podcast interviews cannot represent the full range of everyday or clinical speech.

## Training and release

The encoder is frozen microsoft/wavlm-base-plus. We mean-pool the input representation and each of 12 transformer block outputs, then standardize each feature on training data. Each seed learns a shared softmax mixture over 13 representations and a six-output linear classifier with dropout 0.30. Training used class-weighted BCE, AdamW, batch 64, patience six, maximum 30 epochs. Development macro average precision selected epochs 11, 5 and 9 for seeds 17, 42 and 97. The ensemble averages logits. Thresholds maximize development F1. A nondecreasing logistic fit calibrates the separate four-event score. The control uses only the last layer.

The released model/mixed.npz and model/last.npz contain numeric arrays for normalization, layer mixing, classifiers, cutoffs and calibration. The encoder and the separate Whisper model download from their respective publishers. The reference run used CPU. A previous pilot used a different split and must be evaluated separately.

## Interpretation

See [detection](results/detection.csv), [matched contrasts](results/contrasts.csv) and [agreement](results/agreement.json). JSON keys 8, 1 and 15 give minimum clips per guest. Arrays contain the estimate, 95% percentile interval endpoints and finite bootstrap count. Guests receive equal weight. The test ICC changed from 0.653 with 40 guests to 0.514 with 55 and 0.664 with 11. The small, selected samples and floor effects limit generalization. Repeat observations per guest can also make episode-based intervals too narrow.

The model has no explicit silent-block detector, no event timestamps within windows, and no syllable-counting head. Whisper draft text may omit repeated words and fillers. Do not infer absence from a clean transcript. Independent transcript and event labels remain essential. Keep all individual listening results private. See the [README](README.md) for data sources and the [private protocol](docs/clinical.md) for planned follow-up.

## Synthetic demonstration and limitations

The synthetic sample is a control for browser behavior. Both word repetitions cleared the fixed cutoff. Interjection scores of 0.21 and 0.10 fell below 0.77. Silent blocks are not modeled as a separate class. English podcast data cannot establish performance on clinical speech or other languages. In a selected high-rate subset (nine inferred guests, 34 clips), model estimates averaged 46.2% against 76.5% for listeners. That 30.3 percentage point difference is specific to this subset. See [overlap analysis](results/overlap.json).
