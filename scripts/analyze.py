#!/usr/bin/env python3
"""CLI for the reusable Nexova incident analysis module."""

from __future__ import annotations
import argparse
import importlib
import sys
from pathlib import Path

REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
if str(REPOSITORY_ROOT) not in sys.path:
    sys.path.insert(0, str(REPOSITORY_ROOT))

analysis = importlib.import_module("incidents_analysis")
CsvInputError = analysis.CsvInputError
analyze_csv = analysis.analyze_csv
export_summary_csv = analysis.export_summary_csv
format_summary = analysis.format_summary


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Analyze Nexova support-ticket CSV metrics."
    )
    parser.add_argument(
        "csv_path", help="Path to a UTF-8 comma-delimited incidents CSV"
    )
    args = parser.parse_args(argv)

    try:
        result = analyze_csv(args.csv_path)
    except CsvInputError as exc:
        print(f"Analysis error: {exc}", file=sys.stderr)
        return 2

    print(format_summary(result, args.csv_path))
    try:
        answer = input(
            "¿Deseas exportar los resultados a CSV? [s/n] ").strip().lower()
    except EOFError:
        print("No response received; export skipped.")
        return 0

    if answer == "s":
        try:
            export_summary_csv(result, "results.csv")
        except OSError:
            print("Unable to write results.csv.", file=sys.stderr)
            return 2
        print("Aggregate results exported to results.csv.")
    elif answer == "n":
        print("Export skipped.")
    else:
        print("Unexpected response; export skipped. Enter 's' or 'n' on the next run.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
