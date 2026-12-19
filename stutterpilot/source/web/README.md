# Speech explorer

This folder holds the authored browser code, the synthetic script and the real outputs of a WebAssembly run on that script. Use the deployed app for the assembled assets. The following steps rebuild a local version from the project root after the research run. Use FFmpeg with the flite filter, npm and the Python environment described above.

```sh
python -m pip install onnx==1.17.0
python export_web.py web
python export_asr.py "${PAIR_CACHE:-${STUTTER_WORK:-local_data}/pair}/base" web
python web/sample.py
PYTHONPATH=. python web/mask.py web
node web/qa.mjs  # Node 20 or newer
npm install --ignore-scripts --prefix web/vendor onnxruntime-web@1.21.0 @fontsource/plus-jakarta-sans
cp web/vendor/node_modules/onnxruntime-web/dist/{ort.wasm.min.mjs,ort-wasm-simd-threaded.mjs,ort-wasm-simd-threaded.wasm} web/
cp web/vendor/node_modules/onnxruntime-web/LICENSE web/ONNX-LICENSE.txt
cp web/vendor/node_modules/@fontsource/plus-jakarta-sans/LICENSE web/FONT-LICENSE.txt
cp web/vendor/node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-500-normal.woff2 web/type.woff2
cp results/{StutterPilot_results.json,SHA256SUMS} docs/{Lab_guide.pdf,Figure_1_Primary.png,Figure_1_Agreement.png,Figure_2_Whisper.png,StutterPilot_Report.pdf} web/
cp verbatim/comparison.json web/
curl -fL https://rasolijokar.github.io/stutterpilot/StutterPilot_ASR.zip -o web/StutterPilot_ASR.zip
gzip -9 -n -c web/ort-wasm-simd-threaded.wasm > web/runtime.gz
cp results/overlap.json web/
curl -fL https://rasolijokar.github.io/stutterpilot/StutterPilot-60s.mp4 -o web/StutterPilot-60s.mp4
python -m http.server --bind 127.0.0.1 --directory web 8050
```

Run these commands in Bash from the directory containing run_release.py. The runtime uses the pinned ONNX binary compressed for delivery and verifies the uncompressed SHA-256 before inference. Open http://127.0.0.1:8050 in a modern desktop browser. If local speech synthesis differs, select the supplied sample for a fresh run to see its actual scores. The browser decodes each window twice with the same Whisper Base weights, once with the published StutterPilot adapter active and once with it disabled. Event flags use fixed three-second windows and V3 cutoffs. The research audit uses Transformers on original recordings. The interface highlights missing reference words using longest common subsequence matching. It cannot prove deletion without human review. The stricter research statistic uses all optimal edit alignments.

Analysis runs in a worker. Model weights come from Hugging Face on first run or can be provided as local files. SHA-256 is verified before use. Export files can contain private text. Do not publish them. Keep enough memory free for model copies. The demo includes no patient audio, raw podcast files or rater forms.

## Interpretation

The listening challenge streams publisher-hosted audio on demand. These ten deliberately selected examples cannot estimate accuracy. The human reference is the majority of SEP votes per event. A skipped or uncertain vote leaves all three denominators. The session tracker compares the percentage of flagged windows within one person's recordings. Its example log is fictional. Effort is self-reported. Neither measure estimates percentage of syllables stuttered.

The microphone requires HTTPS or localhost. Spectral views use a Hann window of 512 samples at 16 kHz. The pitch trace uses autocorrelation and can contain octave errors. Sensitivity subtracts the score after muting a slice from its original score. This perturbation can create acoustic artifacts. It cannot tell us the precise instant of a disfluency. Mask generation checks the locally synthesized waveform against shipped scores. If synthesis differs, use the exact deployed synthetic sample for this check.

After rebuilding, verify both transcripts on the synthetic recording with `node web/smoke.mjs /absolute/path/to/pytorch_model.bin /absolute/path/to/model.safetensors` (WavLM Base+ and Whisper Base, respectively). Add `--save` to regenerate the station sample outputs after an intentional change. Browser and CPU floating-point kernels can differ. The paired paper-style results use PyTorch. The sample is only a demonstration.
