import io

import pytest
from PIL import Image

from app.core.exceptions import Invalid
from app.storage.local import LocalStorage
from app.storage.validation import MAX_BYTES, check_file, safe_name
from tests.helpers import PDF, png


def _image(kind):
    out = io.BytesIO()
    Image.new("RGB", (4, 4)).save(out, kind)
    return out.getvalue()


@pytest.mark.parametrize(
    ("name", "mime", "data"),
    [
        ("holiday.png", "image/png", png()),
        ("holiday.JPG", "image/jpeg", _image("JPEG")),
        ("holiday.webp", "image/webp", _image("WEBP")),
        ("holiday.pdf", "application/pdf", PDF),
    ],
)
def test_accepted_types(name, mime, data):
    f = check_file(name, mime, data)
    assert f.mime_type == mime and name.split(".")[0] not in f.storage_key


@pytest.mark.parametrize(
    ("name", "mime", "data"),
    [
        ("notes.txt", "text/plain", b"hello"),
        ("page.html", "text/html", b"<script>alert(1)</script>"),
        ("icon.svg", "image/svg+xml", b"<svg/>"),
        ("fake.png", "image/png", b"<script>alert(1)</script>"),
        ("fake.pdf", "application/pdf", b"MZ not a pdf"),
        ("cut.pdf", "application/pdf", b"%PDF-1.4 but it never ends"),
        ("photo.png", "image/png", _image("JPEG")),
        ("photo.jpg", "image/png", png()),
        ("run.exe", "image/png", png()),
        ("half.png", "image/png", png()[:40]),
        ("empty.png", "image/png", b""),
        ("big.pdf", "application/pdf", PDF.replace(b"<<>>", b" " * MAX_BYTES, 1)),
        ("huge.png", "image/png", png((8000, 7000))),
    ],
)
def test_refused_files(name, mime, data):
    with pytest.raises(Invalid) as err:
        check_file(name, mime, data)
    assert err.value.field == "attachments"


def test_exactly_five_megabytes_is_accepted():
    data = PDF.replace(b"<<>>", b"<<" + b" " * (MAX_BYTES - len(PDF)) + b">>", 1)
    assert len(data) == MAX_BYTES and check_file("a.pdf", "application/pdf", data)


@pytest.mark.parametrize(
    ("given", "shown"),
    [
        ("../../etc/passwd.png", "passwd.png"),
        ("C:\\temp\\a.png", "a.png"),
        ("bad\r\nname\x00.png", "badname.png"),
        ("safe\u202egnp.png", "safegnp.png"),
        (None, "file"),
        ("x" * 300 + ".png", "x" * 146 + ".png"),
    ],
)
def test_safe_names(given, shown):
    assert safe_name(given) == shown


def test_storage_refuses_paths(tmp_path):
    storage = LocalStorage(tmp_path)
    for key in ("../x.png", "a" * 32 + ".exe", "/etc/passwd"):
        with pytest.raises(ValueError):
            storage.read(key)
    key = "a" * 32 + ".png"
    storage.save(key, b"1")
    with pytest.raises(FileExistsError):
        storage.save(key, b"2")
    assert storage.read(key) == b"1"
    storage.delete(key)
    storage.delete(key)
