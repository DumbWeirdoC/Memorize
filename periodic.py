import random
from dataclasses import dataclass


SUBJECT = "جدول تناوبی"
RECIPES = ("identity", "number", "group", "period", "coordinates", "placement")
FORMATS = ("choice", "written", "flash")
LETTERS = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")


@dataclass(frozen=True)
class Element:
    number: int
    symbol: str
    name: str
    group: int
    period: int
    aliases: tuple


# Atomic numbers, symbols and positions follow the IUPAC periodic table.
# https://iupac.org/what-we-do/periodic-table-of-elements/
ROWS = (
    (1, ((1, "H", "هیدروژن"), (18, "He", "هلیم", "هلیوم"))),
    (2, ((1, "Li", "لیتیم", "لیتیوم"), (2, "Be", "بریلیم", "بریلیوم"),
         (13, "B", "بور", "بُر"), (14, "C", "کربن"), (15, "N", "نیتروژن", "ازت"),
         (16, "O", "اکسیژن"), (17, "F", "فلوئور", "فلور", "فلوور"), (18, "Ne", "نئون", "نیون"))),
    (3, ((1, "Na", "سدیم"), (2, "Mg", "منیزیم"), (13, "Al", "آلومینیم", "آلومینیوم"),
         (14, "Si", "سیلیسیم", "سیلیسیوم", "سیلیکن", "سیلیکون"), (15, "P", "فسفر"),
         (16, "S", "گوگرد", "سولفور"), (17, "Cl", "کلر"), (18, "Ar", "آرگون"))),
    (4, ((1, "K", "پتاسیم"), (2, "Ca", "کلسیم"), (3, "Sc", "اسکاندیم", "اسکاندیوم"),
         (4, "Ti", "تیتانیم", "تیتانیوم"), (5, "V", "وانادیم", "وانادیوم"), (6, "Cr", "کروم"),
         (7, "Mn", "منگنز"), (8, "Fe", "آهن"), (9, "Co", "کبالت"), (10, "Ni", "نیکل"),
         (11, "Cu", "مس"), (12, "Zn", "روی", "زینک"), (13, "Ga", "گالیم", "گالیوم"),
         (14, "Ge", "ژرمانیم", "ژرمانیوم", "ژرمنیوم"), (15, "As", "آرسنیک", "زرنیخ"),
         (16, "Se", "سلنیم", "سلنیوم"), (17, "Br", "برم", "بروم"), (18, "Kr", "کریپتون"))),
)
ELEMENTS = tuple(
    Element(number, symbol, name, group, period, tuple(aliases))
    for number, (period, (group, symbol, name, *aliases)) in enumerate(
        ((period, row) for period, rows in ROWS for row in rows), start=1
    )
)
CELLS = tuple((element.period, element.group) for element in ELEMENTS)


def digit(value):
    return str(value).translate(LETTERS)


def position(element):
    return f"تناوب {digit(element.period)}، گروه {digit(element.group)}"


def question_templates(element):
    name, symbol, number = element.name, element.symbol, digit(element.number)
    location = position(element)
    return {
        "identity": (
            (f"نام فارسی عنصر با عدد اتمی {number} چیست؟", "name"),
            (f"نماد عنصر با عدد اتمی {number} چیست؟", "symbol"),
            (f"نام فارسی عنصر با نماد {symbol} چیست؟", "name"),
            (f"نماد عنصر «{name}» چیست؟", "symbol"),
        ),
        "number": (
            (f"عدد اتمی «{name}» چند است؟", "number"),
            (f"عدد اتمی عنصری با نماد {symbol} چند است؟", "number"),
        ),
        "group": (
            (f"«{name}» در کدام گروه قرار دارد؟", "group"),
            (f"عنصر با نماد {symbol} در کدام گروه قرار دارد؟", "group"),
            (f"عنصر با عدد اتمی {number} در کدام گروه قرار دارد؟", "group"),
        ),
        "period": (
            (f"«{name}» در کدام تناوب قرار دارد؟", "period"),
            (f"عنصر با نماد {symbol} در کدام تناوب قرار دارد؟", "period"),
            (f"عنصر با عدد اتمی {number} در کدام تناوب قرار دارد؟", "period"),
        ),
        "coordinates": (
            (f"نام فارسی عنصر در {location} چیست؟", "name"),
            (f"نماد عنصر در {location} چیست؟", "symbol"),
            (f"عدد اتمی عنصر در {location} چند است؟", "number"),
        ),
        "placement": (
            (f"جای «{name}» را روی جدول انتخاب کن.", "position"),
            (f"جای عنصر با نماد {symbol} را روی جدول انتخاب کن.", "position"),
            (f"جای عنصر با عدد اتمی {number} را روی جدول انتخاب کن.", "position"),
        ),
    }


