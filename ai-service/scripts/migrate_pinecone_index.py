#!/usr/bin/env python3
"""
Knowora Hybrid RAG - Idempotent Pinecone Index Migration & Reindexing Script.

Safely reindexes active documents stored in MongoDB GridFS into the dual
Pinecone Serverless indexes:
  - Dense index  (default: knowora-hybrid-dense, BAAI/bge-m3, 1024-dim, cosine)
  - Sparse index (default: knowora-hybrid-sparse, prithivida/Splade_PP_en_v1, dotproduct)

Legacy index `taskwell` (3072-dim) is never modified or deleted by this script so
instant rollback remains possible via environment configuration.
"""

import argparse
import os
import sys
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Optional

import requests

AI_SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(AI_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_ROOT))

from app.core.config import settings
from app.core.conversation import conversation_namespace
from app.core.logging import logger
from app.services.document_service import document_service
from app.services.retrieval_service import retrieval_service


def ensure_dual_indexes(dry_run: bool = False) -> None:
    """Verifies (and creates if missing) the dual dense + sparse Serverless Pinecone indexes."""
    from pinecone import Pinecone, ServerlessSpec

    if not settings.PINECONE_API_KEY:
        raise RuntimeError("PINECONE_API_KEY is required.")

    pc = Pinecone(api_key=settings.PINECONE_API_KEY)
    existing = {idx.name: idx for idx in pc.list_indexes()}

    dense_name = settings.PINECONE_INDEX_NAME
    sparse_name = settings.PINECONE_SPARSE_INDEX_NAME

    if dense_name in existing:
        desc = pc.describe_index(dense_name)
        logger.info(
            f"[Dense Index] '{dense_name}' exists (dim={desc.dimension}, metric={desc.metric}, status={desc.status})"
        )
    elif dry_run:
        logger.info(f"[Dry-Run] Would create dense index '{dense_name}' (dim={settings.PINECONE_DENSE_DIMENSION}, cosine)")
    else:
        logger.info(f"Creating dense index '{dense_name}'...")
        pc.create_index(
            name=dense_name,
            dimension=settings.PINECONE_DENSE_DIMENSION,
            metric="cosine",
            spec=ServerlessSpec(cloud="aws", region=settings.PINECONE_REGION),
        )

    if sparse_name:
        if sparse_name in existing:
            desc = pc.describe_index(sparse_name)
            logger.info(
                f"[Sparse Index] '{sparse_name}' exists (vector_type={getattr(desc, 'vector_type', None)}, metric={desc.metric}, status={desc.status})"
            )
        elif dry_run:
            logger.info(f"[Dry-Run] Would create sparse index '{sparse_name}' (dotproduct)")
        else:
            logger.info(f"Creating sparse index '{sparse_name}'...")
            pc.create_index(
                name=sparse_name,
                metric="dotproduct",
                vector_type="sparse",
                spec=ServerlessSpec(cloud="aws", region=settings.PINECONE_REGION),
            )


def fetch_candidates(
    backend_url: str,
    secret: str,
    conversation_id: Optional[str],
    document_id: Optional[str],
    force: bool,
) -> List[Dict[str, Any]]:
    params: Dict[str, str] = {}
    if conversation_id:
        params["conversationId"] = conversation_id
    if document_id:
        params["documentId"] = document_id
    if force:
        params["force"] = "true"
    else:
        params["targetVersion"] = str(settings.INGESTION_VERSION)
        params["targetIndex"] = settings.PINECONE_INDEX_NAME

    resp = requests.get(
        f"{backend_url.rstrip('/')}/internal/documents/migration-candidates",
        headers={"x-internal-secret": secret},
        params=params,
        timeout=30,
    )
    resp.raise_for_status()
    payload = resp.json()
    return payload.get("documents", [])


