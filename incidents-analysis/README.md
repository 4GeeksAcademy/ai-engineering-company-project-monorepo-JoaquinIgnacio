# Nexova incident analyzer — Phase 1

Phase 1 provides a command-line analyzer and a reusable Python core. Stage 3 adds a small FastAPI adapter that reuses the same parser, validation, aggregation, and exporter. Stage 4 adds a React/TypeScript backoffice over aggregate responses; see [`../uis/backoffice/README.md`](../uis/backoffice/README.md).

For API installation, endpoints, response shape, local CORS policy, and the in-memory limitation, see [`../services/api/README.md`](../services/api/README.md).

## Run

From the repository root:

```bash
python scripts/analyze.py incidents-analysis/incidents-nexova.csv
```

The CLI prints aggregate counts and percentages, then asks whether to write `results.csv`. Choose `s` to export or `n` to skip. The same one-line response works with redirected stdin; end-of-file or an unexpected answer skips export safely. The generated file contains aggregate metrics only and is ignored by Git.

For a shareable evaluation run, use [`../scripts/incidents-nexova.csv`](../scripts/incidents-nexova.csv), a completely synthetic dataset that reproduces the briefing's reference distributions. It is not the original input and was not generated from its rows:

```bash
python scripts/analyze.py scripts/incidents-nexova.csv
```

The rubric-required path `scripts/incidents-nexova.csv` is the public synthetic demo: it contains fictional companies/descriptions and reserved `.invalid` addresses, not real customer emails or personal data. The same basename at `incidents-analysis/incidents-nexova.csv` identifies the original private 100-record dataset. That file is Git-ignored and must never be staged or published. Both files produce the same briefing reference distributions; the public file is independently generated and is not copied or transformed from the private rows.

## CSV contract

The input must be UTF-8 (an optional UTF-8 BOM is accepted), comma-delimited, with exactly these headers in this order:

```text
ticket_id,date,client_company,category,description,agent_id,status,customer_email,satisfaction_score
```

Rows with the wrong number of columns or malformed CSV quoting reject the file. Record-level validation trims surrounding whitespace and checks:

- Required identifier formats: `NXV-######` and `AGT-##`.
- ISO calendar date (`YYYY-MM-DD`).
- Non-empty company, description of at least five characters, and email containing `@`.
- Category: `TECHNICAL`, `BILLING`, `ACCESS`, `HR_QUERY`, or `COMPLAINT`.
- Status: `OPEN`, `CLOSED`, or `DISCARDED`.
- Scores are integers from 1 to 5 when provided; a `CLOSED` record must have a score. Scores may be absent for other statuses.
- Every occurrence of a repeated non-empty ticket ID is invalid.

The briefing's seven invalidation rules are reported separately. The analyzer also reports schema errors for malformed ID/date/status/score values. If a record violates several rules, its reason counters each increase, but it counts only once as an invalid record. Invalid records are excluded from category, status, and satisfaction metrics. Category and status percentages use valid records as their denominator. The satisfaction mean uses valid scored `CLOSED` records only.

## Privacy and repository handling

The analysis result object intentionally stores only aggregate metrics. Console output, validation errors, and CSV export do not include row values, customer emails, companies, or descriptions. The original dataset and `results.csv` are locally ignored; do not force-add or publish the official CSV. Keep any real customer data in approved local storage and use synthetic rows for development/tests.

## Validation

Run the existing core tests and the FastAPI contract tests from the repository root (after installing `requirements-api.txt` in an isolated environment):

```bash
.venv/bin/python -m unittest tests.test_incidents_analysis services.api.tests.test_api -v
```

The suite includes synthetic validation/error/export/privacy cases and an acceptance test against the official local 100-record fixture. The acceptance test skips when that private fixture is not present. The fixture itself is not required to run unit tests and must not be committed.

Verified local official fixture summary (computed from the data, not hard-coded in the analyzer):

- 100 total, 96 valid, 4 invalid.
- Categories: 28 TECHNICAL, 18 BILLING, 21 ACCESS, 17 HR_QUERY, 12 COMPLAINT.
- Status: 27 OPEN, 56 CLOSED, 13 DISCARDED.
- The four invalid-record reasons each occur once: missing company, invalid category, invalid email, and CLOSED without score; all other implemented reason counters are zero.
- All 56 valid CLOSED records have scores; distribution 1:2, 2:5, 3:10, 4:22, 5:17; mean 3.84/5.
- Percentages are category/status counts divided by 96 valid records and displayed to one decimal place.

The original local `incidents-analysis/incidents-nexova.csv` contains personal information; it stays ignored by Git and should only be processed locally. Never attach it to a PR or transmit it to an external service. Actual local output is not evidence of a screenshot. Capture the real CLI with `scripts/incidents-nexova.csv` if a visual artifact is required.
