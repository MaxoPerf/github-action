<img src="https://raw.githubusercontent.com/MaxoPerf/github-action/main/logo.png" alt="MaxoPerf logo" width="96" height="96">

# MaxoPerf Load Test

**Keep load and performance tests in git.** This action syncs `.maxoperf/tests/*.yml` to
[MaxoPerf](https://maxoperf.com), runs them on CI or after a deploy, and gates the job on the verdict.
Results appear in the job summary and, optionally, as one sticky pull request comment.

Full guide: <https://maxoperf.com/docs/integrations/github-actions/>

## Quick start

Commit a test file, `.maxoperf/tests/checkout.yml`:

```yaml
version: 1
name: "Checkout soak"                    # stable identity: the sync key (unique per project)
projectId: "prj-0123456789"              # optional when the project-id input is set
engineKind: "k6"
entrypoint: "perf/checkout/script.js"    # path relative to the repo root
loadProfile: { virtualUsers: 25, agentCount: 1, rampUpSeconds: 30, durationSeconds: 300, maxVirtualUsersPerRunner: 25 }
locationPlan:
  rows: [{ kind: managed, cloudProvider: aws, region: us-east-1, runnerCount: 1, weight: 1 }]
failureCriteria:
  - { subject: "p95", condition: ">", threshold: 800, unit: "ms" }
config: ["TARGET_URL"]                   # bound workspace config value; override per run with config-overrides
```

More complete test files and every workflow scenario: [`examples/`](examples/).

Add a workflow:

```yaml
name: perf
on: pull_request
permissions:
  contents: read
  pull-requests: write # only needed for pr-comment
jobs:
  load-test:
    if: github.event.pull_request.head.repo.fork != true
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: MaxoPerf/github-action@v1
        with:
          api-key: ${{ secrets.MAXOPERF_API_KEY }}
          account-id: ${{ vars.MAXOPERF_ACCOUNT_ID }}
          pr-comment: true
```

## After a deploy

```yaml
on: deployment_status
jobs:
  load-test:
    if: github.event.deployment_status.state == 'success'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: MaxoPerf/github-action@v1
        with:
          api-key: ${{ secrets.MAXOPERF_API_KEY }}
          account-id: ${{ vars.MAXOPERF_ACCOUNT_ID }}
          config-overrides: TARGET_URL=${{ github.event.deployment_status.environment_url }}
```

Vercel and other hosts that send a `repository_dispatch` use `TARGET_URL=${{ github.event.client_payload.url }}`.

## What the pull request comment shows

With `pr-comment: true`, the posted pull request comment looks like this:

```markdown
![MaxoPerf logo](https://maxoperf.com/assets/ci/logo.svg) **MaxoPerf Load Test**

![Failed](https://maxoperf.com/assets/ci/status-failed.svg?v=2) **Checkout soak — failed**

**2 of 3 checks breached.** error rate (%) was **3** against **1**; throughput (hits/s) was **12** against **20**.

| Check | Result | Limit | Status |
| --- | ---: | ---: | --- |
| error rate (%) | 3 | 1 | Breached |
| throughput (hits/s) | 12 | 20 | Breached |
| p95 latency (ms) | 640 | 800 | Passed |

| Metric | Value |
| --- | ---: |
| Peak users | 25 |
| Throughput | 34.0 hits/s |
| Error rate | 1.4% |
| Avg response | 480 ms |
| p90 response | 640 ms |

**Top error:** `ERR_CONNECTION_TIMED_OUT connect timeout` — 42 hits

k6 · us-east-1, eu-west-1 · run-a1b2c3

[Full report (sign-in)](https://app.maxoperf.com/runs/run-a1b2c3) · [Why criteria fail](https://maxoperf.com/docs/integrations/criteria-and-assets/)
```

The status badge and the metrics come from the run's executive summary. Run-over-run deltas are not shown yet. The report link opens the console and asks you to sign in. If the badge image cannot load, its alt text shows the same word.

## Examples

Complete workflows (PR gate, after deploy, nightly, matrix, reusable, and more) and test files are in
[`examples/`](examples/README.md).

## Review a prepared MiniPerf run

If a saved test needs review after preparation, start it with `wait: false`. Use the returned
`run-id` for the steps below. Leave paths, test IDs, targets and overrides empty in these steps.

1. Run `prepared-review` and inspect the `preparation` output privately. Check the resolved
   operations, origins, effects, preparation charges and live limits. Keep the matching `review-key`.
2. In a separate [manual workflow](examples/workflows/prepared-decision.yml), choose
   `approve-prepared` or `decline-prepared`. Supply that key and a new `request-id`. Set
   `authorize-live: true` only when you accept the quoted live operations, evidence sharing and
   spending. A changed review requires a fresh decision.
3. If the reply is lost, check `preparation-status` and fetch the review again. Reuse the same
   request ID only for an identical retry. Use `preparation-receipt` with the original review
   key to check the actual calls and effects.

Keep review JSON and receipts out of public logs and pull request comments.

## Inputs

| Input | Required | Default | Description |
| --- | --- | --- | --- |
| `api-key` | yes | | MaxoPerf API key (`mpak_...`); pass it via secrets |
| `account-id` | yes | | MaxoPerf account id |
| `project-id` | no | | Default project for test files without `projectId` |
| `command` | no | `run` | `run` (apply what the selected tests need, then run), `push`/`apply` (sync only), `plan`, `export`, `validate` or a [preparation command](#review-a-prepared-miniperf-run) |
| `paths` | no | every resource under `.maxoperf/` | Newline-separated files or globs; one path runs one test. `tests` is the same input (kept from v1) |
| `test-ids` | no | | `run`: existing test ids or `maxoperf://test/...` URIs, newline or comma separated |
| `miniperf-approval-file` | no | | For one saved test, absolute path to the private launch approval file outside the checkout (mode 600) |
| `run-id` | for preparation commands | | Existing MiniPerf run |
| `review-key` | for decisions | | Exact key from the reviewed selection and quote. Optional for `preparation-receipt` |
| `request-id` | for decisions | | UUID for one approval or decline |
| `authorize-preparation` | for launch preparation | `false` | Approve the preparation budget in the reviewed launch quote |
| `authorize-live` | for live approval | `false` | Approve the live scope in the reviewed quote |
| `tags` | no | | `run`: every existing test carrying ANY of these tags |
| `no-apply` | no | `false` | `run`: skip applying the selected tests' dependencies (needs an earlier apply) |
| `target`, `source`, `workspace-id`, `vars`, `no-adopt`, `allow-restart`, `lock-timeout` | no | | The CLI flags of the same name (`vars` = one `KEY=VALUE` per line) |
| `prune`, `dry-run` | no | | `plan`/`apply` only; `prune` (`none`, `safe`, `all`) needs the full repo |
| `exit-code` | no | `false` | `plan`: fail the step (exit 4) when the plan has pending changes |
| `kind`, `resource` | no | | `export`: the resource kind (or URI) and name/id |
| `config-overrides` | no | | Per-run config values, one `KEY=VALUE` per line |
| `wait` | no | `true` | Wait for runs to finish |
| `cancel-on-abort` | no | `true` | `run`: cancel the runs this step started when the workflow is cancelled |
| `fail-on` | no | `criteria` | `criteria` fails the job on a failed run; `never` never does |
| `timeout-minutes` | no | `60` | Max minutes to wait per run |
| `pr-comment` | no | `false` | Post or update one sticky PR comment |
| `github-token` | no | `${{ github.token }}` | Token for the PR comment |
| `api-base` | no | `https://app.maxoperf.com` | MaxoPerf API origin |

## Outputs

| Output | Description |
| --- | --- |
| `results` | JSON array: name, testId, runId, status, passed, reportUrl |
| `plan` | `command: plan`: the CLI's plan JSON (`schemaVersion`, `changes`, `pending`) |
| `export` | Resource YAML from `export` |
| `preparation` | Successful preparation command's JSON review and quote, decision receipt, state or operation receipt |
| `review-key` | Key returned by `prepared-review` for the exact review and quote |
| `schema-version` | `schemaVersion` of the CLI JSON behind `results`/`plan` |
| `test-id`, `run-id`, `status`, `report-url` | Values of the first test |
| `passed` | `true` when every run passed. For preparation commands, `true` means the command succeeded, including an intentional decline |

## Security notes

- Store the API key as a secret. The action masks it in logs.
- Override values are stored on the run and returned by the API; the console shows only their keys. Do not pass
  tokens as overrides; use workspace secrets.
- Secrets are unavailable on pull requests from forks. Guard the job with
  `if: github.event.pull_request.head.repo.fork != true`, otherwise `api-key` is empty and the step fails.
- The PR comment runs on `pull_request` events only, not `pull_request_target`. Without
  `pull-requests: write` it logs a warning and the job continues.

## Support

<https://maxoperf.com/support>. License: MIT.
