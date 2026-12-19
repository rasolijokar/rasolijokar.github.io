# StutterPilot v3

[**Zenodo · v2026.12.19**](https://doi.org/10.5281/zenodo.25430483) · [All versions](https://doi.org/10.5281/zenodo.25430482)

[**Open the interactive speech lab**](https://rasolijokar.github.io/stutterpilot) · [What AI Misses](https://rasolijokar.github.io/stutterpilot/#audit) · [Model Validation](https://rasolijokar.github.io/stutterpilot/#results) · [Downloads](https://rasolijokar.github.io/stutterpilot/#library)

**How much disfluency survives transcription?** Listen to an English sample, move between three-second windows, and compare the StutterPilot ASR draft with the unadapted baseline and the reference. You can also review your own non-sensitive audio locally in a compatible browser.

[Report · PDF](docs/StutterPilot_Report.pdf) · [Results · JSON](results/StutterPilot_results.json) · [SHA-256](results/SHA256SUMS) · [Model card](MODEL_CARD.md) · [Protocol](PLAN.md) · [Web code](web/)

[Listening challenge](https://rasolijokar.github.io/stutterpilot/#challenge) · [Session tracker](https://rasolijokar.github.io/stutterpilot/#tracker) · [Lab guide](docs/Lab_guide.pdf)

Try ten selected podcast windows before revealing the detector and majority labels. In the lab, record a short English sample, inspect pitch and level, or mute a 300 ms slice to see how the detector responds. Session summaries stay in the browser until exported. A separate comparison on 100 additional episodes gave inconclusive evidence of an overall gain with V4 and more false block alarms. The interactive lab still uses V3. The episode comparison does not establish external clinical validity.

## StutterPilot ASR pilot

We trained a 16,912-parameter decoder adapter on 555 English clips with literal transcripts. On 64 held-out clips, StutterPilot retained the target repetition in 5 of 14 clips and um/uh in 6 of 9. Unadapted Whisper Base retained 1 of 14 and 0 of 9. Word error rates were 27.3% and 37.3%, respectively. The paired interval for the difference included zero. These are exploratory findings on previously studied material.

[Methods, learned weights and results](verbatim/) · [Interactive comparison](https://rasolijokar.github.io/stutterpilot/#audit). With the environment below, run `python verbatim/run.py` from this directory to reproduce the ASR pilot separately. The original V3 detector results remain unchanged.

## December 2026 research release

| Held-out result | Estimate | 95% interval |
|---|---:|---:|
| WavLM Base+ macro-F1 | 0.515 | 0.467–0.565 |
| WavLM Base+ macro average precision | 0.500 | 0.463–0.562 |
| Prespecified guest ICC(A,1), mean calibrated score | 0.653 | 0.469–0.796 |
| Secondary guest ICC(A,1), percentage of flagged clips | 0.688 | 0.492–0.804 |

The five-event detector used 4,202 training and 295 development clips. The original test contained 668 clips from 59 episodes. The secondary analysis uses its saved predictions, with no detector retuning. Thresholded guest rates count any of the first four events, excluding interjection alone. The comparison covers 40 inferred guests with at least eight clips. Differences range widely and cannot establish individual clinical validity.

![Prespecified guest agreement and limits of agreement](docs/Figure_1_Primary.png)

[Secondary analysis of thresholded guest rates](docs/Figure_1_Agreement.png)

The original test included predict-all and final-layer baselines. Added later, MFCC logistic regression reached 0.213 macro-F1 and a frozen wav2vec 2.0 probe reached 0.193. The latter used only 400 training and 120 development clips, so it cannot support a matched encoder comparison. Per-label metrics, metadata groups, human vote comparisons and bootstrap intervals are in the JSON.

## Paired Whisper audit

Both multilingual models transcribed the same 196 distinct three-second clips with greedy English decoding. A fixed hash sampled 100 eligible clips per category, with four overlaps. Every optimal alignment required deleting a full repeated copy in 49% (Base) and 52% (Small). For a filler, estimates were 61% and 64%. Both paired difference intervals included zero. A missing exact pattern can also reflect substitution. These are rates for one selected target per clip and category. They do not measure all words in conversational speech.

![Deletion and pattern absence with uncertainty](docs/Figure_2_Whisper.png)

## Reproduce this release

Use Linux, Python 3.12, FFmpeg and a fresh directory. Allow space for source podcasts and multiple checkpoints. Set up the environment once.

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install torch==2.6.0+cpu --index-url https://download.pytorch.org/whl/cpu
python -m pip install -r extension_requirements.txt
```

Run the original V3 pipeline with one command.

```bash
python run_release.py
```

The wrapper runs the original protocol once, fits the two additional probes separately, runs the paired audit and creates the aggregate snapshot and both figures in local_data/extension. Verify the distributed JSON with `(cd results && sha256sum -c SHA256SUMS)`. The checksum identifies the published artifact. Fresh computations may vary slightly by hardware and upstream availability. Keep local files private. Check the source and environment details below before starting. The same marker prevents reopening a test run.

## Original V3 evaluation and Tiny audit


**Can a speech model estimate how often listeners flag disfluencies in short English podcast clips?** We tested a frozen WavLM encoder with trainable layer weights and measured which disfluencies survived a separate Whisper transcription step.

[Two-page technical report](docs/StutterPilot_v3_Report.pdf) · [Model card](MODEL_CARD.md) · [Analysis plan](PLAN.md)

![Agreement with SEP majority rates and Bland–Altman differences across 40 inferred guests](docs/StutterPilot_v3_Agreement.png)

### Results from one held-out evaluation

| System | Macro-F1 | 95% episode bootstrap CI |
|---|---:|---:|
| Learned layer mix | 0.515 | 0.467–0.565 |
| Final layer | 0.415 | 0.370–0.467 |
| Predict every label | 0.221 | 0.197–0.240 |

On 668 clips from 59 episodes, the mixed model missed 52 of 69 majority-positive blocks. Metadata group f had macro-F1 0.532 (0.467–0.584) and group m had 0.491 (0.428–0.583). Sampling, attribution uncertainty and differences in event frequency limit comparisons.

For 40 inferred guests with eight or more clips, the model averaged 31.16% against 35.21% for the SEP majority. ICC(A,1) was 0.653 (95% guest bootstrap CI 0.469–0.796). Model minus reference averaged −4.05 percentage points, with Bland–Altman limits of −26.88 and +18.79. These wide differences matter for individual interpretation. The denominator is clips. No clinician-rated syllable counts were available.

Per-event vote totals allow an exact comparison between a uniformly chosen pair of SEP votes and the detector against one randomly chosen vote. See [overall and positive agreement](results/votes_test.csv). For word repetition, positive agreement was 73.0% between votes and 56.6% for model versus vote. The counts do not preserve individual annotators across clips. The secondary [overlap](results/overlap.json) involves a later review with access to SEP labels and only nine eligible guest groups. Its agreement cannot establish independent reliability.

### Transcription audit

We decoded 1,151 three-second clips with Whisper tiny.en and used AImpower literal references. We required the corresponding SEP majority, a manually confirmed category and a matching token pattern. Of 883 distinct clips with targets, 39 contributed to both categories.

| Target | Exact pattern absent | Complete deletion required by all minimum-edit alignments |
|---|---:|---:|
| First adjacent repeated 1–4 word unit | 273/363 (75.2%) | 174/363 (47.9%) |
| First um or uh, allowing either to survive | 436/559 (78.0%) | 297/559 (53.1%) |

Pattern loss can also reflect a substitution. The stricter deletion measure is a lower bound under the specified alignment rule. On one public example the literal “i i urge you” became “I urge you”. On another, “uh you know and and and” became “You know and and and”. See [episode intervals](results/asr.csv) and [inclusion counts](results/flow.json). The estimates are specific to isolated clips, the selected benchmark and this decoder.

### Run the released heads on a local file

Use a fresh Linux checkout with Python 3.12 and FFmpeg on PATH. The reference used FFmpeg 7.1.6 and PyTorch CPU. In the project folder run the following.

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install torch==2.6.0+cpu --index-url https://download.pytorch.org/whl/cpu
python -m pip install -r requirements.txt
export STUTTER_WORK="$PWD/local_data"
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
python -m unittest discover -s tests -v
python local_review.py /path/to/permitted.wav local_data/review.csv --transcribe
```

The last command downloads the checksum-verified public backbones on first use. It processes complete, consecutive 3-second windows locally, reports any omitted tail and marks near silence. Omit --transcribe for detection only. An event flag refers to the whole window. Treat draft text and flags as prompts for listening.

### Reproduce the benchmark

Read the source terms and the analysis plan first. Use an empty work directory. Downloads include large podcast files, model weights and the AImpower archive. In the same environment run the following.

```bash
python reproduce.py
python -m pip install matplotlib==3.10.8
python figure.py local_data/agreement.png
```

1. Acquisition uses the 343 recovered episodes listed by checksum in sources.json. The original availability survey attempted all 385. Optional MEDIA_PATH lists local directories of matching Show_EpId.mp3 files. Optional BENCHMARK_ZIP points to the AImpower archive at commit 8731fe109b097acfc1fd4551a1ecbc636fefc599. If a required file changes or disappears, recover the matching authorized source. Do not silently substitute a different podcast edit.
2. rebuild_split.py rebuilds split.csv locally and requires the original sealed SHA-256. The public tree omits row-level manifests, model predictions, rater files and media. Keep the generated files private. Use normal Python with assertions enabled and LF source files.
3. Partition checks enforce disjoint episode, guest proxy, speaker cluster and audio hashes. Feature extraction, the independent transcription audit, development selection and one-shot test evaluation follow. The internal plan predates fitting. Test labels were available in the original public metadata for preparation. They were excluded from model selection.
4. Inspect local_data/run/results and local_data/asr. Compare against results/ and model/seal.json. The TEST_STARTED marker blocks a second evaluation in the same work directory. A fresh replication may differ slightly with decoder builds, hardware and numerical kernels. Model weights and thresholds were frozen before test evaluation. The current reproduction wrapper rebuilds the private manifest before invoking the original sealed scripts.

### Sources and scope

- [Lea et al., SEP-28k](https://arxiv.org/abs/2102.12394) and [Apple dataset](https://github.com/apple/ml-stuttering-events-dataset).
- [Bayerl et al., partitioning and attribution](https://arxiv.org/abs/2206.03400) and [SEP-28k-E metadata](https://github.com/th-nuernberg/ml-stuttering-events-dataset-extended).
- [Sridhar & Wu, Interspeech 2025](https://doi.org/10.21437/Interspeech.2025-2700) and [AImpower benchmark](https://github.com/aimpowered/stuttered-speech-benchmark).
- [WavLM Base Plus](https://huggingface.co/microsoft/wavlm-base-plus) and [Whisper tiny.en](https://huggingface.co/openai/whisper-tiny.en).

Respect each source's use conditions, including original publishers' rights to recordings. No rights to audio are conveyed here.

## Citation and reuse

Rasoli Jokar, A. H. (2026). *StutterPilot: Stuttering detection and speech variability* (Version v2026.12.19) [Computer software]. Zenodo. [https://doi.org/10.5281/zenodo.25430483](https://doi.org/10.5281/zenodo.25430483)

Cite this version to identify the exact code and results. For the project across releases, use [10.5281/zenodo.25430482](https://doi.org/10.5281/zenodo.25430482).

[Download BibTeX](StutterPilot.bib) · [Watch the one-minute demo](https://rasolijokar.github.io/stutterpilot/StutterPilot-60s.mp4) · [Contact](mailto:rasoliam@msu.edu)

The date identifies the software release. The detector and its locked test results remain V3. The built-in 15-second sample has precomputed predictions. It is synthetic. The detector flagged both word repetitions but missed both fillers. Fresh analysis, including reanalysis of the sample, may download about 668 MB of weights. Use a recent desktop browser. For adults 18 and older. Use only your own voice or recordings you have permission to use.

The [MIT license](LICENSE) applies to original code by Amir Hossein Rasoli Jokar. The separate notices for Apple, AImpower and Apache-licensed material remain in effect. Models, third-party software, data and podcast audio retain their respective terms. No podcast recordings are included. Cite the underlying resources separately when you use them.
