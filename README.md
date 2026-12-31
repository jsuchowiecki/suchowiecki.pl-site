# suchowiecki.pl

Personal site and engineering portfolio of Jędrzej Suchowiecki. It is a static [Astro](https://astro.build) site, so the server only hosts files.

## Development

Requires the Node.js version in `.nvmrc`.

```sh
npm ci
npx playwright install chromium firefox webkit
npm run dev      # local server, drafts included
npm run verify   # all checks: format, types, build, dist, browser tests
npm run record-run   # the same checks, timed for the chart of the last run
```

Checks run on your machine. `npm ci` installs a pre-push hook that runs `npm run verify` and stops the push when a check fails. The public copy of the repository runs the same checks in GitHub Actions on every push to `main` and on pull requests.

## Content

- `src/content/experience/*.yaml`: jobs, taken from the CV.
- `src/content/case-studies/*.mdx`: case studies. Copy `template.mdx` to start one.

A case study is built only when `draft` is `false` and `confidentialityReviewed` is `true`. The build fails if one of its four sections is missing.

## Releases

`npm run deploy` runs every check, shows what is on the server, asks before it uploads, and then tests the live site. It publishes a trial with `noindex`. `npm run deploy -- --public` is the real release: it works only from `main`. Both fail while a page has a placeholder or a sentence marked `[?]`.

First setup, on a Mac:

1. Copy `.env.example` to `.env` and fill it in from the OVH panel.
2. Save the SFTP password in the Keychain. The command asks for it, so it does not end up in the shell history:
   `security add-generic-password -s suchowiecki.pl-sftp -a <SFTP user> -w`
3. Run `sftp -P <port> <SFTP user>@<host>` once, compare the server's fingerprint with the one OVH gives, and accept it.

To go back to an older version, check out its commit and run the same command.
