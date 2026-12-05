"use strict";

const main = document.querySelector("#main");
const dialog = document.querySelector("#dialog");
const dialogForm = document.querySelector("#dialog-form");
const themeSelect = document.querySelector("#theme-select");
const languageSelect = document.querySelector("#language-select");
const libraryModes = {
  choice: { name: t("چهارگزینه‌ای"), color: "blue" },
  written: { name: t("تشریحی"), color: "orange" },
  flash: { name: t("فلش‌کارت"), color: "purple" },
};
const modes = { ...libraryModes, placement: { name: t("انتخاب خانهٔ جدول"), color: "green" } };
const periodicRecipes = {
  identity: t("نام فارسی و نماد"),
  number: t("عدد اتمی از روی نام یا نماد"),
  group: t("تشخیص گروه"),
  period: t("تشخیص تناوب"),
  coordinates: t("شناسایی عنصر از روی گروه و تناوب"),
  placement: t("پیدا کردن جای عنصر روی جدول"),
};
const colors = { green: t("سبز"), purple: t("بنفش"), orange: t("نارنجی"), blue: t("آبی"), pink: t("صورتی") };
const locale = preferences.language === "en" ? "en-US" : "fa-IR";
const number = new Intl.NumberFormat(locale);
const faNumber = new Intl.NumberFormat("fa-IR");
let state;
let profiles = [];
let profile;
let view = { page: "profiles" };
let saveDialog;
let quiz;
let quizTimer;
let toastTimer;
let quizHistory = [];
let periodicCatalog = [];
let bulkPreview;
let bulkRevision = 0;

function escape(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function digit(value) {
  return number.format(value);
}

async function api(path, body, keepalive = false) {
  const headers = profile ? { "X-Profile": profile.id } : {};
  const options = { headers };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    options.method = "POST";
    options.body = JSON.stringify(body);
    options.keepalive = keepalive;
  }
  const response = await fetch("/api/" + path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(translateError(data.error ?? t("درخواست کامل نشد. دوباره تلاش کن.")));
  return data;
}

async function load() {
  state = await api("state");
}

function toast(message) {
  const status = document.querySelector("#toast");
  status.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { status.textContent = ""; }, 4500);
}

function button(label, action, id, type = "secondary") {
  return `<button type="button" class="button ${type}" data-action="${action}" ${id == null ? "" : `data-id="${id}"`}>${label}</button>`;
}

function badge(mode, text = modes[mode].name) {
  return `<span class="badge ${modes[mode].color}">${text}</span>`;
}

