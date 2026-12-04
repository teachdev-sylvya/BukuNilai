# Buku Nilai Guru — SMPN 5 Tangerang

Aplikasi buku nilai untuk guru SMP Negeri 5 Tangerang. Setiap guru masuk dengan PIN masing-masing. Semua isian tersimpan otomatis ke Google Sheet sekolah, dan setiap perubahan bisa dibatalkan lewat tombol **Urungkan**.

## Isi aplikasi

**Untuk guru**
- **Beranda**: jadwal mengajar hari ini dan status agenda.
- **Jadwal**: jadwal mengajar per minggu.
- **Agenda mengajar**: isi materi dan absensi (H/S/I/A) sesuai jadwal.
- **Buku nilai**: nilai harian H1–H10 dengan label tujuan pembelajaran, ASTS, ASAS, nilai rapor otomatis = (2 × rata-rata harian + ASTS + ASAS) ÷ 4, dan deskripsi capaian otomatis yang tetap bisa diubah. Nilai bisa diisi langsung di aplikasi, atau diunduh ke Excel lalu diunggah kembali.
- **Kehadiran**: rekap otomatis dari agenda.
- **Analisis kelas**: sebaran nilai, rata-rata per TP, dan daftar siswa yang perlu remedial.
- **Catatan kasus** siswa.
- **Akun & PIN**: ganti PIN.

**Untuk wali kelas** (menu muncul otomatis bagi guru yang ditetapkan sebagai wali)
- **Leger nilai**: semua mapel di kelasnya, dengan jumlah, rata-rata, dan peringkat. Bisa diunduh ke Excel.
- **Kehadiran, ekskul & catatan wali**: ketidakhadiran bisa diisi otomatis dari agenda guru.
- **Cetak rapor**: satu siswa atau sekelas sekaligus, di kertas F4, huruf 12 pt. Hasilnya bisa disimpan sebagai PDF.

**Untuk wakasek (admin)**
- Progres pengisian nilai per guru.
- Leger semua kelas.
- Data sekolah: guru & PIN, siswa, pembagian tugas, jadwal, wali kelas. Semuanya bisa diimpor dari Excel; format Excel-nya bisa diunduh di aplikasi.
- Pengaturan: tahun pelajaran, semester, KKTP kelas 7/8/9, kepala sekolah, alamat, tanggal rapor.

## Status pemasangan

Server Apps Script **Server Buku Nilai SMPN 5** sudah terpasang dan alamatnya sudah diisi di `index.html`, jadi guru tinggal memilih nama dan memasukkan PIN.

## Cara memasang (sekali saja)

1. Google Sheet **"Database Buku Nilai SMPN 5 Tangerang"** sudah dibuat di Google Drive, lengkap dengan semua tabnya.
2. Di Sheet itu buka **Ekstensi → Apps Script**. Hapus isi yang ada, lalu tempel seluruh isi file `Code.gs` dari repo ini. Simpan. (Fungsi `setup` tidak wajib dijalankan; PIN wakasek awal otomatis 123456.)
3. Klik **Terapkan → Penerapan baru → Aplikasi web**:
   - Jalankan sebagai: **Saya**
   - Yang memiliki akses: **Siapa saja**
   
   Klik **Terapkan**, lalu salin URL yang berakhiran `/exec`.
4. Di repo ini, buka file `index.html`, cari baris:
   ```js
   const API_URL = "";
   ```
   Tempel URL tadi di antara tanda kutip, lalu simpan (commit).
5. Aktifkan GitHub Pages: **Settings → Pages → Branch: main / (root)**. Aplikasinya akan ada di `https://teachdev-sylvya.github.io/bukunilai/`.

## Mulai pakai

1. Buka aplikasinya, pilih **Wakasek Kurikulum**, lalu masuk dengan PIN awal **123456**. Segera ganti PIN di menu Akun & PIN.
2. Di **Pengaturan**, isi tahun pelajaran, semester, KKTP, nama dan NIP kepala sekolah, alamat sekolah, dan tanggal rapor.
3. Di **Data Sekolah**, impor secara berurutan: guru (PIN dibuat otomatis, dan daftar PIN bisa diunduh atau disalin untuk WhatsApp), siswa, pembagian tugas, jadwal, lalu wali kelas.
4. Bagikan link aplikasi dan PIN ke masing-masing guru.

## Sambungan ke OSIS LIMATA (Catatan OSIS untuk wali kelas)

Pelanggaran atribut dan keterlambatan yang dicatat di aplikasi **OSIS LIMATA** tampil di menu wali kelas, tab **Catatan OSIS**. Setiap wali kelas hanya melihat kelasnya sendiri. Catatan ini **tidak** tercetak di rapor.

Pemasangan (sekali saja):
1. Tempel `Code.gs` terbaru di Apps Script, lalu **Terapkan → Kelola penerapan → Edit → Versi baru**.
2. Di editor Apps Script, pilih fungsi **izinkanOsis** lalu **Jalankan**, dan izinkan akses "menghubungi layanan luar".
3. Di Buku Nilai, masuk sebagai wakasek → **Pengaturan → Sambungan OSIS LIMATA**, isi **PIN pembina OSIS**, klik **Simpan & uji**.

PIN pembina disimpan di server Buku Nilai (Script Properties) dan tidak pernah dikirim ke aplikasi guru.

## Catatan

- Jika internet putus, isian disimpan dulu di perangkat dan dikirim otomatis saat sinyal kembali (lihat label "Tersimpan ✓" di kanan atas).
- Mapel agama: siswa otomatis hanya muncul di mapel agama yang sesuai dengan agamanya.
- Saat `Code.gs` diubah, perbarui penerapannya di **Terapkan → Kelola penerapan → Edit → Versi baru**, agar URL tetap sama.
- Kode sumber ada di folder `src/`. File `index.html` dibuat dengan `bash build.sh`.
