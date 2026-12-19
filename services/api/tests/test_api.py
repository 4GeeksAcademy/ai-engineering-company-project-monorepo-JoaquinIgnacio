from __future__ import annotations

import io
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from fastapi.testclient import TestClient

from incidents_analysis import analyze_csv, export_summary_csv
from incidents_analysis.analyzer import HEADERS
from services.api.app.incidents.service import MAX_UPLOAD_BYTES
from services.api.app.main import create_app
from services.api.app.incidents.state import LatestAnalysisStore

ROOT = Path(__file__).resolve().parents[3]
OFFICIAL_CSV = ROOT / "incidents-analysis" / "incidents-nexova.csv"
VALID_RECORD = (
    "NXV-000001,2026-05-15,Example Co,TECHNICAL,Issue description,"
    "AGT-07,CLOSED,private@example.test,4\n"
)
CSV_HEADER = ",".join(HEADERS) + "\n"


def upload(client: TestClient, content: bytes | str, *, filename: str = "sample.csv", content_type: str = "text/csv"):
    if isinstance(content, str):
        content = content.encode("utf-8")
    return client.post(
        "/api/incidents/analyze",
        files={"file": (filename, content, content_type)},
    )


class IncidentApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(create_app())

    def test_openapi_exposes_expected_routes_and_docs(self) -> None:
        spec = self.client.get("/openapi.json").json()
        self.assertIn("/api/incidents/analyze", spec["paths"])
        self.assertIn("/api/incidents/results/export", spec["paths"])
        self.assertEqual(self.client.get("/docs").status_code, 200)

    def test_missing_file_field_is_safe_400(self) -> None:
        response = self.client.post("/api/incidents/analyze", data={})
        self.assertEqual(response.status_code, 400)
        self.assertIn("file", response.json()["detail"])

    def test_empty_upload_rejected(self) -> None:
        response = upload(self.client, b"")
        self.assertEqual(response.status_code, 422)
        self.assertIn("empty", response.json()["detail"].lower())

    def test_header_only_csv_is_successful_zero_analysis(self) -> None:
        response = upload(self.client, CSV_HEADER)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["total_records"], 0)

    def test_incompatible_headers_rejected(self) -> None:
        response = upload(self.client, "wrong,headers\nvalue,other\n")
        self.assertEqual(response.status_code, 422)
        self.assertIn("headers", response.json()["detail"].lower())

    def test_missing_filename_rejected(self) -> None:
        response = upload(self.client, VALID_RECORD, filename="")
        self.assertEqual(response.status_code, 422)

    def test_wrong_extension_or_media_type_rejected(self) -> None:
        self.assertEqual(upload(self.client, VALID_RECORD,
                         filename="data.txt").status_code, 415)
        self.assertEqual(upload(self.client, VALID_RECORD,
                         content_type="application/json").status_code, 415)

    def test_missing_media_type_with_csv_extension_is_accepted(self) -> None:
        response = upload(self.client, CSV_HEADER + VALID_RECORD,
                          content_type="")
        self.assertEqual(response.status_code, 200)

    def test_invalid_utf8_is_safe_4xx(self) -> None:
        response = upload(self.client, b"\xff\xfe\xff")
        self.assertIn(response.status_code, (415, 422))
        self.assertNotIn("\xff", response.text)

    def test_malformed_csv_quoting_rejected(self) -> None:
        response = upload(self.client, (CSV_HEADER + '"unterminated').encode())
        self.assertEqual(response.status_code, 422)

    def test_malformed_row_rejected_without_echoing_data(self) -> None:
        response = upload(self.client, (CSV_HEADER + "only,one\n").encode())
        self.assertEqual(response.status_code, 422)
        self.assertNotIn("only,one", response.text)

    def test_upload_size_is_bounded(self) -> None:
        oversized = b"x" * (MAX_UPLOAD_BYTES + 1)
        response = upload(self.client, oversized)
        self.assertEqual(response.status_code, 413)

    def test_valid_shape_with_invalid_business_record_returns_aggregate_200(self) -> None:
        bad_business_record = VALID_RECORD.replace("Example Co", " ")
        response = upload(self.client, CSV_HEADER + bad_business_record)
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["total_records"], 1)
        self.assertEqual(payload["invalid_records"], 1)
        self.assertEqual(payload["invalid_breakdown"]
                         ["client_company_missing"], 1)

    def test_aggregate_response_never_contains_uploaded_personal_data(self) -> None:
        response = upload(self.client, CSV_HEADER + VALID_RECORD)
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("private@example.test", response.text)
        self.assertNotIn("Example Co", response.text)
        self.assertNotIn("Issue description", response.text)

    def test_export_before_success_returns_safe_404(self) -> None:
        response = self.client.get("/api/incidents/results/export")
        self.assertEqual(response.status_code, 404)
        self.assertIn("No successful", response.json()["detail"])

    def test_export_is_shared_core_csv_and_downloadable(self) -> None:
        self.assertEqual(upload(self.client, CSV_HEADER +
                         VALID_RECORD).status_code, 200)
        response = self.client.get("/api/incidents/results/export")
        expected = io.StringIO(newline="")
        export_summary_csv(analyze_csv_bytes(
            CSV_HEADER + VALID_RECORD), expected)
        self.assertEqual(response.status_code, 200)
        self.assertTrue(
            response.headers["content-type"].startswith("text/csv"))
        self.assertIn('attachment; filename="results.csv"',
                      response.headers["content-disposition"])
        self.assertEqual(response.text, expected.getvalue())
        self.assertNotIn("private@example.test", response.text)

    def test_failed_upload_preserves_previous_successful_export(self) -> None:
        self.assertEqual(upload(self.client, CSV_HEADER +
                         VALID_RECORD).status_code, 200)
        prior = self.client.get("/api/incidents/results/export").text
        self.assertEqual(upload(self.client, "bad headers\n").status_code, 422)
        self.assertEqual(self.client.get(
            "/api/incidents/results/export").text, prior)

    def test_new_app_resets_in_memory_state(self) -> None:
        self.assertEqual(upload(self.client, CSV_HEADER +
                         VALID_RECORD).status_code, 200)
        fresh_client = TestClient(create_app())
        self.assertEqual(fresh_client.get(
            "/api/incidents/results/export").status_code, 404)

    def test_store_concurrent_updates_are_atomic(self) -> None:
        result = analyze_csv_bytes(CSV_HEADER + VALID_RECORD)
        store = LatestAnalysisStore()
        with ThreadPoolExecutor(max_workers=8) as workers:
            list(workers.map(store.set, [result] * 100))
        self.assertEqual(store.get(), result)

    def test_cors_allows_only_explicit_development_origins(self) -> None:
        allowed = self.client.options(
            "/api/incidents/analyze",
            headers={
                "Origin": "http://localhost:3000",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
        )
        self.assertEqual(allowed.status_code, 200)
        self.assertEqual(allowed.headers.get(
            "access-control-allow-origin"), "http://localhost:3000")
        denied = self.client.options(
            "/api/incidents/analyze",
            headers={
                "Origin": "https://unapproved.example",
                "Access-Control-Request-Method": "POST",
            },
        )
        self.assertNotIn("access-control-allow-origin", denied.headers)

    def test_actual_cors_response_does_not_allow_unapproved_origin(self) -> None:
        response = self.client.post(
            "/api/incidents/analyze",
            files={"file": ("sample.csv", (CSV_HEADER +
                            VALID_RECORD).encode(), "text/csv")},
            headers={"Origin": "https://unapproved.example"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("access-control-allow-origin", response.headers)

    def test_export_does_not_allow_post_method(self) -> None:
        response = self.client.post("/api/incidents/results/export")
        self.assertEqual(response.status_code, 405)

    def test_official_fixture_matches_shared_core_result(self) -> None:
        if not OFFICIAL_CSV.exists():
            self.skipTest("Local official CSV fixture is unavailable")
        response = upload(self.client, OFFICIAL_CSV.read_bytes(),
                          filename="incidents.csv")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json(), expected_json(
            analyze_csv(OFFICIAL_CSV)))

    def test_official_export_matches_shared_exporter(self) -> None:
        if not OFFICIAL_CSV.exists():
            self.skipTest("Local official CSV fixture is unavailable")
        output = io.StringIO(newline="")
        export_summary_csv(analyze_csv(OFFICIAL_CSV), output)
        response = upload(self.client, OFFICIAL_CSV.read_bytes(),
                          filename="incidents.csv")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(self.client.get(
            "/api/incidents/results/export").text, output.getvalue())


def analyze_csv_bytes(content: str):
    """Use a private temporary stream through the shared parser for test expectations."""

    from io import BytesIO, TextIOWrapper
    from incidents_analysis import analyze_records, read_incidents_csv_stream

    text = TextIOWrapper(BytesIO(content.encode("utf-8")),
                         encoding="utf-8", newline="")
    return analyze_records(read_incidents_csv_stream(text))


def expected_json(result) -> dict[str, object]:
    return {
        "total_records": result.total_records,
        "valid_records": result.valid_records,
        "invalid_records": result.invalid_records,
        "invalid_breakdown": result.invalid_reasons,
        "category_breakdown": {
            key: {"count": count, "percentage": result.category_percentages()[
                key]}
            for key, count in result.categories.items()
        },
        "status_breakdown": {
            key: {"count": count, "percentage": result.status_percentages()[
                key]}
            for key, count in result.statuses.items()
        },
        "satisfaction": {
            "scored_closed_tickets": result.scored_closed_tickets,
            "average": result.average_satisfaction,
            "score_distribution": {str(k): v for k, v in result.score_distribution.items()},
        },
    }


if __name__ == "__main__":
    unittest.main()