function navigate(next) {
  if (view.page === "quiz" && quiz.finishing) return;
  if (view.page === "quiz" && next.page !== "quiz") {
    void flushDraft(quiz).catch(() => {});
    rememberQuiz(false);
  }
  if (next.page !== "quiz") clearInterval(quizTimer);
  view = next;
  render();
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function render() {
  document.body.classList.toggle("selecting-profile", view.page === "profiles");
  if (view.page === "profiles") {
    main.innerHTML = profilePage();
    return;
  }
  document.querySelector("#profile-name").textContent = profile.name;
  const current = state.subjects.find(subject => subject.id === view.id);
  const isPeriodic = ["periodic", "periodic-catalog"].includes(view.page) || (view.page === "quiz" && quiz.topic === "periodic")
    || (view.page === "report" && view.report[0]?.subject_id === "periodic");
  const titles = { home: t("کتابخانه"), setup: t("ساخت آزمون"), quiz: t("آزمون یادگیری"), report: t("کارنامه"),
    history: t("تاریخچهٔ آزمون‌ها"), bulk: t("ورود گروهی مطالب"), periodic: t("جدول تناوبی"),
    "periodic-catalog": t("جدول تناوبی / اطلاعات عناصر") };
  document.querySelector("#breadcrumb").textContent = current ? t("کتابخانه / ") + current.name : titles[view.page];
  for (const nav of document.querySelectorAll("nav .nav-button")) {
    const active = nav.dataset.action === "home" ? ["home", "subject", "bulk"].includes(view.page)
      : nav.dataset.action === "history" ? view.page === "history"
      : nav.dataset.action === "periodic" ? isPeriodic
      : !isPeriodic && ["setup", "quiz", "report"].includes(view.page);
    nav.classList.toggle("active", active);
    if (active) nav.setAttribute("aria-current", "page");
    else nav.removeAttribute("aria-current");
  }
  document.querySelector("#side-subjects").innerHTML = state.subjects.map(subject => `
    <button class="nav-button ${subject.id === current?.id ? "active" : ""}" data-action="subject" data-id="${subject.id}">
      <i class="dot ${subject.color}"></i><bdi>${escape(subject.name)}</bdi>
    </button>`).join("");
  const pages = { home: homePage, subject: () => subjectPage(current), setup: setupPage,
    quiz: quizPage, report: reportPage, history: historyPage, bulk: bulkPage, periodic: periodicPage,
    "periodic-catalog": periodicCatalogPage };
  main.innerHTML = pages[view.page]();
  if (view.page === "subject") filterItems();
}

function profilePage() {
  return ui`<section class="profile-page">
    <div class="profile-heading"><span class="brand-mark" aria-hidden="true">✳</span>
      <div><h1>یادآرا</h1><p class="muted">پروفایلت را انتخاب کن.</p></div></div>
    <div class="panel">
      <div class="section-title"><h2>پروفایل‌ها</h2><div class="actions">
        ${button(t("بازیابی پشتیبان"), "restore")}${button(t("＋ ساخت پروفایل"), "new-profile", null, "primary")}</div></div>
      ${profiles.length ? `<div class="grid">${profiles.map(entry => ui`
        <article class="profile-card green">
          <button class="subject-card" type="button" data-action="open-profile" data-profile="${escape(entry.id)}">
            <span class="tile" aria-hidden="true">◉</span><span><strong><bdi>${escape(entry.name)}</bdi></strong>
            <small>ورود به کتابخانه</small></span>
          </button>
          <button class="button secondary profile-delete" type="button" data-action="delete-profile"
            data-profile="${escape(entry.id)}" aria-label="حذف پروفایل ${escape(entry.name)}">حذف پروفایل</button>
        </article>`).join("")}</div>`
        : uiText('<p class="empty">برای شروع، اولین پروفایل را بساز.</p>')}
    </div>
  </section>`;
}

function openProfile(id) {
  sessionStorage.setItem("memorize-profile", id);
  location.reload();
}

function profileDialog(entry) {
  openDialog(entry ? t("تغییر نام پروفایل") : t("ساخت پروفایل"),
    ui`<label class="field">نام پروفایل<input name="name" dir="auto" maxlength="80"
      value="${escape(entry?.name)}" required></label>`,
    async data => {
      const saved = await api("profiles", { id: entry?.id, name: data.get("name") });
      if (entry) {
        profile = saved;
        render();
      } else {
        openProfile(saved.id);
      }
    }, entry ? t("ذخیره") : t("ساخت و ورود"));
}

function deleteProfileDialog(entry) {
  if (!entry) return;
  openDialog(t("حذف پروفایل"), ui`
    <p class="form-path">پروفایل <strong><bdi>${escape(entry.name)}</bdi></strong> به‌همراه درس‌ها، مطالب، عکس‌ها
      و سابقهٔ آزمون‌هایش برای همیشه حذف می‌شود.</p>
    <div class="actions"><button type="button" class="button secondary" data-action="close" autofocus>انصراف</button></div>`,
  async () => {
    const result = await api("profiles/delete", { id: entry.id });
    profiles = profiles.filter(item => item.id !== entry.id);
    if (sessionStorage.getItem("memorize-profile") === entry.id) sessionStorage.removeItem("memorize-profile");
    const key = "memorize-active-" + entry.id;
    for (const stored of Object.keys(localStorage)) {
      if (stored === key || stored.startsWith(key + "-")) localStorage.removeItem(stored);
    }
    render();
    return result.cleanup_pending
      ? t("پروفایل از فهرست حذف شد. پاک‌سازی فایل در اجرای بعدی دوباره انجام می‌شود.")
      : t("پروفایل حذف شد.");
  }, t("حذف دائمی پروفایل"));
  document.querySelector("#dialog-save").classList.add("danger");
}

async function logout() {
  if (view.page === "quiz") {
    if (quiz.finishing) return;
    await flushDraft(quiz);
  }
  sessionStorage.removeItem("memorize-profile");
  location.reload();
}

function homePage() {
  const totals = state.stats.reduce((total, entry) => ({
    tried: total.tried + entry.total, wrong: total.wrong + entry.wrong,
  }), { tried: 0, wrong: 0 });
  const metric = (icon, color, value, label) => `<div class="metric">
    <span class="tile ${color}" aria-hidden="true">${icon}</span>
    <div><strong>${digit(value)}</strong><small>${label}</small></div>
  </div>`;
  return ui`<section class="hero">
    <div class="hero-content"><h1>دفتر یادگیری من</h1>
    <p>مطالبت را مرور کن و ببین کدام‌ها به تمرین بیشتری نیاز دارند.</p>
    <div class="actions">${button(t("ساخت آزمون یادگیری ←"), "setup", null, "lime")}
      ${button(t("▦ جدول تناوبی"), "periodic")}</div></div>
    <div class="hero-art" aria-hidden="true"><span>✳</span></div>
  </section>
  ${state.pending.length ? ui`<section class="panel pending-panel"><div class="section-title">
    <h2>آزمون‌های ناتمام</h2></div><div class="actions">${state.pending.map(session =>
      `<button class="button secondary" data-action="resume" data-session="${session.quiz_id}">
        ${session.style === "exam" ? t("ادامهٔ شبیه‌ساز") : t("ادامهٔ تمرین")} · ${dateLabel(session.created_at)}</button>`).join("")}</div></section>` : ""}
  <section class="metrics" aria-label="آمار یادگیری">
    <div class="section-title"><h2>پیشرفت من</h2></div>
    <div class="grid">
      ${metric("▤", "green", state.items.length, t("مطلب در کتابخانه"))}
      ${metric("◈", "blue", totals.tried, t("پاسخ ثبت‌شده"))}
      ${metric("✓", "purple", totals.tried - totals.wrong, t("پاسخ درست"))}
      ${metric("×", "orange", totals.wrong, t("پاسخ غلط"))}
    </div>
  </section>
  <section>
    <div class="section-title"><h2>درس‌های من</h2>${button(t("＋ درس جدید"), "new-subject")}</div>
    ${state.subjects.length ? `<div class="grid">${state.subjects.map(subject => ui`
      <button class="subject-card ${subject.color}" data-action="subject" data-id="${subject.id}">
        <span class="tile" aria-hidden="true">▤</span><span><strong>${escape(subject.name)}</strong>
        <small>${digit(state.items.filter(item => item.subject_id === subject.id).length)} مطلب ·
        ${digit(state.groups.filter(group => group.subject_id === subject.id).length)} دسته</small></span>
      </button>`).join("")}</div>` : uiText('<p class="empty">برای شروع، اولین درس را اضافه کن.</p>')}
  </section>`;
}

function childGroups(subjectId, parent = null) {
  return state.groups.filter(group => group.subject_id === subjectId && group.parent_id === parent);
}

function groupTree(subjectId, parent = null, depth = 0) {
  return childGroups(subjectId, parent).map(group => ui`<li>
    <div class="tree-row depth-${Math.min(depth, 5)}">
      <button data-action="group" data-id="${group.id}" class="${view.group === group.id ? "active" : ""}"
        aria-current="${view.group === group.id ? "true" : "false"}">
      ${depth ? '<span aria-hidden="true" class="branch-arrow">↳</span>' : ""}
      <bdi>${escape(group.name)}</bdi></button>
      <button type="button" class="tree-add" data-action="new-group" data-id="${group.id}"
        aria-label="افزودن زیردسته به ${escape(group.name)}" title="افزودن زیردسته">＋</button></div>
    <ul class="tree" aria-label="زیردسته‌های ${escape(group.name)}">${groupTree(subjectId, group.id, depth + 1)}</ul>
  </li>`).join("");
}

function tagsOf(itemId, manualOnly = false) {
  const ids = new Set(state.item_tags.filter(link => link.item_id === itemId &&
    (!manualOnly || !link.inherited)).map(link => link.tag_id));
  return state.tags.filter(tag => ids.has(tag.id));
}

function alternatives(itemId) {
  return state.variants.filter(entry => entry.item_id === itemId).map(entry => entry.answer);
}

function categoryPath(subjectId, groupId) {
  const names = [state.subjects.find(subject => subject.id === subjectId).name];
  const ancestors = [];
  for (let group = state.groups.find(entry => entry.id === groupId); group;
       group = state.groups.find(entry => entry.id === group.parent_id)) {
    ancestors.unshift(group.name);
  }
  return names.concat(ancestors);
}

function picture(id, className = "") {
  return ui`<img class="study-image ${className}" alt="تصویر پرسش"
    src="/media/${encodeURIComponent(profile.id)}/${encodeURIComponent(id)}">`;
}

function tagFilter(tag) {
  const selected = view.tag === tag.id;
  return `<button type="button" class="tag ${selected ? "active" : ""}" data-action="tag"
    data-id="${tag.id}" aria-pressed="${selected}"><bdi>${escape(tag.name)}</bdi></button>`;
}

function subjectPage(subject) {
  const group = state.groups.find(entry => entry.id === view.group);
  const tags = state.tags.filter(tag => tag.subject_id === subject.id);
  const tag = tags.find(entry => entry.id === view.tag);
  const taggedItems = new Set(state.item_tags.filter(link => link.tag_id === tag?.id).map(link => link.item_id));
  const items = state.items.filter(item => item.subject_id === subject.id &&
    (!group || item.group_id === group.id) && (!tag || taggedItems.has(item.id)));
  const rows = items.map(item => {
    const stats = Object.fromEntries(state.stats.filter(entry => entry.item_id === item.id)
      .map(entry => [entry.mode, entry]));
    const badges = Object.entries(libraryModes).filter(([key]) => !item.image_id || key !== "flash").map(([key, mode]) => {
      const { total = 0, wrong = 0 } = stats[key] ?? {};
      return badge(key, ui`${mode.name} · ${digit(wrong)} غلط از ${digit(total)} تلاش`);
    });
    const wrong = Object.values(stats).reduce((sum, entry) => sum + entry.wrong, 0);
    const total = Object.values(stats).reduce((sum, entry) => sum + entry.total, 0);
    const search = [item.prompt, item.answer, ...alternatives(item.id), ...tagsOf(item.id).map(tag => tag.name),
      ...categoryPath(subject.id, item.group_id)].join(" ");
    return ui`<article class="item" data-search="${escape(search)}" data-wrong="${wrong}" data-total="${total}">
    <div class="item-head">
      ${item.image_id ? ui`<div class="image-pair">${picture(item.image_id)}
        <p>پاسخ · <bdi>${escape(item.answer)}</bdi></p></div>`
        : `<p class="pair"><bdi>${escape(item.prompt)}</bdi><span>↔</span><bdi>${escape(item.answer)}</bdi></p>`}
      <button class="icon-button" data-action="edit-item" data-id="${item.id}" aria-label="ویرایش مطلب">✎</button>
    </div>
    <div class="tags" aria-label="تگ‌های مطلب">${tagsOf(item.id).map(tagFilter).join("")}</div>
    <div class="badges">${badges.join("")}</div></article>`;
  }).join("");
  return ui`<div class="page-title"><div><h1>${escape(subject.name)}</h1>
    <p>${group ? escape(categoryPath(subject.id, group.id).join(" / ")) : t("پرسش‌ها، پاسخ‌ها و سابقهٔ تمرین هر مطلب")}</p></div>
    <div class="actions">${button(t("ویرایش درس"), "edit-subject", subject.id)}
    ${button(t("آزمون این بخش"), "subject-setup", subject.id, "primary")}</div></div>
    <div class="lesson-layout">
      <aside class="panel"><div class="section-title"><h2>دسته‌ها</h2></div>
        ${button(group ? t("＋ زیردسته") : t("＋ دسته"), "new-group")}
        <ul class="tree"><li><button data-action="group" class="${group || tag ? "" : "active"}">همهٔ مطالب</button></li>
        ${groupTree(subject.id)}</ul>
        ${tags.length ? ui`<section class="lesson-tags"><h3>تگ‌ها</h3>
          <div class="tags">${tags.map(tagFilter).join("")}</div></section>` : ""}
      </aside>
      <section><div class="section-title"><h2>${escape(tag?.name ?? group?.name ?? t("همهٔ مطالب"))}</h2>
      <div class="actions">${group ? button(t("حذف دسته"), "delete-group", group.id) : ""}
      ${button(t("ورود گروهی"), "bulk")}${button(t("＋ افزودن مطلب"), "new-item", null, "primary")}</div></div>
      ${rows ? ui`<div class="item-filters">
        <label class="field">جست‌وجو در مطالب<input id="item-search" type="search" dir="auto"
          placeholder="پرسش، پاسخ یا تگ" value="${escape(view.search)}"></label>
        <label class="field">نمایش<select id="item-filter">
          <option value="all">همه</option><option value="new" ${view.filter === "new" ? "selected" : ""}>تمرین‌نشده‌ها</option>
          <option value="wrong" ${view.filter === "wrong" ? "selected" : ""}>بیشترین غلط</option>
        </select></label></div>` : ""}
      <div class="items" id="subject-items">${rows || uiText('<p class="empty">در این بخش هنوز مطلبی ثبت نشده.</p>')}</div>
      <p class="empty" id="filter-empty" hidden>مطلبی مطابق جست‌وجو و فیلتر پیدا نشد.</p></section>
    </div>`;
}

function searchKey(value) {
  return value.normalize("NFKC").toLowerCase().replace(/[يى]/g, "ی").replace(/ك/g, "ک")
    .replace(/\u200c/g, " ").replace(/\s+/g, " ").trim();
}

function filterItems() {
  const search = document.querySelector("#item-search");
  if (!search) return;
  const container = document.querySelector("#subject-items");
  const filter = document.querySelector("#item-filter").value;
  const rows = [...container.children];
  view.search = search.value;
  view.filter = filter;
  const terms = searchKey(search.value).split(" ").filter(Boolean);
  let visible = 0;
  for (const row of rows) {
    row.hidden = !terms.every(term => searchKey(row.dataset.search).includes(term)) ||
      (filter === "new" && Number(row.dataset.total) > 0) || (filter === "wrong" && Number(row.dataset.wrong) === 0);
    visible += Number(!row.hidden);
  }
  if (filter === "wrong") rows.sort((a, b) => Number(b.dataset.wrong) - Number(a.dataset.wrong));
  else rows.sort((a, b) => Number(a.querySelector("[data-id].icon-button").dataset.id) -
    Number(b.querySelector("[data-id].icon-button").dataset.id));
  if (rows.some((row, index) => container.children[index] !== row)) container.append(...rows);
  document.querySelector("#filter-empty").hidden = visible > 0;
}

function groupChoices(subject, parent = null) {
  const groups = childGroups(subject, parent);
  if (!groups.length) return "";
  return `<div class="scope-groups">${groups.map(group => `<div>
    <label class="check"><input type="checkbox" name="groups" value="${group.id}"
    ${view.group === group.id ? "checked" : ""}> ${escape(group.name)}</label>
    ${groupChoices(subject, group.id)}
  </div>`).join("")}</div>`;
}

function setupPage() {
  return ui`<div class="page-title"><div><h1>ساخت آزمون یادگیری</h1>
    <p>محدودهٔ مطالب و مدل سؤال‌ها را برای این تمرین انتخاب کن.</p></div></div>
    <form class="settings panel" id="setup">
      <fieldset><legend>محدودهٔ مطالب</legend>
      ${state.subjects.map(subject => `<div class="scope">
        <label class="check subject-check"><input type="checkbox" name="subjects" value="${subject.id}"
        ${view.subject === subject.id ? "checked" : ""}> <i class="dot ${subject.color}"></i> ${escape(subject.name)}</label>
        ${groupChoices(subject.id)}
        <div class="scope-groups">${state.tags.filter(tag => tag.subject_id === subject.id).map(tag => `
          <label class="check tag"><input type="checkbox" name="tags" value="${tag.id}"
            ${view.tag === tag.id ? "checked" : ""}> ${escape(tag.name)}</label>`).join("")}</div>
      </div>`).join("") || uiText('<p class="muted">ابتدا از کتابخانه یک درس اضافه کن.</p>')}
      </fieldset>
      ${quizSettings()}
      <fieldset><legend>نوع سؤال</legend>
      ${Object.entries(libraryModes).map(([key, mode]) => `<label class="check">
        <input type="checkbox" name="modes" value="${key}" checked> ${badge(key, mode.name)}
      </label>`).join("")}
      </fieldset>
      <label class="field">حداکثر تعداد سؤال <input name="count" type="number" min="1" max="100" value="10" required></label>
      <p class="error" role="alert"></p>
      <div><button class="button primary">شروع آزمون ←</button></div>
    </form>`;
}

function quizSettings() {
  return ui`<fieldset><legend>شیوهٔ آزمون</legend>
        <label class="check"><input type="radio" name="style" value="practice" checked> تمرین با بازخورد فوری</label>
        <label class="check"><input type="radio" name="style" value="exam"> شبیه‌ساز با کارنامهٔ پایانی</label>
      </fieldset>
      <fieldset><legend>زمان آزمون</legend>
        <label class="check"><input type="radio" name="timing" value="untimed" checked> بدون زمان</label>
        <label class="check"><input type="radio" name="timing" value="timed"> زمان‌دار</label>
        <div id="duration" hidden>
          <label class="field">مدت آزمون به دقیقه
            <input name="minutes" type="number" min="1" max="600" value="10" required disabled>
          </label>
        </div>
      </fieldset>`;
}

function numericOptions(max, all) {
  return `<option value="">${all}</option>` + Array.from({ length: max }, (_, index) =>
    `<option value="${index + 1}">${digit(index + 1)}</option>`).join("");
}

function periodicPage() {
  return ui`<div class="page-title"><div><h1>جدول تناوبی</h1>
    <p>آزمون عناصر با عدد اتمی ۱ تا ۳۶</p></div>
    ${button(t("مشاهده و ویرایش اطلاعات عناصر"), "periodic-catalog")}</div>
    <form class="settings panel" id="periodic-setup">
      <fieldset><legend>محدودهٔ عناصر</legend>
        <div class="periodic-scope">
          <label class="field">عدد اتمی از <input name="first" type="number" min="1" max="36" value="1" required></label>
          <label class="field">تا <input name="last" type="number" min="1" max="36" value="36" required></label>
          <label class="field">گروه<select name="group">${numericOptions(18, t("همهٔ گروه‌ها"))}</select></label>
          <label class="field">تناوب<select name="period">${numericOptions(4, t("همهٔ تناوب‌ها"))}</select></label>
        </div>
      </fieldset>
      <fieldset><legend>موضوع سؤال‌ها</legend>
        <div class="periodic-recipes">${Object.entries(periodicRecipes).map(([key, label]) => `
          <label class="check"><input type="checkbox" name="recipes" value="${key}" checked> ${label}</label>`).join("")}</div>
      </fieldset>
      <fieldset><legend>شیوهٔ پاسخ به سؤال‌های غیرنقشه‌ای</legend>
        ${Object.entries(libraryModes).map(([key, mode]) => `<label class="check">
          <input type="checkbox" name="modes" value="${key}" ${key === "flash" ? "" : "checked"}>
          ${badge(key, mode.name)}</label>`).join("")}
      </fieldset>
      ${quizSettings()}
      <label class="field">حداکثر تعداد سؤال <input name="count" type="number" min="1" max="100" value="18" required></label>
      <p class="error" role="alert"></p>
      <div><button class="button primary">شروع آزمون ←</button></div>
    </form>`;
}

function periodicCatalogPage() {
  return ui`<div class="page-title">
    <div><h1>اطلاعات عناصر</h1><p>پرسش‌ها و جواب‌های آزمون‌های بعدی از روی این فهرست ساخته می‌شوند.</p></div>
    ${button(t("بازگشت به آزمون‌ساز"), "periodic", null, "primary")}
  </div>
  <section class="panel periodic-catalog">
    <div class="table-wrap">
      <table class="breakdown">
        <caption class="muted">۳۶ عنصر اول به‌ترتیب عدد اتمی</caption>
        <thead><tr>
          <th scope="col">عدد اتمی</th><th scope="col">نماد</th><th scope="col">نام فارسی</th>
          <th scope="col">گروه</th><th scope="col">تناوب</th><th scope="col">نام‌های قابل‌قبول دیگر</th>
          <th scope="col">ویرایش</th>
        </tr></thead>
        <tbody>${periodicCatalog.map(element => ui`<tr>
          <th scope="row">${digit(element.number)}</th>
          <td><bdi class="element-symbol">${escape(element.symbol)}</bdi></td>
          <td><bdi>${escape(element.name)}</bdi>${element.customized ? uiText('<small>ویرایش‌شده</small>') : ""}</td>
          <td>${digit(element.group)}</td><td>${digit(element.period)}</td>
          <td>${element.aliases.length ? element.aliases.map(alias => `<bdi>${escape(alias)}</bdi>`).join("، ") : "—"}</td>
          <td><button type="button" class="button secondary" data-action="edit-element" data-id="${element.number}"
            aria-label="ویرایش ${escape(element.name)}">ویرایش</button></td>
        </tr>`).join("")}</tbody>
      </table>
    </div>
  </section>`;
}

async function saveElement(data) {
  await api("periodic/elements", data);
  periodicCatalog = await api("periodic/elements");
  if (view.page === "periodic-catalog") {
    render();
    dialog.addEventListener("close", () => {
      document.querySelector(`[data-action="edit-element"][data-id="${data.number}"]`)?.focus({ preventScroll: true });
    }, { once: true });
  }
}

function elementDialog(element) {
  openDialog(t("ویرایش اطلاعات عنصر"), ui`
    <p class="form-path muted">عدد اتمی ${digit(element.number)}</p>
    <label class="field">نام فارسی<input name="name" dir="auto" maxlength="80"
      value="${escape(element.name)}" required></label>
    <label class="field">نماد<input name="symbol" dir="ltr" maxlength="2" pattern="[A-Z][a-z]?"
      value="${escape(element.symbol)}" required></label>
    <div class="periodic-scope form-path">
      <label class="field">گروه<input name="group" type="number" min="1" max="18" value="${element.group}" required></label>
      <label class="field">تناوب<input name="period" type="number" min="1" max="4" value="${element.period}" required></label>
    </div>
    <label class="field">نام‌های قابل‌قبول دیگر
      <textarea name="aliases" dir="auto" maxlength="1619" rows="3">${escape(element.aliases.join("\n"))}</textarea>
      <small class="muted">هر نام جایگزین را در یک خط بنویس.</small>
    </label>
    ${element.customized ? button(t("بازگرداندن اطلاعات پیش‌فرض"), "reset-element", element.number) : ""}`,
  data => saveElement({ number: element.number, name: data.get("name"), symbol: data.get("symbol"),
    group: Number(data.get("group")), period: Number(data.get("period")),
    aliases: data.get("aliases").split("\n").map(value => value.trim()).filter(Boolean) }));
}

function periodicBoard(cells, response, result, locked) {
  const headers = Array.from({ length: 18 }, (_, index) =>
    `<span class="board-axis" style="grid-area:1 / ${index + 2}">${digit(index + 1)}</span>`).join("");
  const periods = Array.from({ length: 4 }, (_, index) =>
    `<span class="board-axis" style="grid-area:${index + 2} / 1">${digit(index + 1)}</span>`).join("");
  return ui`<div class="board-scroll" tabindex="0" aria-label="جدول چهار تناوب اول">
    <div class="periodic-board" role="group" aria-label="ستون‌ها گروه و ردیف‌ها تناوب هستند">
      <span class="board-axis board-corner">گروه ↗<br>تناوب ↓</span>${headers}${periods}
      ${cells.map(([period, group]) => {
        const label = `تناوب ${faNumber.format(period)}، گروه ${faNumber.format(group)}`;
        const cellLabel = periodicValue(label);
        const success = result?.answer === label;
        const wrong = result && !result.correct && response === label;
        return `<label class="board-cell ${success ? "board-correct" : wrong ? "board-wrong" : ""}"
          style="grid-area:${period + 1} / ${group + 1}" title="${cellLabel}">
          <input type="radio" name="answer" value="${label}" aria-label="${cellLabel}"
            ${response === label ? "checked" : ""} ${locked ? "disabled" : ""}>
          <span aria-hidden="true">${success ? "✓" : wrong ? "×" : "•"}</span></label>`;
      }).join("")}
    </div></div>`;
}

function latinDigits(value) {
  return value.replace(/[۰-۹]/gu, digit => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit));
}

