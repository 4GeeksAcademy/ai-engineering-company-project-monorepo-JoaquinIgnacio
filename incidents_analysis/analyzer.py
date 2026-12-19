"""CSV validation, aggregation, and safe reporting for Nexova incidents.

Only aggregate metrics leave this module. Source rows (including customer email)
are never included in result objects, error messages, or exported summaries.
"""

from __future__ import annotations

import csv
import re
from collections import Counter
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Iterable, TextIO


HEADERS = (
    "ticket_id",
    "date",
    "client_company",
    "category",
    "description",
    "agent_id",
    "status",
    "customer_email",
    "satisfaction_score",
)
CATEGORIES = ("TECHNICAL", "BILLING", "ACCESS", "HR_QUERY", "COMPLAINT")
STATUSES = ("OPEN", "CLOSED", "DISCARDED")
SCORES = (1, 2, 3, 4, 5)

# The first seven reason codes correspond to explicit rules from the briefing.
# The remaining codes enforce declared schema formats not listed in its table.
REASON_LABELS = {
    "client_company_missing": "Missing client_company",
    "category_invalid": "Invalid or missing category",
    "description_invalid": "Empty or too-short description",
    "agent_id_invalid": "Invalid or missing agent_id",
    "customer_email_invalid": "Invalid or missing email",
    "closed_score_missing": "Closed ticket, no score",
    "score_out_of_range": "Score outside 1–5",
    "ticket_id_invalid": "Invalid or missing ticket_id",
    "ticket_id_duplicate": "Duplicate ticket_id",
    "date_invalid": "Invalid or missing date",
    "status_invalid": "Invalid or missing status",
    "score_not_integer": "Score is not an integer",
}

_TICKET_ID_RE = re.compile(r"^NXV-[0-9]{6}$")
_AGENT_ID_RE = re.compile(r"^AGT-[0-9]{2}$")


class CsvInputError(ValueError):
    """Safe, user-facing error for structurally invalid CSV input."""


@dataclass(frozen=True)
class AnalysisResult:
    """Aggregate-only results; contains no source rows or personal data."""

    total_records: int
    valid_records: int
    invalid_records: int
    invalid_reasons: dict[str, int]
    categories: dict[str, int]
    statuses: dict[str, int]
    score_distribution: dict[int, int]
    scored_closed_tickets: int
    average_satisfaction: float | None

    def category_percentages(self) -> dict[str, float]:
        return _percentages(self.categories, self.valid_records)

    def status_percentages(self) -> dict[str, float]:
        return _percentages(self.statuses, self.valid_records)


def read_incidents_csv(path: str | Path) -> list[dict[str, str]]:
    """Read UTF-8 comma-delimited CSV and validate exact row structure.

    Error messages intentionally omit field values and row contents.
    """

    source = Path(path)
    try:
        handle = source.open("r", encoding="utf-8-sig", newline="")
    except OSError as exc:
        raise CsvInputError(f"Unable to open CSV file: {source.name}") from exc

    with handle:
        return read_incidents_csv_stream(handle)


def read_incidents_csv_stream(stream: TextIO) -> list[dict[str, str]]:
    """Parse and structurally validate CSV rows from a UTF-8 text stream."""

    reader = csv.reader(stream, delimiter=",", strict=True)
    try:
        headers = next(reader, None)
    except (csv.Error, UnicodeDecodeError) as exc:
        raise CsvInputError(
            "CSV header is malformed or not valid UTF-8.") from exc

    if headers is None:
        raise CsvInputError("CSV file is empty.")
    if tuple(headers) != HEADERS:
        raise CsvInputError(
            "CSV headers do not match the nine required Nexova columns "
            "in the documented order."
        )

    records: list[dict[str, str]] = []
    try:
        for row in reader:
            row_number = reader.line_num
            if len(row) != len(HEADERS):
                raise CsvInputError(
                    f"Malformed CSV structure at line {row_number}: "
                    "expected nine columns."
                )
            records.append(dict(zip(HEADERS, row)))
    except csv.Error as exc:
        raise CsvInputError(
            f"Malformed CSV structure near line {reader.line_num}."
        ) from exc
    except UnicodeDecodeError as exc:
        raise CsvInputError("CSV file is not valid UTF-8.") from exc
    return records


