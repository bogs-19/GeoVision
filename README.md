# GeoVision

GeoVision mengelompokkan citra satelit ke dalam 10 kelas tutupan dan penggunaan lahan, seperti hutan, sungai, dan permukiman. Kamu bisa membandingkan prediksi **Custom CNN** dan **MobileNetV2** pada gambar yang sama.

[**Coba GeoVision**](https://geovision-pearl.vercel.app/classify) · [GitHub](https://github.com/bogs-19/GeoVision) · [Galeri tampilan](docs/themes/README.md)

Pilih contoh gambar atau unggah JPG/PNG, aktifkan **Compare both models**, lalu klik **Classify image**.

![Hasil klasifikasi citra sungai oleh kedua model](docs/themes/dark-results.webp)

## Cara kerja

- **Browser Mode** menjalankan [TensorFlow.js](frontend/src/predict.ts) langsung di perangkat pengguna. Gambar tetap di browser. Versi publik di Vercel menggunakan mode ini.
- **Flask Mode** mengirim gambar ke [server Python](backend/app.py) melalui `POST /api/predict`. TensorFlow memproses gambar dengan model asli `.keras` dan mengembalikan hasil ke aplikasi.

Kedua mode mengubah ukuran gambar menjadi 96 × 96 piksel RGB. Model menghasilkan probabilitas untuk 10 kelas. Aplikasi menampilkan kelas dengan nilai tertinggi sebagai prediksi.

## Menjalankan di Windows

Buka folder utama `GeoVision` di VS Code. Jalankan semua perintah PowerShell dari folder tersebut. Kedua model sudah tersedia sehingga kamu bisa langsung menggunakannya tanpa melatih ulang atau mengunduh dataset.

### Instalasi pertama

Gunakan Node.js 24 dan npm untuk memasang dependensi frontend.

```powershell
npm ci --prefix frontend
```

Jika ingin menggunakan Flask Mode, pasang Python 3.12 lalu jalankan langkah tambahan berikut.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
```

### Setiap kali membuka kembali project

**Terminal 1 — Frontend React dan Vite**

```powershell
npm run dev --prefix frontend
```

**Terminal 2 — Backend khusus Flask Mode**

```powershell
.\.venv\Scripts\python.exe -m flask --app backend.app run --port 5000
```

Buka [localhost:5173](http://localhost:5173), pilih mode, lalu masuk ke **Classify**. Biarkan terminal tetap berjalan selama aplikasi digunakan. Tekan `Ctrl+C` di masing-masing terminal untuk berhenti.

Untuk mengecek Flask, buka [status server](http://127.0.0.1:5000/api/health). Jika `status` bernilai `ok` dan `loaded` masih kosong, server siap menerima gambar. Flask memuat setiap model saat pertama kali digunakan.

## Hasil evaluasi

Dataset [EuroSAT RGB](https://zenodo.org/records/7711810) terdiri dari 27.000 citra. Sebanyak 18.900 citra digunakan untuk pelatihan, 4.050 untuk validasi, dan 4.050 untuk pengujian.

| Metrik pada data uji | Custom CNN | MobileNetV2 |
| --- | ---: | ---: |
| Akurasi | 62,91% | **93,51%** |
| Presisi makro | 66,81% | 93,23% |
| Recall makro | 61,77% | 93,32% |
| F1 makro | 61,19% | 93,23% |

MobileNetV2 memprediksi 3.787 citra uji dengan benar, sedangkan Custom CNN memprediksi 2.548 citra dengan benar. Persentase pada halaman **Classify** menunjukkan tingkat keyakinan model untuk satu gambar. Akurasi pada tabel dihitung dari seluruh data uji.

[Notebook pelatihan](notebooks/GeoVision_Training.ipynb) · [Hasil evaluasi lengkap](artifacts/model_comparison.csv) · [Contoh gambar](samples/)

## File pendukung

| File | Fungsi |
| --- | --- |
| [convert_models.py](scripts/convert_models.py) | Mengonversi model Keras menjadi [model TensorFlow.js](frontend/public/models/) untuk browser. |
| [prepare_data.py](scripts/prepare_data.py) | Menyiapkan data eksperimen dan contoh gambar untuk frontend. |
| [test_backend.py](tests/test_backend.py) | Menguji API Flask, validasi gambar, dan prediksi. |

## Pengujian dan deployment

Pada pengujian terakhir, situs publik lulus 7 pengujian Chromium. Kedua model mengenali [River.png](samples/River.png) sebagai sungai. Hasil prediksi kelas di browser dan Flask juga cocok pada sampel Forest, Residential, dan River.

Vercel otomatis membangun aplikasi setiap kali ada perubahan di branch `main`. Gunakan folder utama repositori dan [konfigurasi Vercel](vercel.json). Perintah `npm run build --prefix frontend` menghasilkan folder `frontend/dist`.

[Panduan teknis lengkap versi awal](https://github.com/bogs-19/GeoVision/blob/1ff17db62bf528456a494f0416e3bf79adeaf440/README.md) mencakup pengujian, API Flask, konversi model, dan kredit aset.
