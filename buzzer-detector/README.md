# Buzzer Detector

Model machine learning untuk membedakan **akun buzzer** (akun yang dipakai berkelompok untuk menggiring opini) dari **pengguna real**, berdasarkan profil akun, pola posting, dan tanda-tanda koordinasi antar akun.

> ⚠️ **Alat bantu penyaringan, bukan vonis.** Model menghasilkan probabilitas dan alasan. Selalu tinjau manual sebelum menyebut sebuah akun buzzer: orang sungguhan yang sangat aktif soal politik bisa terlihat mirip.

## Cara kerja

Setiap akun diubah menjadi 28 fitur dalam tiga kelompok:

| Kelompok | Contoh fitur | Kenapa |
|---|---|---|
| **Profil** | umur akun, rasio follower/following, angka di username, bio, foto profil | Buzzer sering pakai akun baru, mengikuti banyak akun, username acak |
| **Perilaku** | posting/hari, rasio repost, hashtag per posting, keteraturan jeda, sebaran jam aktif, keberagaman kosakata | Buzzer bekerja per "jam tayang" dan mengulang pesan yang sama |
| **Koordinasi** | porsi posting yang teksnya mirip dengan banyak akun lain di jam yang sama; hashtag yang sama diposting serentak; jumlah "rekan" akun | **Sinyal terkuat.** Satu akun bisa terlihat normal, tapi satu tim yang memposting template sama secara serentak sulit disamarkan |

Teks dibandingkan per potongan 4 kata (*shingle*), jadi template yang diberi kata pembuka atau penutup berbeda tetap terdeteksi mirip.

Tiga model dibandingkan (Logistic Regression, Random Forest, Gradient Boosting), lalu yang PR-AUC-nya terbaik disimpan.

## Mulai cepat (pakai data sintetis)

```bash
pip install -r requirements.txt
python generate_synthetic.py --out data
python train.py --accounts data/accounts.csv --posts data/posts.csv --model model.joblib
python predict.py --model model.joblib --accounts data/accounts.csv --posts data/posts.csv --out hasil.csv
```

`hasil.csv` berisi `buzzer_probability`, `kategori` (*kemungkinan besar buzzer / mencurigakan - perlu ditinjau / kemungkinan real*), dan `alasan_utama`, misalnya:

```
ekosa55000693  1.0  kemungkinan besar buzzer  teks mirip dengan banyak akun lain di jam yang sama; terhubung dengan banyak akun berteks serupa; sering mengulang teks sendiri
```

### Hasil di data sintetis

Dengan 2.000 akun (500 buzzer dalam 22 tim, 3% label sengaja dibuat salah), dan data uji berisi **tim buzzer yang tidak pernah dilihat saat training**:

| Model | ROC-AUC | PR-AUC |
|---|---|---|
| Logistic Regression | 0.966 | 0.961 |
| Random Forest | 0.965 | 0.965 |
| Gradient Boosting | 0.962 | 0.968 |

Di dataset baru (seed berbeda): ROC-AUC 0.948, 6 dari 600 akun real salah ditandai, 20 dari 200 buzzer lolos (kebanyakan buzzer "penyamar" yang posting kampanyenya sedikit).

**Angka ini tidak berlaku untuk data asli.** Data sintetis dibuat dengan asumsi saya sendiri tentang perilaku buzzer, jadi model tentu pandai mengenali asumsi itu. Gunanya hanya untuk memastikan pipeline berjalan.

## Memakai data asli

### 1. Format data

`accounts.csv`

| kolom | isi |
|---|---|
| `account_id` | ID unik |
| `username` | |
| `created_at` | tanggal akun dibuat |
| `followers_count`, `following_count` | |
| `bio` | boleh kosong |
| `has_profile_photo` | True/False |
| `label` | **1 = buzzer, 0 = real** (wajib untuk training) |
| `group` | opsional, ID jaringan/tim buzzer. Sangat disarankan, lihat di bawah |

`posts.csv`

| kolom | isi |
|---|---|
| `account_id`, `post_id` | |
| `created_at` | waktu posting (pakai zona waktu yang sama untuk semua) |
| `text` | isi posting, termasuk hashtag dan mention |
| `is_repost` | True/False |
| `likes`, `replies`, `reposts` | |

Kolom bisa diisi dari platform mana pun (X/Twitter, Instagram, TikTok, Facebook), selama dipetakan ke format ini. Ambil data sesuai ketentuan platform dan aturan privasi yang berlaku (mis. UU PDP).

### 2. Mendapatkan label

Ini bagian tersulit sekaligus paling menentukan. Beberapa sumber:

- **Dataset publik**: dataset bot/akun terkoordinasi dari riset akademik, atau arsip operasi informasi yang dirilis platform (mis. *transparency report*).
- **Pelabelan manual**: 2–3 orang menilai tiap akun dengan panduan yang sama, lalu pakai hasil yang disepakati. Mulai dari ±500–1.000 akun.
- **Mulai dari kasus jelas**: kumpulkan akun yang memposting template identik dalam satu kampanye yang sudah terdokumentasi (berita, laporan cek fakta), lalu cari pembanding akun real dari topik yang sama.

Penting: akun real di data training sebaiknya **membahas topik yang sama** dengan buzzernya. Kalau akun real hanya membahas kuliner sementara buzzer membahas politik, model akan belajar "politik = buzzer", bukan pola buzzer yang sebenarnya.

### 3. Kenapa kolom `group` penting

Tanpa `group`, akun dari satu tim buzzer bisa terbagi ke data latih dan data uji. Model lalu cukup menghafal template tim itu, sehingga skornya terlihat jauh lebih bagus daripada kenyataannya. Dengan `group`, `train.py` memastikan tim di data uji benar-benar baru.

### 4. Catatan saat prediksi

Fitur koordinasi dihitung terhadap **semua posting di file yang diberikan**. Hasil paling bermakna jika `posts.csv` berisi banyak akun dari topik dan rentang waktu yang sama (mis. semua akun yang memakai satu hashtag selama seminggu). Satu akun saja tanpa konteks hanya bisa dinilai dari profil dan perilakunya.

## Keterbatasan

- Buzzer terus beradaptasi (parafrase dengan AI, akun lama yang dibeli, jeda acak). Model perlu dilatih ulang berkala dengan data baru.
- Aktivis, fans, dan relawan organik bisa memposting serentak saat ada peristiwa besar. Pakai kategori *perlu ditinjau* dan tinjauan manusia.
- Ambang batas default memaksimalkan F1. Jika salah tuduh lebih merugikan daripada buzzer lolos, naikkan ambangnya.

## Struktur

```
buzzer_detector/features.py   ekstraksi fitur (profil, perilaku, koordinasi)
generate_synthetic.py         generator data contoh
train.py                      training, evaluasi, simpan model
predict.py                    skor akun baru + alasan
```