def analyze_csv(path: str | Path) -> AnalysisResult:
    """Read and analyze a CSV file using the shared analysis core."""

    return analyze_records(read_incidents_csv(path))


def analyze_records(records: Iterable[dict[str, str]]) -> AnalysisResult:
    """Validate records and calculate metrics from valid rows only.

    Duplicate IDs are counted by exact, trimmed value. Every occurrence of a
    non-empty repeated ID is invalidated. Whitespace-only fields are empty.
    """

    source_records = list(records)
    ticket_id_counts = Counter(
        _clean(record.get("ticket_id", ""))
        for record in source_records
        if _clean(record.get("ticket_id", ""))
    )

    invalid_reasons = {code: 0 for code in REASON_LABELS}
    categories = {value: 0 for value in CATEGORIES}
    statuses = {value: 0 for value in STATUSES}
    score_distribution = {value: 0 for value in SCORES}
    valid_records = 0
    closed_scores: list[int] = []

    for record in source_records:
        reasons = _validate_record(record, ticket_id_counts)
        for reason in reasons:
            invalid_reasons[reason] += 1
        if reasons:
            continue

        valid_records += 1
        category = _clean(record["category"])
        status = _clean(record["status"])
        categories[category] += 1
        statuses[status] += 1
        if status == "CLOSED":
            score = int(_clean(record["satisfaction_score"]))
            score_distribution[score] += 1
            closed_scores.append(score)

    invalid_records = len(source_records) - valid_records
    average = sum(closed_scores) / \
        len(closed_scores) if closed_scores else None
    return AnalysisResult(
        total_records=len(source_records),
        valid_records=valid_records,
        invalid_records=invalid_records,
        invalid_reasons=invalid_reasons,
        categories=categories,
        statuses=statuses,
        score_distribution=score_distribution,
        scored_closed_tickets=len(closed_scores),
        average_satisfaction=average,
    )


def _validate_record(
    record: dict[str, str], ticket_id_counts: Counter[str]
) -> list[str]:
    reasons: list[str] = []
    ticket_id = _clean(record.get("ticket_id", ""))
    date_value = _clean(record.get("date", ""))
    company = _clean(record.get("client_company", ""))
    category = _clean(record.get("category", ""))
    description = _clean(record.get("description", ""))
    agent_id = _clean(record.get("agent_id", ""))
    status = _clean(record.get("status", ""))
    email = _clean(record.get("customer_email", ""))
    score_value = _clean(record.get("satisfaction_score", ""))

    if not _TICKET_ID_RE.fullmatch(ticket_id):
        reasons.append("ticket_id_invalid")
    if ticket_id and ticket_id_counts[ticket_id] > 1:
        reasons.append("ticket_id_duplicate")

    try:
        parsed_date = date.fromisoformat(date_value)
        if parsed_date.isoformat() != date_value:
            raise ValueError
    except ValueError:
        reasons.append("date_invalid")

    if not company:
        reasons.append("client_company_missing")
    if category not in CATEGORIES:
        reasons.append("category_invalid")
    if len(description) < 5:
        reasons.append("description_invalid")
    if not _AGENT_ID_RE.fullmatch(agent_id):
        reasons.append("agent_id_invalid")
    if not email or "@" not in email:
        reasons.append("customer_email_invalid")
    if status not in STATUSES:
        reasons.append("status_invalid")

    if score_value:
        try:
            parsed_score = int(score_value)
        except ValueError:
            reasons.append("score_not_integer")
        else:
            if parsed_score not in SCORES:
                reasons.append("score_out_of_range")
    elif status == "CLOSED":
        reasons.append("closed_score_missing")

    return reasons


