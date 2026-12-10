import { frameworks } from './frameworks.js';

/** Width of each template-name column in the "Available templates" list. */
const COLUMN_WIDTH = 20;

/**
 * One color-coded line per framework, listing its variants in aligned columns. Derived from the
 * template catalog (via {@link frameworks}) so new templates appear in `--help` automatically.
 */
const availableTemplates = frameworks
	.map((framework) =>
		framework.color(
			framework.variants.map((variant) => variant.name.padEnd(COLUMN_WIDTH)).join('').trimEnd(),
		)
	)
	.join('\n');

/**
 * The help message displayed when using the --help flag or on invalid input.
 * @type {string}
 */
export const helpMessage = `\
Usage: create-harper [OPTION]... [DIRECTORY]

Create a new Harper project in JavaScript or TypeScript.
When running in TTY, the CLI will start in interactive mode.

All options are optional:
  -t, --template NAME                   use a specific template
  -i, --immediate                       install dependencies and start dev
  -o, --overwrite                       if a directory already exists, clear it out before applying the new template
  -s, --skipInstall                     skip the dependency installation step
  --interactive / --no-interactive      force interactive / non-interactive mode
  -v, --version                         print out the version of the create-harper templates
  -h, --help                            display this help message

If you are going to deploy your application to https://fabric.harper.fast/, you can choose to specify your:
  -c, --deploymentURL                   The https://fabric.harper.fast/ URL where you will host your application
                                        For authentication, use "harper login" in your project directory.

Projects deploy from GitHub Actions when a change merges to main. After pushing the project to GitHub, run
its "deploy:setup-ci" script once to let the workflow deploy to your cluster (see the project's README).

Pull requests can each get a preview on your cluster, which needs Harper 5.4 or later there and Harper 5.4.3 or
later on your machine (5.5.0 for the nextjs templates, whose previews deploy a build). Run the project's
"deploy:setup-previews" script once to turn that on. Harper then writes the preview workflow for you to commit, and
for the nextjs templates a build workflow to commit with it. A public repository must first allow
pull_request_target, which GitHub blocks by default from December 2, 2026; setup offers to create the policy that
allows it.

Available templates:
${availableTemplates}`;