function periodicValue(value) {
  if (preferences.language !== "en") return value;
  const coordinates = value.match(/^تناوب ([۰-۹]+)، گروه ([۰-۹]+)$/u);
  if (coordinates) return `Period ${latinDigits(coordinates[1])}, group ${latinDigits(coordinates[2])}`;
  const period = value.match(/^تناوب ([۰-۹]+)$/u);
  if (period) return `Period ${latinDigits(period[1])}`;
  return /^[۰-۹]+$/u.test(value) ? latinDigits(value) : value;
}

function periodicPrompt(value) {
  if (preferences.language !== "en") return value;
  const patterns = [
    [/^نام فارسی عنصر با عدد اتمی (.+) چیست؟$/u, number => `What is the Persian name of the element with atomic number ${latinDigits(number)}?`],
    [/^نماد عنصر با عدد اتمی (.+) چیست؟$/u, number => `What is the symbol of the element with atomic number ${latinDigits(number)}?`],
    [/^نام فارسی عنصر با نماد (.+) چیست؟$/u, symbol => `What is the Persian name of ${symbol}?`],
    [/^نماد عنصر «(.+)» چیست؟$/u, name => `What is the symbol of “${name}”?`],
    [/^عدد اتمی «(.+)» چند است؟$/u, name => `What is the atomic number of “${name}”?`],
    [/^عدد اتمی عنصری با نماد (.+) چند است؟$/u, symbol => `What is the atomic number of ${symbol}?`],
    [/^«(.+)» در کدام (گروه|تناوب) قرار دارد؟$/u, (name, field) => `Which ${t(field).toLowerCase()} contains “${name}”?`],
    [/^عنصر با نماد (.+) در کدام (گروه|تناوب) قرار دارد؟$/u, (symbol, field) => `Which ${t(field).toLowerCase()} contains ${symbol}?`],
    [/^عنصر با عدد اتمی (.+) در کدام (گروه|تناوب) قرار دارد؟$/u, (number, field) => `Which ${t(field).toLowerCase()} contains atomic number ${latinDigits(number)}?`],
    [/^نام فارسی عنصر در (.+) چیست؟$/u, position => `What is the Persian name of the element at ${periodicValue(position).toLowerCase()}?`],
    [/^نماد عنصر در (.+) چیست؟$/u, position => `What is the symbol of the element at ${periodicValue(position).toLowerCase()}?`],
    [/^عدد اتمی عنصر در (.+) چند است؟$/u, position => `What is the atomic number of the element at ${periodicValue(position).toLowerCase()}?`],
    [/^جای «(.+)» را روی جدول انتخاب کن\.$/u, name => `Locate “${name}” on the periodic table.`],
    [/^جای عنصر با نماد (.+) را روی جدول انتخاب کن\.$/u, symbol => `Locate ${symbol} on the periodic table.`],
    [/^جای عنصر با عدد اتمی (.+) را روی جدول انتخاب کن\.$/u, number => `Locate atomic number ${latinDigits(number)} on the periodic table.`],
  ];
  for (const [pattern, render] of patterns) {
    const match = value.match(pattern);
    if (match) return render(...match.slice(1));
  }
  return value;
}

