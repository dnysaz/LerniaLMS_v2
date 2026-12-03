# Strategi migration produksi

## Prinsip

1. **Migration bersifat immutable.** File di `apps/api/prisma/migrations`
   yang sudah pernah jalan di produksi tidak boleh diubah. Perbaikan dilakukan
   dengan migration baru.
2. **Deploy migration sebelum kode baru** (`prisma migrate deploy`), karena
   kode baru mengasumsikan kolom/index baru sudah ada.
3. **Backward compatible satu versi.** Kolom baru nullable atau punya default;
   penghapusan kolom dilakukan di rilis berikutnya setelah kode lama tidak
   dipakai.
4. **Backup sebelum migration destruktif.** Jalankan `pg_dump` sebelum
   migration yang mengubah unique key, tipe kolom, atau menghapus tabel.

## Alur rilis

```bash
# 1. backup
pg_dump "$DATABASE_URL" --format=custom --file="backup-$(date +%F-%H%M).dump"

# 2. terapkan migration
pnpm db:migrate

# 3. jalankan versi API baru
pnpm --filter @lernialms/api start
```

## Rollback

- **Kode:** deploy image versi sebelumnya.
- **Database:** restore dari dump bila migration tidak kompatibel ke belakang.
  Karena migration tidak otomatis di-rollback, jangan menulis migration yang
  menghapus data tanpa backup.
- Untuk perubahan besar, gunakan pola *expand → migrate → contract*:
  1. tambah kolom baru;
  2. tulis ke dua kolom (dual write) / backfill;
  3. pindahkan pembacaan ke kolom baru;
  4. hapus kolom lama di rilis berikutnya.

## CI

`prisma migrate deploy` **tidak** dijalankan di CI terhadap database produksi.
CI hanya menjalankan `prisma generate`, typecheck, unit test, dan build. Migration
dijalankan sebagai langkah deploy terpisah dengan akses ke database.
