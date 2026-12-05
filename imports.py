import base64
import binascii
import csv
import io
import posixpath
import re
import zipfile
from xml.etree import ElementTree


COLUMNS = {
    "پرسش": "prompt", "prompt": "prompt",
    "پاسخ": "answer", "answer": "answer",
    "تگ‌ها": "tags", "تگ ها": "tags", "tags": "tags",
    "پاسخ‌های جایگزین": "variants", "پاسخ های جایگزین": "variants", "variants": "variants",
}
FILE_LIMIT = 4 * 1024 * 1024
ROW_LIMIT = 1000


def workbook_rows(content):
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        def read_xml(name):
            entry = archive.getinfo(name)
            if entry.file_size > 8 * 1024 * 1024:
                raise ValueError("بخش‌های فایل اکسل بیش از حد بزرگ‌اند.")
            xml = archive.read(entry)
            if b"<!DOCTYPE" in xml.upper():
                raise ValueError("ساختار فایل اکسل معتبر نیست.")
            return ElementTree.fromstring(xml)

        workbook = read_xml("xl/workbook.xml")
        sheet = workbook.find("{*}sheets/{*}sheet")
        if sheet is None:
            raise ValueError("فایل اکسل شیتی برای خواندن ندارد.")
        sheet_id = next((value for key, value in sheet.attrib.items() if key.endswith("}id")), None)
        relations = read_xml("xl/_rels/workbook.xml.rels")
        target = next((entry.get("Target") for entry in relations if entry.get("Id") == sheet_id), None)
        if target is None:
            raise ValueError("خواندن اولین شیت اکسل ممکن نشد.")
        sheet_path = target.lstrip("/") if target.startswith("/") else posixpath.normpath("xl/" + target)
        cells = read_xml(sheet_path).find("{*}sheetData")
        if cells is None:
            return []
        shared = []
        if "xl/sharedStrings.xml" in archive.namelist():
            shared = ["".join(node.text or "" for node in entry.iterfind(".//{*}t"))
                      for entry in read_xml("xl/sharedStrings.xml")]
        rows = []
        for index, row in enumerate(cells, start=1):
            if index > ROW_LIMIT + 1:
                raise ValueError("فایل می‌تواند حداکثر ۱۰۰۰ ردیف مطلب داشته باشد.")
            values = []
            for cell in row:
                ref = re.match(r"[A-Z]+", cell.get("r", ""))
                if ref is None:
                    continue
                position = 0
                for letter in ref[0]:
                    position = position * 26 + ord(letter) - ord("A") + 1
                if position > 64:
                    continue
                value = cell.findtext("{*}v", "")
                if cell.get("t") == "s":
                    value = shared[int(value)]
                elif cell.get("t") == "inlineStr":
                    value = "".join(node.text or "" for node in cell.iterfind(".//{*}t"))
                while len(values) < position:
                    values.append("")
                values[position - 1] = value
            rows.append((int(row.get("r", index)), values))
        return rows


def text_rows(content):
    content = content.lstrip("\ufeff")
    try:
        delimiter = csv.Sniffer().sniff(content[:4096], delimiters=",\t;").delimiter
    except csv.Error:
        header = content.splitlines()[0] if content.strip() else ""
        delimiter = "\t" if "\t" in header else ";" if ";" in header else ","
    reader = csv.reader(io.StringIO(content), delimiter=delimiter, strict=True)
    rows = []
    for row in reader:
        rows.append((reader.line_num, row))
        if len(rows) > ROW_LIMIT + 1:
            raise ValueError("فایل می‌تواند حداکثر ۱۰۰۰ ردیف مطلب داشته باشد.")
    return rows


def read_rows(data):
    try:
        if data.get("file") is not None:
            content = base64.b64decode(data["file"], validate=True)
            if len(content) > FILE_LIMIT:
                raise ValueError("حجم فایل باید حداکثر ۴ مگابایت باشد.")
            if data.get("filename", "").lower().endswith(".xlsx"):
                return workbook_rows(content)
            codec = "utf-16" if content.startswith((b"\xff\xfe", b"\xfe\xff")) else "utf-8-sig"
            return text_rows(content.decode(codec))
        text = data.get("text", "")
        if not isinstance(text, str) or len(text.encode("utf-8")) > FILE_LIMIT:
            raise ValueError("متن باید حداکثر ۴ مگابایت باشد.")
        return text_rows(text)
    except (binascii.Error, UnicodeError, csv.Error, zipfile.BadZipFile,
            ElementTree.ParseError, KeyError, IndexError, TypeError):
        raise ValueError("خواندن فایل ممکن نشد. از XLSX، CSV یا متن جداشده با تب استفاده کن.") from None


def parse_items(data):
    rows = [(line, values) for line, values in read_rows(data) if any(value.strip() for value in values)]
    if not rows:
        raise ValueError("فایل یا متن خالی است.")
    _, header = rows[0]
    columns = {COLUMNS[value.strip().casefold()]: index for index, value in enumerate(header)
               if value.strip().casefold() in COLUMNS}
    if not {"prompt", "answer"}.issubset(columns):
        raise ValueError("در اولین ردیف، ستون‌های «پرسش» و «پاسخ» را وارد کن.")
    if len(rows) == 1:
        raise ValueError("زیر عنوان ستون‌ها دست‌کم یک مطلب وارد کن.")
    result = []
    for line, values in rows[1:]:
        fields = {key: values[index].strip() if index < len(values) else "" for key, index in columns.items()}
        prompt, answer = fields["prompt"], fields["answer"]
        tags = [part.strip() for part in fields.get("tags", "").split("|") if part.strip()]
        variants = [part.strip() for part in fields.get("variants", "").split("|") if part.strip()]
        error = ""
        if not prompt or not answer or len(prompt) > 600 or len(answer) > 600:
            error = "پرسش و پاسخ باید از ۱ تا ۶۰۰ نویسه باشند."
        elif len(tags) > 20 or any(len(tag) > 100 for tag in tags):
            error = "حداکثر ۲۰ تگِ تا ۱۰۰ نویسه مجاز است."
        elif len(variants) > 20 or any(len(value) > 600 for value in variants):
            error = "حداکثر ۲۰ پاسخ جایگزینِ تا ۶۰۰ نویسه مجاز است."
        result.append({"line": line, "prompt": prompt, "answer": answer, "tags": tags,
                       "variants": variants, "error": error})
    return result
