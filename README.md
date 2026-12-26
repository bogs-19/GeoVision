# GeoVision

**Satellite Image Classification Using Deep Learning for Land Use and Land Cover Recognition**

GeoVision is an interactive university machine learning practicum built around two trained EuroSAT RGB classifiers. Run both models side by side, inspect all ten probabilities, and compare held-out performance with the training history. The default Browser Mode processes images locally. The optional Flask service runs the original Keras checkpoints.

![GeoVision desktop dashboard with interactive Earth, upload area, and experiment results](docs/themes/light-dashboard.webp)

GeoVision follows your device theme until you select the moon or sun beside the inference selector. Your browser remembers the choice. You can switch between Light Mode and Volcanic Night during classification or while reviewing results.

[Compare the two themes on all five pages](docs/themes/README.md)

## Where to find things

| Path | Contents |
| --- | --- |
| [frontend/](frontend/) | React and TypeScript app, Vite build configuration, npm lockfile and Playwright tests |
| [frontend/public/models/](frontend/public/models/) | TensorFlow.js inference graphs and binary weights served by Vite |
| [backend/](backend/) | Flask API and pinned Python inference dependencies |
| [artifacts/](artifacts/) | Original Keras checkpoints, class order, metrics, training histories, split manifest and figures |
| [notebooks/](notebooks/) | Original training notebook |
| [samples/](samples/) | Ten sample PNGs used in the UI and tests |
| [scripts/](scripts/) | Model export and experiment data preparation |
| [tests/](tests/) | Flask endpoint, input validation and prediction tests |
| [design-references/](design-references/) | Eight original design references |

## Run the browser app

Use Node.js 22.12+ or 24 with npm. From the repository root run

```sh
npm ci --prefix frontend
npm run dev --prefix frontend
```

Open the address Vite prints. Choose **Classify**, pick a sample or drop a single JPG or PNG, choose a model or **Compare both models**, and select **Classify image**. The first prediction downloads the selected weights and initializes TensorFlow.js. Later predictions reuse the loaded graph. The green browser indicator checks model manifests and weight availability. Inference errors appear in the upload panel.

The browser app includes the converted models, local textures, fonts, samples, and experiment data. Training and the original dataset are unnecessary for running it.

![Browser prediction using the River example](docs/themes/dark-results.webp)

## Optional Flask demo

