"use strict";

const preferences = {
  language: localStorage.getItem("yadara-language") === "en" ? "en" : "fa",
  theme: localStorage.getItem("yadara-theme") === "dark" ? "dark" : "light",
};

const uiCopy = new Map(`
آزمون این بخش|Quiz this section
آزمون عناصر با عدد اتمی ۱ تا ۳۶|Quiz elements with atomic numbers 1 to 36
آزمون یادگیری|Study quiz
آزمون‌های ناتمام|Unfinished quizzes
آماده|Ready
آمادهٔ ورود ·|ready to import ·
آمار یادگیری|Study statistics
آب|Water
آبی|Blue
ابتدا از کتابخانه یک درس اضافه کن.|Add a subject in your library first.
ادامهٔ تمرین|Resume practice
ادامهٔ شبیه‌ساز|Resume mock exam
از|of
از هم جدا کن.|as a separator.
از ۲۰|out of 20
اطلاعات عناصر|Element data
اطلاعات پیش‌فرض برگشت.|Defaults restored.
افزودن درس|Add subject
افزودن دسته|Add category
افزودن زیردسته|Add subcategory
افزودن زیردسته به|Add a subcategory to
افزودن مطلب|Add item
انتخاب بخش|Choose a topic
انتخاب خانهٔ جدول|Pick a table cell
انصراف|Cancel
اولین برگهٔ XLSX یا فایل CSV، TSV و TXT · حداکثر ۱۰۰۰ ردیف و ۴ مگابایت|First XLSX sheet, or a CSV, TSV or TXT file · Up to 1,000 rows and 4 MB
این درس، دسته‌ها، مطالب و آمارشان حذف شوند؟|Delete this subject, its categories, items and statistics?
این دسته، زیردسته‌ها، مطالب و آمارشان حذف شوند؟|Delete this category, its subcategories, items and statistics?
این مطلب و آمارش حذف شوند؟|Delete this item and its statistics?
باز کردن کتابخانه ممکن نشد.|Could not open the library.
بازگرداندن اطلاعات پیش‌فرض|Restore defaults
بازگشت به آزمون‌ساز|Back to quiz builder
بازگشت به درس|Back to subject
بازگشت به کتابخانه|Back to library
بازیابی و ورود|Restore and open
بازیابی پشتیبان|Restore backup
بدون دسته|Uncategorized
بدون زمان|Untimed
برای شروع، اولین درس را اضافه کن.|Add your first subject to get started.
برای شروع، اولین پروفایل را بساز.|Create your first profile to get started.
بررسی پاسخ|Check answer
بستن|Close
بنفش|Purple
به‌همراه درس‌ها، مطالب، عکس‌ها و سابقهٔ آزمون‌هایش برای همیشه حذف می‌شود.|and its subjects, items, images and quiz history will be permanently deleted.
بی‌پاسخ|Unanswered
بیشترین غلط|Most mistakes
تا|to
تا ۱۲ نتیجهٔ اخیر این بخش، از قدیمی به جدید|Up to 12 recent results for this topic, oldest first
تاریخ ثبت نشده|Date unavailable
تاریخچهٔ آزمون‌ها|Quiz history
تاریخچه|History
تحلیل زیرگروه‌ها|Topic breakdown
تشخیص تناوب|Identify the period
تشخیص گروه|Identify the group
تشریحی|Written answer
تعداد سؤال|Questions
تغییر نام پروفایل|Rename profile
تلاش|attempts
تمرین|Practice
تمرین با بازخورد فوری|Practice with instant feedback
تمرین دوبارهٔ غلط‌ها و بی‌پاسخ‌ها|Retry mistakes and skipped questions
تمرین‌نشده‌ها|Not yet practiced
تناوب|Period
تناوب ↓|Period ↓
توزیع پاسخ‌ها|Answer breakdown
تگ‌ها|Tags
تگ‌های خودکار|Automatic tags
تگ‌های دلخواه|Custom tags
تگ‌های مطلب|Item tags
ثبت و دیدن نتیجه|Submit and view results
ثبت پاسخ و برگرداندن کارت|Submit and flip card
جایگزین کردن عکس|Replace image
جدول تناوبی|Periodic table
جدول تناوبی / اطلاعات عناصر|Periodic table / Element data
جدول تناوبی ·|Periodic table ·
جدول چهار تناوب اول|Table of the first four periods
جست‌وجو در مطالب|Search items
حجم عکس باید حداکثر ۳ مگابایت باشد.|Images must be at most 3 MB.
حجم فایل باید حداکثر ۴ مگابایت باشد.|The file must be at most 4 MB.
حداکثر تعداد سؤال|Maximum questions
حداکثر ۳ مگابایت · تشریحی و چهارگزینه‌ای|Up to 3 MB · Written and multiple-choice questions
حذف دائمی پروفایل|Delete profile permanently
حذف درس|Delete subject
حذف دسته|Delete category
حذف شد.|Deleted.
حذف مطلب|Delete item
حذف پروفایل|Delete profile
خواندن فایل ممکن نشد.|Could not read the file.
در این بخش سؤالِ|No questions available in this section for
در این بخش هنوز مطلبی ثبت نشده.|No items in this section yet.
درس و زیرگروه|Subject and topic
درس‌های من|My subjects
درس‌ها|Subjects
درست|Correct
درست از کل|Correct out of total
درصد|Percentage
درصد درست|Accuracy
دسته|Category
دسته‌ها|Categories
دفتر یادگیری من|My study notebook
دفتر یادگیری|Study notebook
دی‌اکسید کربن|Carbon dioxide
ذخیره|Save
ذخیره شد.|Saved.
ذخیره روی این دستگاه|Stored on this device
ذخیره و خروج|Save and exit
ذخیرهٔ|Save
رد کردن سؤال|Skip question
ردیف|Row
ردیف اول نام ستون‌هاست. «پرسش» و «پاسخ» الزامی‌اند. هر مطلب در یک ردیف باشد. تگ‌ها و پاسخ‌های جایگزین را با|Use column names in the first row. Prompt and Answer are required. Put one item per row. Separate tags and alternative answers using
ردیف عنوان‌ها و مطالب|Paste headers and rows
ردیف نامعتبر یا تکراری|invalid or duplicate rows
رنگ درس|Subject color
زمان آزمون|Quiz timer
زمان آزمون به پایان رسید و نتیجه ثبت شد.|Time is up. Your result has been saved.
زمان باقی‌مانده|Time remaining
زمان ثبت|Completed
زمان‌دار|Timed
زیردسته‌های|Subcategories of
سؤال|Question
سؤال بعدی ←|Next question →
سؤال بی‌پاسخ است. آزمون ثبت شود؟|questions are unanswered. Submit this quiz?
ساخت آزمون|Build a quiz
ساخت آزمون یادگیری|Build a study quiz
ساخت آزمون یادگیری ←|Build a study quiz →
ساخت و ورود|Create and open
ساخت پروفایل|Create profile
ساختار مولکول‌ها|Molecular structures
سبز|Green
ستون‌ها گروه و ردیف‌ها تناوب هستند|Columns are groups and rows are periods
شبیه‌ساز|Mock exam
شبیه‌ساز آزمون|Mock exam
شبیه‌ساز با کارنامهٔ پایانی|Mock exam with results at the end
شروع آزمون ←|Start quiz →
شناسایی عنصر از روی گروه و تناوب|Identify an element from its group and period
شیوه|Mode
شیوهٔ آزمون|Quiz mode
شیوهٔ پاسخ به سؤال‌های غیرنقشه‌ای|Answer formats for non-grid questions
صورتی|Pink
عدد اتمی|Atomic number
عدد اتمی از|Atomic number from
عدد اتمی از روی نام یا نماد|Atomic number from a name or symbol
عکس پرسش|Question image
عکس و پاسخ متنی|Image and text answer
غلط|Incorrect
غلط از|incorrect out of
فایل اکسل یا متن|Excel or text file
فایل پشتیبان باید حداکثر ۱۲۸ مگابایت باشد.|Backups must be at most 128 MB.
فایل پشتیبان را در یک پروفایل تازه بازیابی کن.|Restore the backup into a new profile.
فایل پشتیبان یادآرا|Yadara backup file
فرمول‌ها|Formulas
فلش‌کارت|Flashcard
محدودهٔ عناصر|Element scope
محدودهٔ مطالب|Study scope
محدودهٔ مطالب و مدل سؤال‌ها را برای این تمرین انتخاب کن.|Choose what to study and how to answer.
مدت آزمون به دقیقه|Duration in minutes
مدت آزمون|Duration
مرور سؤال‌ها|Review questions
مشاهده و ویرایش اطلاعات عناصر|View and edit element data
متن|Text
مطالبت را مرور کن و ببین کدام‌ها به تمرین بیشتری نیاز دارند.|Review your material and see what needs more practice.
مطلب|items
مطلب ·|items ·
مطلب اضافه شد.|items added.
مطلب در کتابخانه|Library items
مطلبی مطابق جست‌وجو و فیلتر پیدا نشد.|No items match your search and filter.
موضوع سؤال‌ها|Question topics
نارنجی|Orange
نام درس|Subject name
نام دسته|Category name
نام فارسی|Persian name
نام فارسی و نماد|Persian name and symbol
نام پروفایل|Profile name
نام پروفایل بازیابی‌شده|Restored profile name
نام‌های قابل‌قبول دیگر|Other accepted names
نتیجهٔ تمرین|Practice result
نماد|Symbol
نمایش|Show
نمره|Score
نمره و نمودار پاسخ‌ها|Score and answer chart
نمونهٔ قالب اکسل یا متن|Excel or text format example
نوع سؤال|Question format
نوع مطلب|Item type
هر تگ دلخواه را در یک خط بنویس.|Enter one custom tag per line.
هر جواب قابل‌قبول را در یک خط بنویس.|Enter one accepted answer per line.
هر نام جایگزین را در یک خط بنویس.|Enter one alternative name per line.
همه|All
همهٔ تناوب‌ها|All periods
همهٔ مطالب|All items
همهٔ گروه‌ها|All groups
هنوز آزمونی ثبت نشده.|No completed quizzes yet.
ورود به کتابخانه|Open library
ورود گروهی|Bulk import
ورود گروهی مطالب|Bulk import items
وضعیت|Status
ویرایش|Edit
ویرایش اطلاعات عنصر|Edit element data
ویرایش درس|Edit subject
ویرایش مطلب|Edit item
ویرایش‌شده|Customized
پاسخ|Answer
پاسخ ·|Answer ·
پاسخ تو|Your answer
پاسخ تو ·|Your answer ·
پاسخ ثبت‌شده|Expected answer
پاسخ ثبت‌شده ·|Expected answer ·
پاسخ درست|Correct answer
پاسخ را اینجا بنویس…|Type your answer here…
پاسخ را وارد کن یا «رد کردن سؤال» را بزن.|Enter an answer or choose Skip question.
پاسخ غلط|Incorrect answer
پاسخ یا پشت کارت|Answer or card back
پاسخ‌های جایگزین|Alternative answers
پاسخ‌های جایگزین ·|Alternative answers ·
پایان آزمون|Finish quiz
پرسش|Prompt
پرسش تصویری|Image question
پرسش یا روی کارت|Prompt or card front
پرسش، پاسخ یا تگ|Prompt, answer or tag
پرسش‌ها و جواب‌های آزمون‌های بعدی از روی این فهرست ساخته می‌شوند.|New quizzes use the values in this catalog.
پرسش‌ها، پاسخ‌ها و سابقهٔ تمرین هر مطلب|Prompts, answers and practice history
پروفایل|Profile
پروفایل از فهرست حذف شد. پاک‌سازی فایل در اجرای بعدی دوباره انجام می‌شود.|Profile removed. File cleanup will be retried on the next launch.
پروفایل حذف شد.|Profile deleted.
پروفایلت را انتخاب کن.|Choose your profile.
پروفایل‌ها|Profiles
پشت کارت|Card back
پشتیبان پروفایل|Back up profile
پیدا کردن جای عنصر روی جدول|Locate an element on the table
پیشرفت آزمون|Quiz progress
پیشرفت زیرگروه|Topic progress
پیشرفت من|My progress
پیش‌نمایش مطالب|Preview items
پیش‌نمایش ورود|Import preview
چهارگزینه‌ای|Multiple choice
کارنامه|Results
کارنامه‌های قبلی|Past results
کتابخانه|Library
کتابخانه /|Library /
کربن دی‌اکسید|Carbon dioxide
گذاشتن نمونه در کادر متن|Use the example
گروه|Group
گروه ↗|Group ↗
یا متن جدول را اینجا بچسبان|Or paste the table here
یادآرا|Yadara
یادآرا ∣ دفتر یادگیری|Yadara · Study notebook
۳۶ عنصر اول به‌ترتیب عدد اتمی|First 36 elements by atomic number
→ سؤال قبلی|← Previous question
▦ جدول تناوبی|▦ Periodic table
＋ افزودن درس|＋ Add subject
＋ افزودن مطلب|＋ Add item
＋ درس جدید|＋ New subject
＋ دسته|＋ Category
＋ زیردسته|＋ Subcategory
＋ ساخت پروفایل|＋ Create profile
منوی اصلی|Main menu
خروج از پروفایل|Sign out
در حال باز کردن کتابخانه…|Opening your library…
گیت‌هاب آریو، DumbWeirdoC|Ario's GitHub, DumbWeirdoC
تصویر پرسش|Question image
زبان|Language
ظاهر|Theme
روشن|Light
تیره|Dark
موجود نبود.|.
و|and
دیدن کارنامه|View results
· تناوب|· Period
· عدد اتمی|· Atomic number
· گروه|· Group
زیر عنوان ستون‌ها دست‌کم یک مطلب وارد کن.|Enter at least one item below the headers.
پرسش و پاسخ باید از ۱ تا ۶۰۰ نویسه باشند.|Prompt and answer must each be 1–600 characters.
حداکثر ۲۰ تگِ تا ۱۰۰ نویسه مجاز است.|Up to 20 tags of no more than 100 characters each.
حداکثر ۲۰ پاسخ جایگزینِ تا ۶۰۰ نویسه مجاز است.|Up to 20 alternatives of no more than 600 characters each.
تکراری در این دسته یا در فایل|Duplicate in this category or file
بخش‌های فایل اکسل بیش از حد بزرگ‌اند.|Parts of this workbook are too large.
ساختار فایل اکسل معتبر نیست.|This workbook is invalid.
فایل اکسل شیتی برای خواندن ندارد.|This workbook has no readable sheet.
خواندن اولین شیت اکسل ممکن نشد.|Could not read the first worksheet.
فایل می‌تواند حداکثر ۱۰۰۰ ردیف مطلب داشته باشد.|The file can contain up to 1,000 item rows.
متن باید حداکثر ۴ مگابایت باشد.|Text must be at most 4 MB.
خواندن فایل ممکن نشد. از XLSX، CSV یا متن جداشده با تب استفاده کن.|Could not read the file. Use XLSX, CSV or tab-separated text.
فایل یا متن خالی است.|The file or text is empty.
در اولین ردیف، ستون‌های «پرسش» و «پاسخ» را وارد کن.|Include the Prompt and Answer columns in the first row.
لطفاً فیلدهای فرم را کامل و در اندازهٔ مجاز وارد کن.|Complete the form and stay within the length limits.
شیوهٔ آزمون را انتخاب کن.|Choose a quiz mode.
زمان آزمون را بین ۱ تا ۶۰۰ دقیقه وارد کن.|Enter a duration between 1 and 600 minutes.
یک عکس انتخاب کن.|Select an image.
خواندن فایل عکس ممکن نشد.|Could not read the image.
عکس را با فرمت PNG، JPEG، WebP یا GIF انتخاب کن.|Choose a PNG, JPEG, WebP or GIF image.
یک رنگ برای درس انتخاب کن.|Choose a subject color.
درس را انتخاب کن.|Select a subject.
این دسته در درس انتخاب‌شده وجود ندارد.|This category does not belong to the selected subject.
حداکثر ۲۰ تگ دلخواه وارد کن. هر تگ حداکثر ۱۰۰ نویسه باشد.|Enter up to 20 custom tags, each at most 100 characters.
حداکثر ۲۰ پاسخ جایگزین وارد کن. هر پاسخ حداکثر ۶۰۰ نویسه باشد.|Enter up to 20 alternatives, each at most 600 characters.
ویرایش دسته از این مسیر در دسترس نیست.|Categories cannot be edited here.
این مورد در کتابخانه پیدا نشد.|This item was not found in the library.
محدوده، نوع سؤال و تعداد بین ۱ تا ۱۰۰ را مشخص کن.|Choose a scope, a question format and a count from 1 to 100.
در محدودهٔ انتخابی هنوز مطلبی ثبت نشده.|The selected scope has no items.
برای سؤال چهارگزینه‌ای، یک درس باید دست‌کم چهار پاسخ متفاوت داشته باشد.|Multiple-choice questions need at least four distinct answers in a subject.
در محدودهٔ انتخابی مطلب متنی برای فلش‌کارت وجود ندارد.|The selected scope has no text items for flashcards.
برای هر نوع انتخاب‌شده دست‌کم یک سؤال در نظر بگیر.|Allow at least one question per selected format.
عنصر انتخاب‌شده معتبر نیست.|This element is invalid.
نماد را با حرف بزرگ لاتین و در صورت نیاز یک حرف کوچک لاتین بنویس.|Use a Latin capital letter, optionally followed by a lowercase letter.
گروه باید بین ۱ تا ۱۸ و تناوب بین ۱ تا ۴ باشد.|Group must be 1–18 and period must be 1–4.
حداکثر ۲۰ نام جایگزین وارد کن. هر نام حداکثر ۸۰ نویسه باشد.|Enter up to 20 alternative names, each at most 80 characters.
این تمرین پیدا نشد.|This quiz was not found.
پاسخ تمرین نامعتبر است.|This answer is invalid.
این سؤال پیدا نشد.|This question was not found.
نتیجهٔ پاسخ در پایان شبیه‌ساز نمایش داده می‌شود.|Results appear at the end of the mock exam.
ابتدا آزمون قبلی را تمام کن.|Finish the previous quiz first.
همهٔ پاسخ‌ها درست بوده‌اند.|All answers were correct.
دسته به درس انتخابی تعلق ندارد.|This category does not belong to the chosen subject.
حجم این پروفایل از سقف ۱۲۸ مگابایتی خروجی بیشتر است.|This profile exceeds the 128 MB export limit.
پاسخ‌های تمرین نامعتبر است.|These answers are invalid.
پروفایل انتخاب‌شده معتبر نیست.|The selected profile is invalid.
حذف پروفایل ممکن نشد. اگر در تب دیگری باز است آن تب را ببند و دوباره تلاش کن.|Could not delete the profile. Close any other tabs using it and try again.
پروفایلی با این نام وجود دارد.|A profile with that name already exists.
پروفایل پیدا نشد.|Profile not found.
فایل پشتیبان یادآرا معتبر نیست.|This is not a valid Yadara backup.
ساختار فایل پشتیبان با یادآرا سازگار نیست.|The backup format is incompatible with Yadara.
فایل پشتیبان سالم نیست.|The backup is damaged.
رنگ درس در فایل پشتیبان معتبر نیست.|A subject color in the backup is invalid.
نوع تصویر در فایل پشتیبان معتبر نیست.|An image format in the backup is invalid.
خواندن فایل پشتیبان ممکن نشد.|Could not read the backup.
یک پروفایل انتخاب کن.|Choose a profile.
فایل داده‌های این پروفایل پیدا نشد.|The data file for this profile was not found.
عکس پیدا نشد.|Image not found.
صفحه پیدا نشد.|Page not found.
درخواست باید از همین صفحه ارسال شود.|Send the request from this page.
درخواست نامعتبر است.|Invalid request.
اطلاعات ارسالی نامعتبر است.|The submitted data is invalid.
بازهٔ عدد اتمی را بین ۱ تا ۳۶ مشخص کن. آغاز بازه باید از پایان بزرگ‌تر نباشد.|Choose a range from 1 to 36. The start must be at or below the end.
تعداد سؤال را بین ۱ تا ۱۰۰ انتخاب کن.|Choose between 1 and 100 questions.
گروه یا تناوب انتخابی معتبر نیست.|The selected group or period is invalid.
حداقل یک موضوع سؤال انتخاب کن.|Select at least one question topic.
برای سؤال‌های غیرنقشه‌ای حداقل یک نوع پاسخ انتخاب کن.|Select at least one answer format for non-grid questions.
تعداد سؤال باید حداقل به اندازهٔ تعداد موضوع‌های انتخاب‌شده باشد.|Allow at least one question per selected topic.
عنصری در ترکیب این بازه، گروه و تناوب پیدا نشد.|No element matches this range, group and period.
درخواست کامل نشد. دوباره تلاش کن.|The request could not be completed. Try again.
`.trim().split("\n").map(line => line.split("|")));