function quizPage() {
  const { position, questions, answers, feedback, deadline, expired, style } = quiz;
  const exam = style === "exam";
  const question = questions[position];
  const last = position === questions.length - 1;
  const result = feedback[position];
  const locked = result || expired;
  const response = answers[position] ?? "";
  const show = value => quiz.topic === "periodic" ? periodicValue(value) : value;
  let answerField = ui`<label class="field">پاسخ تو
    <textarea name="answer" dir="auto" rows="2" maxlength="600" ${locked ? "readonly" : ""}
      placeholder="پاسخ را اینجا بنویس…">${escape(response)}</textarea></label>`;
  if (question.mode === "choice") {
    answerField = `<div class="choice-grid">${question.options.map(option => `
      <label class="option"><input type="radio" name="answer" value="${escape(option)}"
      ${response === option ? "checked" : ""} ${locked ? "disabled" : ""}> <bdi>${escape(show(option))}</bdi></label>`).join("")}</div>`;
  }
  if (question.mode === "placement") answerField = periodicBoard(question.options, response, result, locked);
  const submitLabel = expired || ((result || exam) && last) ? t("ثبت و دیدن نتیجه")
    : result || exam ? t("سؤال بعدی ←") : question.mode === "flash" ? t("ثبت پاسخ و برگرداندن کارت") : t("بررسی پاسخ");
  return ui`<div class="question-box ${question.mode === "placement" ? "wide-question" : ""}">
    <div class="page-title"><div><h1>${quiz.topic === "periodic" ? t("جدول تناوبی") : exam ? t("شبیه‌ساز آزمون") : t("تمرین")}</h1>
      <p>سؤال ${digit(position + 1)} از ${digit(questions.length)}</p></div>
      <div class="actions">
        ${deadline == null ? "" : ui`<span class="quiz-clock" id="quiz-clock" role="timer"
          aria-label="زمان باقی‌مانده">${clockText()}</span>`}
        ${exam && !last && !expired ? button(t("پایان آزمون"), "end-exam") : ""}
        ${button(t("ذخیره و خروج"), "home")}</div></div>
    <progress class="progress" value="${position + 1}" max="${questions.length}" aria-label="پیشرفت آزمون"></progress>
    <form class="panel" id="question">
      ${badge(question.mode)}
      <div class="question ${modes[question.mode].color}">${question.image_id ? picture(question.image_id)
        : `<bdi>${escape(quiz.topic === "periodic" ? periodicPrompt(question.prompt) : question.prompt)}</bdi>`}</div>
      ${answerField}
      ${result ? `<div class="feedback ${result.correct ? "correct" : result.submitted.trim() ? "incorrect" : "unanswered"}" role="status">
        <strong>${result.correct ? t("پاسخ درست") : result.submitted.trim() ? t("پاسخ غلط") : t("بی‌پاسخ")}</strong>
        <p>${question.mode === "flash" ? t("پشت کارت") : t("پاسخ ثبت‌شده")} · <bdi>${escape(show(result.answer))}</bdi></p>
        ${variantLabel(result)}
        ${elementFacts(result)}
      </div>` : ""}
      <p class="error" role="alert"></p>
      <div class="question-actions">
        <div class="actions">
          ${position && !expired ? button(t("→ سؤال قبلی"), "previous") : ""}
          ${!locked ? button(t("رد کردن سؤال"), "skip") : ""}
        </div>
        <button class="button primary">${submitLabel}</button>
      </div>
    </form></div>`;
}

function variantLabel(entry) {
  if (entry.element && !entry.variants?.includes(entry.element.name) && entry.answer !== entry.element.name) return "";
  return entry.variants?.length ?
    ui`<p class="muted">پاسخ‌های جایگزین · ${entry.variants.map(value => `<bdi>${escape(value)}</bdi>`).join("، ")}</p>` : "";
}

function elementFacts(entry) {
  const element = entry.element;
  return element ? ui`<p class="element-facts"><strong>${escape(element.name)}</strong> · <bdi>${escape(element.symbol)}</bdi>
    · عدد اتمی ${digit(element.number)} · گروه ${digit(element.group)} · تناوب ${digit(element.period)}</p>` : "";
}

function percentage(correct, total) {
  return digit(Math.round(correct * 10000 / total) / 100) + (preferences.language === "en" ? "%" : "٪");
}

