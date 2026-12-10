# your-project-name-here

A type-safe [Next.js](https://nextjs.org) app running on Harper via [`@harperfast/nextjs`](https://github.com/HarperFast/nextjs). Your new app is now ready for development!

Because the app runs _inside_ Harper, server-side code (server actions and server components) reads and writes your database directly through the injected `tables` global — no separate API server and no network round-trip.

The starter ships one tiny end-to-end example: a counter stored in a Harper table, read by a server component and incremented by a server action.

## Installation

Make sure you have [installed Harper](https://docs.harper.fast/learn/getting-started/install-and-connect-harper):

```sh
npm install -g harper
```

## Development

Start the app:

```sh
your-package-manager-run-here dev
```

Then open [http://localhost:9926](http://localhost:9926) 🎉

The `dev` script runs `next build` and then serves that build, without hot-module reloading. To see an edit, stop it and run it again.

Click the button — the count persists in Harper across reloads and restarts.

### Define Your Schema

Your tables live in [`schema.graphql`](./schema.graphql). The starter defines a single `Count` table; add your own `@table` types there, then mirror their shape in [`harper.d.ts`](./harper.d.ts) so your server code stays type-safe. (The `@harperfast/schema-codegen` component can also generate these types for you.)

### Access Harper From Server Code

Harper injects `tables` and `transaction` globals into server-side code, so server actions and server components read and write your database directly — no import needed (their types come from [`harper.d.ts`](./harper.d.ts)). Use an atomic `addTo` inside a `transaction` for writes that stay correct when requests overlap across worker threads and replicated nodes (a read-then-write would lose concurrent increments):

```ts
'use server';

export async function getCount(): Promise<number> {
	const record = await tables.Count.get('count');
	return record?.value ?? 0;
}

export async function increment(): Promise<void> {
	await transaction(async () => {
		const record = await tables.Count.update('count');
		record.addTo('value', 1);
	});
}
```

> **Don't** add a top-level `import 'harper'` in these modules. It runs during the Next.js production build (when Next collects page data) and conflicts with the running database — use the injected globals instead.

Put data access in **server actions** (see [`app/actions.ts`](./app/actions.ts)) so that both server _and_ client components can share the same functions. Any action a client can reach is a public endpoint, so add your own authorization checks before shipping mutations that matter.

## Deployment

Your app deploys from GitHub: every pull request runs lint and `next build`, and merging to `main` deploys to your Harper cluster with the included [GitHub Actions workflow](./.github/workflows/deploy.yaml). No Harper password or token is stored in GitHub.

First, head to [https://fabric.harper.fast/](https://fabric.harper.fast/), log in, and create a cluster. Then log your local CLI in to it as a super user:

```sh
harper login
```

### How the workflow authenticates

The workflow deploys with [`HarperFast/deploy-action`](https://github.com/HarperFast/deploy-action), which runs the `harper` CLI with no credentials on it. The CLI authenticates by itself, because:

- the deploy job has `permissions: id-token: write`, so the CLI can ask GitHub for an identity token for the run;
- the `HARPER_CLI_TARGET` repository variable holds your cluster's URL, so the CLI asks for a token addressed to that cluster;
- the cluster holds a **trust policy** that accepts tokens from this repository's `deploy.yaml`, on `main`, in the `production` environment, and lets them act as a deploy-only user.

The CLI trades the token for a one-hour Harper token, and the run prints which policy it used, like `Authenticated as 'my-app-ci-deploy' via OIDC trust policy 'github-actions-my-app'`. Install the CLI in that job and any `harper` command you add works the same way, without adding credentials.

### One-time setup

Push the project to a GitHub repository, then run this from the project on your machine. It needs Harper 5.4 or later (`npm install --global harper`):

```sh
your-package-manager-run-here deploy:setup-ci
```

It creates, on the cluster:

- a role that can run only `deploy_component`, `get_deployment` and `get_job` (to follow the rollout) and `registration_info` (the CLI's version check), and a user in it;
- the trust policy, checked against your `.github/workflows/deploy.yaml` so it matches what a run will present.

With the [`gh` CLI](https://cli.github.com) signed in, it also sets the `HARPER_CLI_TARGET` repository variable; otherwise it prints the command to run. Running it again changes nothing. If something on the cluster already exists and differs, it stops and says what, without changing anything.

Then merge to `main`, or run the workflow from the **Actions** tab, to deploy.

The deploy user can deploy any app on the cluster, so who can deploy comes down to who can merge to `main`. Protect `main` under **Settings → Branches**, and if you want a person to approve each release, add a required reviewer to the `production` environment under **Settings → Environments**.

### What a deploy does

The workflow's test job runs `next build`, and the deploy job uploads the project with that `.next` build, so no build runs on the cluster (building there currently fails; see the note in [`config.yaml`](./config.yaml)). The build stays out of the deploy job, so your dependencies' install and build scripts never run where the OIDC token can be requested. It deploys with `restart=rolling`: each node restarts in turn, so the cluster keeps serving. On Harper 5.4 and later, the run waits for every node, and each node first loads the release in a canary worker and only serves it if it loads. A release that fails to load is rejected, the run fails and names the node, and the previous release keeps serving. On an older cluster, the run passes as soon as the first node has the release.

The deploy step's log names the deployment and its `certification`:

- `certified`: the canary loaded the release.
- `uncertified` or `unavailable`: the release went out without that check, for a reason the [deploy reference](https://docs.harper.fast/reference/v5/operations-api/operations#certifying-a-release-in-a-canary-worker) lists.

### Going back to an earlier release

Each node keeps the releases a deploy replaces. List them, then activate one by putting its `deployment_id` in place of `DEPLOYMENT_ID`; nothing is reinstalled:

```sh
harper list_deployments project=your-component-name-here
harper deploy project=your-component-name-here deployment_id=DEPLOYMENT_ID restart=rolling
```

To have a person decide when a release goes live, deploy with `activate=false` instead: it installs the release without serving it, and prints a `deployment_id` you activate later with the second command above.

### Deploying by hand

```sh
your-package-manager-run-here deploy
```

builds and deploys this directory the same way, as the user you logged in with. It returns once the first node has the release; the response's `restartJobId` is the job that takes it to the others, which `harper get_job id=<restartJobId>` reports on.

Harper packs this directory for the upload without reading `.gitignore`, so `.env` goes to every node, where Next.js loads it when the app starts. `.env.local` and `.env.*.local` go too with a Harper CLI before 5.5.0; from 5.5.0 the CLI leaves them out, and `skip_local_env=false` deploys them. Don't keep deploy credentials, such as `HARPER_CLI_USERNAME` and `HARPER_CLI_PASSWORD`, or local-only secrets in those files. `harper login` saves the CLI's login in `~/.harperdb`, outside the project. The workflow's deploys upload what is committed plus the `.next` build, so env files that exist only on your machine stay out of them.

### Pull request previews

Turn these on and every pull request into `main` from a branch in this repository gets its own running copy of the app, at `https://<branch>.app.<your-cluster-host>/`, with its own branch of your databases. The workflow keeps one comment on the pull request with the URL. Each push updates it, and closing the pull request removes it; a preview that misses that expires after seven days.

A commit has no `.next` build in it, and building on the cluster currently fails, so previews take two workflows: `.github/workflows/preview-build.yaml` runs `next build` for each pull request and uploads the result, and `.github/workflows/preview.yaml` waits for that build and deploys it. A new project has neither, because GitHub runs every workflow in `.github/workflows/`. Harper writes both when you turn previews on, which takes Harper 5.5.0 or later on your machine. The cluster needs only Harper 5.4 or later, as for any preview: the workflows deploy the build with the CLI the deploy action installs, and need nothing newer there.

1. In **Settings → Environments**, create `preview` and `preview-cleanup`, and on each set **Deployment branches and tags** to `main` only. GitHub creates an environment a workflow names with no rules at all, so do this before the first pull request. A private repository needs GitHub Pro, Team or Enterprise for environments.
2. Run this once from the project, signed in as a super user:

   ```sh
   your-package-manager-run-here deploy:setup-previews
   ```

   It runs `harper preview setup` with `build=true`. When there is no `.github/workflows/preview.yaml`, that writes it and `preview-build.yaml`, and stops if a different `preview-build.yaml` is already there. When `preview.yaml` exists, it checks that file instead, and refuses one with a job that runs for forks or checks out the pull request. It creates, on the cluster, a user that can only deploy and drop this app's previews, and trust policies for the workflow's `preview` and `preview-cleanup` environments. It uses the [`gh` CLI](https://cli.github.com) to look up the repository and to set the `HARPER_PREVIEW_TARGET` repository variable the workflows read, so sign `gh` in as someone who can change the repository's Actions variables.
3. Setup's `preview-build.yaml` installs with `npm ci` and builds with `npm run build`. If this project uses another package manager, change its `cache:`, install and build steps to match the test job in `.github/workflows/deploy.yaml`, including any package-manager setup step there. Setup doesn't check that file again.
4. In a public repository, an Actions event policy has to allow `pull_request_target` for `preview.yaml`. Setup offers to create it, or says what to do, as described below.
5. Once setup finishes without an error and, in a public repository, a policy allows the event, commit both workflows to `main`. If setup says instead to commit its workflows in place of different ones on `main`, commit them first, then run setup again to create the policy. `pull_request_target` runs `preview.yaml` as it is on `main`, so previews start once it is there, and a pull request that is already open gets one at its next push. If setup fails, fix what it reports and run it again: it keeps the workflows it wrote and checks them.

A `preview.yaml` that deploys by reference has no build to serve. An earlier `harper preview setup` ignores `build=true` and writes one, and so does `build=false`. On a cluster that loads each release in a canary first, `@harperfast/nextjs` 2.5.2 or later fails that canary, and the preview's deploy fails with `Prebuilt mode is enabled, but <app>/.next does not exist`. Otherwise, or with an earlier version, the deploy reports success and the preview serves nothing. Delete that `preview.yaml` and run setup again with Harper 5.5.0 or later.

To remove it all, previews included, run `harper preview teardown app=your-component-name-here`, then delete `.github/workflows/preview.yaml` and `.github/workflows/preview-build.yaml` from `main`, and the repository variable with `gh variable delete HARPER_PREVIEW_TARGET`. In a public repository, also delete the policy setup created under **Settings → Actions → Policies**, named **Allow Harper previews (preview.yaml)**, or one you made only for this workflow. Leave a policy that other workflows also rely on. Setup refuses a variable left behind that names another cluster, or that names this one in a form the workflow can't use.

`preview-build.yaml` runs on `pull_request`, so it builds the pull request's own code. The starter asks for a read-only token and uses no secrets, but a pull request from a branch here runs its own copy of that workflow, so whoever can push a branch can change what it runs with this repository's Actions access. Keep deploy credentials in environments limited to `main`. `preview.yaml` holds the identity the cluster trusts and never checks out a pull request: it deploys what that build uploaded for the pull request's head commit, from a run in this repository. Either way the pull request's code runs on your cluster, so anyone who can push a branch here, a bot included, can run code there, and Harper doesn't sandbox an app's code. A preview's writes stay in its own database branch, except in the `system` database (users and roles), which can't be branched.

- **Builds:** each preview waits up to 20 minutes for the build of the pull request's latest commit, and fails if that build fails. GitHub doesn't run `pull_request` workflows for a pull request with merge conflicts, so its preview fails until you resolve them and push. The build leaves out `.git/`, `node_modules/`, `.next/cache/`, `.env*.local` and `.npmrc`, and GitHub keeps it for seven days. The cluster installs your dependencies itself, as it does for a deploy.
- **Private repositories:** the cluster doesn't fetch the commit, so it needs no GitHub credential. Setup refuses `credential=true` alongside `build=true`.
- **Public repositories:** `preview.yaml` runs on `pull_request_target`, which [GitHub's default protection](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target) blocks in public repositories from December 2, 2026, unless an Actions event policy allows it: a blocked run fails before any job starts. `preview-build.yaml` runs on `pull_request`, which needs no policy. When `gh` is signed in as an admin of the repository, setup offers to create that policy for the workflow it writes, as long as `main` has that same workflow or none. Otherwise it says why and what to do instead, such as committing its workflows in place of different ones on `main` and running setup again, or changing an existing policy that blocks the event. When it reports that no policy allows the event, check every job in `preview.yaml`, then create one yourself before you commit the workflows: go to **Settings → Actions → Policies**, create a policy with an active enforcement status that targets `.github/workflows/preview.yaml`, and add a **Restrict events** rule that allows `pull_request_target` and every other event the workflow runs on. A repository that never turns previews on doesn't have the workflows, so it needs no policy.
- **Forks:** pull requests from forks get no preview, and the cluster is never called for them. The starter's build job skips them too.
- **Approvals:** to have a person approve each preview, add a required reviewer to the `preview` environment under **Settings → Environments**. Leave `preview-cleanup` without one, so closing a pull request never waits for an approval.

[`harper preview setup`](https://docs.harperdb.io/reference/v5/cli/commands#harper-preview-setup) lists its other options, such as using another domain.

### When a run is refused

If the deploy step fails with a 401, the cluster did not accept the run's token. `harper list_oidc_trust` shows each policy, and an `invalid_reason` when one can't match; the cluster's `oidc-trust` log says which check failed. Rerunning `your-package-manager-run-here deploy:setup-ci` reports a policy that no longer matches the workflow.

### Moving from the earlier workflow

Projects created before this deployed on version tags with a `HARPER_CLI_REFRESH_TOKEN` secret, and don't have this workflow or the `deploy:setup-ci` script. To move one over:

1. Scaffold a new project with the same name and template, using the package manager your project uses (for example `pnpm create harper`), and copy its `.github/workflows/deploy.yaml` over yours.
2. Run the setup from the project, with the `app:` value the copied workflow passes to the deploy action: `harper deploy setup=true provider=github-actions project=<that value>`.
3. Push the new workflow to `main`.
4. Once nothing references it, delete the `HARPER_CLI_REFRESH_TOKEN` secret under **Settings → Secrets and variables → Actions**. The new workflow doesn't read it, so it is only a credential left lying around.

### Private npm dependencies

The cluster installs your dependencies itself. If any come from a private npm registry, give the cluster a read-only token for it once. It is encrypted on your machine, and only the ciphertext is stored:

```sh
harper deploy setup=true provider=npm project=your-component-name-here registry=https://npm.pkg.github.com scope=@your-org
```

Leave out `registry=` and `scope=` for a private package on npmjs.com.

## Keep Going!

For more on building Harper applications, see the [getting started guide](https://docs.harper.fast/).

For more on Harper Components, see the [Components documentation](https://docs.harper.fast/reference/v5/components/overview).
