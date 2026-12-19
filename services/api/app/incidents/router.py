"""HTTP endpoints for upload analysis and aggregate CSV export."""

from __future__ import annotations

from io import StringIO

from fastapi import APIRouter, File, HTTPException, Request, UploadFile, status
from fastapi.responses import Response

from incidents_analysis import CsvInputError, export_summary_csv
from services.api.app.incidents.schemas import AnalysisResponse, to_response
from services.api.app.incidents.service import (
    MAX_UPLOAD_BYTES,
    UnsupportedUploadType,
    analyze_upload_bytes,
    validate_upload_metadata,
)
from services.api.app.incidents.state import LatestAnalysisStore

router = APIRouter(prefix="/api/incidents", tags=["incidents"])


@router.post("/analyze", response_model=AnalysisResponse)
async def analyze_incidents(
    request: Request,
    file: UploadFile | None = File(default=None),
) -> AnalysisResponse:
    """Analyze one UTF-8 CSV upload and retain its aggregate if successful."""

    if file is None:
        raise HTTPException(
            status_code=400, detail="Multipart field 'file' is required.")
    try:
        validate_upload_metadata(file.filename, file.content_type)
        content = bytearray()
        while chunk := await file.read(64 * 1024):
            if len(content) + len(chunk) > MAX_UPLOAD_BYTES:
                raise HTTPException(
                    status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                    detail=f"CSV upload exceeds the {MAX_UPLOAD_BYTES // (1024 * 1024)} MiB limit.",
                )
            content.extend(chunk)
        result = analyze_upload_bytes(bytes(content))
        store: LatestAnalysisStore = request.app.state.latest_analysis
        store.set(result)
        return to_response(result)
    except UnsupportedUploadType as exc:
        raise HTTPException(status_code=415, detail=str(exc)) from exc
    except CsvInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except HTTPException:
        raise
    except Exception as exc:  # keep unexpected implementation details out of responses
        raise HTTPException(
            status_code=500,
            detail="The CSV could not be analyzed due to an internal error.",
        ) from exc
    finally:
        await file.close()


@router.get("/results/export", response_class=Response)
def export_latest_result(request: Request) -> Response:
    """Download the last successful aggregate as a CSV file."""

    store: LatestAnalysisStore = request.app.state.latest_analysis
    result = store.get()
    if result is None:
        raise HTTPException(
            status_code=404,
            detail="No successful analysis is available for export.",
        )
    output = StringIO(newline="")
    export_summary_csv(result, output)
    return Response(
        content=output.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="results.csv"'},
    )
