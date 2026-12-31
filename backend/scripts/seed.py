"""
Fills an empty development database with fictional demo data.

    python -m scripts.seed           add the data once; running it again changes nothing
    python -m scripts.seed --reset   delete EVERYTHING in the database, then add it again

Refused when APP_ENV=production. The people, places and events are invented.

The dataset is the frontend's, in seed_data/demo.json, and this file follows
frontend/src/mocks/generate.ts. Dates are relative to today, and every grievance
is replayed through the real workflow engine.
"""

import argparse
import io
import json
import logging
import random
import sys
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path

from PIL import Image, ImageDraw
from sqlalchemy import delete, select, text, update
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.base import Base, utcnow
from app.db.models import Category, Department, Grievance, Location, Notification, User
from app.db.session import SessionLocal
from app.services.grievances import _attach, next_reference
from app.storage.base import get_storage
from app.storage.validation import CheckedFile, check_file
from app.workflows.engine import Workflow
from app.workflows.lifecycle import Priority, Role, Status, Visibility, due_date

DEMO_PASSWORD = "demo1234"
DATA = json.loads((Path(__file__).parent / "seed_data" / "demo.json").read_text(encoding="utf-8"))
ME, VIVEK = "u-emp-1", "u-hdl-1"
# Typical hours each step takes, before the priority factor.
PACE = {Priority.CRITICAL: 0.22, Priority.HIGH: 0.5, Priority.MEDIUM: 1, Priority.LOW: 1.45}


def key(name: str) -> uuid.UUID:
    """The same ID on every run and computer."""
    return uuid.uuid5(uuid.NAMESPACE_URL, f"ael-demo:{name}")


@dataclass
class Spec:
    scenario: str
    employee: str
    age_days: float
    target: Status
    handler: str | None = None
    priority: Priority | None = None
    variant: int | None = None
    asked: bool = False
    escalated: bool = False
    reopened: bool = False
    slow: bool = False


S = Status
# Hand-placed grievances that make each demo account's screens meaningful.
FEATURED = [
    Spec("water", ME, 0.3, S.SUBMITTED, variant=0),
    Spec("shuttle", ME, 1.8, S.UNDER_REVIEW, variant=0),
    Spec("conveyor", ME, 3.4, S.PENDING_EMPLOYEE, VIVEK, variant=0),
    Spec("biometric", ME, 4.6, S.IN_PROGRESS, "u-hdl-6", variant=0),
    Spec("double-shift", ME, 6.5, S.ESCALATED, "u-hdl-5", variant=0),
    Spec("overtime", ME, 11, S.RESOLVED, "u-hdl-7", variant=0, asked=True),
    Spec("press-leak", ME, 38, S.CLOSED, VIVEK, variant=0, asked=True),
    Spec("shift-change", ME, 61, S.REJECTED, variant=1),
    Spec("canteen", ME, 84, S.CLOSED, variant=0, reopened=True),
    Spec("extruder-heat", "u-emp-2", 1.4, S.ASSIGNED, VIVEK, variant=0),
    Spec("press-leak", "u-emp-4", 2.1, S.ASSIGNED, VIVEK, variant=1),
    Spec("conveyor", "u-emp-4", 7.6, S.IN_PROGRESS, VIVEK, variant=1),
    Spec("extruder-heat", "u-emp-3", 5.2, S.IN_PROGRESS, VIVEK, variant=2, asked=True),
    Spec("press-leak", "u-emp-2", 5.8, S.ESCALATED, VIVEK, variant=2),
    Spec("conveyor", "u-emp-3", 6.1, S.RESOLVED, VIVEK, variant=2),
    Spec("racks", "u-emp-7", 2.9, S.ESCALATED, "u-hdl-4", variant=0),
    Spec("guard", "u-emp-18", 0.2, S.SUBMITTED, variant=0),
    Spec("compression-tester", "u-emp-5", 3.1, S.IN_PROGRESS, "u-hdl-11", variant=0),
    Spec("deduction", "u-emp-14", 0.8, S.SUBMITTED, variant=0),
    Spec("supervisor", "u-emp-8", 6.8, S.IN_PROGRESS, "u-hdl-5", variant=0),
    Spec("vpn", "u-emp-13", 2.4, S.IN_PROGRESS, "u-hdl-10", variant=0),
    Spec("lighting", "u-emp-10", 5.9, S.UNDER_REVIEW, variant=0),
    Spec("letter", "u-emp-12", 17.5, S.ASSIGNED, "u-hdl-6", variant=0),
    Spec("shuttle-safety", "u-emp-6", 4.1, S.PENDING_EMPLOYEE, "u-hdl-9", variant=0),
    Spec("ppe", "u-emp-18", 1.2, S.ASSIGNED, "u-hdl-3", variant=0),
    Spec("reimbursement", "u-emp-13", 9.3, S.PENDING_EMPLOYEE, "u-hdl-7", variant=0),
    Spec("washroom", "u-emp-9", 3.7, S.IN_PROGRESS, "u-hdl-8", variant=0),
    Spec("parking", "u-emp-15", 2.6, S.UNDER_REVIEW, variant=1),
]


