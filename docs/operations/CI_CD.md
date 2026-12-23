# CI and production deployment

## Workflows

- `.github/workflows/ci.yml` runs on pushes to `main`, on pull requests, and by hand.
- `.github/workflows/deploy.yml` runs only after the `CI` workflow succeeds on `main`.

The deploy job checks out the exact commit that CI tested. Render gets that commit ID. Vercel builds the same checkout.

## One-time setup

Create a GitHub environment named `production`. Add required reviewers if you want manual approval before a deploy. The deploy job selects this environment.

In the Vercel project, set Root Directory to `apps/web`. Run the Vercel CLI from the repository root, as the workflow does. Running it inside `apps/web` can add the root directory twice.

Store these values as secrets in the `production` environment:

- `RENDER_API_KEY`: a Render API key. A deploy-only key is enough.
- `RENDER_SERVICE_ID`: the Render service ID, starting with `srv-`.
- `VERCEL_TOKEN`: a Vercel token. Limit it to the frontend project.
- `VERCEL_ORG_ID`: the `orgId` from the linked Vercel project.
- `VERCEL_PROJECT_ID`: the `projectId` from the linked Vercel project.
- `BACKEND_URL`: the public backend URL, with no trailing slash.

Do not put these values in the workflow file.

## Stop duplicate provider deploys

This workflow is the only deploy trigger. Turn off the provider Git triggers, or each push deploys twice:

- Render: open the service, then Settings, then Build & Deploy. Set Auto-Deploy to No. The deploy API call still works. Sending a `commitId` does not turn off auto-deploy.
- Vercel: disconnect the Git integration, or set an Ignored Build Step that skips Git-triggered builds. The CLI deploy still works.

## What the deploy does

1. Confirm CI succeeded for a push to `main`.
2. Check out the tested commit.
3. Call `POST /v1/services/{serviceId}/deploys` on Render with that commit.
4. Poll the Render deploy until it is `live`. Fail on `build_failed`, `update_failed`, `pre_deploy_failed`, `deactivated`, or `canceled`.
5. Verify backend health and database connectivity with `/api/v1/health` and `/api/v1/health/ready`.
6. Pull production settings, build, and deploy the frontend with Vercel CLI from the repository root.
7. Run `vercel deploy --verify`, which fails if the deployed site does not load.
7. Write the deploy results to the GitHub job summary. A failed step fails the workflow.

Only one production deploy runs at a time. A deploy in progress is not canceled. The next deploy waits.

## Migration and recovery

- Production uses `prisma migrate deploy`.
- CI runs migrations against the test database.
- See `docs/operations/DATABASE_MIGRATIONS.md` and `docs/operations/RECOVERY.md`.

## CI requirement

The deploy workflow uses `workflow_run`, so it starts only after CI finishes. The job also checks that CI concluded with `success`. A failed CI run cannot deploy.