Python 3.12 was tested with TensorFlow 2.22.0 and Keras 3.15.1, matching the framework versions in [the experiment environment](artifacts/environment.json). Windows users can activate the environment with `.venv\Scripts\Activate.ps1`.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
python -m flask --app backend.app run --port 5000
```

Keep Vite running in another terminal. Select **Flask Mode** in the header. Vite proxies requests under `/api` to port 5000. In Flask Mode each prediction sends the image to the configured server. Flask decodes it in memory and caches each model on first use. The development server is intended for the local demo.

| Method | Route | Response |
| --- | --- | --- |
| GET | `/api/health` | Service status and loaded checkpoints |
| GET | `/api/models` | Model metadata, input contract and ordered classes |
| GET | `/api/metrics` | Saved test metrics and training times |
| POST | `/api/predict` | Model key, predicted class, confidence, top three, probabilities by label, inference milliseconds |

```sh
curl -F image=@samples/River.png -F model=mobilenetv2 http://127.0.0.1:5000/api/predict
```

The model keys are `mobilenetv2` (default) and `custom_cnn`. Use still JPEG or PNG images up to 10 MiB and 16 megapixels. Invalid images return 400 and oversized files return 413. Browser timing includes pixel preparation and GPU readback. Flask timing covers the forward pass and readback. Both exclude model loading.

## Experiment and data

[EuroSAT RGB, Helber et al.](https://zenodo.org/records/7711810) contains 27,000 satellite tiles from ten land cover classes. The original 64 × 64 RGB images were split with seed 42 into 18,900 training, 4,050 validation and 4,050 test images. The custom network uses three convolutional blocks followed by global average pooling and a dense head. MobileNetV2 uses a half-width ImageNet backbone, frozen training and selective fine-tuning.

| Saved test results | Custom CNN | MobileNetV2 |
| --- | ---: | ---: |
| Accuracy | 62.91% | 93.51% |
| Correct predictions | 2,548 of 4,050 | 3,787 of 4,050 |
| Macro precision | 66.81% | 93.23% |
| Macro recall | 61.77% | 93.32% |
| Macro F1 | 61.19% | 93.23% |
| Test loss | 1.0886 | 0.1981 |
| Recorded training minutes | 121.42 | 16.13 |
| Parameters | 306,154 | 871,482 |
| Keras checkpoint size | 3.78 MB | 8.65 MB |

MobileNetV2 correctly classified 1,239 more test images, an accuracy gain of 30.59 percentage points calculated from the unrounded scores. It is the default model. The results come from the [training notebook](notebooks/GeoVision_Training.ipynb), [comparison table](artifacts/model_comparison.csv) and [saved metrics](artifacts/metrics.json). See the per-class reports for [Custom CNN](artifacts/classification_report_custom_cnn.csv) and [MobileNetV2](artifacts/classification_report_mobilenetv2.csv).

Per-image confidence is a softmax score. A high score can still accompany a wrong prediction, especially for photos, composite scenes, or imagery outside the training distribution.

![Training curves, confusion matrix and classification report](docs/themes/light-models.webp)

## Model files

| Model key | Flask checkpoint | TensorFlow.js graph | Binary weights |
| --- | --- | --- | ---: |
| `custom_cnn` | [custom_cnn_best.keras](artifacts/custom_cnn_best.keras) | [model.json](frontend/public/models/custom_cnn/model.json) | [1,224,656 bytes](frontend/public/models/custom_cnn/weights.bin) |
| `mobilenetv2` | [mobilenetv2_best.keras](artifacts/mobilenetv2_best.keras) | [model.json](frontend/public/models/mobilenetv2/model.json) | [3,486,280 bytes](frontend/public/models/mobilenetv2/weights.bin) |

Both inference formats are included. Vite copies each model folder to `frontend/dist/models/` during the build. Keep each `weights.bin` beside the manifest that references it.

### Rebuild model and data assets

Run these commands with the backend environment active if the source artifacts change.

```sh
python scripts/prepare_data.py
python scripts/convert_models.py
```

The first script generates `frontend/src/experiment.json` from metadata, reports, histories, the comparison table and split manifest. It crops ten example tiles from the notebook's plotted sample grid into `samples/`. These resampled tiles illustrate the classes and serve as integration fixtures. They cannot reproduce the full test evaluation.

The second script loads each checkpoint with compilation disabled, traces its inference function, freezes its variables, and serializes TensorFlow.js GraphModel topology and binary weights into `frontend/public/models/`. Deploy each JSON and weight file together. This exporter targets these float32 graphs and depends on TensorFlow's version-specific freezing API. New operations or dtypes require renewed compatibility tests.

Both engines resize RGB pixels bilinearly to a float32 batch of shape `[1,96,96,3]` with half-pixel centers. Keep values in the range 0–255. The checkpoints contain the scaling layers. Output order follows [class_names.json](artifacts/class_names.json). JPEG decoding, color handling, GPU precision and browser backends can affect individual predictions.

## Verification

Run from the repository root with the backend environment active. Start Flask and Vite before the browser suite.

```sh
python -m pip install pytest
python -m pytest -q
npm run build --prefix frontend
cd frontend
npx playwright install chromium
npm test
```

For an existing system Chromium installation, use `CHROMIUM_PATH=/usr/bin/chromium npm test`. The parity test compares both models on Forest, Residential and River PNG tiles, requires identical winning classes and checks every probability within 0.001 absolute error. The UI tests cover upload validation, drag and drop, engine selection, comparison, navigation, reduced motion, theme persistence, switching during inference and layout widths. For a local check of the production build, start `npm run preview` in `frontend/`. Run the following in a second terminal from that same folder.

```sh
TEST_URL=http://localhost:4173 npm test
```

PowerShell users can run `$env:TEST_URL = "http://localhost:4173"` before `npm test` and `Remove-Item Env:TEST_URL` afterward. The production suite skips the direct source-module parity check. Run the development suite with Flask to cover both engines.

## Deployment configuration

1. Import this repository with its root directory set to the repository root. The build reads images from sibling directories outside `frontend/`.
2. Use Node.js 24 and the checked-in [Vercel configuration](vercel.json). It installs the lockfile, builds the TypeScript app, serves `frontend/dist` and rewrites the four page routes for client navigation.
3. Leave `VITE_API_URL` unset for browser-only deployment. Open a direct link to `/classify` on a preview deployment and classify a sample with both models. Confirm that model JSON and binary responses load from the deployment.
4. To offer remote Flask inference, deploy the API separately behind HTTPS with a production WSGI server. Set `VITE_API_URL` to its public origin without a trailing slash before building and set `GEOVISION_ORIGINS` on the server to the comma-separated allowed frontend origins. Only public configuration belongs in Vite variables.

## Interface and credits

The Liquid Terrain interface uses React, TypeScript, Tailwind CSS, Motion, Lucide and Recharts. Light Mode uses Alpine Ice surfaces and Volcanic Slag text. Volcanic Night uses charcoal surfaces and Alpine Ice text. Both use Summit Stone details and Lichen Green accents. The Three.js globe uses React Three Fiber and Drei, with a static render for devices lacking WebGL 2. Reflection and distortion effects depend on browser support. Motion-sensitive users can pause rotation or enable reduced motion.

Earth and cloud textures are adapted from public-domain NASA imagery distributed by [earth-visualization 1.1.0](https://www.npmjs.com/package/earth-visualization). The fallback Earth is rendered from the same textures. Inter and Manrope are locally bundled through Fontsource under the SIL Open Font License.
