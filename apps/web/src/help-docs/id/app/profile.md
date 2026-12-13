# Profil lembaga

## Untuk apa halaman ini

Halaman ini menyimpan identitas sekolah, aturan pola ID yang Anda buat sendiri, dan data profil admin sekolah.

## Bagian identitas sekolah

1. Perbarui nama sekolah, alamat, telepon, dan email sekolah.
2. Isi alamat di kotak teks, bukan di satu baris, karena alamat biasanya panjang.
3. Simpan. Perubahan tampil di dasbor dan di portal sekolah.

## Bagian pola ID siswa dan guru

1. Klik tombol buat pola. Satu modal dipakai untuk siswa dan guru, dengan tab terpisah.
2. Susun pola dari bagian yang bisa dipilih: nomor urut, tahun, kode kelas, dan teks tetap.
3. Pilih jumlah digit nomor urut, misalnya 3 digit menjadi `001`.
4. Nomor urut boleh dipakai lebih dari satu kali dalam satu pola. Misalnya `{seq:3}.{seq:2}` menjadi `001.01`.
5. Lihat pratinjau sebelum menyimpan. Contoh pratinjau memakai kode kelas dan tahun berjalan.
6. Klik simpan dan terapkan di modal. Pola tersimpan untuk kedua peran sekaligus.
7. Simpan halaman satu kali lagi di bagian bawah bila ada perubahan lain.

## Aturan pola yang harus dipenuhi

- Pola wajib berisi nomor urut. Tanpa nomor urut, pola ditolak.
- Panjang pola paling banyak 40 karakter.
- Lebar nomor urut 1 sampai 6 digit.
- Contoh pola yang sah: `{seq:3}`, `001.{seq:3}.{year}`, `{year}{class}{seq:3}`, `{seq:3}.{seq:2}`.

## Tombol simpan dan terapkan

- Simpan biasa hanya menyimpan pola. ID akun lama tidak berubah.
- Simpan dan terapkan menulis ulang ID semua akun yang sudah ada mengikuti pola baru, dalam satu proses. Periksa contoh di pratinjau dengan teliti sebelum memakai tombol ini.

## Kalau ada masalah

- Pola ditolak: nomor urut belum dimasukkan, atau panjangnya lebih dari 40 karakter.
- ID tidak berubah setelah pola disimpan: pakai simpan dan terapkan, atau ubah hanya untuk akun baru.
- Siswa masih memakai format lama `std-kodekelas-001`: pola siswa belum aktif. Simpan pola, lalu terapkan bila perlu.
- Contoh di halaman [Kelas](/app/classes) tidak berubah: muat ulang halaman setelah menyimpan pola.

## Halaman terkait

- [Kelas](/app/classes)
- [Siswa](/app/students)
- [Guru](/app/teachers)
- [Portal sekolah](/app/school-site)
- [Pengaturan admin](/app/settings)
