# Production migration strategy

## Principles

1. **Migrations are immutable.** Files in `apps/api/prisma/migrations` that
   have already run in production must not be edited. Fix issues with a new
   migration instead.
2. **Deploy migrations before the new code** (`prisma migrate deploy`), because
   the new code assumes the new columns/indexes already exist.
3. **One version of backward compatibility.** New columns are nullable or have
   a default; column removal happens in a later release after the old code is
   no longer in use.
4. **Back up before destructive migrations.** Run `pg_dump` before any
   migration that changes a unique key, a column type, or drops a table.

## Release flow

```bash
# 1. backup
pg_dump "$DATABASE_URL" --format=custom --file="backup-$(date +%F-%H%M).dump"

# 2. apply migrations
pnpm db:migrate

# 3. run the new API version
pnpm --filter @lernialms/api start
```

## Rollback

- **Code:** deploy the previous image version.
- **Database:** restore from the dump if the migration is not backward
  compatible. Because migrations are not automatically rolled back, never write
  a migration that deletes data without a backup.
- For large changes, use the *expand → migrate → contract* pattern:
  1. add the new column;
  2. write to both columns (dual write) / backfill;
  3. move reads to the new column;
  4. drop the old column in the next release.

## CI

`prisma migrate deploy` is **not** run in CI against the production database.
CI only runs `prisma generate`, typecheck, unit tests, and build. Migrations run
as a separate deploy step with access to the database.
