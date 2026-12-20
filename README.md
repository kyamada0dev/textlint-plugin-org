[![Build](https://github.com/kyamada0dev/textlint-plugin-org/actions/workflows/build.yml/badge.svg)](https://github.com/kyamada0dev/textlint-plugin-org/actions/workflows/build.yml)
[![test](https://github.com/kyamada0dev/textlint-plugin-org/actions/workflows/test.yml/badge.svg)](https://github.com/kyamada0dev/textlint-plugin-org/actions/workflows/test.yml)
[![lint](https://github.com/kyamada0dev/textlint-plugin-org/actions/workflows/lint.yml/badge.svg)](https://github.com/kyamada0dev/textlint-plugin-org/actions/workflows/lint.yml)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)

# textlint-plugin-org

Add Org mode support for [textlint](https://github.com/textlint/textlint 'textlint').

What is textlint plugin? Please see https://github.com/textlint/textlint/blob/master/docs/plugin.md

## Try run by Docker

```shell
$ docker run -v "$(pwd)":/work \
             -w /work \
             --rm -it ghcr.io/kyamada0dev/textlint-plugin-org \
             textlint \
             --plugin org \
             --rule textlint-rule-preset-ja-technical-writing \
             *.org
```

## Install

Requires Node.js 22.12 or later.

Install the tarball attached to a [GitHub Release](https://github.com/kyamada0dev/textlint-plugin-org/releases):

```shell
$ npm install https://github.com/kyamada0dev/textlint-plugin-org/releases/download/v0.4.0/textlint-plugin-org-0.4.0.tgz
```

The release tarball contains the built `lib/`. Installing from the Git
repository (`github:kyamada0dev/textlint-plugin-org`) does not build it, so
use the release URL.

`npm install textlint-plugin-org` installs the original plugin from the npm
registry (0.3.5 or earlier), not this version.

## Usage

Via `.textlintrc`(Recommended)

```json
{
  "plugins": ["org"]
}
```

```shell
$ textlint test.org
```

Via CLI

```shell
$ textlint --plugin org test.org
```

## Test

```
$ npm run test
```

## Lint

```
$ npm run lint
```

## Release

1. Raise the version in a pull request (`npm version <version> --no-git-tag-version`)
   and merge it.
2. Tag the merge commit on `main` with the same version and push the tag:

   ```
   $ git tag v<version>
   $ git push origin v<version>
   ```

The Release workflow tests the package, checks that the tag matches the
version in `package.json`, packs it, tests the tarball with textlint, and
attaches it to a new GitHub Release. A published release is never replaced;
publish a fix as a new version.