def migrate_document(backend_url: str, secret: str, doc: Dict[str, Any], verify: bool = False) -> Dict[str, Any]:
    doc_id = doc["documentId"]
    conv_id = doc["conversationId"]
    user_id = doc["userId"]
    filename = doc["filename"]

    resp = requests.get(
        f"{backend_url.rstrip('/')}/internal/documents/{doc_id}/file",
        headers={"x-internal-secret": secret},
        params={"conversationId": conv_id, "userId": user_id},
        stream=True,
        timeout=120,
    )
    resp.raise_for_status()

    temp_path: Optional[Path] = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tf:
            temp_path = Path(tf.name)
            for chunk in resp.iter_content(chunk_size=64 * 1024):
                if chunk:
                    tf.write(chunk)

        result = document_service.process_document(
            document_id=doc_id,
            conversation_id=conv_id,
            filename=filename,
            file_path=str(temp_path),
            user_id=user_id,
        )

        patch_resp = requests.patch(
            f"{backend_url.rstrip('/')}/internal/documents/{doc_id}/ingestion",
            headers={"x-internal-secret": secret},
            json={
                "conversationId": conv_id,
                "status": "COMPLETED",
                "pageCount": result["page_count"],
                "chunkCount": result["chunks_count"],
                "denseEmbeddingModel": result.get("dense_model"),
                "sparseEmbeddingModel": result.get("sparse_model"),
                "denseDimension": result.get("dimension"),
                "vectorIndexName": result.get("vector_index"),
                "sparseIndexName": result.get("sparse_index"),
                "ingestionVersion": result.get("ingestion_version"),
            },
            timeout=30,
        )
        patch_resp.raise_for_status()

        if verify and retrieval_service.index:
            ns = conversation_namespace(conv_id)
            dense_stats = retrieval_service.index.describe_index_stats()
            dense_count = dense_stats.get("namespaces", {}).get(ns, {}).get("vector_count", 0)
            sparse_count = 0
            if retrieval_service.sparse_index:
                sparse_stats = retrieval_service.sparse_index.describe_index_stats()
                sparse_count = sparse_stats.get("namespaces", {}).get(ns, {}).get("vector_count", 0)
            logger.info(
                f"[Verify] namespace={ns}: dense_vectors={dense_count}, sparse_vectors={sparse_count}"
            )

        return result
    finally:
        resp.close()
        if temp_path and temp_path.exists():
            temp_path.unlink(missing_ok=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="Migrate Knowora GridFS PDFs to Hybrid Pinecone Dual Indexes")
    parser.add_argument("--dry-run", action="store_true", help="Inspect candidates without modifying Pinecone or MongoDB")
    parser.add_argument("--ensure-indexes", action="store_true", help="Create missing dense/sparse Pinecone indexes")
    parser.add_argument("--conversation-id", type=str, default=None, help="Limit migration to one conversation ObjectId")
    parser.add_argument("--document-id", type=str, default=None, help="Limit migration to one document ObjectId")
    parser.add_argument("--force", action="store_true", help="Reindex even if already at target ingestionVersion & index")
    parser.add_argument("--batch-limit", type=int, default=None, help="Maximum documents to migrate in this run")
    parser.add_argument("--verify", action="store_true", help="Verify Pinecone namespace counts after upserting")
    parser.add_argument(
        "--backend-url",
        type=str,
        default=os.getenv("BACKEND_INTERNAL_URL", ""),
        help="Node.js backend internal base URL",
    )
    parser.add_argument(
        "--secret",
        type=str,
        default=os.getenv("AI_SERVICE_SECRET", settings.AI_SERVICE_SECRET),
        help="Shared x-internal-secret header value",
    )
    args = parser.parse_args()

    if not args.backend_url:
        logger.error("BACKEND_INTERNAL_URL or --backend-url is required.")
        return 1

    if args.ensure_indexes or args.dry_run:
        ensure_dual_indexes(dry_run=args.dry_run)

    if not args.secret:
        logger.error("AI_SERVICE_SECRET is required to fetch candidate documents from backend internal routes.")
        return 1

    candidates = fetch_candidates(
        backend_url=args.backend_url,
        secret=args.secret,
        conversation_id=args.conversation_id,
        document_id=args.document_id,
        force=args.force,
    )
    if args.batch_limit and args.batch_limit > 0:
        candidates = candidates[: args.batch_limit]

    logger.info(
        f"Found {len(candidates)} candidate document(s) for Hybrid RAG migration "
        f"(dense={settings.PINECONE_INDEX_NAME}, sparse={settings.PINECONE_SPARSE_INDEX_NAME})."
    )

    if args.dry_run:
        for d in candidates:
            logger.info(
                f"  [Dry-Run] doc={d['documentId']} conv={d['conversationId']} "
                f"file='{d['filename']}' current_idx={d.get('vectorIndexName')} v={d.get('ingestionVersion')}"
            )
        return 0

    success = 0
    failed = 0
    for d in candidates:
        try:
            res = migrate_document(args.backend_url, args.secret, d, verify=args.verify)
            logger.info(
                f"Migrated '{d['filename']}' ({d['documentId']}): "
                f"pages={res['page_count']}, chunks={res['chunks_count']}"
            )
            success += 1
        except Exception as exc:
            failed += 1
            logger.error(f"Migration failed for document {d['documentId']} ('{d['filename']}'): {exc}")

    logger.info(f"Migration finished: migrated={success}, failed={failed}")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
