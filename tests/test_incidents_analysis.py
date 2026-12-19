from __future__ import annotations

import csv
import io
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from incidents_analysis import (
    CsvInputError,
    analyze_csv,
    analyze_records,
    export_summary_csv,
    format_summary,
    read_incidents_csv,
)
from incidents_analysis.analyzer import CATEGORIES, HEADERS, REASON_LABELS, STATUSES
from scripts.analyze import main


ROOT = Path(__file__).resolve().parents[1]
OFFICIAL_CSV = ROOT / "incidents-analysis" / "incidents-nexova.csv"


def valid_record(**updates: str) -> dict[str, str]:
    row = {
        "ticket_id": "NXV-000001",
        "date": "2026-05-15",
        "client_company": "Example Co",
        "category": "TECHNICAL",
        "description": "Issue description",
        "agent_id": "AGT-07",
        "status": "CLOSED",
        "customer_email": "private@example.test",
        "satisfaction_score": "4",
    }
    row.update(updates)
    return row


def write_csv(path: Path, rows: list[list[str]], headers: tuple[str, ...] = HEADERS) -> None:
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(headers)
        writer.writerows(rows)


class CsvReaderTests(unittest.TestCase):
    def test_reads_utf8_comma_csv(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "sample.csv"
            write_csv(path, [list(valid_record().values())])
            records = read_incidents_csv(path)
        self.assertEqual(len(records), 1)
        self.assertEqual(tuple(records[0]), HEADERS)

    def test_empty_file_rejected(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "empty.csv"
            path.write_text("", encoding="utf-8")
            with self.assertRaisesRegex(CsvInputError, "empty"):
                read_incidents_csv(path)

    def test_header_only_file_has_zero_records(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "header.csv"
            write_csv(path, [])
            self.assertEqual(read_incidents_csv(path), [])

    def test_missing_headers_rejected(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "missing.csv"
            write_csv(path, [], headers=HEADERS[:-1])
            with self.assertRaisesRegex(CsvInputError, "headers"):
                read_incidents_csv(path)

    def test_unexpected_columns_rejected(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "extra.csv"
            write_csv(path, [], headers=HEADERS + ("extra",))
            with self.assertRaisesRegex(CsvInputError, "headers"):
                read_incidents_csv(path)

    def test_malformed_row_rejected_without_echoing_values(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "malformed.csv"
            values = list(valid_record().values())
            write_csv(path, [values[:-1]])
            with self.assertRaises(CsvInputError) as caught:
                read_incidents_csv(path)
            self.assertNotIn("private@example.test", str(caught.exception))

    def test_malformed_csv_quoting_rejected(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "quoted.csv"
            path.write_text(",".join(HEADERS) +
                            '\n"unterminated', encoding="utf-8")
            with self.assertRaises(CsvInputError):
                read_incidents_csv(path)

    def test_missing_file_error_does_not_echo_rows(self) -> None:
        with self.assertRaises(CsvInputError):
            read_incidents_csv("definitely-not-present.csv")


class ValidationTests(unittest.TestCase):
    def assert_invalid_reason(self, field: str, value: str, reason: str) -> None:
        row = valid_record(**{field: value})
        result = analyze_records([row])
        self.assertEqual(result.invalid_records, 1)
        self.assertEqual(result.invalid_reasons[reason], 1)

    def test_whitespace_only_company_is_missing(self) -> None:
        self.assert_invalid_reason(
            "client_company", "   ", "client_company_missing")

    def test_missing_company_is_invalid(self) -> None:
        self.assert_invalid_reason(
            "client_company", "", "client_company_missing")

    def test_category_not_allowed(self) -> None:
        self.assert_invalid_reason("category", "UNKNOWN", "category_invalid")

    def test_missing_category(self) -> None:
        self.assert_invalid_reason("category", "", "category_invalid")

    def test_short_description(self) -> None:
        self.assert_invalid_reason(
            "description", "four", "description_invalid")

    def test_missing_agent_id(self) -> None:
        self.assert_invalid_reason("agent_id", "", "agent_id_invalid")

    def test_invalid_agent_id(self) -> None:
        self.assert_invalid_reason("agent_id", "AGT-7", "agent_id_invalid")

    def test_email_without_at(self) -> None:
        self.assert_invalid_reason(
            "customer_email", "not-an-email", "customer_email_invalid")

    def test_missing_email(self) -> None:
        self.assert_invalid_reason(
            "customer_email", "", "customer_email_invalid")

    def test_invalid_status(self) -> None:
        self.assert_invalid_reason("status", "PENDING", "status_invalid")

    def test_invalid_ticket_id(self) -> None:
        self.assert_invalid_reason("ticket_id", "NXV-123", "ticket_id_invalid")

    def test_duplicate_ticket_ids_invalidate_both(self) -> None:
        result = analyze_records(
            [valid_record(), valid_record(category="BILLING")])
        self.assertEqual(result.invalid_records, 2)
        self.assertEqual(result.invalid_reasons["ticket_id_duplicate"], 2)

    def test_invalid_calendar_date(self) -> None:
        self.assert_invalid_reason("date", "2026-02-30", "date_invalid")

    def test_noncanonical_date_format(self) -> None:
        self.assert_invalid_reason("date", "2026-5-15", "date_invalid")

    def test_closed_without_score(self) -> None:
        self.assert_invalid_reason(
            "satisfaction_score", "", "closed_score_missing")

    def test_score_out_of_range(self) -> None:
        self.assert_invalid_reason(
            "satisfaction_score", "6", "score_out_of_range")

    def test_non_numeric_score(self) -> None:
        self.assert_invalid_reason(
            "satisfaction_score", "five", "score_not_integer")

    def test_score_optional_for_open_and_discarded(self) -> None:
        for status in ("OPEN", "DISCARDED"):
            with self.subTest(status=status):
                result = analyze_records(
                    [valid_record(status=status, satisfaction_score="")])
                self.assertEqual(result.valid_records, 1)

    def test_score_invalid_in_open_ticket(self) -> None:
        self.assert_invalid_reason(
            "satisfaction_score", "0", "score_out_of_range")

    def test_multiple_errors_count_one_invalid_record_but_all_reasons(self) -> None:
        row = valid_record(client_company="",
                           category="NOPE", customer_email="")
        result = analyze_records([row])
        self.assertEqual(result.invalid_records, 1)
        self.assertEqual(result.invalid_reasons["client_company_missing"], 1)
        self.assertEqual(result.invalid_reasons["category_invalid"], 1)
        self.assertEqual(result.invalid_reasons["customer_email_invalid"], 1)


class AggregationAndPrivacyTests(unittest.TestCase):
    def test_invalid_records_are_excluded_from_metrics(self) -> None:
        result = analyze_records(
            [valid_record(ticket_id="NXV-000001"),
             valid_record(ticket_id="NXV-000002", client_company="")])
        self.assertEqual(result.valid_records, 1)
        self.assertEqual(sum(result.categories.values()), 1)
        self.assertEqual(sum(result.statuses.values()), 1)

    def test_valid_plus_invalid_equals_total(self) -> None:
        result = analyze_records(
            [valid_record(), valid_record(client_company="")])
        self.assertEqual(result.valid_records +
                         result.invalid_records, result.total_records)

    def test_category_and_status_counts(self) -> None:
        rows = [
            valid_record(ticket_id="NXV-000001",
                         category="TECHNICAL", status="CLOSED"),
            valid_record(ticket_id="NXV-000002", category="BILLING",
                         status="OPEN", satisfaction_score=""),
        ]
        result = analyze_records(rows)
        self.assertEqual(result.categories["TECHNICAL"], 1)
        self.assertEqual(result.categories["BILLING"], 1)
        self.assertEqual(result.statuses["CLOSED"], 1)
        self.assertEqual(result.statuses["OPEN"], 1)
        self.assertEqual(set(result.categories), set(CATEGORIES))
        self.assertEqual(set(result.statuses), set(STATUSES))

    def test_percentages_use_valid_record_denominator(self) -> None:
        rows = [
            valid_record(ticket_id="NXV-000001"),
            valid_record(ticket_id="NXV-000002",
                         status="OPEN", satisfaction_score=""),
            valid_record(ticket_id="NXV-000003", client_company=""),
        ]
        result = analyze_records(rows)
        self.assertEqual(result.category_percentages()["TECHNICAL"], 100.0)
        self.assertEqual(result.status_percentages()["CLOSED"], 50.0)
        self.assertEqual(result.status_percentages()["OPEN"], 50.0)

    def test_score_distribution_and_average(self) -> None:
        rows = [
            valid_record(ticket_id="NXV-000001", satisfaction_score="1"),
            valid_record(ticket_id="NXV-000002", satisfaction_score="5"),
        ]
        result = analyze_records(rows)
        self.assertEqual(result.score_distribution[1], 1)
        self.assertEqual(result.score_distribution[5], 1)
        self.assertEqual(result.scored_closed_tickets, 2)
        self.assertEqual(result.average_satisfaction, 3.0)

    def test_empty_valid_set_uses_zero_percent_and_no_average(self) -> None:
        result = analyze_records([valid_record(client_company="")])
        self.assertEqual(set(result.category_percentages().values()), {0.0})
        self.assertIsNone(result.average_satisfaction)

    def test_console_report_does_not_contain_email_or_description(self) -> None:
        row = valid_record()
        result = analyze_records([row])
        report = format_summary(result, "private.csv")
        self.assertNotIn(row["customer_email"], report)
        self.assertNotIn(row["description"], report)

    def test_export_has_aggregate_metrics_only(self) -> None:
        row = valid_record()
        result = analyze_records([row])
        output = io.StringIO()
        export_summary_csv(result, output)
        text = output.getvalue()
        self.assertNotIn(row["customer_email"], text)
        self.assertNotIn(row["description"], text)
        parsed = list(csv.reader(io.StringIO(text)))
        self.assertEqual(parsed[0], ["metric", "value"])
        self.assertTrue(
            any(values[0] == "total_records" for values in parsed[1:]))
        self.assertEqual({len(values) for values in parsed}, {2})

    def test_export_file_is_valid_utf8_csv(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            destination = Path(directory) / "results.csv"
            export_summary_csv(analyze_records([valid_record()]), destination)
            text = destination.read_text(encoding="utf-8")
            rows = list(csv.reader(io.StringIO(text)))
        self.assertEqual(rows[0], ["metric", "value"])
        self.assertTrue(any(row[0] == "satisfaction.average" for row in rows))


class CliTests(unittest.TestCase):
    def create_cli_fixture(self, directory: str) -> Path:
        path = Path(directory) / "synthetic.csv"
        write_csv(path, [list(valid_record().values())])
        return path

    def test_export_accepted(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            previous = Path.cwd()
            try:
                os.chdir(directory)
                csv_path = self.create_cli_fixture(directory)
                tty = io.StringIO()
                tty.isatty = lambda: True  # type: ignore[method-assign]
                with patch("sys.stdin", tty), patch("builtins.input", return_value="s"), patch("sys.stdout", new_callable=io.StringIO):
                    code = main([str(csv_path)])
                self.assertEqual(code, 0)
                self.assertTrue((Path(directory) / "results.csv").exists())
            finally:
                os.chdir(previous)

    def test_export_rejected(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            previous = Path.cwd()
            try:
                os.chdir(directory)
                csv_path = self.create_cli_fixture(directory)
                tty = io.StringIO()
                tty.isatty = lambda: True  # type: ignore[method-assign]
                with patch("sys.stdin", tty), patch("builtins.input", return_value="n"), patch("sys.stdout", new_callable=io.StringIO):
                    code = main([str(csv_path)])
                self.assertEqual(code, 0)
                self.assertFalse((Path(directory) / "results.csv").exists())
            finally:
                os.chdir(previous)

    def test_unexpected_answer_skips_export(self) -> None:
        tty = io.StringIO()
        tty.isatty = lambda: True  # type: ignore[method-assign]
        with tempfile.TemporaryDirectory() as directory:
            csv_path = self.create_cli_fixture(directory)
            with patch("sys.stdin", tty), patch("builtins.input", return_value="maybe"):
                with patch("sys.stdout", new_callable=io.StringIO) as output:
                    code = main([str(csv_path)])
        self.assertEqual(code, 0)
        self.assertIn("Unexpected response", output.getvalue())

    def test_missing_file_returns_safe_error(self) -> None:
        with patch("sys.stderr", new_callable=io.StringIO) as error:
            code = main(["missing.csv"])
        self.assertEqual(code, 2)
        self.assertNotIn("@", error.getvalue())


@unittest.skipUnless(OFFICIAL_CSV.is_file(), "Official private CSV fixture is not available")
class OfficialAcceptanceTests(unittest.TestCase):
    def test_official_dataset_matches_briefing(self) -> None:
        result = analyze_csv(OFFICIAL_CSV)
        self.assertEqual((result.total_records, result.valid_records,
                         result.invalid_records), (100, 96, 4))
        self.assertEqual(result.categories, {
            "TECHNICAL": 28,
            "BILLING": 18,
            "ACCESS": 21,
            "HR_QUERY": 17,
            "COMPLAINT": 12,
        })
        self.assertEqual(result.statuses, {
                         "OPEN": 27, "CLOSED": 56, "DISCARDED": 13})
        self.assertEqual(result.invalid_reasons["client_company_missing"], 1)
        self.assertEqual(result.invalid_reasons["category_invalid"], 1)
        self.assertEqual(result.invalid_reasons["customer_email_invalid"], 1)
        self.assertEqual(result.invalid_reasons["closed_score_missing"], 1)
        for code in set(REASON_LABELS) - {
            "client_company_missing", "category_invalid", "customer_email_invalid", "closed_score_missing"
        }:
            self.assertEqual(result.invalid_reasons[code], 0, code)
        self.assertEqual(result.score_distribution, {
                         1: 2, 2: 5, 3: 10, 4: 22, 5: 17})
        self.assertEqual(result.scored_closed_tickets, 56)
        self.assertEqual(round(result.average_satisfaction or 0, 2), 3.84)
        self.assertEqual(result.category_percentages(), {
            "TECHNICAL": 28 * 100 / 96,
            "BILLING": 18 * 100 / 96,
            "ACCESS": 21 * 100 / 96,
            "HR_QUERY": 17 * 100 / 96,
            "COMPLAINT": 12 * 100 / 96,
        })
        self.assertEqual(result.status_percentages(), {
            "OPEN": 27 * 100 / 96,
            "CLOSED": 56 * 100 / 96,
            "DISCARDED": 13 * 100 / 96,
        })


if __name__ == "__main__":
    unittest.main()
