# Versions and releases

Only Git tags in the form `vMAJOR.MINOR.PATCH` define releases. Use three decimal numbers without leading zeros. Annotated and lightweight tags both work. The two private `package.json` files are neither read for the app version nor rewritten by builds.

## Check a build

The home footer shows the version and marks development builds with `dev`. The host's **Game menu → About** shows the full string, also available by hovering over the footer version. The multiplayer lab is [enabled separately](../README.md#rehearse-a-multiplayer-game).

| Checkout | Example `fullVersion` |
| --- | --- |
| Before the first reachable release tag, 14 commits | `0.0.1-dev.14+abc1234` |
| Exactly on `v2.1.0` | `2.1.0` |
| Three commits after `v2.1.0` | `2.1.1-dev.3+abc1234` |
| No Git history or supplied metadata | `0.0.0-dev` |

Run `npm run version:info` at the root to inspect the current checkout. [The helper](../server/version.js) uses `git describe` with only valid release tags. Between tags it increments the patch of the nearest reachable release and adds the commit distance and short SHA. Before the first release it counts all commits reachable from `HEAD`. Fetch full history and tags for accurate counts. Restart Express and Vite after changing commits or tags; rebuild any static client.

`GET /api/version` returns `version` (numeric core), `buildMetadata` (development suffix or an empty string), `fullVersion` (both combined), `gitSha`, `gitBranch` and `buildDate`. The timestamp is set once in CI or at local startup, not per request. Missing Git details are `unknown`; an unavailable build date is `null`.

## Publish a release

Choose a new major for breaking changes, minor for compatible features or patch for fixes. From a clean checkout of the intended release commit, check `git log -1`, then create and push **one** tag. For example:

```bash
git tag v2.1.0
git push origin v2.1.0
```

The [release workflow](../.github/workflows/version-release.yml) verifies that the pushed tag is valid and points to the checked-out commit. It runs tests, builds the client, publishes Docker images tagged `2.1.0` and `latest`, and creates a GitHub Release with notes and a `jeopardy-v2.1.0.tar.gz` archive. Image publishing requires `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` in Actions secrets.

The archive includes the built client in `public/` and a matching `server/build-info.json`. Extract it, run `npm ci --omit=dev`, then `npm start` with Node 22.12 or later. No Git checkout is needed.

## How metadata reaches the app

The [development workflow](../.github/workflows/build-dev.yml) builds and tests pull requests to `master` and pushes to `master`, `develop` and `feature/*`. Only branch pushes publish branch images. Both workflows check out full history and run `node server/version.js --env` once, passing the pushed tag as an extra argument for releases.

`VERSION` carries the full string. `GIT_SHA`, `GIT_BRANCH` and `BUILD_DATE` travel with it to the [Docker builds](../DOCKER.md#build-metadata). Vite embeds the version at build time; Express reads the same metadata at startup. Without supplied metadata, local Vite and Express use Git directly. `npm test` exercises tag handling in a temporary repository, without touching your tags.
