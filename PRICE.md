# LerniaLMS - Pricing

## Pricing Model

- Dihitung **per student per month**.
- Setiap paket punya batas jumlah student dan teacher; 1 akun admin per school.
- Tagihan dibayar bulanan based on jumlah student active.
- Estimasi biaya bulanan di bawah dihitung dari batas maksimal student pada paket.
- Harga khusus tersedia untuk institusi dengan lebih dari 240 student.

## Packages

### Free

- **Rp0** — untuk mencoba
- Hingga 10 student
- 1 teacher
- 1 akun admin
- Fitur dasar

### Basic

- **Rp5.900 / student / bulan**
- Hingga 30 student
- 3 teacher
- 1 akun admin
- 30 student ≈ **Rp177.000 / bulan**

### Premium (populer)

- **Rp4.900 / student / bulan**
- Hingga 120 student
- 12 teacher
- 1 akun admin
- 120 student ≈ **Rp588.000 / bulan**

### Pro

- **Rp3.900 / student / bulan**
- Hingga 240 student
- 24 teacher
- 1 akun admin
- 240 student ≈ **Rp936.000 / bulan**

## Overview

| Plans   | Harga per student / bulan | Batas student | Teachers | Admin | Estimasi bulanan (student penuh) |
| ------- | ----------------------: | ----------: | ---: | ----: | -----------------------------: |
| Free    |                    Rp0  |          10 |    1 |     1 |                           Rp0  |
| Basic   |                 Rp5.900 |          30 |    3 |     1 |                      Rp177.000 |
| Premium |                 Rp4.900 |         120 |   12 |     1 |                      Rp588.000 |
| Pro     |                 Rp3.900 |         240 |   24 |     1 |                      Rp936.000 |

## Notes

- Payment gateway: Stripe (future enhancement)
- Pricing displayed on homepage and `/price`
- Admin/superadmin can manage subscription tiers
- Custom pricing for large institutions (>240 student)


Payement gateway use midtrans, API KEY SECRET KEY VIA .env