def history(rng: random.Random, count: int) -> list[Spec]:
    """Completed grievances over the past six months, for lists and trends."""
    employees = [e for e in DATA["employees"] if e["id"] != ME]
    specs = []
    for _ in range(count):
        employee = rng.choice(employees)
        s = rng.choice([x for x in DATA["scenarios"] if employee["departmentId"] in x["departments"]])
        age = 12 + rng.random() ** 1.05 * 164
        rejected = bool(s.get("rejection")) and rng.random() < 0.4
        detour = rng.random()
        specs.append(
            Spec(
                s["key"],
                employee["id"],
                age,
                S.REJECTED if rejected else S.RESOLVED if age < 20 else S.CLOSED,
                asked=detour < 0.3,
                escalated=bool(s.get("escalation")) and detour > 0.72,
                reopened=0.45 < detour < 0.51,
                slow=age > 25 and rng.random() < 0.3,
            )
        )
    return specs


type Step = tuple[str, tuple[float, float], Callable[[Workflow], None]]


def plan_steps(rng: random.Random, spec: Spec, s: dict, handler_id: uuid.UUID) -> list[Step]:
    """Who does what, and roughly how many hours after the previous step."""
    steps: list[Step] = []

    def add(by: str, low: float, high: float, step: Callable[[Workflow], None]) -> None:
        steps.append((by, (low, high), step))

    if spec.target == S.SUBMITTED:
        return steps
    add("admin", 2, 20, lambda w: w.start_review())
    if spec.target == S.UNDER_REVIEW:
        return steps
    if spec.target == S.REJECTED:
        reason = s.get("rejection") or "This is already being handled under an earlier grievance, so this entry has been ended."
        add("admin", 6, 48, lambda w: w.reject(reason))
        return steps
    note = "Please contact the employee before starting." if rng.random() < 0.35 else None
    add("admin", 2, 16, lambda w: w.assign(handler_id, note))
    if spec.target == S.ASSIGNED:
        return steps
    add("handler", 3, 22, lambda w: w.start_work())
    if spec.asked or spec.target == S.PENDING_EMPLOYEE:
        add("handler", 2, 12, lambda w: w.request_info(s["question"]))
        if spec.target == S.PENDING_EMPLOYEE:
            return steps
        add("employee", 3, 26, lambda w: w.provide_info(s["answer"]))
    for body in s["progress"]:
        add("handler", 6, 34, lambda w, body=body: w.remark(body, Visibility.PUBLIC))
    if rng.random() < 0.6:
        add("handler", 0.3, 5, lambda w: w.remark(s["internal"], Visibility.INTERNAL))
    if spec.target == S.IN_PROGRESS:
        return steps
    e = s.get("escalation")
    if e and (spec.escalated or spec.target == S.ESCALATED):
        add("handler", 3, 20, lambda w: w.escalate(e["authority"], e["reason"]))
        if spec.target == S.ESCALATED:
            return steps
        add("admin", 6, 36, lambda w: w.return_escalation(e["direction"]))

    def resolve(w: Workflow) -> None:
        w.resolve(s["resolution"]["summary"], s["resolution"]["actionTaken"])

    add("handler", 12, 80, resolve)
    if spec.reopened:
        add("employee", 20, 90, lambda w: w.reopen("The same problem came back after two days, so it is not fully fixed."))
        add("handler", 3, 20, lambda w: w.start_work())
        update_text = "Checked again on site. The first fix did not hold, so a permanent repair is under way."
        add("handler", 10, 30, lambda w: w.remark(update_text, Visibility.PUBLIC))
        add("handler", 12, 60, resolve)
    if spec.target == S.CLOSED:
        if rng.random() < 0.7:
            comment = "Confirmed. Thank you." if rng.random() < 0.5 else None
            add("employee", 8, 90, lambda w: w.close(comment))
        else:
            add("admin", 150, 330, lambda w: w.close("Closed after no further response from the employee."))
    return steps