function t(value) {
  if (preferences.language !== "en" || !value) return value;
  const phrase = value.trim().replace(/\s+/gu, " ");
  const translated = uiCopy.get(phrase);
  return translated === undefined ? value : value.match(/^\s*/u)[0] + translated + value.match(/\s*$/u)[0];
}

uiCopy.set("گازها | فرمول‌ها", "Gases | Formulas");

function translateError(value) {
  if (preferences.language !== "en") return value;
  const patterns = [
    [/^این نماد برای عنصر «(.+)» ثبت شده\.$/u, name => `This symbol is already assigned to “${name}”.`],
    [/^این خانهٔ جدول به عنصر «(.+)» اختصاص دارد\.$/u, name => `That cell is already occupied by “${name}”.`],
    [/^یکی از این نام‌ها برای عنصر «(.+)» ثبت شده\.$/u, name => `One of these names belongs to “${name}”.`],
  ];
  for (const [pattern, render] of patterns) {
    const match = value.match(pattern);
    if (match) return render(match[1]);
  }
  return t(value);
}

// Only literal template copy is translated. Substitutions can contain library data.
const slot = /\uE000(\d+)\uE001/gu;
function uiText(markup) {
  if (preferences.language !== "en") return markup;
  const words = text => text.split(/(\uE000\d+\uE001)/gu).map(t).join("");
  return markup.split(/(<(?:[^"'<>]|"[^"]*"|'[^']*')*>)/gu).map(part => part.startsWith("<")
    ? part.replace(/\b(aria-label|alt|placeholder|title)="([^"]*)"/gu, (_, name, value) => `${name}="${words(value)}"`)
    : words(part)).join("");
}

function ui(parts, ...values) {
  if (preferences.language !== "en") return String.raw({ raw: parts }, ...values);
  const marked = parts.map((part, index) => part + (index < values.length ? `\uE000${index}\uE001` : "")).join("");
  return uiText(marked).replace(slot, (_, index) => String(values[index]));
}

function applyPreferences() {
  document.documentElement.lang = preferences.language;
  document.documentElement.dir = preferences.language === "fa" ? "rtl" : "ltr";
  document.documentElement.dataset.theme = preferences.theme;
}

applyPreferences();
