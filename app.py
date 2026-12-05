import argparse
import base64
import binascii
import hashlib
import json
import os
import random
import re
import sqlite3
import sys
import time
import unicodedata
import uuid
import webbrowser
from contextlib import closing, contextmanager
from dataclasses import asdict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from imports import FILE_LIMIT, parse_items
from periodic import CELLS, ELEMENTS, Element, periodic_questions


ROOT = Path(__file__).resolve().parent
PACKAGED = getattr(sys, "frozen", False)
DATA_ROOT = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "Yadara" if PACKAGED else ROOT / "data"
MODES = ("choice", "written", "flash")
IMAGE_LIMIT = 3 * 1024 * 1024
BACKUP_LIMIT = 128 * 1024 * 1024
SCHEMA_VERSION = 1
NORMALIZE = str.maketrans("يىك۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "ییک01234567890123456789")


def canonical(value):
    return " ".join(unicodedata.normalize("NFKC", value).translate(NORMALIZE).split())


def required(data, key, limit):
    value = data.get(key)
    if not isinstance(value, str) or not value.strip() or len(value) > limit:
        raise ValueError("لطفاً فیلدهای فرم را کامل و در اندازهٔ مجاز وارد کن.")
    return value.strip()


def quiz_settings(data):
    style, minutes = data.get("style", "practice"), data.get("minutes")
    if style not in ("practice", "exam"):
        raise ValueError("شیوهٔ آزمون را انتخاب کن.")
    if minutes is not None and (type(minutes) is not int or not 1 <= minutes <= 600):
        raise ValueError("زمان آزمون را بین ۱ تا ۶۰۰ دقیقه وارد کن.")
    return style, minutes


def picture_bytes(encoded):
    if not isinstance(encoded, str):
        raise ValueError("یک عکس انتخاب کن.")
    try:
        content = base64.b64decode(encoded, validate=True)
    except (ValueError, binascii.Error):
        raise ValueError("خواندن فایل عکس ممکن نشد.") from None
    if len(content) > IMAGE_LIMIT:
        raise ValueError("حجم عکس باید حداکثر ۳ مگابایت باشد.")
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png", content
    if content.startswith(b"\xff\xd8\xff"):
        return "image/jpeg", content
    if content.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif", content
    if content.startswith(b"RIFF") and content[8:12] == b"WEBP":
        return "image/webp", content
    raise ValueError("عکس را با فرمت PNG، JPEG، WebP یا GIF انتخاب کن.")


class Library:
    def __init__(self, path, seed=True, create=True):
        self.path = path
        self.create = create
        with self.connect() as db:
            if db.execute("PRAGMA user_version").fetchone()[0] >= SCHEMA_VERSION:
                return
            db.executescript("""
                BEGIN IMMEDIATE;
                CREATE TABLE IF NOT EXISTS subjects (
                    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, color TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS groups (
                    id INTEGER PRIMARY KEY AUTOINCREMENT, subject_id INTEGER NOT NULL
                        REFERENCES subjects(id) ON DELETE CASCADE,
                    parent_id INTEGER REFERENCES groups(id) ON DELETE CASCADE, name TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS items (
                    id INTEGER PRIMARY KEY AUTOINCREMENT, subject_id INTEGER NOT NULL
                        REFERENCES subjects(id) ON DELETE CASCADE,
                    group_id INTEGER REFERENCES groups(id) ON DELETE CASCADE,
                    prompt TEXT NOT NULL, answer TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS quizzes (
                    id TEXT PRIMARY KEY, questions TEXT NOT NULL, submitted TEXT, result TEXT
                );
                CREATE TABLE IF NOT EXISTS tags (
                    id INTEGER PRIMARY KEY,
                    subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
                    name TEXT NOT NULL, normalized TEXT NOT NULL,
                    UNIQUE (subject_id, normalized)
                );
                CREATE TABLE IF NOT EXISTS item_tags (
                    item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
                    tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
                    inherited INTEGER NOT NULL DEFAULT 0,
                    PRIMARY KEY (item_id, tag_id)
                );
                CREATE TABLE IF NOT EXISTS images (
                    id TEXT PRIMARY KEY, content_type TEXT NOT NULL, content BLOB NOT NULL
                );
                CREATE TABLE IF NOT EXISTS item_images (
                    item_id INTEGER PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
                    image_id TEXT NOT NULL REFERENCES images(id)
                );
                CREATE TABLE IF NOT EXISTS item_variants (
                    item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
                    answer TEXT NOT NULL, PRIMARY KEY (item_id, answer)
                );
                CREATE TABLE IF NOT EXISTS periodic_overrides (
                    number INTEGER PRIMARY KEY, symbol TEXT NOT NULL, name TEXT NOT NULL,
                    group_number INTEGER NOT NULL, period INTEGER NOT NULL, aliases TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS item_tags_tag ON item_tags(tag_id, item_id);
                CREATE TABLE IF NOT EXISTS quiz_timing (
                    quiz_id TEXT PRIMARY KEY REFERENCES quizzes(id) ON DELETE CASCADE,
                    deadline REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS quiz_answers (
                    quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
                    position INTEGER NOT NULL, answer TEXT NOT NULL,
                    PRIMARY KEY (quiz_id, position)
                );
                CREATE TABLE IF NOT EXISTS quiz_info (
                    quiz_id TEXT PRIMARY KEY REFERENCES quizzes(id) ON DELETE CASCADE,
                    style TEXT NOT NULL, created_at REAL NOT NULL, finished_at REAL
                );
                CREATE TABLE IF NOT EXISTS quiz_drafts (
                    quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
                    position INTEGER NOT NULL, answer TEXT NOT NULL,
                    PRIMARY KEY (quiz_id, position)
                );
                CREATE TABLE IF NOT EXISTS attempts (
                    quiz_id TEXT NOT NULL REFERENCES quizzes(id), position INTEGER NOT NULL,
                    item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
                    mode TEXT NOT NULL, correct INTEGER NOT NULL,
                    PRIMARY KEY (quiz_id, position)
                );
                CREATE INDEX IF NOT EXISTS attempts_item ON attempts(item_id, mode);
                CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY);
            """)
            if not any(row["name"] == "inherited" for row in db.execute("PRAGMA table_info(item_tags)")):
                db.execute("ALTER TABLE item_tags ADD COLUMN inherited INTEGER NOT NULL DEFAULT 0")
            marker = db.execute("INSERT OR IGNORE INTO settings VALUES ('initialized')")
            if marker.rowcount and seed:
                subject = db.execute("INSERT INTO subjects(name,color) VALUES ('شیمی','green')").lastrowid
                group = db.execute(
                    "INSERT INTO groups(subject_id,name) VALUES (?, 'ساختار مولکول‌ها')", (subject,)
                ).lastrowid
                db.executemany("INSERT INTO items(subject_id,group_id,prompt,answer) VALUES (?,?,?,?)", [
                    (subject, group, "C₆H₁₂O₆", "گلوکز"),
                    (subject, group, "H₂O", "آب"),
                    (subject, group, "CO₂", "کربن دی‌اکسید"),
                    (subject, group, "NaCl", "سدیم کلرید"),
                ])
            if db.execute("INSERT OR IGNORE INTO settings VALUES ('ancestor-tags')").rowcount:
                for subject in db.execute("SELECT id FROM subjects").fetchall():
                    self.refresh_subject_tags(db, subject["id"])
            db.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")

    @contextmanager
    def connect(self):
        db = (sqlite3.connect(self.path) if self.create else
              sqlite3.connect(self.path.resolve().as_uri() + "?mode=rw", uri=True))
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        try:
            with db:
                yield db
        finally:
            db.close()

    def state(self):
        with self.connect() as db:
            db.execute("BEGIN")
            return {key: [dict(row) for row in db.execute(query)] for key, query in {
                "subjects": "SELECT * FROM subjects ORDER BY id",
                "groups": "SELECT * FROM groups ORDER BY id",
                "items": "SELECT items.*, image_id FROM items LEFT JOIN item_images ON item_id=items.id ORDER BY id",
                "tags": """SELECT id, subject_id, name FROM tags
                           WHERE EXISTS (SELECT 1 FROM item_tags WHERE tag_id=tags.id)
                           ORDER BY name, id""",
                "item_tags": "SELECT * FROM item_tags ORDER BY item_id, tag_id",
                "variants": "SELECT * FROM item_variants ORDER BY item_id, answer",
                "pending": """SELECT quiz_id, style, created_at FROM quiz_info
                              JOIN quizzes ON quizzes.id=quiz_id WHERE result IS NULL
                              ORDER BY created_at DESC LIMIT 20""",
                "stats": """SELECT item_id, mode, COUNT(*) AS total,
                            SUM(1 - correct) AS wrong FROM attempts GROUP BY item_id, mode""",
            }.items()}

    @staticmethod
    def replace_tags(db, item_id, subject, group, names):
        ancestors = [db.execute("SELECT name FROM subjects WHERE id=?", (subject,)).fetchone()["name"]]
        while group is not None:
            row = db.execute("SELECT name, parent_id FROM groups WHERE id=?", (group,)).fetchone()
            ancestors.append(row["name"])
            group = row["parent_id"]
        db.execute("DELETE FROM item_tags WHERE item_id=?", (item_id,))
        for name, inherited in [(name, 0) for name in names] + [(name, 1) for name in ancestors]:
            normalized = canonical(name)
            db.execute("INSERT OR IGNORE INTO tags(subject_id,name,normalized) VALUES (?,?,?)",
                       (subject, name, normalized))
            db.execute("""
                INSERT OR IGNORE INTO item_tags(item_id,tag_id,inherited)
                SELECT ?, id, ? FROM tags WHERE subject_id=? AND normalized=?
            """, (item_id, inherited, subject, normalized))

    def refresh_subject_tags(self, db, subject):
        for item in db.execute("SELECT id, group_id FROM items WHERE subject_id=?", (subject,)).fetchall():
            names = [row["name"] for row in db.execute("""
                SELECT tags.name FROM item_tags JOIN tags ON tags.id=tag_id
                WHERE item_id=? AND inherited=0
            """, (item["id"],))]
            self.replace_tags(db, item["id"], subject, item["group_id"], names)

    @staticmethod
    def save_picture(db, item, image, picture):
        if not image:
            db.execute("DELETE FROM item_images WHERE item_id=?", (item,))
        elif picture is not None:
            content_type, content = picture
            image_id = hashlib.sha256(content).hexdigest()
            db.execute("INSERT OR IGNORE INTO images VALUES (?,?,?)", (image_id, content_type, content))
            db.execute("INSERT OR REPLACE INTO item_images VALUES (?,?)", (item, image_id))

    def picture(self, image_id):
        with self.connect() as db:
            return db.execute("SELECT content_type, content FROM images WHERE id=?", (image_id,)).fetchone()

    def save_item_details(self, db, item_id, subject, group, names, image, picture, variants):
        self.replace_tags(db, item_id, subject, group, names)
        self.save_picture(db, item_id, image, picture)
        db.execute("DELETE FROM item_variants WHERE item_id=?", (item_id,))
        db.executemany("INSERT INTO item_variants VALUES (?,?)", ((item_id, answer) for answer in variants))

    def save(self, kind, data):
        entry_id = data.get("id")
        with self.connect() as db:
            db.execute("BEGIN IMMEDIATE")
            if kind == "subjects":
                color = data.get("color")
                if color not in ("green", "purple", "orange", "blue", "pink"):
                    raise ValueError("یک رنگ برای درس انتخاب کن.")
                columns = {"name": required(data, "name", 100), "color": color}
            else:
                subject = data.get("subject_id")
                group_key = "parent_id" if kind == "groups" else "group_id"
                group = data.get(group_key)
                if not db.execute("SELECT id FROM subjects WHERE id=?", (subject,)).fetchone():
                    raise ValueError("درس را انتخاب کن.")
                if group is not None and not db.execute(
                    "SELECT id FROM groups WHERE id=? AND subject_id=?", (group, subject)
                ).fetchone():
                    raise ValueError("این دسته در درس انتخاب‌شده وجود ندارد.")
                columns = {"subject_id": subject, group_key: group}
                if kind == "groups":
                    columns["name"] = required(data, "name", 100)
                else:
                    image = data.get("format") == "image"
                    picture = None
                    if image and data.get("image") is not None:
                        picture = picture_bytes(data["image"])
                    if image and picture is None and not db.execute(
                        "SELECT item_id FROM item_images WHERE item_id=?", (entry_id,)
                    ).fetchone():
                        raise ValueError("یک عکس انتخاب کن.")
                    columns.update(prompt="" if image else required(data, "prompt", 600),
                                   answer=required(data, "answer", 600))
                    names = data.get("tags", [])
                    if (not isinstance(names, list) or len(names) > 20 or
                            any(not isinstance(name, str) or not name.strip() or len(name.strip()) > 100
                                for name in names)):
                        raise ValueError("حداکثر ۲۰ تگ دلخواه وارد کن. هر تگ حداکثر ۱۰۰ نویسه باشد.")
                    names = [name.strip() for name in names]
                    options = data.get("variants", [])
                    if (not isinstance(options, list) or len(options) > 20 or
                            any(not isinstance(option, str) or not option.strip() or len(option.strip()) > 600
                                for option in options)):
                        raise ValueError("حداکثر ۲۰ پاسخ جایگزین وارد کن. هر پاسخ حداکثر ۶۰۰ نویسه باشد.")
                    variants = {}
                    for option in options:
                        if canonical(option) != canonical(columns["answer"]):
                            variants.setdefault(canonical(option), option.strip())
            if entry_id is None:
                marks = ",".join("?" for _ in columns)
                result = db.execute(
                    f"INSERT INTO {kind}({','.join(columns)}) VALUES ({marks})", tuple(columns.values())
                )
                if kind == "items":
                    self.save_item_details(db, result.lastrowid, subject, group, names, image, picture, variants.values())
                return {"id": result.lastrowid}
            if kind == "groups":
                raise ValueError("ویرایش دسته از این مسیر در دسترس نیست.")
            assignments = ",".join(f"{key}=?" for key in columns)
            result = db.execute(f"UPDATE {kind} SET {assignments} WHERE id=?", (*columns.values(), entry_id))
            if not result.rowcount:
                raise ValueError("این مورد در کتابخانه پیدا نشد.")
            if kind == "items":
                self.save_item_details(db, entry_id, subject, group, names, image, picture, variants.values())
            elif kind == "subjects":
                self.refresh_subject_tags(db, entry_id)
            return {"id": entry_id}

    def delete(self, kind, entry_id):
        with self.connect() as db:
            if not db.execute(f"DELETE FROM {kind} WHERE id=?", (entry_id,)).rowcount:
                raise ValueError("این مورد در کتابخانه پیدا نشد.")
        return {}

    def start(self, data):
        modes = [mode for mode in MODES if mode in data.get("modes", [])]
        subjects, groups = set(data.get("subjects", [])), set(data.get("groups", []))
        tags = set(data.get("tags", []))
        count = data.get("count")
        style, minutes = quiz_settings(data)
        if not modes or not (subjects or groups or tags) or type(count) is not int or not 1 <= count <= 100:
            raise ValueError("محدوده، نوع سؤال و تعداد بین ۱ تا ۱۰۰ را مشخص کن.")
        with self.connect() as db:
            db.execute("BEGIN IMMEDIATE")
            all_items = [dict(row) for row in db.execute("""
                SELECT i.*, s.name AS subject, p.image_id
                FROM items i JOIN subjects s ON s.id=i.subject_id LEFT JOIN item_images p ON p.item_id=i.id
            """)]
            variants = {}
            for row in db.execute("SELECT * FROM item_variants"):
                variants.setdefault(row["item_id"], []).append(row["answer"])
            tagged_items = {
                row["item_id"] for row in db.execute("SELECT item_id, tag_id FROM item_tags")
                if row["tag_id"] in tags
            }
            categories = {row["id"]: row for row in db.execute("SELECT * FROM groups")}
            for group_id, category in categories.items():
                parent = category["parent_id"]
                while parent is not None:
                    if parent in groups:
                        groups.add(group_id)
                        break
                    parent = categories[parent]["parent_id"]
            selected = [
                item for item in all_items
                if item["subject_id"] in subjects or item["group_id"] in groups or item["id"] in tagged_items
            ]
            pools = {mode: [] for mode in modes}
            for item in selected:
                path = []
                group_id = item["group_id"]
                while group_id is not None:
                    category = categories[group_id]
                    path.append(category["name"])
                    group_id = category["parent_id"]
                item["category"] = " / ".join(reversed(path)) or None
                item["variants"] = variants.get(item["id"], [])
                for mode in modes:
                    if mode == "flash" and item["image_id"]:
                        continue
                    options = []
                    if mode == "choice":
                        candidates = [other for other in all_items if other["subject_id"] == item["subject_id"]]
                        random.shuffle(candidates)
                        candidates.sort(key=lambda other: other["group_id"] != item["group_id"])
                        unique = {canonical(answer) for answer in [item["answer"], *item["variants"]]}
                        for other in candidates:
                            answer = canonical(other["answer"])
                            if answer not in unique:
                                unique.add(answer)
                                options.append(other["answer"])
                            if len(options) == 3:
                                break
                        if len(options) < 3:
                            continue
                        options.append(item["answer"])
                        random.shuffle(options)
                    pools[mode].append({**item, "mode": mode, "options": options})
            if not selected:
                raise ValueError("در محدودهٔ انتخابی هنوز مطلبی ثبت نشده.")
            skipped = [mode for mode in modes if not pools[mode]]
            modes = [mode for mode in modes if pools[mode]]
            if not modes:
                if "choice" in skipped:
                    raise ValueError("برای سؤال چهارگزینه‌ای، یک درس باید دست‌کم چهار پاسخ متفاوت داشته باشد.")
                raise ValueError("در محدودهٔ انتخابی مطلب متنی برای فلش‌کارت وجود ندارد.")
            if count < len(modes):
                raise ValueError("برای هر نوع انتخاب‌شده دست‌کم یک سؤال در نظر بگیر.")
            for pool in pools.values():
                random.shuffle(pool)
            questions = []
            while len(questions) < count and any(pools.values()):
                for mode in modes:
                    if len(questions) < count and pools[mode]:
                        questions.append(pools[mode].pop())
            session = self.create_quiz(db, questions, style, minutes)
        return {**session, "skipped": skipped}

    def start_periodic(self, data):
        style, minutes = quiz_settings(data)
        with self.connect() as db:
            elements = self.periodic_elements(db)
            questions = periodic_questions(data, elements)
            return self.create_quiz(db, questions, style, minutes)

    @staticmethod
    def periodic_elements(db):
        edits = {row["number"]: Element(row["number"], row["symbol"], row["name"], row["group_number"],
                                       row["period"], tuple(json.loads(row["aliases"])))
                 for row in db.execute("SELECT * FROM periodic_overrides")}
        return tuple(edits.get(element.number, element) for element in ELEMENTS)

    def periodic_catalog(self):
        with self.connect() as db:
            return [{**asdict(element), "customized": element != default}
                    for element, default in zip(self.periodic_elements(db), ELEMENTS)]

    def save_periodic(self, data):
        number = data.get("number")
        if type(number) is not int or not 1 <= number <= len(ELEMENTS):
            raise ValueError("عنصر انتخاب‌شده معتبر نیست.")
        initial = ELEMENTS[number - 1]
        if data.get("reset") is True:
            element = initial
        else:
            name, symbol = required(data, "name", 80), required(data, "symbol", 2)
            group, period = data.get("group"), data.get("period")
            aliases = data.get("aliases", [])
            if not re.fullmatch(r"[A-Z][a-z]?", symbol):
                raise ValueError("نماد را با حرف بزرگ لاتین و در صورت نیاز یک حرف کوچک لاتین بنویس.")
            if type(group) is not int or not 1 <= group <= 18 or type(period) is not int or not 1 <= period <= 4:
                raise ValueError("گروه باید بین ۱ تا ۱۸ و تناوب بین ۱ تا ۴ باشد.")
            if (not isinstance(aliases, list) or len(aliases) > 20 or
                    any(not isinstance(alias, str) or not alias.strip() or len(alias.strip()) > 80 for alias in aliases)):
                raise ValueError("حداکثر ۲۰ نام جایگزین وارد کن. هر نام حداکثر ۸۰ نویسه باشد.")
            unique = {}
            for alias in aliases:
                if canonical(alias) != canonical(name):
                    unique.setdefault(canonical(alias), alias.strip())
            element = Element(number, symbol, name, group, period, tuple(unique.values()))

        with self.connect() as db:
            db.execute("BEGIN IMMEDIATE")
            elements = self.periodic_elements(db)
            if element != elements[number - 1]:
                names = {canonical(name) for name in (element.name, *element.aliases)}
                for other in elements:
                    if other.number == number:
                        continue
                    if element.symbol == other.symbol:
                        raise ValueError(f"این نماد برای عنصر «{other.name}» ثبت شده.")
                    if (element.period, element.group) == (other.period, other.group):
                        raise ValueError(f"این خانهٔ جدول به عنصر «{other.name}» اختصاص دارد.")
                    if names.intersection(canonical(name) for name in (other.name, *other.aliases)):
                        raise ValueError(f"یکی از این نام‌ها برای عنصر «{other.name}» ثبت شده.")
                if element == initial:
                    db.execute("DELETE FROM periodic_overrides WHERE number=?", (number,))
                else:
                    db.execute("""
                        INSERT OR REPLACE INTO periodic_overrides(number,symbol,name,group_number,period,aliases)
                        VALUES (?,?,?,?,?,?)
                    """, (number, element.symbol, element.name, element.group, element.period,
                          json.dumps(element.aliases)))
        return {"number": number}

    @staticmethod
    def public_quiz(quiz_id, questions, style, deadline):
        return {"id": quiz_id, "deadline": deadline, "style": style, "topic": questions[0].get("subject_id"),
                "questions": [
            {"prompt": q["prompt"], "image_id": q.get("image_id"), "mode": q["mode"],
             "options": (q["options"] or CELLS) if q["mode"] == "placement" else q["options"]} for q in questions
        ]}

    def create_quiz(self, db, questions, style, minutes=None):
        quiz_id = uuid.uuid4().hex
        created_at = time.time()
        deadline = created_at + minutes * 60 if minutes is not None else None
        db.execute("INSERT INTO quizzes(id,questions) VALUES (?,?)", (quiz_id, json.dumps(questions)))
        db.execute("INSERT INTO quiz_info(quiz_id,style,created_at) VALUES (?,?,?)", (quiz_id, style, created_at))
        if deadline is not None:
            db.execute("INSERT INTO quiz_timing VALUES (?,?)", (quiz_id, deadline))
        return self.public_quiz(quiz_id, questions, style, deadline)

    @staticmethod
    def read_quiz(db, quiz_id):
        quiz = db.execute("""
            SELECT quizzes.*, deadline, style, finished_at FROM quizzes
            LEFT JOIN quiz_timing ON quiz_timing.quiz_id=quizzes.id
            LEFT JOIN quiz_info ON quiz_info.quiz_id=quizzes.id
            WHERE quizzes.id=?
        """, (quiz_id,)).fetchone()
        if quiz is None:
            raise ValueError("این تمرین پیدا نشد.")
        return quiz

    @staticmethod
    def grade(question, answer):
        accepted = [question["answer"], *question.get("variants", [])]
        return {"correct": bool(answer.strip()) and canonical(answer) in {canonical(value) for value in accepted},
                "answer": question["answer"], "submitted": answer, "prompt": question["prompt"],
                "variants": question.get("variants", []),
                "image_id": question.get("image_id"),
                "mode": question["mode"], "subject_id": question["subject_id"],
                "group_id": question["group_id"], "subject": question.get("subject"),
                "category": question.get("category"), "element": question.get("element")}

    def save_response(self, data, draft=False):
        quiz_id, position, answer = data.get("id"), data.get("position"), data.get("answer")
        if type(position) is not int or not isinstance(answer, str) or len(answer) > 600:
            raise ValueError("پاسخ تمرین نامعتبر است.")
        with self.connect() as db:
            db.execute("BEGIN IMMEDIATE")
            quiz = self.read_quiz(db, quiz_id)
            questions = json.loads(quiz["questions"])
            if not 0 <= position < len(questions):
                raise ValueError("این سؤال پیدا نشد.")
            if quiz["result"] is not None:
                return {"finished": True} if draft else json.loads(quiz["result"])[position]
            if quiz["deadline"] is not None and time.time() >= quiz["deadline"]:
                return {"expired": True}
            if draft:
                db.execute("INSERT OR REPLACE INTO quiz_drafts VALUES (?,?,?)", (quiz_id, position, answer))
                return {}
            if quiz["style"] == "exam":
                raise ValueError("نتیجهٔ پاسخ در پایان شبیه‌ساز نمایش داده می‌شود.")
            db.execute("INSERT OR IGNORE INTO quiz_answers VALUES (?,?,?)", (quiz_id, position, answer))
            saved = db.execute("SELECT answer FROM quiz_answers WHERE quiz_id=? AND position=?",
                               (quiz_id, position)).fetchone()
            return self.grade(questions[position], saved["answer"])

    def check_answer(self, data):
        return self.save_response(data)

    def resume(self, data):
        quiz_id = data.get("id")
        with self.connect() as db:
            quiz = self.read_quiz(db, quiz_id)
            questions = json.loads(quiz["questions"])
            expired = quiz["deadline"] is not None and time.time() >= quiz["deadline"]
            if quiz["result"] is not None:
                if quiz["finished_at"] is not None:
                    expired = quiz["deadline"] is not None and quiz["finished_at"] >= quiz["deadline"]
                return {"report": json.loads(quiz["result"]), "expired": expired}
            style = quiz["style"] or "practice"
            if not expired:
                session = self.public_quiz(quiz_id, questions, style, quiz["deadline"])
                drafts = {row["position"]: row["answer"] for row in db.execute(
                    "SELECT position, answer FROM quiz_drafts WHERE quiz_id=?", (quiz_id,)
                )}
                feedback = {row["position"]: self.grade(questions[row["position"]], row["answer"])
                            for row in db.execute("SELECT position, answer FROM quiz_answers WHERE quiz_id=?", (quiz_id,))}
                return {**session, "drafts": drafts, "feedback": feedback}
        return {"report": self.finish(data), "expired": True}

    def retry(self, data):
        with self.connect() as db:
            db.execute("BEGIN IMMEDIATE")
            quiz = self.read_quiz(db, data.get("id"))
            if quiz["result"] is None:
                raise ValueError("ابتدا آزمون قبلی را تمام کن.")
            questions = [question for question, entry in zip(
                json.loads(quiz["questions"]), json.loads(quiz["result"])
            ) if not entry["correct"]]
            if not questions:
                raise ValueError("همهٔ پاسخ‌ها درست بوده‌اند.")
            return self.create_quiz(db, questions, "practice")

    def history(self):
        with self.connect() as db:
            rows = db.execute("""
                SELECT quizzes.id, result, finished_at, style FROM quizzes
                LEFT JOIN quiz_info ON quizzes.id=quiz_info.quiz_id
                WHERE result IS NOT NULL ORDER BY finished_at DESC, quizzes.rowid DESC
            """).fetchall()
        return [{"id": row["id"], "finished_at": row["finished_at"], "style": row["style"] or "practice",
                 "entries": [{key: entry.get(key) for key in ("correct", "subject_id", "group_id", "subject", "category")}
                             for entry in json.loads(row["result"])]} for row in rows]

    def bulk(self, data, commit=False):
        rows = parse_items(data)
        subject, group = data.get("subject_id"), data.get("group_id")
        with self.connect() as db:
            db.execute("BEGIN IMMEDIATE" if commit else "BEGIN")
            if not db.execute("SELECT id FROM subjects WHERE id=?", (subject,)).fetchone():
                raise ValueError("درس را انتخاب کن.")
            if group is not None and not db.execute(
                "SELECT id FROM groups WHERE id=? AND subject_id=?", (group, subject)
            ).fetchone():
                raise ValueError("دسته به درس انتخابی تعلق ندارد.")
            seen = {(canonical(row["prompt"]), canonical(row["answer"])) for row in db.execute("""
                SELECT prompt, answer FROM items WHERE subject_id=? AND group_id IS ?
            """, (subject, group))}
            added = 0
            for row in rows:
                if row["error"]:
                    continue
                pair = canonical(row["prompt"]), canonical(row["answer"])
                if pair in seen:
                    row["error"] = "تکراری در این دسته یا در فایل"
                    continue
                seen.add(pair)
                added += 1
                if not commit:
                    continue
                item_id = db.execute("INSERT INTO items(subject_id,group_id,prompt,answer) VALUES (?,?,?,?)",
                                     (subject, group, row["prompt"], row["answer"])).lastrowid
                variants = {canonical(value): value for value in row["variants"] if canonical(value) != pair[1]}
                self.save_item_details(db, item_id, subject, group, row["tags"], False, None, variants.values())
        return {"rows": rows, "valid": added}

    def backup(self):
        with self.connect() as db, closing(sqlite3.connect(":memory:")) as copy:
            if db.execute("PRAGMA page_count").fetchone()[0] * db.execute("PRAGMA page_size").fetchone()[0] > BACKUP_LIMIT:
                raise ValueError("حجم این پروفایل از سقف ۱۲۸ مگابایتی خروجی بیشتر است.")
            db.backup(copy)
            return copy.serialize()

    def finish(self, data):
        quiz_id = data.get("id")
        with self.connect() as db:
            db.execute("BEGIN IMMEDIATE")
            quiz = self.read_quiz(db, quiz_id)
            if quiz["result"] is not None:
                return json.loads(quiz["result"])
            questions = json.loads(quiz["questions"])
            source = "quiz_drafts" if quiz["style"] == "exam" else "quiz_answers"
            saved = {row["position"]: row["answer"] for row in db.execute(
                f"SELECT position, answer FROM {source} WHERE quiz_id=?", (quiz_id,)
            )}
            legacy = data.get("answers")
            if legacy is not None and quiz["style"] is None and quiz["deadline"] is None:
                if (not isinstance(legacy, list) or len(legacy) != len(questions)
                        or any(not isinstance(answer, str) or len(answer) > 600 for answer in legacy)):
                    raise ValueError("پاسخ‌های تمرین نامعتبر است.")
                for position, answer in enumerate(legacy):
                    saved.setdefault(position, answer)
            answers = [saved.get(position, "") for position in range(len(questions))]
            report = []
            for position, (question, answer) in enumerate(zip(questions, answers)):
                entry = self.grade(question, answer)
                report.append(entry)
                if not answer.strip() or question["id"] is None:
                    continue
                db.execute("""
                    INSERT INTO attempts
                    SELECT ?, ?, items.id, ?, ? FROM items
                    LEFT JOIN item_images ON item_id=items.id
                    WHERE items.id=? AND prompt=? AND answer=? AND image_id IS ?
                """, (quiz_id, position, question["mode"], entry["correct"],
                      question["id"], question["prompt"], question["answer"], question.get("image_id")))
            db.execute("UPDATE quizzes SET submitted=?, result=? WHERE id=?",
                       (json.dumps(answers), json.dumps(report), quiz_id))
            db.execute("UPDATE quiz_info SET finished_at=? WHERE quiz_id=?", (time.time(), quiz_id))
            db.execute("DELETE FROM quiz_drafts WHERE quiz_id=?", (quiz_id,))
            return report


class Profiles:
    def __init__(self, path):
        self.legacy = path
        self.directory = path.with_name(path.stem + "-profiles")
        self.directory.mkdir(exist_ok=True)
        self.catalog = self.directory / "profiles.sqlite3"
        with self.connect() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS profiles (
                    id TEXT PRIMARY KEY, name TEXT NOT NULL, normalized TEXT NOT NULL UNIQUE,
                    legacy INTEGER NOT NULL DEFAULT 0
                );
                CREATE UNIQUE INDEX IF NOT EXISTS one_legacy ON profiles(legacy) WHERE legacy=1;
            """)
            db.execute("BEGIN IMMEDIATE")
            self.recover_profile_deletions(db)
            if path.exists():
                db.execute("INSERT OR IGNORE INTO profiles VALUES (?,?,?,1)",
                           (uuid.uuid4().hex, "کتابخانهٔ قبلی", canonical("کتابخانهٔ قبلی")))
        if path.exists():
            Library(path)

    @contextmanager
    def connect(self):
        db = sqlite3.connect(self.catalog)
        db.row_factory = sqlite3.Row
        try:
            with db:
                yield db
        finally:
            db.close()

    def entries(self):
        with self.connect() as db:
            return [dict(row) for row in db.execute("SELECT id, name FROM profiles ORDER BY rowid")]

    def profile_path(self, entry):
        return self.legacy if entry["legacy"] else self.directory / (entry["id"] + ".sqlite3")

    def recover_profile_deletions(self, db):
        for staged in self.directory.glob(".deleted-*.sqlite3"):
            match = re.fullmatch(r"\.deleted-([a-f0-9]{32})\.sqlite3", staged.name)
            if not match:
                continue
            entry = db.execute("SELECT id, legacy FROM profiles WHERE id=?", (match[1],)).fetchone()
            if entry is not None:
                path = self.profile_path(entry)
                if not path.exists():
                    staged.rename(path)
                continue
            try:
                staged.unlink(missing_ok=True)
            except OSError:
                pass  # The file can be retried on the next launch.

    def delete(self, profile_id):
        if not isinstance(profile_id, str) or not re.fullmatch(r"[a-f0-9]{32}", profile_id):
            raise ValueError("پروفایل انتخاب‌شده معتبر نیست.")
        staged = self.directory / (".deleted-" + profile_id + ".sqlite3")
        moved = False
        try:
            with self.connect() as db:
                db.execute("BEGIN IMMEDIATE")
                entry = db.execute("SELECT id, legacy FROM profiles WHERE id=?", (profile_id,)).fetchone()
                if entry is not None:
                    path = self.profile_path(entry)
                    if path.exists():
                        path.rename(staged)
                        moved = True
                    db.execute("DELETE FROM profiles WHERE id=?", (profile_id,))
        except (OSError, sqlite3.Error) as error:
            if moved:
                staged.rename(path)
            raise ValueError("حذف پروفایل ممکن نشد. اگر در تب دیگری باز است آن تب را ببند و دوباره تلاش کن.") from error
        try:
            staged.unlink(missing_ok=True)
        except OSError:
            return {"cleanup_pending": True}
        return {"cleanup_pending": False}

    def save(self, data, backup=None):
        name = required(data, "name", 80)
        profile_id = data.get("id")
        with self.connect() as db:
            db.execute("BEGIN IMMEDIATE")
            matching = db.execute("SELECT id FROM profiles WHERE normalized=?", (canonical(name),)).fetchone()
            if matching and matching["id"] != profile_id:
                raise ValueError("پروفایلی با این نام وجود دارد.")
            if profile_id is None:
                profile_id = uuid.uuid4().hex
                path = self.directory / (profile_id + ".sqlite3")
                try:
                    if backup is not None:
                        self.restore_database(backup, path)
                    Library(path, seed=False)
                    db.execute("INSERT INTO profiles(id,name,normalized) VALUES (?,?,?)",
                               (profile_id, name, canonical(name)))
                except Exception:
                    path.unlink(missing_ok=True)
                    raise
            elif not db.execute("UPDATE profiles SET name=?,normalized=? WHERE id=?",
                                (name, canonical(name), profile_id)).rowcount:
                raise ValueError("پروفایل پیدا نشد.")
        return {"id": profile_id, "name": name}

    @staticmethod
    def restore_database(content, path):
        if not content.startswith(b"SQLite format 3\x00"):
            raise ValueError("فایل پشتیبان یادآرا معتبر نیست.")
        expected = {"subjects", "groups", "items", "quizzes", "tags", "item_tags", "images", "item_images",
                    "item_variants", "quiz_timing", "quiz_answers", "quiz_info", "quiz_drafts", "attempts", "settings"}
        try:
            with closing(sqlite3.connect(":memory:")) as source:
                source.deserialize(content)
                source.execute("PRAGMA trusted_schema = OFF")
                objects = source.execute("SELECT type, name FROM sqlite_schema").fetchall()
                tables = {name for kind, name in objects if kind == "table" and name != "sqlite_sequence"}
                if tables - {"periodic_overrides"} != expected or any(kind not in ("table", "index") for kind, _ in objects):
                    raise ValueError("ساختار فایل پشتیبان با یادآرا سازگار نیست.")
                if (source.execute("PRAGMA quick_check").fetchone()[0] != "ok" or
                        source.execute("PRAGMA foreign_key_check").fetchone() or
                        not source.execute("SELECT key FROM settings WHERE key='ancestor-tags'").fetchone()):
                    raise ValueError("فایل پشتیبان سالم نیست.")
                if source.execute("""SELECT 1 FROM subjects WHERE color NOT IN
                    ('green','purple','orange','blue','pink') LIMIT 1""").fetchone():
                    raise ValueError("رنگ درس در فایل پشتیبان معتبر نیست.")
                if source.execute("""SELECT 1 FROM images WHERE content_type NOT IN
                    ('image/png','image/jpeg','image/webp','image/gif') LIMIT 1""").fetchone():
                    raise ValueError("نوع تصویر در فایل پشتیبان معتبر نیست.")
                with closing(sqlite3.connect(path)) as destination:
                    source.backup(destination)
        except sqlite3.DatabaseError:
            raise ValueError("خواندن فایل پشتیبان ممکن نشد.") from None

    def library(self, profile_id):
        with self.connect() as db:
            entry = db.execute("SELECT id, legacy FROM profiles WHERE id=?", (profile_id,)).fetchone()
        if entry is None:
            raise ValueError("یک پروفایل انتخاب کن.")
        path = self.profile_path(entry)
        if not path.is_file():
            raise ValueError("فایل داده‌های این پروفایل پیدا نشد.")
        return Library(path, seed=False, create=False)


class Handler(BaseHTTPRequestHandler):
    def reply(self, body, content_type, status=200):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def json(self, data, status=200):
        self.reply(json.dumps(data, ensure_ascii=False).encode(), "application/json; charset=utf-8", status)

    def do_GET(self):
        path = urlsplit(self.path).path
        files = {"/": ("index.html", "text/html"), "/style.css": ("style.css", "text/css"),
                 "/app.js": ("app.js", "text/javascript"), "/i18n.js": ("i18n.js", "text/javascript"),
                 "/favicon.ico": ("icon.ico", "image/x-icon")}
        media = re.fullmatch(r"/media/([a-f0-9]{32})/([a-f0-9]{64})", path)
        if path == "/api/profiles":
            self.json(self.server.profiles.entries())
        elif path in ("/api/state", "/api/history", "/api/profiles/backup", "/api/periodic/elements"):
            try:
                library = self.server.profiles.library(self.headers.get("X-Profile"))
                if path == "/api/profiles/backup":
                    self.reply(library.backup(), "application/octet-stream")
                elif path == "/api/periodic/elements":
                    self.json(library.periodic_catalog())
                else:
                    self.json(library.history() if path == "/api/history" else library.state())
            except ValueError as error:
                self.json({"error": str(error)}, 400)
        elif media:
            try:
                picture = self.server.profiles.library(media[1]).picture(media[2])
            except ValueError:
                picture = None
            if picture is None:
                self.json({"error": "عکس پیدا نشد."}, 404)
            else:
                self.reply(picture["content"], picture["content_type"])
        elif path in files:
            name, content_type = files[path]
            encoding = "" if content_type.startswith("image/") else "; charset=utf-8"
            self.reply((ROOT / "web" / name).read_bytes(), content_type + encoding)
        else:
            self.json({"error": "صفحه پیدا نشد."}, 404)

    def do_POST(self):
        if self.headers.get("Origin") not in (None, f"http://{self.headers.get('Host')}"):
            self.json({"error": "درخواست باید از همین صفحه ارسال شود."}, 403)
            return
        try:
            length = int(self.headers.get("Content-Length", 0))
            path = urlsplit(self.path).path.split("/")
            if path == ["", "api", "profiles", "restore"]:
                if not 0 < length <= BACKUP_LIMIT or self.headers.get_content_type() != "application/octet-stream":
                    raise ValueError("فایل پشتیبان باید حداکثر ۱۲۸ مگابایت باشد.")
                name = unquote(self.headers.get("X-Profile-Name", ""))
                self.json(self.server.profiles.save({"name": name}, self.rfile.read(length)))
                return
            if not 0 < length <= 4 * FILE_LIMIT // 3 + 256_000 or self.headers.get_content_type() != "application/json":
                raise ValueError("درخواست نامعتبر است.")
            data = json.loads(self.rfile.read(length))
            if path == ["", "api", "profiles"]:
                self.json(self.server.profiles.save(data))
                return
            if path == ["", "api", "profiles", "delete"]:
                self.json(self.server.profiles.delete(data.get("id")))
                return
            library = self.server.profiles.library(self.headers.get("X-Profile"))
            if path == ["", "api", "start"]:
                result = library.start(data)
            elif path == ["", "api", "periodic", "start"]:
                result = library.start_periodic(data)
            elif path == ["", "api", "periodic", "elements"]:
                result = library.save_periodic(data)
            elif path == ["", "api", "answer"]:
                result = library.check_answer(data)
            elif path == ["", "api", "draft"]:
                result = library.save_response(data, draft=True)
            elif path == ["", "api", "resume"]:
                result = library.resume(data)
            elif path == ["", "api", "retry"]:
                result = library.retry(data)
            elif path in (["", "api", "bulk", "preview"], ["", "api", "bulk", "save"]):
                result = library.bulk(data, commit=path[-1] == "save")
            elif path == ["", "api", "finish"]:
                result = library.finish(data)
            elif len(path) == 4 and path[1] == "api" and path[2] in ("subjects", "groups", "items"):
                if path[3] == "save":
                    result = library.save(path[2], data)
                elif path[3] == "delete":
                    result = library.delete(path[2], data.get("id"))
                else:
                    raise ValueError("درخواست نامعتبر است.")
            else:
                raise ValueError("درخواست نامعتبر است.")
            self.json(result)
        except ValueError as error:
            self.json({"error": str(error)}, 400)
        except (TypeError, AttributeError, sqlite3.IntegrityError):
            self.json({"error": "اطلاعات ارسالی نامعتبر است."}, 400)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--db", type=Path, default=DATA_ROOT / "memorize.sqlite3")
    parser.add_argument("--open", action="store_true")
    parser.add_argument("--no-open", action="store_true")
    args = parser.parse_args()
    args.db.parent.mkdir(parents=True, exist_ok=True)
    try:
        server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    except OSError as error:
        if not PACKAGED or args.port != 8765 or error.errno not in (48, 98, 10048):
            raise
        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    with server:
        server.profiles = Profiles(args.db)
        url = f"http://127.0.0.1:{server.server_port}"
        print(url, flush=True)
        if not args.no_open and (args.open or PACKAGED):
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
