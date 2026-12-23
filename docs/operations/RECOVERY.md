# Recovery

## Deployment failure signals

- The GitHub Actions workflow fails.
- Render shows `build_failed`, `update_failed`, `pre_deploy_failed`, `canceled`, or `deactivated`.
- Vercel reports a failed deployment.
- `GET /api/v1/health` does not return 200.
- `GET /api/v1/health/ready` returns 503.

The deploy workflow writes the Render deploy ID, Vercel deployment URL, and failure reason to the GitHub job summary.

## Backend rollback

1. Open the Render service.
2. Roll back to the previous live deploy, or trigger a deploy for the previous commit SHA.
3. Run `GET /api/v1/health` and `GET /api/v1/health/ready`.
4. Check application logs.

Migrations are forward-only. If a migration caused the failure, create and deploy a new migration that fixes the schema.

## Frontend rollback

1. Open the Vercel project.
2. Promote the previous production deployment, or run `vercel rollback`.
3. Load the production URL and check the browser console.

## Database recovery

1. Restore Neon to a point before the bad change.
2. Re-run `prisma migrate deploy` if needed.
3. Verify `GET /api/v1/health/ready` returns 200.
4. Run the important API smoke tests.

Test restore steps in a non-production database before you need them in production.

## Post-recovery checks

- Backend health endpoint returns 200.
- Backend readiness endpoint returns 200.
- Frontend loads.
- Database queries work.
- No new errors in Render or Vercel logs.

## Investigate a failed Render deployment

1. Open Render and select the service.
2. Open the failed deploy.
3. Read the build log first. Look for `npm ci`, Prisma, or Docker errors.
4. Read the runtime log next. Look for missing environment variables, port errors, or database connection errors.
5. Check the deploy status: `build_failed`, `update_failed`, `pre_deploy_failed`, `canceled`, or `deactivated`.
6. Check `/api/v1/health` and `/api/v1/health/ready`.
7. Check `RENDER_SERVICE_ID`, `RENDER_API_KEY`, `DATABASE_URL`, and `DIRECT_URL`.
8. Fix the cause and redeploy the same commit or a new commit.

If the failure is `pre_deploy_failed`, the migration failed. Do not edit the applied migration. Add a new migration that fixes the schema.

## Investigate a failed Vercel deployment

1. Open Vercel and select the project.
2. Open the failed deployment.
3. Read the build log. Look for missing environment variables, TypeScript errors, or dependency errors.
4. Check that `NEXT_PUBLIC_API_URL` is set for Production, Preview, and Development.
5. Check the runtime or function logs if the build succeeded but the site fails.
6. Run `vercel logs` if you use the CLI.
7. Fix the cause and redeploy.
8. If needed, promote the previous successful deployment.

## Handle a failed database migration

1. Do not edit a migration that already ran.
2. Run `npx prisma migrate status` against the affected database.
3. Read the database error.
4. Fix the issue in a new migration.
5. Test the migration on a copy of the database first.
6. Run `prisma migrate deploy` again.
7. Verify `/api/v1/health/ready` returns 200.

If the failed migration changed data, restore a backup before applying the fix.

## Restore the database from a backup

1. Use Neon point-in-time restore or a manual backup.
2. Restore to a time before the bad change.
3. Create or update `DATABASE_URL` and `DIRECT_URL` if the restored database has a new connection string.
4. Run `prisma migrate deploy` if needed.
5. Verify `/api/v1/health/ready` returns 200.
6. Run the important API smoke tests.
7. Check that inventory, requests, transfers, and donations look correct.

Test restore steps in a non-production database before you need them in production.

## Roll back an application deployment

Backend:

1. Open Render.
2. Roll back to the previous live deploy, or trigger a deploy for the previous commit SHA.
3. Check `/api/v1/health` and `/api/v1/health/ready`.
4. Check application logs.

Frontend:

1. Open Vercel.
2. Promote the previous production deployment, or run `vercel rollback`.
3. Load the production URL.
4. Check the browser console and network requests.

If the rollback needs an older database schema, restore the database too.

## Rotate compromised secrets

1. Create new values for the compromised secret.
2. Update the secret in Render, Vercel, or GitHub.
3. If the database password changed, update `DATABASE_URL` and `DIRECT_URL`.
4. Redeploy the backend and frontend.
5. Revoke old refresh tokens or sessions if needed.
6. Check logs for failed authentication or connection errors.
7. Remove the old secret from any local files or notes.

Do not commit secret values to Git.

## Restore service after a dependency failure

1. Check the provider status page.
2. Check application logs for timeout, connection, or authentication errors.
3. If Redis is down, set `REDIS_ENABLED=false` and redeploy, or wait for Redis to recover.
4. If the database is down, wait for recovery or restore from backup.
5. Restart the Render service if connections are stuck.
6. Verify `/api/v1/health` and `/api/v1/health/ready`.
7. Run important API smoke tests.
8. Check that background jobs resume after Redis returns.