def format_summary(result: AnalysisResult, source_name: str) -> str:
    """Format aggregate metrics for console display without source data."""

    lines = [
        "=" * 64,
        "NEXOVA — SUPPORT TICKET ANALYSIS",
        f"Source file: {Path(source_name).name}",
        "=" * 64,
        f"Total records:   {result.total_records}",
        f"Valid records:   {result.valid_records}",
        f"Invalid records: {result.invalid_records}",
        "",
        "INVALID RECORD REASONS (counts may overlap)",
    ]
    lines.extend(
        f"  - {REASON_LABELS[code]}: {result.invalid_reasons[code]}"
        for code in REASON_LABELS
    )
    lines.extend(["", "BREAKDOWN BY CATEGORY (valid records)"])
    category_percentages = result.category_percentages()
    lines.extend(
        f"  - {category}: {result.categories[category]} "
        f"({category_percentages[category]:.1f}%)"
        for category in CATEGORIES
    )
    lines.extend(["", "BREAKDOWN BY STATUS (valid records)"])
    status_percentages = result.status_percentages()
    lines.extend(
        f"  - {status}: {result.statuses[status]} "
        f"({status_percentages[status]:.1f}%)"
        for status in STATUSES
    )
    average = (
        f"{result.average_satisfaction:.2f} / 5.00"
        if result.average_satisfaction is not None
        else "N/A"
    )
    lines.extend(
        [
            "",
            "SATISFACTION INDEX (valid closed tickets)",
            f"  Scored tickets: {result.scored_closed_tickets} of {result.statuses['CLOSED']}",
            f"  Average score: {average}",
        ]
    )
    lines.extend(
        f"  - Score {score}: {result.score_distribution[score]}"
        for score in SCORES
    )
    lines.append("=" * 64)
    return "\n".join(lines)


def export_summary_csv(result: AnalysisResult, destination: str | Path | TextIO) -> None:
    """Write aggregate-only summary as CSV with one metric per row."""

    should_close = not hasattr(destination, "write")
    if should_close:
        handle = Path(destination).open("w", encoding="utf-8", newline="")
    else:
        handle = destination  # type: ignore[assignment]
    try:
        writer = csv.writer(handle)
        writer.writerow(("metric", "value"))
        writer.writerow(("total_records", result.total_records))
        writer.writerow(("valid_records", result.valid_records))
        writer.writerow(("invalid_records", result.invalid_records))
        for code in REASON_LABELS:
            writer.writerow(
                (f"invalid_reason.{code}", result.invalid_reasons[code]))
        for category in CATEGORIES:
            writer.writerow(
                (f"category.{category}.count", result.categories[category]))
            writer.writerow(
                (f"category.{category}.percent",
                 f"{result.category_percentages()[category]:.1f}")
            )
        for status in STATUSES:
            writer.writerow(
                (f"status.{status}.count", result.statuses[status]))
            writer.writerow(
                (f"status.{status}.percent",
                 f"{result.status_percentages()[status]:.1f}")
            )
        writer.writerow(("satisfaction.scored_closed_tickets",
                        result.scored_closed_tickets))
        average = (
            f"{result.average_satisfaction:.2f}"
            if result.average_satisfaction is not None
            else ""
        )
        writer.writerow(("satisfaction.average", average))
        for score in SCORES:
            writer.writerow(
                (f"satisfaction.score_{score}.count", result.score_distribution[score]))
    finally:
        if should_close:
            handle.close()


def _clean(value: object) -> str:
    return value.strip() if isinstance(value, str) else ""


def _percentages(counts: dict[str, int], denominator: int) -> dict[str, float]:
    if denominator == 0:
        return {key: 0.0 for key in counts}
    return {key: count * 100 / denominator for key, count in counts.items()}
