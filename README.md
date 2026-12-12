# BagiPangan

Aplikasi web untuk berbagi makanan berlebih yang masih layak kepada warga sekitar.

**Link aplikasi:** https://bagipangan.ai.studio

## Masalah
Makanan berlebih dari warung, acara, atau rumah tangga sering terbuang karena pemiliknya tidak tahu harus memberikannya kepada siapa. Pembagian lewat grup chat mudah tenggelam dan ketersediaannya tidak jelas.

## Tujuan
- Mengurangi sampah makanan.
- Membantu warga sekitar mendapatkan makanan layak.
- Membuat proses berbagi lebih cepat dan tertata.

## Fitur
- Posting makanan: nama, porsi, alamat, kontak, dan batas waktu konsumsi.
- Daftar makanan berstatus Tersedia, Diklaim, atau Kedaluwarsa.
- Klaim makanan dengan kode pengambilan.
- Penghitung total porsi terselamatkan.

## Tech Stack
- HTML, Tailwind CSS, JavaScript
- localStorage untuk penyimpanan data
- Google AI Studio (Gemini) untuk pengembangan
- Google Cloud Run untuk hosting

## Cara Menggunakan
1. Buka link aplikasi.
2. Isi form untuk membagikan makanan.
3. Pilih makanan yang tersedia, lalu klik **Klaim**.
4. Tunjukkan kode pengambilan kepada pemberi makanan.

## Keterbatasan
Data hanya tersimpan di browser masing-masing pengguna, sehingga postingan belum bisa dilihat dari perangkat lain. Kode pengambilan juga belum bisa diverifikasi antarperangkat.

## Pengembangan Selanjutnya
- Database bersama dan login pengguna.
- Peta lokasi makanan terdekat.
- Notifikasi makanan baru.
