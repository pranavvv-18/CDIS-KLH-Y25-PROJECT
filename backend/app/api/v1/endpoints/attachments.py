import uuid
from urllib.parse import quote

from fastapi import APIRouter, Response

from app.core.config import get_settings
from app.core.exceptions import NotFound
from app.core.permissions import DB, CurrentCaller, load_caller
from app.core.security import create_download_token, read_download_token
from app.repositories.grievances import find_attachment
from app.schemas.grievances import AttachmentUrl
from app.storage.base import get_storage

router = APIRouter(prefix="/attachments", tags=["Attachments"])


@router.get("/{attachment_id}/url")
def attachment_url(attachment_id: uuid.UUID, caller: CurrentCaller, db: DB) -> AttachmentUrl:
    """A short-lived address for one file and one signed-in user. With S3 this would return a presigned URL."""
    find_attachment(db, caller.user, attachment_id)
    s = get_settings()
    token = create_download_token(attachment_id, caller.user.id, caller.session_id)
    url = f"{s.public_api_url}/api/v1/attachments/{attachment_id}/content?token={token}"
    return AttachmentUrl(url=url, expires_in=s.download_url_seconds)


@router.get("/{attachment_id}/content", response_class=Response)
def attachment_content(attachment_id: uuid.UUID, token: str, db: DB) -> Response:
    """
    The file itself. The browser opens this address directly, so it cannot send
    a header; the signed token stands in, and access is checked again here.
    """
    caller = load_caller(db, *read_download_token(token, attachment_id))
    if not caller:
        raise NotFound("Attachment not found.")
    attachment = find_attachment(db, caller.user, attachment_id)
    try:
        data = get_storage().read(attachment.storage_key)
    except FileNotFoundError as err:
        raise NotFound("The file for this attachment is missing.") from err
    return Response(
        data,
        media_type=attachment.mime_type,
        headers={
            "Content-Disposition": f"inline; filename*=UTF-8''{quote(attachment.file_name)}",
            "Cache-Control": "private, no-store",
            "Content-Security-Policy": f"default-src 'none'; img-src 'self'; frame-ancestors {' '.join(get_settings().cors_origins)}",
        },
    )
