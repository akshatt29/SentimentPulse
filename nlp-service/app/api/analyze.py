from fastapi import APIRouter, HTTPException
from app.core.logging import logger
from app.models.registry import ModelLoadError
from app.pipeline.orchestrator import run_nlp_pipeline
from app.schemas.nlp import (
    AnalyzeRequest,
    AnalyzeResponse,
    BatchAnalyzeRequest,
    BatchAnalyzeResponse,
)

router = APIRouter(prefix="/api/v1", tags=["NLP Analysis"])


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze_text(payload: AnalyzeRequest) -> AnalyzeResponse:
    try:
        return run_nlp_pipeline(payload)
    except ModelLoadError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Unexpected error during NLP inference")
        raise HTTPException(status_code=500, detail=f"NLP inference error: {exc}") from exc


@router.post("/analyze/batch", response_model=BatchAnalyzeResponse)
async def analyze_batch(payload: BatchAnalyzeRequest) -> BatchAnalyzeResponse:
    try:
        results = [run_nlp_pipeline(item, item_id=item.id) for item in payload.items]
        return BatchAnalyzeResponse(results=results, total=len(results))
    except ModelLoadError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Unexpected error during batch NLP inference")
        raise HTTPException(status_code=500, detail=f"Batch NLP inference error: {exc}") from exc
