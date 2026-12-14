# Releases and automatic updates

Installed plugins retain the ID `motero-compliments@optikergerhardt` and request
the public `update.json` on `main`. Each entry points to a versioned GitHub
Release XPI and its exact SHA-256. Zotero uses its normal plugin update checks;
users may also select **Check for Updates** in the Plugins manager. An old 0.1.0
installation already has this feed URL, so it does not require a different ID
or a permanent reinstall process.

1. Work in a focused branch/PR linked to an issue. Update `CHANGELOG.md`,
   `package.json`, `package-lock.json` and `addon/manifest.json` to a new version.
2. Run `npm ci`, `npm test`, `npm run build`, and the isolated native Zotero test.
   Record the actual results and platform limitations in `docs/TESTING.md`.
3. After source and documentation are final, run `npm run release:prepare`.
   This rebuilds the XPI, writes its `dist/SHA256SUMS`, and adds the versioned
   download URL and checksum to `update.json`. Review and commit that manifest.
4. Push the release branch and verify checks for the exact tested commit.
   Publish that commit using the workflow below. Verify that the public XPI
   matches the prepared SHA-256 before activating its download link.
5. Merge the reviewed release PR into `main` and check that the public feed
   contains the new version, download URL and matching SHA-256.
6. Every stable release includes automatic updates. Run the isolated upgrade
   check below from the previous stable XPI and confirm Zotero discovers,
   verifies and activates the new version. Report any pending step explicitly.

Builds sort archive entries, normalize permissions and fix ZIP timestamps so
unchanged inputs produce the same artifact. The preparer refuses to reuse a
version for different bytes. `dist/` stays generated; source, manifest, changelog,
test evidence, PRs, tags and release assets provide the audit trail.

The updater is Zotero's built-in mechanism, not a plugin-created polling or
download service. It preserves Zotero's TLS and artifact-hash verification.

## Publish through GitHub Actions

The **Publish verified release** workflow builds the exact tested source commit,
runs the checks and refuses to upload if its checksum differs from the committed
feed. Its normal GitHub Actions token uploads the assets and publishes the
release; no additional repository secret is required.

```sh
gh workflow run release.yml --ref main \
  -f tag=vMAJOR.MINOR.PATCH -f commit=FULL_TESTED_COMMIT_SHA
```

Choose a fresh version, wait for the workflow to succeed, then run the isolated
public upgrade test below. The workflow does not overwrite existing assets.
This is also the supported publication route when a connector can edit GitHub
metadata but cannot authenticate binary uploads to `uploads.github.com`.

## Isolated upgrade check

```sh
python3 scripts/test-zotero.py /path/to/zotero \
  --upgrade-from /path/to/motero-compliments-previous.xpi
```

This creates a fresh profile, installs the old XPI, requests its actual public
feed and lets Zotero download/verify/install the new version before exercising
the reader. In a managed proxy environment, `--ca-cert /path/to/trusted-root.crt`
can import an existing trusted CA into that temporary profile only; it never
disables TLS verification or modifies a personal Zotero profile.
