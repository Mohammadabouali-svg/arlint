# Security policy

## Supported versions

arlint follows [semantic versioning](https://semver.org). Security fixes go into the latest release only; upgrade to get them. Within a major version, options, rule ids, exit codes and report fields stay compatible.

| Version              | Supported |
| -------------------- | --------- |
| Latest 1.x release   | Yes       |
| Older 1.x releases   | No        |
| 0.x (pre-1.0) builds | No        |

## Reporting a vulnerability

**Please don't report vulnerabilities in public issues, discussions or pull requests.**

Report them privately through GitHub: open the repository's [Security tab and choose "Report a vulnerability"](https://github.com/Mohammadabouali-svg/arlint/security/advisories/new). Only the maintainer can see the report.

A useful report includes:

- the version (`arlint --version`), your OS and your Node.js version,
- the exact command, or the library call, and the config file it used,
- what happened and what an attacker gains from it,
- a minimal reproduction, such as a small locale file or a file name that triggers the problem.

## What happens next

arlint is maintained by one person, so these are goals, not guarantees:

- an acknowledgement within 3 working days,
- an assessment, and a plan or a reason for declining, within 10 working days,
- a fix released as soon as it is ready, with a [GitHub security advisory](https://github.com/Mohammadabouali-svg/arlint/security/advisories) and a CVE where one applies.

Please keep the report private until the fix is released. You'll be credited in the advisory unless you ask not to be.

## Scope

arlint reads locale files and Markdown that may come from anyone: a translation vendor, an AI agent, a pull request's checkout. Their contents and names are untrusted input.

**In scope**, as vulnerabilities:

- **Output injection.** Text from a linted file reaching your terminal in a way that controls it, such as escape sequences that move the cursor or change the window title, or breaking the structure of the JSON or SARIF report.
- **Writing files.** arlint writes only the files it lints, and only with `--fix`. A fix that writes anywhere else, writes a file it couldn't parse, or changes text outside the problem it reports is a vulnerability.
- **Resource exhaustion from crafted input.** A file, a glob or a config that makes arlint hang or use unbounded memory.
- **The release pipeline.** Anything that could let someone other than the maintainer publish a version to npm.

**Out of scope:**

- **What you point it at.** arlint reads with your privileges. Linting a file you can read is not a vulnerability.
- **Development dependencies.** The published package has no runtime dependencies. Advisories in dev tooling don't reach users unless they affect the published files; Dependabot handles them.

## Verifying a release

Releases are published from GitHub Actions through npm trusted publishing, with a signed [provenance statement](https://docs.npmjs.com/generating-provenance-statements) that ties the package to the commit and workflow that built it. To check what you installed:

```sh
npm audit signatures
```

The package's npm page also shows the provenance under "Provenance".
