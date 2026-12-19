"""Public response models for incident-analysis endpoints."""

from __future__ import annotations

from pydantic import BaseModel


class SatisfactionSummary(BaseModel):
    scored_closed_tickets: int
    average: float | None
    score_distribution: dict[int, int]


class AnalysisResponse(BaseModel):
    total_records: int
    valid_records: int
    invalid_records: int
    invalid_breakdown: dict[str, int]
    category_breakdown: dict[str, dict[str, float | int]]
    status_breakdown: dict[str, dict[str, float | int]]
    satisfaction: SatisfactionSummary


def to_response(result) -> AnalysisResponse:
    """Project core aggregates into the stable HTTP contract."""

    return AnalysisResponse(
        total_records=result.total_records,
        valid_records=result.valid_records,
        invalid_records=result.invalid_records,
        invalid_breakdown=result.invalid_reasons,
        category_breakdown={
            name: {"count": count, "percentage": result.category_percentages()[
                name]}
            for name, count in result.categories.items()
        },
        status_breakdown={
            name: {"count": count, "percentage": result.status_percentages()[
                name]}
            for name, count in result.statuses.items()
        },
        satisfaction=SatisfactionSummary(
            scored_closed_tickets=result.scored_closed_tickets,
            average=result.average_satisfaction,
            score_distribution=result.score_distribution,
        ),
    )