function categoryTable(report) {
  const groups = new Map();
  for (const entry of report) {
    const key = `${entry.subject_id}/${entry.group_id}`;
    if (!groups.has(key)) groups.set(key, {
      subject: entry.subject_id === "periodic" ? t("جدول تناوبی") : entry.subject,
      category: entry.subject_id === "periodic" ? periodicValue(entry.category) : entry.category ?? t("بدون دسته"),
      count: 0, correct: 0,
    });
    const group = groups.get(key);
    group.count += 1;
    group.correct += Number(entry.correct);
  }
  const rows = [...groups.values()].sort((a, b) =>
    (a.subject ?? "").localeCompare(b.subject ?? "", "fa") || a.category.localeCompare(b.category, "fa"));
  return ui`<section class="panel report-section" aria-labelledby="breakdown-title">
    <h2 id="breakdown-title">تحلیل زیرگروه‌ها</h2>
    <div class="table-wrap"><table class="breakdown">
      <thead><tr><th scope="col">درس و زیرگروه</th><th scope="col">تعداد سؤال</th>
      <th scope="col">پاسخ درست</th><th scope="col">درصد درست</th></tr></thead>
      <tbody>${rows.map(group => `<tr>
        <th scope="row"><bdi>${escape(group.category)}</bdi><small><bdi>${escape(group.subject)}</bdi></small></th>
        <td>${digit(group.count)}</td><td>${digit(group.correct)}</td>
        <td class="accuracy">${percentage(group.correct, group.count)}</td></tr>`).join("")}</tbody>
    </table></div></section>`;
}

function reportPage() {
  const report = view.report;
  const correct = report.filter(entry => entry.correct).length;
  const unanswered = report.filter(entry => !entry.submitted.trim()).length;
  const wrong = report.length - correct - unanswered;
  const breakdown = [[t("درست"), correct, "correct"], [t("غلط"), wrong, "incorrect"],
    [t("بی‌پاسخ"), unanswered, "unanswered"]];
  return ui`<div class="question-box">
    <div class="page-title"><div><h1>نتیجهٔ تمرین</h1>
      ${view.expired ? uiText('<p>زمان آزمون به پایان رسید و نتیجه ثبت شد.</p>') : ""}</div>
      <div class="actions">${wrong + unanswered ? button(t("تمرین دوبارهٔ غلط‌ها و بی‌پاسخ‌ها"), "retry", null, "primary") : ""}
      ${button(t("بازگشت به کتابخانه"), "home")}</div></div>
    <section class="panel report-section score-panel" aria-label="نمره و نمودار پاسخ‌ها">
      <div class="score"><h2>نمره</h2>
      <strong>${digit(Math.round(correct * 2000 / report.length) / 100)} <small>از ۲۰</small></strong>
      <span>${percentage(correct, report.length)} پاسخ درست</span></div>
      <div class="chart"><h2>توزیع پاسخ‌ها</h2>
        <div class="chart-bar" aria-hidden="true">${breakdown.map(([, count, color]) =>
          `<span class="${color}" style="flex: ${count}"></span>`).join("")}</div>
        <ul class="chart-legend">${breakdown.map(([label, count, color]) =>
          `<li><i class="${color}" aria-hidden="true"></i>${label} <strong>${digit(count)}</strong></li>`).join("")}</ul>
      </div></section>
    ${categoryTable(report)}
    <section class="review" aria-labelledby="review-title"><h2 id="review-title">مرور سؤال‌ها</h2>
    ${report.map((entry, index) => {
      const periodic = entry.subject_id === "periodic";
      const show = value => periodic ? periodicValue(value) : value;
      return ui`
      <article class="item">
        <div class="item-head"><strong>${digit(index + 1)}. ${entry.image_id ? t("پرسش تصویری") :
          `<bdi>${escape(periodic ? periodicPrompt(entry.prompt) : entry.prompt)}</bdi>`}</strong>
        <span class="${entry.correct ? "right" : entry.submitted.trim() ? "wrong" : "muted"}">
        ${entry.correct ? t("درست") : entry.submitted.trim() ? t("غلط") : t("بی‌پاسخ")}</span></div>
        ${entry.image_id ? picture(entry.image_id) : ""}
        <div class="badges">${badge(entry.mode)}</div>
        <p>پاسخ تو · <bdi>${escape(show(entry.submitted)) || t("بی‌پاسخ")}</bdi></p>
        <p class="right">پاسخ ثبت‌شده · <bdi>${escape(show(entry.answer))}</bdi></p>
        ${variantLabel(entry)}
        ${elementFacts(entry)}
      </article>`;
    }).join("")}</section></div>`;
}

function dateLabel(seconds) {
  if (seconds == null) return t("تاریخ ثبت نشده");
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" })
    .format(new Date(seconds * 1000));
}

function historyPage() {
  const groups = new Map();
  for (const [index, session] of quizHistory.entries()) {
    for (const entry of session.entries) {
      if (entry.subject_id == null) continue;
      const key = `${entry.subject_id}/${entry.group_id}`;
      if (!groups.has(key)) groups.set(key, {
        name: (entry.subject_id === "periodic" ? [t("جدول تناوبی"), periodicValue(entry.category)] :
          [entry.subject, entry.category ?? t("بدون دسته")]).filter(Boolean).join(" / "), points: new Map(),
      });
      const points = groups.get(key).points;
      if (!points.has(index)) points.set(index, { count: 0, correct: 0, date: session.finished_at });
      const point = points.get(index);
      point.count += 1;
      point.correct += Number(entry.correct);
    }
  }
  const selection = groups.get(view.trend) ?? groups.values().next().value;
  return ui`<div class="page-title"><h1>تاریخچهٔ آزمون‌ها</h1></div>
  ${quizHistory.length ? ui`
    ${selection ? ui`<section class="panel report-section">
      <div class="section-title"><h2>پیشرفت زیرگروه</h2>
        <label class="field">انتخاب بخش<select id="trend-group">${[...groups].map(([key, group]) =>
          `<option value="${escape(key)}" ${group === selection ? "selected" : ""}>${escape(group.name)}</option>`).join("")}</select></label>
      </div>
      <p class="muted">تا ۱۲ نتیجهٔ اخیر این بخش، از قدیمی به جدید</p>
      <ol class="trend-list">${[...selection.points.values()].slice(0, 12).reverse().map(point => ui`
        <li><span>${dateLabel(point.date)}</span>
          <meter min="0" max="${point.count}" value="${point.correct}" aria-label="پاسخ درست"></meter>
          <strong>${percentage(point.correct, point.count)} · ${digit(point.correct)} از ${digit(point.count)}</strong></li>`).join("")}</ol>
    </section>` : ""}
    <section class="panel"><h2>کارنامه‌های قبلی</h2><div class="table-wrap">
      <table class="breakdown"><thead><tr><th scope="col">زمان ثبت</th><th scope="col">شیوه</th>
      <th scope="col">درست از کل</th><th scope="col">درصد</th><th scope="col">کارنامه</th></tr></thead>
      <tbody>${quizHistory.map(session => {
        const total = session.entries.length;
        const correct = session.entries.filter(entry => entry.correct).length;
        return ui`<tr><th scope="row">${dateLabel(session.finished_at)}</th>
          <td>${session.entries[0]?.subject_id === "periodic" ? t("جدول تناوبی · ") : ""}
          ${session.style === "exam" ? t("شبیه‌ساز") : t("تمرین")}</td><td>${digit(correct)} از ${digit(total)}</td>
          <td class="accuracy">${percentage(correct, total)}</td>
          <td><button class="button secondary" data-action="resume" data-session="${escape(session.id)}">دیدن کارنامه</button></td></tr>`;
      }).join("")}</tbody></table></div></section>` : uiText('<p class="empty">هنوز آزمونی ثبت نشده.</p>')}`;
}

const bulkExample = preferences.language === "en"
  ? "prompt\tanswer\ttags\tvariants\nCO₂\tCarbon dioxide\tGases|Formulas\t\nH₂O\tWater\tFormulas\t"
  : "پرسش\tپاسخ\tتگ‌ها\tپاسخ‌های جایگزین\nCO₂\tکربن دی‌اکسید\tگازها|فرمول‌ها\tدی‌اکسید کربن\nH₂O\tآب\tفرمول‌ها\t";

function bulkPage() {
  const path = categoryPath(view.id, view.group).join(" / ");
  return ui`<div class="page-title"><div><h1>ورود گروهی مطالب</h1><p>${escape(path)}</p></div>
    ${button(t("بازگشت به درس"), "back-to-subject")}</div>
    <section class="panel report-section">
      <div class="section-title"><h2>نمونهٔ قالب اکسل یا متن</h2>${button(t("گذاشتن نمونه در کادر متن"), "bulk-example")}</div>
      <p>ردیف اول نام ستون‌هاست. «پرسش» و «پاسخ» الزامی‌اند. هر مطلب در یک ردیف باشد. تگ‌ها و پاسخ‌های جایگزین را با <bdi>|</bdi> از هم جدا کن.</p>
      <div class="table-wrap"><table class="breakdown"><thead><tr><th>پرسش</th><th>پاسخ</th><th>تگ‌ها</th><th>پاسخ‌های جایگزین</th></tr></thead>
        <tbody><tr><td><bdi>CO₂</bdi></td><td>کربن دی‌اکسید</td><td>گازها | فرمول‌ها</td><td>دی‌اکسید کربن</td></tr>
        <tr><td><bdi>H₂O</bdi></td><td>آب</td><td>فرمول‌ها</td><td></td></tr></tbody></table></div>
    </section>
    <form class="panel" id="bulk-form">
      <label class="field">فایل اکسل یا متن <input type="file" name="file" accept=".xlsx,.csv,.tsv,.txt">
        <small class="muted">اولین برگهٔ XLSX یا فایل CSV، TSV و TXT · حداکثر ۱۰۰۰ ردیف و ۴ مگابایت</small></label>
      <label class="field">یا متن جدول را اینجا بچسبان
        <textarea name="text" rows="5" dir="auto" placeholder="ردیف عنوان‌ها و مطالب"></textarea></label>
      <p class="error" role="alert"></p>
      <button class="button primary">پیش‌نمایش مطالب</button>
    </form>
    <section id="bulk-preview" class="report-section"></section>`;
}

