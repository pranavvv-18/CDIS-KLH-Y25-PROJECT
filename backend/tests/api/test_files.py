from urllib.parse import urlsplit

import pytest

from app.core.config import get_settings
from app.db.models import Attachment
from app.storage.base import get_storage
from tests.helpers import PDF, png


def stored_files():
    return [p for p in get_storage().root.rglob("*") if p.is_file()]


def one_file(world, **changes):
    g = world.submit(files=[("photo.png", png(), "image/png")], **changes)
    return g["id"], g["attachments"][0]["id"]


def open_url(person, attachment_id):
    parts = urlsplit(person.get(f"/attachments/{attachment_id}/url")["url"])
    return person.client.get(f"{parts.path}?{parts.query}")


def test_upload_and_download(world):
    files = [("photo.png", png(), "image/png"), ("रिपोर्ट notes.pdf", PDF, "application/pdf")]
    g = world.submit(files=files)
    assert [(a["fileName"], a["mimeType"], a["sizeBytes"]) for a in g["attachments"]] == [(n, m, len(d)) for n, d, m in files]
    assert g["attachmentCount"] == 2
    r = open_url(world.employee, g["attachments"][0]["id"])
    assert (r.content, r.headers["content-type"]) == (png(), "image/png")
    assert r.headers["x-content-type-options"] == "nosniff" and "no-store" in r.headers["cache-control"]
    assert "http://localhost:5173" in r.headers["content-security-policy"]
    assert open_url(world.employee, g["attachments"][1]["id"]).content == PDF


@pytest.mark.parametrize(
    "file",
    [
        ("notes.txt", b"hello", "text/plain"),
        ("fake.png", b"<script>alert(1)</script>", "image/png"),
        ("photo.png", png(), "application/pdf"),
        ("big.pdf", PDF + b" " * (5 * 1024 * 1024), "application/pdf"),
    ],
)
def test_bad_files_are_refused_and_nothing_is_saved(world, file):
    before = len(stored_files())
    r = world.submit(files=[("ok.png", png(), "image/png"), file], expect=422)
    assert r["field"] == "attachments" and file[0] in r["message"]
    assert len(stored_files()) == before
    assert world.employee.get("/grievances")["total"] == 0


def test_at_most_five_files(world):
    world.submit(files=[(f"{i}.png", png(), "image/png") for i in range(6)], expect=422)
    g = world.submit(files=[(f"{i}.png", png(), "image/png") for i in range(4)])
    world.assign(g["id"])
    world.handler.act(g["id"], "START_WORK")
    world.handler.act(g["id"], "REQUEST_INFO", question="Can you send a photo of it?")
    before = len(stored_files())

    def answer(count, status):
        files = [("attachments", (f"x{i}.png", png(), "image/png")) for i in range(count)]
        data = {"type": "PROVIDE_INFO", "message": "Here are the photos."}
        return world.employee.request("POST", f"/grievances/{g['id']}/actions", status, data=data, files=files)

    answer(2, 422)
    # The whole step is undone: no files, no event, still waiting for the answer.
    assert len(stored_files()) == before
    assert world.employee.get(f"/grievances/{g['id']}")["status"] == "PENDING_EMPLOYEE"
    assert answer(1, 200)["attachmentCount"] == 5


def test_files_only_go_with_an_answer(world):
    gid = world.at("SUBMITTED")
    files = [("attachments", ("x.png", png(), "image/png"))]
    world.admin.request("POST", f"/grievances/{gid}/actions", 422, data={"type": "START_REVIEW"}, files=files)


def test_oversized_requests_are_stopped_early(world):
    r = world.client.post("/api/v1/auth/login", content=b"x" * (300 * 1024), headers={"content-type": "application/json"})
    assert r.status_code == 413


def test_other_people_cannot_get_the_file(world):
    gid, aid = one_file(world)
    world.other.get(f"/attachments/{aid}/url", 404)
    world.handler.get(f"/attachments/{aid}/url", 404)
    world.assign(gid)
    assert open_url(world.handler, aid).status_code == 200
    world.handler2.get(f"/attachments/{aid}/url", 404)
    assert open_url(world.admin, aid).status_code == 200


def test_a_link_stops_working_when_access_ends(world):
    gid, aid = one_file(world)
    world.assign(gid)
    link = urlsplit(world.handler.get(f"/attachments/{aid}/url")["url"])
    path = f"{link.path}?{link.query}"
    assert world.client.get(path).status_code == 200
    world.assign(gid, world.handler2)
    assert world.client.get(path).status_code == 404
    mine = urlsplit(world.employee.get(f"/attachments/{aid}/url")["url"])
    world.employee.post("/auth/logout", 204)
    assert world.client.get(f"{mine.path}?{mine.query}").status_code == 404


def test_links_expire_and_cannot_be_moved_or_skipped(world, monkeypatch):
    _, first = one_file(world)
    _, second = one_file(world)
    token = urlsplit(world.employee.get(f"/attachments/{first}/url")["url"]).query
    assert world.client.get(f"/api/v1/attachments/{second}/content?{token}").status_code == 404
    assert world.client.get(f"/api/v1/attachments/{first}/content").status_code == 422
    assert world.client.get(f"/api/v1/attachments/{first}/content?token={world.employee.token}").status_code == 404
    monkeypatch.setattr(get_settings(), "download_url_seconds", -1)
    assert open_url(world.employee, first).status_code == 404


def test_confidential_attachment_hides_the_uploader(world):
    gid, aid = one_file(world, isConfidential="true")
    world.assign(gid)
    [a] = world.handler.get(f"/grievances/{gid}")["attachments"]
    assert a["uploadedBy"] == {"id": "withheld", "fullName": "Name withheld", "role": "employee"}
    assert open_url(world.handler, aid).status_code == 200


def test_storage_details_are_not_exposed(world, db):
    gid, _ = one_file(world)
    a = db.query(Attachment).one()
    text = str(world.admin.get(f"/grievances/{gid}"))
    assert a.storage_key not in text and a.sha256 not in text
