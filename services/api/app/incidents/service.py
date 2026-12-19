"""Application services that adapt uploads to the shared analyzer core."""

from __future__ import annotations

from io import BytesIO, TextIOWrapper

from incidents_analysis import (
    AnalysisResult,
    CsvInputError,
    analyze_records,
    read_incidents_csv_stream,
)

MAX_UPLOAD_BYTES = 5 * 1024 * 1024
_ALLOWED_CONTENT_TYPES = {"text/csv",
                          "application/csv", "application/vnd.ms-excel"}


def validate_upload_metadata(filename: str | None, content_type: str | None) -> None:
    """Reject missing filenames and media types not used for CSV uploads."""

    if not filename or not filename.strip():
        raise CsvInputError("A CSV filename is required.")
    if content_type and content_type.split(";", 1)[0].strip().lower() not in _ALLOWED_CONTENT_TYPES:
        raise UnsupportedUploadType("Only CSV files are accepted.")
    if not filename.lower().endswith(".csv"):
        raise UnsupportedUploadType(
            "Only files with a .csv extension are accepted.")


def analyze_upload_bytes(content: bytes) -> AnalysisResult:
    """Decode and validate bounded upload bytes without writing them to disk.

    The endpoint enforces the byte limit while reading chunks, then this adapter
    decodes UTF-8 and feeds the original shared structural and record validators.
    """

    text_stream = TextIOWrapper(
        BytesIO(content), encoding="utf-8-sig", newline="", errors="strict")
    try:
        records = read_incidents_csv_stream(text_stream)
    except (UnicodeDecodeError, OSError) as exc:
        raise CsvInputError("CSV file is not valid UTF-8.") from exc
    finally:
        # The byte buffer is owned by this function; close its wrapper cleanly.
        try:
            text_stream.close()
        except OSError:
            pass
    return analyze_records(records)


class UnsupportedUploadType(CsvInputError):
    """Upload media type or extension is not accepted."""