def distractors(element, field, elements):
    if field in ("name", "symbol"):
        others = [other for other in elements if other.number != element.number]
        random.shuffle(others)
        others.sort(key=lambda other: (other.period != element.period, abs(other.number - element.number)))
        return [getattr(other, field) for other in random.sample(others[:8], 3)]
    value = getattr(element, field)
    limits = {"number": 36, "group": 18, "period": 4}
    numbers = [other for other in range(1, limits[field] + 1) if other != value]
    random.shuffle(numbers)
    numbers.sort(key=lambda other: abs(other - value))
    return [digit(other) for other in random.sample(numbers[:7], 3)]


def build_question(element, template, mode, elements):
    prompt, field = template
    variants = []
    answer = position(element) if field == "position" else getattr(element, field)
    if field == "name":
        variants = list(element.aliases)
    elif isinstance(answer, int):
        prefix = {"number": "عدد اتمی", "group": "گروه", "period": "تناوب"}[field]
        answer = digit(answer)
        variants = [f"{prefix} {answer}", f"{prefix}{answer}"]
        if field == "period":
            variants.extend((f"دوره {answer}", f"دوره{answer}"))
    options = []
    if mode == "choice":
        options = [answer, *distractors(element, field, elements)]
        random.shuffle(options)
        variants = []
    elif mode == "placement":
        options = [(other.period, other.group) for other in elements]
    return {"id": None, "subject_id": "periodic", "group_id": element.period, "subject": SUBJECT,
            "category": f"تناوب {digit(element.period)}", "atomic_number": element.number, "mode": mode,
            "prompt": prompt, "answer": answer, "variants": variants, "options": options,
            "element": {"number": element.number, "symbol": element.symbol, "name": element.name,
                        "group": element.group, "period": element.period}}


def periodic_questions(data, elements=ELEMENTS):
    first, last, count = data.get("first"), data.get("last"), data.get("count")
    group, period = data.get("group"), data.get("period")
    if (type(first) is not int or type(last) is not int or not 1 <= first <= last <= 36):
        raise ValueError("بازهٔ عدد اتمی را بین ۱ تا ۳۶ مشخص کن. آغاز بازه باید از پایان بزرگ‌تر نباشد.")
    if type(count) is not int or not 1 <= count <= 100:
        raise ValueError("تعداد سؤال را بین ۱ تا ۱۰۰ انتخاب کن.")
    if (group is not None and (type(group) is not int or not 1 <= group <= 18) or
            period is not None and (type(period) is not int or not 1 <= period <= 4)):
        raise ValueError("گروه یا تناوب انتخابی معتبر نیست.")
    recipes = [recipe for recipe in RECIPES if recipe in data.get("recipes", [])]
    formats = [mode for mode in FORMATS if mode in data.get("modes", [])]
    if not recipes:
        raise ValueError("حداقل یک موضوع سؤال انتخاب کن.")
    if not formats and any(recipe != "placement" for recipe in recipes):
        raise ValueError("برای سؤال‌های غیرنقشه‌ای حداقل یک نوع پاسخ انتخاب کن.")
    if count < len(recipes):
        raise ValueError("تعداد سؤال باید حداقل به اندازهٔ تعداد موضوع‌های انتخاب‌شده باشد.")
    selected = [element for element in elements if first <= element.number <= last
                and (group is None or group == element.group) and (period is None or period == element.period)]
    if not selected:
        raise ValueError("عنصری در ترکیب این بازه، گروه و تناوب پیدا نشد.")
    pools = {recipe: [] for recipe in recipes}
    for element in selected:
        templates = question_templates(element)
        for recipe in recipes:
            pools[recipe].extend((element, entry) for entry in templates[recipe])
    for pool in pools.values():
        random.shuffle(pool)
    random.shuffle(recipes)
    random.shuffle(formats)
    questions = []
    used = {}
    format_cursor = 0
    while len(questions) < count and any(pools.values()):
        for recipe in recipes:
            pool = pools[recipe]
            if len(questions) >= count or not pool:
                continue
            last_number = questions[-1]["atomic_number"] if questions else None
            index = min(range(len(pool)), key=lambda index: (
                used.get(pool[index][0].number, 0), pool[index][0].number == last_number,
            ))
            element, template = pool.pop(index)
            mode = "placement"
            if recipe != "placement":
                mode = formats[format_cursor % len(formats)]
                format_cursor += 1
            questions.append(build_question(element, template, mode, elements))
            used[element.number] = used.get(element.number, 0) + 1
    return questions
