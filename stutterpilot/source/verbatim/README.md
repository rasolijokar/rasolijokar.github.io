# StutterPilot ASR pilot
Amir Hossein Rasoli Jokar · December 2026

[Compare both drafts in your browser](https://rasolijokar.github.io/stutterpilot/#lab) · [Paired results](comparison.json) · [Analysis plan](PLAN.md)

## What was learned

The transcript is generated from the audio, with no reference words, event labels or forced filler insertions at inference. A residual adapter changes the final 512-dimensional hidden state at each decoder step before the standard vocabulary projection. We trained 16,912 parameters on manual literal English transcripts. All existing Whisper Base weights remained frozen. The independent StutterPilot V3 detector marks 3 s windows and cannot localize an event to a word. This is a prototype for research, not a diagnostic tool or an exact verbatim transcript.

## Reproduce

Start from the root of the [full source package](https://github.com/rasolijokar/rasolijokar.github.io/tree/main/stutterpilot/source). The compact download includes the necessary parent modules and reference hashes. Install the pinned CPU environment below. Keep working data local. A fresh run downloads the original source episodes to reconstruct membership unless a locally rebuilt, hash-verified split.csv already exists. Rebuilding from scratch needs FFmpeg and access to the source podcasts. Source drift or missing episodes can prevent an exact reconstruction.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install torch==2.6.0+cpu --index-url https://download.pytorch.org/whl/cpu
python -m pip install -r requirements.txt
PYTHONPATH=. python verbatim/test_asr.py
python verbatim/run.py
```

The runner verifies the original membership hash, uses the frozen AImpower archive and verified Whisper Base files, and writes only to its local workspace except for the rebuilt split.csv. Existing files may be supplied via VERBATIM_SPLIT, BENCHMARK_ZIP and PAIR_CACHE (the directory containing base/). Set STUTTER_WORK to a fresh folder. A run marker blocks accidental repeated evaluation. Compare local_data/verbatim/comparison.json with the published file. The published adapter is in verbatim/adapter.safetensors. The browser export script uses that published adapter. A fresh run may vary slightly with hardware. Do not share the data cache, IDs, audio, transcripts or per-recording outputs.

## Experiment

- Data from [AImpower](https://github.com/aimpowered/stuttered-speech-benchmark) ([Sridhar & Wu, 2025](https://doi.org/10.21437/Interspeech.2025-2700)), revision 8731fe109b097acfc1fd4551a1ecbc636fefc599. Membership inherited by ID from the SEP-28k-E V3 split. Both ASR systems use the same AImpower waveforms, which can differ from the corresponding podcast downloads.
- Train 555 clips from 105 episodes and 100 inferred guests. Development 23 clips from 13 episodes and 13 guests. Evaluation 64 clips from 28 episodes and 28 guests. Exact waveforms, episode IDs, inferred guests and speaker clusters are disjoint across partitions. Identity proxies can be wrong. The benchmark has been used for previous audits, so this exploratory subset is unsuitable for claiming independent benchmark performance.
- English transcription, lowercase literal targets, leading space, no punctuation. Cross-entropy on all next-token targets including end of text. Seed 191226, AdamW, learning rate 0.005, weight decay 0.02, batch size 192 tokens, gradient norm cap 1.0. CPU, 10 epochs. Epoch 6 minimized development token loss. The first evaluation process was interrupted before the first batch completed when a separate export test stopped the shell. The same sealed weights and evaluation code were used for the completed run. No model selection used test scores.
- Greedy decoding, 48-token ceiling and identical English prefix, suppression rules and waveform inputs. Word error rate pools edit errors across clips divided by total normalized reference words. Punctuation and capitalization do not count. Retention requires the first adjacent repeated 1–4 word unit to recur twice together in the draft, or at least one um/uh for a filler clip. The count is per eligible clip. Extra patterns are counted on reference-negative clips. See asr_audit.py for conservative lower bounds. Intervals resample episodes in pairs (10,000 draws). For low event counts the estimates are imprecise.

## Paired outcomes

| Metric | StutterPilot ASR | Whisper Base | Difference in points [95% interval] |
|---|---:|---:|---:|
| Word errors per reference word | 90/330 (27.3%) | 123/330 (37.3%) | −10.0 [−30.1, +2.0] |
| Clips retaining um/uh | 6/9 | 0/9 | +66.7 [+33.3, +100.0] |
| Clips retaining the target repetition | 5/14 | 1/14 | +28.6 [+7.1, +57.1] |
| Extra um/uh | 0/55 | 0/55 | 0.0 [0.0, 0.0] |
| Extra repetition pattern | 3/50 | 4/50 | −2.0 [−9.3, +4.3] |

The word error interval includes zero. Target retention improved in this small sample. Zero observed extra fillers cannot establish zero risk. This experiment did not evaluate individual severity, silent blocks or clinical use. Original and adapted drafts can both contain fabricated or omitted words.