function openDialog(title, fields, submit, label = t("ذخیره")) {
  document.querySelector("#dialog-title").textContent = title;
  document.querySelector("#fields").innerHTML = fields;
  document.querySelector("#dialog-error").textContent = "";
  const save = document.querySelector("#dialog-save");
  save.textContent = label;
  save.classList.remove("danger");
  saveDialog = submit;
  dialog.showModal();
}

function nameField(label, value = "") {
  return `<label class="field">${label}<input name="name" dir="auto" required maxlength="100" value="${escape(value)}"></label>`;
}

function subjectDialog(entry) {
  const palette = Object.entries(colors).map(([key, name]) => `<label class="check ${key}">
    <input type="radio" name="color" value="${key}" ${key === (entry?.color ?? "green") ? "checked" : ""}> ${name}
  </label>`).join("");
  openDialog(entry ? t("ویرایش درس") : t("افزودن درس"), nameField(t("نام درس"), entry?.name) +
    ui`<fieldset><legend>رنگ درس</legend><div class="palette">${palette}</div></fieldset>` +
    (entry ? `<div class="badges">${button(t("حذف درس"), "delete-subject", entry.id)}</div>` : ""),
  async data => {
    const result = await api("subjects/save", { id: entry?.id, name: data.get("name"), color: data.get("color") });
    await load();
    navigate({ page: "subject", id: result.id, group: entry ? view.group : null });
  });
}

function groupDialog(parent) {
  const { id } = view;
  const group = state.groups.find(entry => entry.id === parent);
  const path = escape(categoryPath(id, parent).join(" / "));
  openDialog(group ? t("افزودن زیردسته") : t("افزودن دسته"),
    `<p class="form-path muted">${path}</p>` + nameField(t("نام دسته")), async data => {
    const result = await api("groups/save", { subject_id: id, parent_id: parent ?? null, name: data.get("name") });
    await load();
    navigate({ page: "subject", id, group: result.id });
  });
}

function groupOptions(subject, current, parent = null, level = 0) {
  return childGroups(subject, parent).map(group => `<option value="${group.id}" ${group.id === current ? "selected" : ""}>
    ${"↳ ".repeat(level)}${escape(group.name)}</option>${groupOptions(subject, current, group.id, level + 1)}`).join("");
}

function updateItemFields() {
  const format = dialogForm.elements.format.value;
  const image = format === "image";
  document.querySelector("#text-question").hidden = image;
  document.querySelector("#image-question").hidden = !image;
  dialogForm.elements.prompt.disabled = image;
  dialogForm.elements.picture.disabled = !image;
  const group = Number(dialogForm.elements.group.value) || null;
  document.querySelector("#tag-path").innerHTML = categoryPath(view.id, group).map(name =>
    `<span class="tag"><bdi>${escape(name)}</bdi></span>`).join("");
}

function readPicture(file) {
  if (file.size > 3 * 1024 * 1024) throw new Error(t("حجم عکس باید حداکثر ۳ مگابایت باشد."));
  return readFile(file);
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",", 2)[1]);
    reader.onerror = () => reject(new Error(t("خواندن فایل ممکن نشد.")));
    reader.readAsDataURL(file);
  });
}

function itemDialog(item) {
  const { id, group } = view;
  const current = item ? item.group_id : group;
  const defaultTag = state.tags.find(tag => tag.id === view.tag)?.name;
  const names = item ? tagsOf(item.id, true).map(tag => tag.name)
    : defaultTag && !categoryPath(id, current).includes(defaultTag) ? [defaultTag] : [];
  openDialog(item ? t("ویرایش مطلب") : t("افزودن مطلب"),
    ui`<fieldset class="item-format"><legend>نوع مطلب</legend>
      <label class="check"><input type="radio" name="format" value="text" ${item?.image_id ? "" : "checked"}> متن</label>
      <label class="check"><input type="radio" name="format" value="image" ${item?.image_id ? "checked" : ""}> عکس و پاسخ متنی</label>
    </fieldset>
    <label class="field" id="text-question">پرسش یا روی کارت
      <textarea name="prompt" dir="auto" maxlength="600" rows="2" required>${escape(item?.prompt)}</textarea></label>
    <div id="image-question">
      ${item?.image_id ? picture(item.image_id) : ""}
      <label class="field">${item?.image_id ? t("جایگزین کردن عکس") : t("عکس پرسش")}
        <input name="picture" type="file" accept="image/png,image/jpeg,image/webp,image/gif">
        <small class="muted">حداکثر ۳ مگابایت · تشریحی و چهارگزینه‌ای</small></label>
    </div>
    <label class="field">پاسخ یا پشت کارت
      <textarea name="answer" dir="auto" maxlength="600" rows="2" required>${escape(item?.answer)}</textarea></label>
    <label class="field">پاسخ‌های جایگزین
      <textarea name="variants" dir="auto" maxlength="12019" rows="2">${escape(item ? alternatives(item.id).join("\n") : "")}</textarea>
      <small class="muted">هر جواب قابل‌قبول را در یک خط بنویس.</small></label>
    <label class="field">دسته<select name="group"><option value="">بدون دسته</option>
      ${groupOptions(id, current)}</select></label>
    <div class="field"><strong>تگ‌های خودکار</strong><div id="tag-path" class="tags"></div></div>
    <label class="field">تگ‌های دلخواه
      <textarea name="tags" dir="auto" maxlength="2019" rows="2" aria-describedby="tag-help"
        placeholder="ساختار مولکول‌ها">${escape(names.join("\n"))}</textarea>
      <small id="tag-help" class="muted">هر تگ دلخواه را در یک خط بنویس.</small></label>
    ${item ? `<div class="badges">${button(t("حذف مطلب"), "delete-item", item.id)}</div>` : ""}`,
    async data => {
      const target = Number(data.get("group")) || null;
      const file = data.get("picture");
      const format = data.get("format");
      await api("items/save", { id: item?.id, subject_id: id, group_id: target,
        format, image: file?.size ? await readPicture(file) : undefined,
        prompt: data.get("prompt"), answer: data.get("answer"),
        variants: data.get("variants").split("\n").map(value => value.trim()).filter(Boolean),
        tags: data.get("tags").split("\n").map(name => name.trim()).filter(Boolean) });
      await load();
      const activeTag = state.tags.some(tag => tag.id === view.tag) ? view.tag : null;
      navigate({ page: "subject", id, group: view.group == null ? null : target, tag: activeTag });
    });
  updateItemFields();
}