def sample_file(name: str, mime: str, title: str) -> CheckedFile:
    """A small, real, openable file that says it is a sample."""
    if mime == "application/pdf":
        safe = title.encode("ascii", "ignore").decode().replace("(", "").replace(")", "").replace("\\", "")
        lines = (
            f"BT /F1 16 Tf 60 760 Td (Sample document for the demo) Tj /F1 11 Tf 0 -28 Td ({safe}) Tj 0 -18 Td (Fictional content.) Tj ET"
        )
        objects = [
            "<< /Type /Catalog /Pages 2 0 R >>",
            "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
            f"<< /Length {len(lines)} >>\nstream\n{lines}\nendstream",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        ]
        out, offsets = "%PDF-1.4\n", []
        for i, body in enumerate(objects, 1):
            offsets.append(len(out))
            out += f"{i} 0 obj\n{body}\nendobj\n"
        table = "".join(f"{o:010d} 00000 n \n" for o in offsets)
        out += f"xref\n0 6\n0000000000 65535 f \n{table}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{len(out)}\n%%EOF\n"
        data = out.encode("ascii")
    else:
        image = Image.new("RGB", (960, 640), "#dfe5ea")
        draw = ImageDraw.Draw(image)
        draw.rectangle((24, 24, 936, 616), outline="#5b7083", width=3)
        draw.text((60, 60), "Sample photo for the demo", fill="#22313f", font_size=36)
        draw.multiline_text((60, 130), f"{title}\n\nFictional content.", fill="#22313f", font_size=22)
        buffer = io.BytesIO()
        image.save(buffer, {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}[mime])
        data = buffer.getvalue()
    return check_file(name, mime, data)


def add_setup(db: Session, now: datetime, password_for: Callable[[str], str]) -> dict[str, User]:
    started = now - timedelta(days=540)
    for d in DATA["departments"]:
        db.add(Department(id=key(d["id"]), code=d["code"], name=d["name"], description=d["description"], created_at=started))
    for r in DATA["locations"]:
        db.add(Location(id=key(r["id"]), name=r["name"], description=r["description"], created_at=started))
    db.flush()
    for c in DATA["categories"]:
        owner = key(c["responsibleDepartmentId"]) if c.get("responsibleDepartmentId") else None
        db.add(Category(id=key(c["id"]), name=c["name"], description=c["description"], responsible_department_id=owner, created_at=started))
    users = {}
    for group, role in (("admins", Role.ADMIN), ("handlers", Role.HANDLER), ("employees", Role.EMPLOYEE)):
        for i, p in enumerate(DATA[group]):
            joined = now - timedelta(days=500 - i * 13)
            email = f"{p['fullName'].lower().replace(' ', '.')}@{get_settings().employee_email_domain}"
            users[p["id"]] = User(
                id=key(p["id"]),
                role=role,
                full_name=p["fullName"],
                email=email,
                password_hash=hash_password(password_for(email)),
                employee_code=p["code"],
                designation=p["designation"],
                department_id=key(p["departmentId"]),
                location_id=key(p["locationId"]),
                is_active=p.get("isActive", True),
                created_at=joined,
                updated_at=joined,
            )
    db.add_all(users.values())
    db.flush()
    return users


