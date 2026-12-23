# Database migrations

## Current state

- Migration files live in `apps/api/prisma/migrations/`.
- All migration files are committed to Git.
- `prisma migrate lock` uses PostgreSQL.
- `npx prisma migrate status` was run against the local test database. It reported `Database schema is up to date!`.

## Production

- Production starts with `prisma migrate deploy`.
- The API Docker image runs `npx --no-install prisma migrate deploy` before `node src/server.js`.
- Render deploys the exact commit that passed CI.
- Production never runs `prisma migrate dev` or `prisma migrate reset`.

## CI and tests

- CI runs `npx prisma migrate deploy` against the `cruor_test` database before integration and e2e tests.
- Unit tests do not need a database.
- Local status check:

```bash
cd apps/api
DATABASE_URL="postgresql://cruor:testpass123@localhost:54330/cruor_test" \
DIRECT_URL="postgresql://cruor:testpass123@localhost:54330/cruor_test" \
npx prisma migrate status
```

## Ordering

- Migration directory names start with a timestamp.
- Apply migrations only through `prisma migrate deploy`.
- Do not rename or edit an applied migration. Add a new migration instead.
- Review the migration order in a pull request before merge.

## Backward-compatible changes

Use an expand and contract pattern:

1. Add the new table, column, or enum value in one migration.
2. Deploy application code that can work with both old and new schema.
3. Backfill data if needed.
4. Remove old columns or tables in a later migration after the new code is live.

Avoid changes that break an older running instance. Do not drop a column that old code still reads.

## Destructive changes

Review these changes carefully before merge:

- Dropping tables or columns
- Renaming columns
- Changing column types
- Adding non-null columns without defaults
- Large data backfills

For risky changes, take a database backup first and test the migration on a copy of production data.

## Backup and recovery

- Neon provides automated backups and point-in-time restore.
- Before a risky migration, create a manual snapshot or backup.
- Test restore steps in a non-production database.
- If a migration fails, fix it with a new migration. Do not edit a migration that already ran in production.
