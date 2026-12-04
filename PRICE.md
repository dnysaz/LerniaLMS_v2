# LerniaLMS - Pricing

## Pricing Model

- Billed **per student per month**.
- Each plan has a student and teacher limit; one admin account per school.
- Invoices are paid monthly based on the number of active students.
- The estimated monthly costs below are calculated from each plan's maximum
  student limit.
- Custom pricing is available for institutions with more than 240 students.

## Packages

### Free

- **Rp0** — to try it out
- Up to 10 students
- 1 teacher
- 1 admin account
- Basic features

### Basic

- **Rp5,900 / student / month**
- Up to 30 students
- 3 teachers
- 1 admin account
- 30 students ≈ **Rp177,000 / month**

### Premium (popular)

- **Rp4,900 / student / month**
- Up to 120 students
- 12 teachers
- 1 admin account
- 120 students ≈ **Rp588,000 / month**

### Pro

- **Rp3,900 / student / month**
- Up to 240 students
- 24 teachers
- 1 admin account
- 240 students ≈ **Rp936,000 / month**

## Overview

| Plan    | Price per student / month | Student limit | Teachers | Admin | Estimated monthly (full students) |
| ------- | ------------------------: | ------------: | -------: | ----: | --------------------------------: |
| Free    |                      Rp0  |            10 |        1 |     1 |                               Rp0 |
| Basic   |                   Rp5,900 |            30 |        3 |     1 |                          Rp177,000 |
| Premium |                   Rp4,900 |           120 |       12 |     1 |                          Rp588,000 |
| Pro     |                   Rp3,900 |           240 |       24 |     1 |                          Rp936,000 |

## Notes

- Payment gateway: Midtrans (configure the API and secret keys via `.env`)
- Pricing is displayed on the homepage and at `/price`
- Admin/superadmin can manage subscription tiers
- Custom pricing for large institutions (>240 students)