def add_grievance(db: Session, rng: random.Random, spec: Spec, users: dict[str, User], now: datetime, saved: list[str]) -> None:
    s = next(x for x in DATA["scenarios"] if x["key"] == spec.scenario)
    employee = users[spec.employee]
    created = now - timedelta(days=spec.age_days)
    variant = s["variants"][spec.variant] if spec.variant is not None else rng.choice(s["variants"])

    def fill(template: str) -> str:
        out = template.replace("{x}", variant)
        return out[0].upper() + out[1:]

    responsible = s.get("handledBy") or next(c for c in DATA["categories"] if c["id"] == s["categoryId"])["responsibleDepartmentId"]
    handler_id = spec.handler or rng.choice([h["id"] for h in DATA["handlers"] if h["departmentId"] == responsible])
    priority = spec.priority or Priority(s["priority"])
    g = Grievance(
        id=uuid.uuid4(),
        reference=next_reference(db, created.astimezone(get_settings().tz).year),
        title=fill(s["title"]),
        description=fill(s["description"]),
        category_id=key(s["categoryId"]),
        department_id=employee.department_id,
        location_id=employee.location_id,
        employee_id=employee.id,
        priority=priority,
        is_confidential=bool(s.get("confidential")),
        status=S.SUBMITTED,
        target_from=created,
        due_at=due_date(created, priority),
        created_at=created,
        updated_at=created,
    )
    db.add(g)
    db.flush()
    files = [sample_file(a["name"], a["mime"], g.title) for a in s.get("attachments", [])]
    for f in files:
        get_storage().save(f.storage_key, f.data)
        saved.append(f.storage_key)
    _attach(db, g.id, employee.id, files, created)
    Workflow(db, g, employee, created).submit()

    steps = plan_steps(rng, spec, s, key(handler_id))
    admin = users["u-adm-1" if rng.random() < 0.7 else "u-adm-2"]
    actors = {"admin": admin, "handler": users[handler_id], "employee": employee}
    hours = [rng.uniform(*h) * PACE[priority] * (3 if spec.slow and by == "handler" else 1) for by, h, _ in steps]
    # Compress the steps when needed, so nothing happens in the future.
    scale = min(1.0, spec.age_days * 24 * 0.9 / max(1.0, sum(hours)))
    at = created
    for (by, _, step), h in zip(steps, hours, strict=True):
        at += timedelta(hours=h * scale)
        step(Workflow(db, g, actors[by], at))


def populate(db: Session, now: datetime, saved: list[str], password_for: Callable[[str], str]) -> dict[str, User]:
    """
    Adds the whole dataset without committing. `password_for` gives the password for an email.
    The storage key of each file written is added to `saved`, so the caller can remove them on failure.
    """
    rng = random.Random(20261228)  # noqa: S311  Repeatable demo data, not a secret.
    users = add_setup(db, now, password_for)
    for spec in sorted(FEATURED + history(rng, 62), key=lambda x: -x.age_days):
        add_grievance(db, rng, spec, users, now, saved)
    # Older notifications have been read, and very old ones are dropped.
    db.execute(delete(Notification).where(Notification.at < now - timedelta(days=45)))
    db.execute(update(Notification).where(Notification.at < now - timedelta(days=2.5)).values(read_at=Notification.at))
    return users


def seed(db: Session, now: datetime | None = None) -> bool:
    """Adds everything in one transaction. Returns False when the data is already there."""
    if db.scalar(select(User.id).where(User.id == key("u-adm-1"))):
        return False
    saved: list[str] = []
    try:
        populate(db, now or utcnow(), saved, lambda _email: DEMO_PASSWORD)
        db.commit()
    except BaseException:
        db.rollback()
        for storage_key in saved:
            get_storage().delete(storage_key)
        raise
    return True


def wipe(db: Session) -> None:
    from app.db.models import Attachment

    files = list(db.scalars(select(Attachment.storage_key)))
    tables = ", ".join(t.name for t in Base.metadata.sorted_tables)
    db.execute(text(f"TRUNCATE {tables}"))  # Names come from our own models.
    db.commit()
    for storage_key in files:
        get_storage().delete(storage_key)


def main() -> int:
    parser = argparse.ArgumentParser(description="Add fictional demo data to a development database.")
    parser.add_argument("--reset", action="store_true", help="delete EVERYTHING in the database first")
    args = parser.parse_args()
    logging.getLogger("sqlalchemy").setLevel(logging.WARNING)
    if get_settings().app_env != "development":
        print("Refused: demo data is only for APP_ENV=development.")
        return 1
    with SessionLocal() as db:
        if args.reset:
            wipe(db)
            print("Deleted all existing data.")
        if not seed(db):
            print("The demo data is already there. Nothing was changed.")
            return 0
        print(f"Added {len(DATA['admins'] + DATA['handlers'] + DATA['employees'])} users and {len(FEATURED) + 62} grievances.")
        print(f"Sign in as kiran.bhaskar, vivek.raghunath or meera.nandakumar @{get_settings().employee_email_domain}")
        print(f"Development password for every demo account: {DEMO_PASSWORD}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
