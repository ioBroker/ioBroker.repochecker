# Adapter repository checker

This is a code for frontend and back-end of the service <https://adapter-check.iobroker.in/>

If you want to add your adapter to the public ioBroker repository, all tests on this page must be OK.

## How to test via cli (standard tests accessing repository data)

When running the repository checker via the command line, you **need** to add the repository as parameter, while the branch parameter (`master/main/dev`) is optional. If this parameter is omitted, the `default` branch (typically master / main) will be checked.

```
npx @iobroker/repochecker <repo> [branch]`
```

## How to test via cli using local mode

> [!NOTE]  
> local mode feature is experimental and untested. 

For extra debugging outputs you can pass the `--debug` parameter.

For a local test you can pass the `--local` parameter. Most of the files are read locally.
The link to the GitHub repository is still necessary because data from the project settings on GitHub is also checked.

Example:

`npx @iobroker/repochecker https://github.com/ioBroker/ioBroker.repochecker --local`

## Using a GitHub token

Unauthenticated requests to the GitHub API are rate limited. To raise the limit you can provide a
[GitHub personal access token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)
located in a file via the `--env <file>` parameter. The file must exist and use the standard environment file format
(e.g. `.env`). Only the `GITHUB_TOKEN` variable is read from it - all other content is ignored and the
file is **never** loaded into the process environment.

```
npx @iobroker/repochecker <repo> [branch] --env <file>
npx @iobroker/repochecker <repo> [branch] --env=<file>
```

Behavior:

* If the file does not exist or cannot be parsed, an error is logged and the checker exits with a non-zero status.
* If `GITHUB_TOKEN` is missing or empty, a warning is logged and processing continues as if `--env` had not been specified.
* If `GITHUB_TOKEN` does not match the expected token format, a warning is logged but the token is used anyway.

Example `.env` file:

```
GITHUB_TOKEN=ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

## Changelog
<!--
	Placeholder for the next version (at the beginning of the line):
	### **WORK IN PROGRESS**
-->
### **WORK IN PROGRESS**
* (typhosj) Fix W5042 false positive: adapters with `common.onlyWWW` may list the packages of their bundled browser code in devDependencies
* (typhosj) Fix W5042 false positive: imports with a URL scheme such as Vite's `virtual:` modules are no longer reported as missing packages
* (mcm1957) update of @iobroker/testing and @iobroker/legacy-testing required.

### 5.24.4 (2026-11-27)
* (mcm1957) Retry workflow run data fetch on transient HTTP 502/503/504 errors to avoid false W3039 warnings
* (mcm1957) Fix false download failures for large repos: fall back to raw.githubusercontent.com when jsdelivr returns HTTP 403 "Package size exceeded" instead of retrying 3 times with 30s delays
* (mcm1957) Improve download logging: retry warnings now include the full error detail; jsdelivr→GitHub fallback is logged at warn level
* (mcm1957) Detect GitHub API rate limits (HTTP 403/429 with rate-limit headers) and retry up to 3 times after the reset delay, with a warning log for each retry

### 5.24.3 (2026-11-21)
* (mcm1957) Object checker: `enums` is now accepted as a valid root key (fixes false positive E3006)
* (mcm1957) A typo at 1068 has been fixed
* (mcm1957) Dependency tables now support a `skipModes` attribute to skip checks when the adapter's `common.mode` matches one of the listed modes

### 5.24.2 (2026-11-12)
* (mcm1957) Handling of src-webcomponents directory added

### 5.24.1 (2026-11-11)
* (mcm1957) Some stateroles have been corrected 
* (mcm1957) Fix S4050 false positive: copyright check in README.md now only applies to lines within the Changelog section (see: #1194)
* (mcm1957) Fix W5042 false positive: TypeScript declaration files (*.d.ts) are no longer scanned for runtime dependencies (see: #1151)
* (mcm1957) Make E1068 "common.keywords" must not contain ... an error

### 5.24.0 (2026-11-09)
* (@copilot) jsDelivr file downloads retry transient errors and HTML responses received for JSON files. see: #1201
* (@mcm1957) Wildcard support added for source directory exclusions; all `src-*` entries replaced by a single `src-*` pattern (fixes false positive E9507 for directories like `src-web`). see: #1209
* (@copilot) Workflow runs still in progress are now awaited (max. 10 minutes) before logs are analyzed; "could not retrieve log" messages mention if the workflow is still in progress. see: #1214

[Older changelogs can be found there](CHANGELOG_OLD.md)

## License

The MIT License (MIT)

Copyright (c) 2014-2025 Denis Haev <dogafox@gmail.com>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN

THE SOFTWARE.