async function downloadBackup() {
  const response = await fetch("/api/profiles/backup", { headers: { "X-Profile": profile.id } });
  if (!response.ok) throw new Error(translateError((await response.json()).error));
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = `یادآرا-${profile.name.replace(/[<>:"/\\|?*]/g, "-")}.sqlite3`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function restoreDialog() {
  openDialog(t("بازیابی پشتیبان"),
    uiText('<p class="form-path muted">فایل پشتیبان را در یک پروفایل تازه بازیابی کن.</p>') +
    uiText('<label class="field">نام پروفایل بازیابی‌شده<input name="name" maxlength="80" required></label>') +
    uiText('<label class="field">فایل پشتیبان یادآرا<input name="file" type="file" accept=".sqlite3" required></label>'),
    async data => {
      const file = data.get("file");
      if (file.size > 128 * 1024 * 1024) throw new Error(t("فایل پشتیبان باید حداکثر ۱۲۸ مگابایت باشد."));
      const response = await fetch("/api/profiles/restore", { method: "POST", body: file,
        headers: { "Content-Type": "application/octet-stream", "X-Profile-Name": encodeURIComponent(data.get("name")) } });
      const restored = await response.json();
      if (!response.ok) throw new Error(translateError(restored.error));
      openProfile(restored.id);
    }, t("بازیابی و ورود"));
}

function renderBulkPreview(result) {
  document.querySelector("#bulk-preview").innerHTML = ui`<div class="panel">
    <div class="section-title"><h2>پیش‌نمایش ورود</h2>
      ${result.valid ? button(ui`ذخیرهٔ ${digit(result.valid)} مطلب`, "bulk-save", null, "primary") : ""}</div>
    <p>${digit(result.valid)} آمادهٔ ورود · ${digit(result.rows.length - result.valid)} ردیف نامعتبر یا تکراری</p>
    <div class="table-wrap"><table class="breakdown"><thead><tr><th>ردیف</th><th>پرسش</th><th>پاسخ</th><th>وضعیت</th></tr></thead>
    <tbody>${result.rows.map(row => `<tr><th scope="row">${digit(row.line)}</th><td><bdi>${escape(row.prompt)}</bdi></td>
      <td><bdi>${escape(row.answer)}</bdi></td><td class="${row.error ? "wrong" : "right"}">${escape(row.error ? translateError(row.error) : t("آماده"))}</td></tr>`).join("")}</tbody>
    </table></div></div>`;
}

async function previewBulk(data, form) {
  const revision = bulkRevision;
  const file = data.get("file");
  const target = { subject_id: view.id, group_id: view.group ?? null };
  if (file.size > 4 * 1024 * 1024) throw new Error(t("حجم فایل باید حداکثر ۴ مگابایت باشد."));
  const payload = file.size ? { ...target, file: await readFile(file), filename: file.name }
    : { ...target, text: data.get("text") };
  const preview = await api("bulk/preview", payload);
  if (!form.isConnected || revision !== bulkRevision) return;
  bulkPreview = payload;
  renderBulkPreview(preview);
}

async function commitBulk(trigger) {
  if (!bulkPreview || trigger.disabled) return;
  trigger.disabled = true;
  try {
    const result = await api("bulk/save", bulkPreview);
    bulkPreview = null;
    await load();
    navigate({ page: "subject", id: view.id, group: view.group });
    toast(ui`${digit(result.valid)} مطلب اضافه شد.`);
  } finally {
    trigger.disabled = false;
  }
}

async function remove(kind, id, message) {
  if (!confirm(message)) return;
  await api(kind + "/delete", { id });
  dialog.close();
  await load();
  if (kind === "subjects") navigate({ page: "home" });
  else if (kind === "groups") navigate({ page: "subject", id: view.id, group: null });
  else render();
  toast(t("حذف شد."));
}

document.addEventListener("click", async event => {
  const trigger = event.target.closest("[data-action]");
  if (!trigger) return;
  event.preventDefault();
  const id = Number(trigger.dataset.id) || null;
  const actions = {
    "open-profile": () => openProfile(trigger.dataset.profile),
    "delete-profile": () => deleteProfileDialog(profiles.find(entry => entry.id === trigger.dataset.profile)),
    "new-profile": () => profileDialog(),
    "rename-profile": () => profileDialog(profile),
    backup: downloadBackup,
    restore: restoreDialog,
    logout,
    home: () => navigate({ page: "home" }),
    periodic: () => navigate({ page: "periodic" }),
    "periodic-catalog": async () => {
      periodicCatalog = await api("periodic/elements");
      navigate({ page: "periodic-catalog" });
    },
    "edit-element": () => elementDialog(periodicCatalog.find(element => element.number === id)),
    "reset-element": async () => {
      trigger.disabled = true;
      try {
        await saveElement({ number: id, reset: true });
        dialog.close();
        toast(t("اطلاعات پیش‌فرض برگشت."));
      } catch (error) {
        document.querySelector("#dialog-error").textContent = error.message;
      } finally {
        trigger.disabled = false;
      }
    },
    history: async () => {
      quizHistory = await api("history");
      navigate({ page: "history" });
    },
    resume: () => resumeQuiz(trigger.dataset.session),
    retry: async () => beginQuiz(await api("retry", { id: view.sessionId })),
    setup: () => navigate({ page: "setup" }),
    subject: () => navigate({ page: "subject", id }),
    group: () => navigate({ ...view, group: id, tag: null }),
    tag: () => navigate({ ...view, group: null, tag: view.tag === id ? null : id }),
    "subject-setup": () => navigate({
      page: "setup", subject: view.group || view.tag ? null : id, group: view.group, tag: view.tag,
    }),
    "new-subject": () => subjectDialog(),
    "edit-subject": () => subjectDialog(state.subjects.find(entry => entry.id === id)),
    "new-group": () => groupDialog(id ?? view.group),
    "new-item": () => itemDialog(),
    bulk: () => {
      bulkPreview = null;
      navigate({ page: "bulk", id: view.id, group: view.group });
    },
    "bulk-example": () => {
      const form = document.querySelector("#bulk-form");
      form.elements.file.value = "";
      form.elements.text.value = bulkExample;
      resetBulkPreview();
    },
    "bulk-save": () => commitBulk(trigger),
    "back-to-subject": () => navigate({ page: "subject", id: view.id, group: view.group }),
    "edit-item": () => itemDialog(state.items.find(entry => entry.id === id)),
    "delete-subject": () => remove("subjects", id, t("این درس، دسته‌ها، مطالب و آمارشان حذف شوند؟")),
    "delete-group": () => remove("groups", id, t("این دسته، زیردسته‌ها، مطالب و آمارشان حذف شوند؟")),
    "delete-item": () => remove("items", id, t("این مطلب و آمارش حذف شوند؟")),
    close: () => dialog.close(),
    skip: () => {
      if (quiz.style !== "exam") return checkAnswer("");
      const form = document.querySelector("#question");
      for (const control of form.querySelectorAll('[name="answer"]')) {
        if (control.type === "radio") control.checked = false;
        else control.value = "";
      }
      form.requestSubmit(form.querySelector("button.primary"));
    },
    "end-exam": () => concludeExam(),
    previous: () => {
      if (quiz.checking || quiz.finishing || quiz.expired) return;
      if (!quiz.feedback[quiz.position]) {
        queueDraft(new FormData(document.querySelector("#question")).get("answer") ?? "");
      }
      quiz.position -= 1;
      rememberQuiz();
      render();
      main.focus();
    },
  };
  try {
    await actions[trigger.dataset.action]();
  } catch (error) {
    toast(error.message);
  }
});

function clockText() {
  const remaining = Math.max(0, Math.ceil((quiz.deadline * 1000 - Date.now()) / 1000));
  const seconds = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 });
  return `${seconds.format(Math.floor(remaining / 60))}:${seconds.format(remaining % 60)}`;
}

function activeQuizKey() {
  return "memorize-active-" + profile.id;
}

function draftKey(id) {
  return activeQuizKey() + "-" + id;
}

function rememberQuiz(active = true) {
  if (!quiz) return;
  try {
    localStorage.setItem(draftKey(quiz.id), JSON.stringify({ position: quiz.position, answers: quiz.answers }));
    if (active) localStorage.setItem(activeQuizKey(), quiz.id);
    else localStorage.removeItem(activeQuizKey());
  } catch {
    // The saved server responses remain available when browser storage is full.
  }
}

function queueDraft(answer) {
  if (!quiz || quiz.expired || quiz.finishing || quiz.feedback[quiz.position]) return;
  const active = quiz;
  if (active.answers[active.position] === answer) return;
  active.answers[active.position] = answer;
  active.pendingDrafts.set(active.position, answer);
  rememberQuiz();
  clearTimeout(active.draftTimer);
  const flush = () => {
    void flushDraft(active).catch(error => {
      if (quiz === active && view.page === "quiz") toast(error.message);
    });
  };
  if (active.style === "exam") flush();
  else active.draftTimer = setTimeout(flush, 200);
}

function flushDraft(active) {
  clearTimeout(active.draftTimer);
  const drafts = [...active.pendingDrafts];
  if (!drafts.length) return active.saving;
  active.pendingDrafts.clear();
  active.saving = active.saving.catch(() => {}).then(async () => {
    for (const [position, answer] of drafts) {
      try {
        await api("draft", { id: active.id, position, answer }, true);
      } catch (error) {
        if (active.answers[position] === answer) active.pendingDrafts.set(position, answer);
        throw error;
      }
    }
  });
  return active.saving;
}

function beginQuiz(session) {
  clearInterval(quizTimer);
  let local = {};
  try {
    local = JSON.parse(localStorage.getItem(draftKey(session.id)) ?? "{}");
  } catch {}
  const answers = { ...session.drafts, ...local.answers };
  const feedback = session.feedback ?? {};
  const position = Math.min(Math.max(0, local.position ?? 0), session.questions.length - 1);
  quiz = { ...session, position, answers, feedback, saving: Promise.resolve(), pendingDrafts: new Map() };
  for (const [index, answer] of Object.entries(answers)) {
    if (feedback[index]) answers[index] = feedback[index].submitted;
    else if (answer !== session.drafts?.[index]) quiz.pendingDrafts.set(Number(index), answer);
  }
  if (!state.pending.some(entry => entry.quiz_id === session.id)) {
    state.pending.unshift({ quiz_id: session.id, created_at: Date.now() / 1000, style: session.style });
  }
  rememberQuiz();
  navigate({ page: "quiz" });
  if (quiz.pendingDrafts.size) void flushDraft(quiz).catch(error => toast(error.message));
  if (session.deadline != null) {
    quizTimer = setInterval(tickQuiz, 250);
    tickQuiz();
  }
}

async function resumeQuiz(id) {
  const session = await api("resume", { id });
  if (!session.report) {
    beginQuiz(session);
    return;
  }
  if (localStorage.getItem(activeQuizKey()) === id) localStorage.removeItem(activeQuizKey());
  localStorage.removeItem(draftKey(id));
  await load();
  navigate({ page: "report", report: session.report, expired: session.expired, sessionId: id });
}

async function concludeExam(form = document.querySelector("#question")) {
  if (quiz.finishing) return;
  queueDraft(new FormData(form).get("answer") ?? "");
  const unanswered = quiz.questions.filter((_, position) => !quiz.answers[position]?.trim()).length;
  if (unanswered && !confirm(ui`${digit(unanswered)} سؤال بی‌پاسخ است. آزمون ثبت شود؟`)) return;
  await finishQuiz();
}

