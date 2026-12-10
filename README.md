![npm create harper](./README.svg)

<a href="https://npmjs.com/package/create-harper"><img src="https://img.shields.io/npm/v/create-harper" alt="npm package"></a>

## Prerequisites

Before you begin, ensure you have the following tools installed on your machine:

- **Node.js**: `create-harper` requires a LTS version of Node.js, such as v22 or higher. You can download it from [nodejs.org](https://nodejs.org/).
- **Git**: You can install it from [git-scm.com](https://git-scm.com/).
- **Common Build Tools**: On some systems (like Linux or macOS), you might need additional build tools (e.g., `make`, `gcc`, `g++`) to install certain dependencies. These are often included in packages like `build-essential` on Ubuntu or via Xcode Command Line Tools on macOS.

## Scaffolding Your First Harper Project

With NPM:

```bash
npm create harper@latest
```

With Yarn:

```bash
yarn create harper
```

With PNPM:

```bash
pnpm create harper
```

With Bun:

```bash
bun create harper
```

With Deno:

```bash
deno init --npm harper
```

Then follow the prompts!

You can also directly specify the project name and the template you want to use via additional command line options. For example, to scaffold a Harper + Vue project, run:

```bash
# npm 7+, extra double-dash is needed:
npm create harper@latest my-react-app -- --template react-ts

# yarn
yarn create harper my-react-app --template react-ts

# pnpm
pnpm create harper my-react-app --template react-ts

# Bun
bun create harper my-react-app --template react-ts

# Deno
deno init --npm harper my-react-app --template react-ts
```

Currently supported template presets include:

- `vanilla`, `vanilla-ts`
- `react`, `react-ts`, `react-ssr`, `react-ts-ssr`
- `vue`, `vue-ts`, `vue-ssr`, `vue-ts-ssr`
- `nextjs`, `nextjs-ts`

You can use `.` for the project name to scaffold in the current directory.

## Deployment

Every project comes with a GitHub Actions workflow that tests pull requests and deploys to your [Harper Fabric](https://fabric.harper.fast/) cluster when a change merges to `main`. It stores no Harper credential: the deploy job authenticates with GitHub's OIDC identity token, which the cluster accepts under a trust policy.

After you push the new project to GitHub, set that up once from the project, signed in to the cluster as a super user with `harper login`, using the Harper 5.4 CLI or later:

```bash
npm run deploy:setup-ci
```

It creates a deploy-only user and the trust policy on the cluster, and sets the workflow's `HARPER_CLI_TARGET` repository variable. Each project's README covers the rest: going back to an earlier release, staging a release, and what to do when a run is refused.

Every template can also give each pull request its own preview on the cluster, which takes Harper 5.4 or later there and Harper 5.4.3 or later on your machine (5.5.0 or later for `nextjs` and `nextjs-ts`). A new project has no preview workflow until you turn previews on, once, with:

```bash
npm run deploy:setup-previews
```

That runs `harper preview setup`, which sets up the cluster and writes `.github/workflows/preview.yaml`; then commit the workflow to `main`. The workflow runs on `pull_request_target`, which GitHub's default protection blocks for affected public repositories from December 2, 2026, so a public repository needs an Actions event policy that allows that event: setup offers to create it, and the project's README says what to do otherwise. A project created with create-harper 1.14.0 through 1.14.7 from any template but `nextjs` or `nextjs-ts` already has `.github/workflows/preview.yaml`: if it is public, delete the workflow unless you use previews, and allow the event for it if you do. A commit has no `.next` build in it, so for `nextjs` and `nextjs-ts` setup also writes `.github/workflows/preview-build.yaml`, which builds each pull request for the preview workflow to deploy: commit both workflows to `main`. A `nextjs` or `nextjs-ts` project created before those templates had previews has no `deploy:setup-previews` script: run `harper preview setup app=<the deploy workflow's app: value> write_workflow=true build=true` instead, and commit both workflows it writes.

Projects created before this deploy on version tags with a stored `HARPER_CLI_REFRESH_TOKEN`. To move one over, scaffold a new project with the same name, template and package manager, copy its `.github/workflows/deploy.yaml` over yours, run `harper deploy setup=true provider=github-actions project=<the workflow's app: value>`, push, and then delete the old secret.

## Auto-updates

`create-harper` will automatically check for newer versions on npm. If a newer version is available, it will automatically re-run the process using the latest version to ensure you are using the most up-to-date templates and features.

If you wish to disable this behavior, you can set the `CREATE_HARPER_SKIP_UPDATE` environment variable:

```bash
CREATE_HARPER_SKIP_UPDATE=true npm create harper@latest
```

## Shout Out

This project is based largely on the prior work of the Vite team on Create Vite:
https://github.com/vitejs/vite/tree/main/packages/create-vite
