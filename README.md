<div align="center">

# Yadara · یادآرا

**A local study notebook and quiz builder**<br>
**دفتر یادگیری و آزمون‌ساز محلی**

[English](#english) · [فارسی](#fa)

<a href="https://github.com/DumbWeirdoC/Memorize/releases/download/v1.0.0/Yadara-Windows-x64.exe"><img src="https://raw.githubusercontent.com/devicons/devicon/master/icons/windows11/windows11-original.svg" alt="" width="24" height="24"> <strong>Download for Windows x64 (.exe) · دانلود نسخهٔ ویندوز</strong></a>

![Offline](https://img.shields.io/badge/Offline-Local%20storage-21694e?style=flat-square)
![Languages](https://img.shields.io/badge/Language-English%20%2F%20Persian-6f4a8e?style=flat-square)
![Database](https://img.shields.io/badge/Database-SQLite-25618a?style=flat-square&logo=sqlite&logoColor=white)

</div>

## What you need · پیش‌نیاز اجرا

- **Windows download:** Windows 10 or 11 (64-bit) and a modern browser such as Edge, Chrome or Firefox. The .exe includes Python and SQLite. Double-click it to open the app in your default browser.
- **نسخهٔ ویندوز:** ویندوز ۱۰ یا ۱۱ نسخهٔ ۶۴ بیتی و یک مرورگر به‌روز مثل Edge، Chrome یا Firefox. پایتون و SQLite داخل فایل اجرایی هستن. با دوبار کلیک، یادآرا در مرورگر پیش‌فرض باز می‌شه.

<p align="center"><img src="docs/images/light-demo.png" alt="Persian study dashboard in light mode" width="100%"></p>

<a id="english"></a>

## English

Organize what you want to remember into subjects, nested categories and tags. Study with instant feedback, or use a timed or untimed mock exam and review the results later.

| Study workflow | What you can do |
|---|---|
| **Build a library** | Add text or pictures with written answers, set alternative accepted answers, and search or filter your items. |
| **Practice and review** | Mix multiple choice, written answers and flashcards. Resume an unfinished quiz, retry mistakes and skipped questions, and track results by topic. |
| **Learn the periodic table** | Practice atomic numbers 1–36 by name, symbol, group or period. Locate elements on an interactive grid or edit the element catalog for your profile. |
| **Keep studies separate** | Create local profiles, import text items from XLSX, CSV or TSV, and export or restore profile backups. |

Use the **Theme** and **Language** controls at the top to switch between light and dark or English and Persian. Your study content stays in the language you entered.

### Start studying

1. Choose or create a profile, then add a subject and an item.
2. Open **Study quiz** and choose a scope, question formats and optional time limit.
3. Use **History** to reopen a result or compare progress for one topic.

The Windows app stores profiles and quiz data in <code>%LOCALAPPDATA%\Yadara</code>. Keep the launcher window open while studying. To move from a source copy to the downloaded app, export a backup in the source app and restore it from the profile picker in the downloaded app.

### Run or build from source

Use Python 3.11 or newer. The source app uses the Python standard library.

    python app.py --open

For a Windows x64 build, run these commands with 64-bit Python on Windows. The executable is written to <code>dist/Yadara-Windows-x64.exe</code>.

    python -m pip install pyinstaller
    .\build-windows.ps1

The Windows release was tested on Windows 11 x64. The binary is unsigned, so Windows may display a SmartScreen prompt.

<p align="center"><img src="docs/images/dark-demo.png" alt="Interactive periodic-table quiz in English and dark mode" width="100%"></p>

<a id="fa"></a>

## فارسی

<div dir="rtl" lang="fa">

درس‌ها و مطالبی رو که می‌خوای حفظ کنی با دسته، زیردسته و تگ مرتب کن. می‌تونی همون لحظه بازخورد بگیری یا شبیه‌ساز آزمون رو با زمان دلخواه اجرا کنی و کارنامه رو آخر ببینی.

- **کتابخانهٔ مطالب:** عکس یا متن با پاسخ فارسی یا انگلیسی اضافه کن، چند جواب قابل‌قبول ثبت کن و با جست‌وجو یا فیلتر سراغ مطالب موردنظر برو.
- **تمرین و کارنامه:** سؤال‌های چهارگزینه‌ای، تشریحی و فلش‌کارت رو ترکیب کن. آزمون ناتمام رو ادامه بده و سؤال‌های غلط یا بی‌پاسخ رو دوباره تمرین کن.
- **جدول تناوبی:** نام فارسی، نماد، عدد اتمی، گروه و تناوب عناصر ۱ تا ۳۶ رو تمرین کن. جای عنصر رو روی جدول پیدا کن یا اطلاعات فهرست عناصر رو برای پروفایلت ویرایش کن.
- **مدیریت داده‌ها:** برای هر درس‌خوان یا موضوع یه پروفایل جدا بساز، مطالب متنی رو گروهی وارد کن و از پروفایلت پشتیبان بگیر.

از بالای صفحه می‌تونی **تم روشن یا تیره** و **رابط فارسی یا انگلیسی** رو انتخاب کنی. زبان مطالبی که وارد کردی همون زبان خودت می‌مونه.

### شروع کار

۱. فایل ویندوز رو از لینک بالای صفحه بگیر و باز کن.<br>
۲. یه پروفایل بساز و اولین درس و مطلبت رو اضافه کن.<br>
۳. از **آزمون یادگیری** محدوده و نوع سؤال رو انتخاب کن. کارنامه در **تاریخچه** ذخیره می‌شه.

داده‌های نسخهٔ اجرایی در <bdi><code>%LOCALAPPDATA%\Yadara</code></bdi> ذخیره می‌شن. موقع استفاده پنجرهٔ اجرا باز بمونه. اگر قبلاً نسخهٔ سورس رو استفاده می‌کردی، از پروفایلت پشتیبان بگیر و فایلش رو در صفحهٔ انتخاب پروفایل نسخهٔ اجرایی بازیابی کن.

### اجرای سورس

برای اجرای سورس به پایتون ۳٫۱۱ یا بالاتر نیاز داری. می‌تونی فایل <code>شروع.cmd</code> رو باز کنی یا دستور <bdi><code>python app.py --open</code></bdi> رو اجرا کنی. ساخت فایل اجرایی به PyInstaller نیاز داره و دستورش در بخش انگلیسی اومده.

نسخهٔ اجرایی در ویندوز ۱۱ نسخهٔ ۶۴ بیتی آزمایش شده. این فایل امضای دیجیتال نداره و ممکنه ویندوز پیام SmartScreen نشون بده.

</div>

## Credits · منابع

- **App / برنامه** [DumbWeirdoC](https://github.com/DumbWeirdoC)
- **Windows icon / آیکون ویندوز** [Devicon](https://github.com/devicons/devicon)
- **Element reference / مرجع عناصر** [IUPAC](https://iupac.org/what-we-do/periodic-table-of-elements/) · [PubChem](https://pubchem.ncbi.nlm.nih.gov/ptable/)

<details>
<summary>Related animation · گیف آموزشی مرتبط</summary>

An illustration comparing two ways to draw group 3 beyond the app's first 36 elements.<br>
این گیف دو شیوهٔ نمایش گروه ۳ را برای عناصر خارج از محدودهٔ آزمون برنامه مقایسه می‌کند.

[![Animated comparison of two periodic table layouts](https://upload.wikimedia.org/wikipedia/commons/6/67/Periodic_table_32-col%2C_group_3_%3D_La-or-Lu_animated.gif)](https://commons.wikimedia.org/wiki/File:Periodic_table_32-col,_group_3_%3D_La-or-Lu_animated.gif)

Unmodified animation by [DePiep](https://commons.wikimedia.org/wiki/User:DePiep), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

</details>