addEventListener("pagehide", () => {
  if (view.page !== "quiz" || !quiz) return;
  for (const [position, answer] of quiz.pendingDrafts) {
    void api("draft", { id: quiz.id, position, answer }, true).catch(() => {});
  }
});

function tickQuiz() {
  if (view.page !== "quiz" || quiz.deadline == null) return;
  const clock = document.querySelector("#quiz-clock");
  if (clock) {
    clock.textContent = clockText();
    clock.classList.toggle("ending", quiz.deadline * 1000 - Date.now() <= 15000);
  }
  if (Date.now() >= quiz.deadline * 1000) {
    clearInterval(quizTimer);
    void finishQuiz(true);
  }
}

async function finishQuiz(expired = false) {
  if (quiz.finishing) return;
  const active = quiz;
  active.finishing = true;
  active.expired ||= expired;
  clearInterval(quizTimer);
  if (active.expired) render();
  document.querySelector("#question button.primary").disabled = true;
  try {
    if (active.style === "exam" && !active.expired) await flushDraft(active);
    else if (active.style === "exam") await active.saving.catch(() => {});
    const report = await api("finish", { id: active.id });
    await load();
    localStorage.removeItem(activeQuizKey());
    localStorage.removeItem(draftKey(active.id));
    view = { page: "report", report, expired: active.expired, sessionId: active.id };
    render();
    main.focus();
    window.scrollTo(0, 0);
    return true;
  } catch (error) {
    document.querySelector("#question .error").textContent = error.message;
    document.querySelector("#question button.primary").disabled = false;
    if (active.deadline != null && !active.expired) quizTimer = setInterval(tickQuiz, 250);
    return false;
  } finally {
    active.finishing = false;
  }
}

async function checkAnswer(answer) {
  if (quiz.checking || quiz.finishing || quiz.feedback[quiz.position]) return;
  const active = quiz;
  const position = active.position;
  active.checking = true;
  active.answers[position] = answer;
  try {
    const result = await api("answer", { id: active.id, position, answer });
    if (quiz !== active || view.page !== "quiz" || active.finishing || active.expired) return;
    if (result.expired) {
      await finishQuiz(true);
      return;
    }
    active.feedback[position] = result;
    active.answers[position] = result.submitted;
    active.pendingDrafts.delete(position);
    rememberQuiz();
    render();
    document.querySelector("#question button.primary").focus();
  } catch (error) {
    const errorLine = document.querySelector("#question .error");
    if (quiz === active && errorLine) errorLine.textContent = error.message;
  } finally {
    active.checking = false;
  }
}

function resetBulkPreview() {
  bulkRevision += 1;
  bulkPreview = null;
  document.querySelector("#bulk-preview").innerHTML = "";
}

document.addEventListener("input", event => {
  if (event.target.matches('#question [name="answer"]')) queueDraft(event.target.value);
  if (event.target.matches("#item-search")) filterItems();
  if (event.target.matches("#bulk-form textarea")) resetBulkPreview();
});

document.addEventListener("change", event => {
  if (event.target.matches("#item-filter")) filterItems();
  if (event.target.matches("#trend-group")) {
    view.trend = event.target.value;
    render();
    document.querySelector("#trend-group").focus();
  }
  if (event.target.matches("#bulk-form input[type=file]")) resetBulkPreview();
  if (event.target.matches('#dialog-form [name="format"], #dialog-form [name="group"]')) {
    updateItemFields();
    return;
  }
  if (!event.target.matches('#setup input[name="timing"], #periodic-setup input[name="timing"]')) return;
  const timed = event.target.value === "timed";
  const duration = document.querySelector("#duration");
  duration.hidden = !timed;
  duration.querySelector("input").disabled = !timed;
});

function initializePreferences() {
  for (const element of document.querySelectorAll("[data-copy]")) element.textContent = t(element.textContent);
  for (const element of document.querySelectorAll("[data-copy-aria]")) {
    element.setAttribute("aria-label", t(element.getAttribute("aria-label")));
  }
  document.title = preferences.language === "en" ? "Yadara · Study notebook" : "یادآرا | دفتر یادگیری";
  const syncTheme = () => {
    document.documentElement.dataset.theme = preferences.theme;
    document.querySelector('meta[name="theme-color"]').content = preferences.theme === "dark" ? "#141b19" : "#f6f7f4";
  };
  themeSelect.value = preferences.theme;
  languageSelect.value = preferences.language;
  syncTheme();
  themeSelect.addEventListener("change", () => {
    preferences.theme = themeSelect.value;
    localStorage.setItem("yadara-theme", preferences.theme);
    syncTheme();
  });
  languageSelect.addEventListener("change", () => {
    const form = document.querySelector("#setup, #periodic-setup, #bulk-form");
    const fields = form ? [...new FormData(form)].filter(([, value]) => typeof value === "string") : [];
    sessionStorage.setItem("yadara-language-view", JSON.stringify({ view, fields }));
    localStorage.setItem("yadara-language", languageSelect.value);
    location.reload();
  });
}

function restoreFormFields(fields) {
  const form = document.querySelector("#setup, #periodic-setup, #bulk-form");
  if (!form) return;
  const values = new Map();
  for (const [key, value] of fields) {
    if (!values.has(key)) values.set(key, []);
    values.get(key).push(value);
  }
  for (const control of form.elements) {
    if (control.type === "checkbox" || control.type === "radio") {
      control.checked = values.get(control.name)?.includes(control.value) ?? false;
    } else if (values.has(control.name)) {
      control.value = values.get(control.name)[0];
    }
  }
  form.querySelector('input[name="timing"]:checked')?.dispatchEvent(new Event("change", { bubbles: true }));
}

document.addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.target;
  const submit = event.submitter;
  if (submit) submit.disabled = true;
  const errorLine = form.querySelector(".error");
  errorLine.textContent = "";
  try {
    const data = new FormData(form);
    if (form === dialogForm) {
      const message = await saveDialog(data);
      dialog.close();
      toast(message ?? t("ذخیره شد."));
    } else if (form.id === "bulk-form") {
      resetBulkPreview();
      await previewBulk(data, form);
    } else if (form.id === "periodic-setup") {
      const session = await api("periodic/start", {
        first: Number(data.get("first")), last: Number(data.get("last")),
        group: Number(data.get("group")) || null, period: Number(data.get("period")) || null,
        recipes: data.getAll("recipes"), modes: data.getAll("modes"), count: Number(data.get("count")),
        style: data.get("style"), minutes: data.get("timing") === "timed" ? Number(data.get("minutes")) : null,
      });
      if (form.isConnected) beginQuiz(session);
    } else if (form.id === "setup") {
      const session = await api("start", {
        modes: data.getAll("modes"), subjects: data.getAll("subjects").map(Number),
        groups: data.getAll("groups").map(Number), count: Number(data.get("count")),
        tags: data.getAll("tags").map(Number),
        style: data.get("style"),
        minutes: data.get("timing") === "timed" ? Number(data.get("minutes")) : null,
      });
      if (!form.isConnected) return;
      beginQuiz(session);
      if (session.skipped.length) {
        const formats = session.skipped.map(mode => modes[mode].name).join(t(" و "));
        toast(preferences.language === "en" ? `No questions available for ${formats}.`
          : `در این بخش سؤالِ ${formats} موجود نبود.`);
      }
    } else if (form.id === "question") {
      if (quiz.checking || quiz.finishing) return;
      if (quiz.expired) {
        await finishQuiz(true);
      } else if (quiz.style === "exam") {
        if (quiz.position + 1 === quiz.questions.length) {
          await concludeExam(form);
        } else {
          queueDraft(data.get("answer") ?? "");
          quiz.position += 1;
          rememberQuiz();
          render();
          main.focus();
        }
      } else if (!quiz.feedback[quiz.position]) {
        const answer = data.get("answer") ?? "";
        if (answer.trim()) await checkAnswer(answer);
        else errorLine.textContent = t("پاسخ را وارد کن یا «رد کردن سؤال» را بزن.");
      } else if (quiz.position + 1 < quiz.questions.length) {
        quiz.position += 1;
        rememberQuiz();
        render();
        main.focus();
      } else {
        await finishQuiz();
      }
    }
  } catch (error) {
    errorLine.textContent = error.message;
  } finally {
    if (submit) submit.disabled = false;
  }
});

async function initialize() {
  initializePreferences();
  const switched = sessionStorage.getItem("yadara-language-view");
  sessionStorage.removeItem("yadara-language-view");
  profiles = await api("profiles");
  profile = profiles.find(entry => entry.id === sessionStorage.getItem("memorize-profile"));
  if (profile) {
    await load();
    view = { page: "home" };
    const active = localStorage.getItem(activeQuizKey());
    if (active) {
      try {
        await resumeQuiz(active);
        return;
      } catch (error) {
        toast(error.message);
      }
    }
    if (switched) {
      const saved = JSON.parse(switched);
      if (saved.view.page === "history") quizHistory = await api("history");
      if (saved.view.page === "periodic-catalog") periodicCatalog = await api("periodic/elements");
      if (!["profiles", "quiz"].includes(saved.view.page)) view = saved.view;
      render();
      restoreFormFields(saved.fields);
      return;
    }
  }
  render();
}

initialize().catch(error => { main.textContent = t("باز کردن کتابخانه ممکن نشد. ") + error.message; });
