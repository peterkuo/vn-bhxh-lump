'use strict';

const el = id => document.getElementById(id);
const storageKey = 'vn-bhxh-lump.language';
const stateKey = 'vn-bhxh-lump.state.v1';
const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastText = el('toastText');
const undoBtn = el('undoBtn');

let state = loadState();
let lastUndoSnapshot = null;
let toastTimer = 0;
// Invalid salary drafts stay in memory outside persisted state until corrected or discarded.
const salaryDrafts = new Map();

function showToast(message, options = {}) {
  if (!toast || !toastText) return;
  const durationMs = options.durationMs ?? 1800;
  clearTimeout(toastTimer);
  toastText.textContent = String(message ?? '');
  if (options.canUndo && undoBtn) {
    undoBtn.hidden = false;
    toast.classList.add('has-action');
  } else if (undoBtn) {
    undoBtn.hidden = true;
    toast.classList.remove('has-action');
  }
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show', 'has-action');
    if (undoBtn) undoBtn.hidden = true;
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }, durationMs);
}

function cloneState(s) {
  return {
    schemaVersion: 1,
    tableYear: s.tableYear,
    nextId: s.nextId,
    periods: s.periods.map(p => ({ ...p }))
  };
}

function isDefaultSample(s) {
  if (!s || s.periods.length !== DEFAULT_PERIODS.length) return false;
  return DEFAULT_PERIODS.every((dp, i) => {
    const p = s.periods[i];
    return p && p.startYear === dp.startYear && p.startMonth === dp.startMonth
      && p.endYear === dp.endYear && p.endMonth === dp.endMonth && p.salary === dp.salary;
  });
}

function loadState() {
  try {
    const raw = localStorage.getItem(stateKey);
    if (!raw) return normalizeState(null);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return normalizeState(null);
    // Non-destructive guard: never overwrite future schema versions saved by a newer release.
    if (typeof parsed.schemaVersion === 'number' && parsed.schemaVersion > 1) return normalizeState(null);
    return normalizeState(parsed);
  } catch {
    return normalizeState(null);
  }
}

function saveState() {
  try {
    localStorage.setItem(stateKey, JSON.stringify({ ...state, schemaVersion: 1 }));
  } catch {
    // Ignore quota or private-mode restrictions cleanly.
  }
}

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(storageKey)); } catch {}
el('version').textContent = RELEASE;
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function formatVnd(amount) {
  return Math.round(amount).toLocaleString('vi-VN') + ' ₫';
}

function salaryErrorMessage(reason, t) {
  return reason === 'empty' ? t.salaryEmpty : t.salaryInvalid;
}

function translate() {
  const code = currentLang();
  const t = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = 'ltr';
  document.title = t.appTitle;
  el('appTitle').textContent = t.appTitle;
  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    const node = el(id);
    if (node) node.setAttribute('aria-label', t[id]);
  }
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (Object.hasOwn(t, key)) node.textContent = t[key];
  }
  const moreApps = el('moreApps');
  if (moreApps) moreApps.setAttribute('aria-label', t.moreAppsAria);
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'vn-bhxh-lump', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  render(true);
}

language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(storageKey, choice);
    else localStorage.removeItem(storageKey);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => { if (!choice) translate(); });
el('help').onclick = () => dialog.showModal();

const shareBtn = el('share');
if (shareBtn) {
  shareBtn.onclick = async () => {
    const t = messages[currentLang()];
    const url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
    const title = document.title;
    const summary = url ? `${title} — ${url}` : title;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(url ? { title, text: title, url } : { title, text: title });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(summary);
        showToast(t.shareCopied);
        return;
      } catch {}
    }
    try {
      const area = document.createElement('textarea');
      area.value = summary;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      showToast(ok ? t.shareCopied : t.shareFailed);
    } catch {
      showToast(t.shareFailed);
    }
  };
}

function svgEl(tag, attrs = {}, text = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text) node.textContent = text;
  return node;
}

function renderChart(res, t, hasDraftError = false) {
  const svg = el('payoutSvg');
  if (!svg) return;
  const W = 640;
  const H = 132;
  const nodes = [];

  if (hasDraftError) {
    nodes.push(svgEl('text', {
      x: W / 2, y: H / 2 + 4, 'text-anchor': 'middle',
      fill: '#9a5b13', 'font-size': 13
    }, t.draftPausedNote));
    svg.replaceChildren(...nodes);
    return;
  }

  if (res.totalAmount <= 0 || !res.yearBreakdown.length) {
    nodes.push(svgEl('text', {
      x: W / 2, y: H / 2 + 4, 'text-anchor': 'middle',
      fill: '#5b665e', 'font-size': 13
    }, t.chartEmpty));
    svg.replaceChildren(...nodes);
    return;
  }

  const padX = 16;
  const barW = W - padX * 2;
  const preShare = res.totalAmount > 0 ? res.preAmount / res.totalAmount : 0;
  const preW = Math.round(barW * preShare);
  const postW = barW - preW;

  nodes.push(svgEl('rect', {
    x: padX, y: 14, width: barW, height: 22, rx: 6,
    fill: '#ebe8dd'
  }));
  if (preW > 0) {
    nodes.push(svgEl('rect', {
      x: padX, y: 14, width: preW, height: 22, rx: postW === 0 ? 6 : 0,
      fill: '#6d8578'
    }));
  }
  if (postW > 0) {
    nodes.push(svgEl('rect', {
      x: padX + preW, y: 14, width: postW, height: 22, rx: preW === 0 ? 6 : 0,
      fill: '#2f5746'
    }));
  }

  const prePct = Math.round(preShare * 100);
  const postPct = 100 - prePct;
  if (preW > 56) {
    nodes.push(svgEl('text', {
      x: padX + preW / 2, y: 29, 'text-anchor': 'middle',
      fill: '#fffef9', 'font-size': 11, 'font-weight': 700
    }, `${prePct}%`));
  }
  if (postW > 56) {
    nodes.push(svgEl('text', {
      x: padX + preW + postW / 2, y: 29, 'text-anchor': 'middle',
      fill: '#fffef9', 'font-size': 11, 'font-weight': 700
    }, `${postPct}%`));
  }

  const yrs = res.yearBreakdown.slice(-16);
  const baseTop = 52;
  const chartH = 56;
  const maxIdx = Math.max(1, ...yrs.map(y => y.indexed / y.months));
  const step = barW / yrs.length;
  const colW = Math.max(6, Math.min(28, step * 0.68));

  for (let i = 0; i < yrs.length; i++) {
    const item = yrs[i];
    const cx = padX + i * step + step / 2;
    const avgNom = item.nominal / item.months;
    const avgIdx = item.indexed / item.months;
    const idxH = Math.max(4, Math.round((avgIdx / maxIdx) * chartH));
    const nomH = Math.max(2, Math.round((avgNom / maxIdx) * chartH));
    const isPre = item.year < 2014;

    nodes.push(svgEl('rect', {
      x: cx - colW / 2, y: baseTop + chartH - idxH, width: colW, height: idxH, rx: 3,
      fill: isPre ? '#6d8578' : '#2f5746', 'fill-opacity': 0.35
    }));
    nodes.push(svgEl('rect', {
      x: cx - colW / 2, y: baseTop + chartH - nomH, width: colW, height: nomH, rx: 3,
      fill: isPre ? '#6d8578' : '#2f5746'
    }));

    if (yrs.length <= 10 || i === 0 || i === yrs.length - 1 || i % 2 === 0) {
      nodes.push(svgEl('text', {
        x: cx, y: H - 6, 'text-anchor': 'middle',
        fill: '#5b665e', 'font-size': 10
      }, String(item.year).slice(-2)));
    }
  }

  svg.replaceChildren(...nodes);
}

function makeSelect(options, currentVal, ariaLabel, onChange) {
  const sel = document.createElement('select');
  sel.setAttribute('aria-label', ariaLabel);
  for (const opt of options) {
    sel.add(new Option(opt.label, String(opt.value)));
  }
  sel.value = String(currentVal);
  sel.addEventListener('change', () => onChange(Number(sel.value)));
  return sel;
}

const monthOptions = Array.from({ length: 12 }, (_, i) => ({
  value: i + 1,
  label: String(i + 1).padStart(2, '0')
}));
const yearOptions = Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, i) => ({
  value: MIN_YEAR + i,
  label: String(MIN_YEAR + i)
}));

function buildPeriodNodes(res, t) {
  const list = el('periodsList');
  const cards = [];

  state.periods.forEach((p, idx) => {
    const detail = res.periodDetails[idx];
    const draft = salaryDrafts.get(p.id);
    const card = document.createElement('div');
    card.className = 'period-item';
    card.dataset.periodId = String(p.id);

    const top = document.createElement('div');
    top.className = 'period-top';

    const title = document.createElement('span');
    title.className = 'period-title';
    title.textContent = t.periodTitle.replace('{n}', String(idx + 1));

    const meta = document.createElement('span');
    meta.className = 'period-meta';
    const f1 = detail.minFactor.toFixed(2);
    const f2 = detail.maxFactor.toFixed(2);
    meta.textContent = f1 === f2
      ? t.periodMeta.replace('{m}', String(detail.months)).replace('{f}', f1)
      : t.periodMetaRange.replace('{m}', String(detail.months)).replace('{f1}', f1).replace('{f2}', f2);

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-remove';
    removeBtn.setAttribute('aria-label', `${t.removePeriod} #${idx + 1}`);
    removeBtn.textContent = '×';
    removeBtn.addEventListener('click', () => {
      lastUndoSnapshot = cloneState(state);
      salaryDrafts.delete(p.id);
      state = normalizeState({
        ...state,
        periods: state.periods.filter(item => item.id !== p.id)
      });
      saveState();
      render(true);
      showToast(messages[currentLang()].periodRemoved, { durationMs: 4200, canUndo: true });
    });

    top.append(title, meta, removeBtn);

    const grid = document.createElement('div');
    grid.className = 'period-grid';

    const fromGroup = document.createElement('div');
    fromGroup.className = 'date-group';
    const fromLabel = document.createElement('label');
    fromLabel.textContent = t.fromLabel;
    const fromPair = document.createElement('div');
    fromPair.className = 'ym-pair';
    const startMSel = makeSelect(monthOptions, p.startMonth, `${t.fromLabel} MM`, val => {
      updatePeriod(p.id, { startMonth: val });
    });
    const startYSel = makeSelect(yearOptions, p.startYear, `${t.fromLabel} YYYY`, val => {
      updatePeriod(p.id, { startYear: val });
    });
    fromPair.append(startMSel, startYSel);
    fromGroup.append(fromLabel, fromPair);

    const toGroup = document.createElement('div');
    toGroup.className = 'date-group';
    const toLabel = document.createElement('label');
    toLabel.textContent = t.toLabel;
    const toPair = document.createElement('div');
    toPair.className = 'ym-pair';
    const endMSel = makeSelect(monthOptions, p.endMonth, `${t.toLabel} MM`, val => {
      updatePeriod(p.id, { endMonth: val });
    });
    const endYSel = makeSelect(yearOptions, p.endYear, `${t.toLabel} YYYY`, val => {
      updatePeriod(p.id, { endYear: val });
    });
    toPair.append(endMSel, endYSel);
    toGroup.append(toLabel, toPair);

    grid.append(fromGroup, toGroup);

    const salGroup = document.createElement('div');
    salGroup.className = 'salary-group';
    const salId = 'salary-' + p.id;
    const errId = 'salary-err-' + p.id;
    const hintId = 'salary-hint-' + p.id;

    const salLabelRow = document.createElement('div');
    salLabelRow.className = 'salary-label-row';
    const salLabel = document.createElement('label');
    salLabel.htmlFor = salId;
    salLabel.textContent = t.salaryLabel;
    const salHint = document.createElement('span');
    salHint.id = hintId;
    salHint.className = 'salary-hint num';
    salHint.setAttribute('dir', 'ltr');
    salHint.textContent = draft ? '' : formatVnd(p.salary);
    salLabelRow.append(salLabel, salHint);

    const stepper = document.createElement('div');
    stepper.className = 'stepper';
    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.textContent = '−500k';
    downBtn.setAttribute('aria-label', '-500,000 VND');
    downBtn.addEventListener('click', () => {
      salaryDrafts.delete(p.id);
      updatePeriod(p.id, { salary: Math.max(0, p.salary - 500000) });
    });

    const salInput = document.createElement('input');
    salInput.type = 'text';
    salInput.id = salId;
    salInput.inputMode = 'numeric';
    salInput.autocomplete = 'off';
    salInput.setAttribute('dir', 'ltr');
    salInput.value = draft ? draft.raw : String(p.salary);

    const salErr = document.createElement('small');
    salErr.id = errId;
    salErr.className = 'field-error';
    salErr.setAttribute('role', 'alert');
    if (draft) {
      salInput.classList.add('is-invalid');
      salInput.setAttribute('aria-invalid', 'true');
      salInput.setAttribute('aria-errormessage', errId);
      salErr.textContent = salaryErrorMessage(draft.reason, t);
      salErr.hidden = false;
    } else {
      salErr.hidden = true;
    }

    salInput.addEventListener('input', () => {
      const langT = messages[currentLang()];
      const parsed = parseSalaryDraft(salInput.value);
      if (!parsed.ok) {
        salaryDrafts.set(p.id, { raw: salInput.value, reason: parsed.reason });
        salInput.classList.add('is-invalid');
        salInput.setAttribute('aria-invalid', 'true');
        salInput.setAttribute('aria-errormessage', errId);
        salErr.textContent = salaryErrorMessage(parsed.reason, langT);
        salErr.hidden = false;
        salHint.textContent = '';
        render(false);
        return;
      }
      salaryDrafts.delete(p.id);
      salInput.classList.remove('is-invalid');
      salInput.removeAttribute('aria-invalid');
      salInput.removeAttribute('aria-errormessage');
      salErr.textContent = '';
      salErr.hidden = true;
      salHint.textContent = formatVnd(parsed.value);
      updatePeriod(p.id, { salary: parsed.value }, false);
    });

    salInput.addEventListener('blur', () => {
      // Preserve invalid draft in place (VN-BHXH-LUMP-P2-001) instead of silently reverting.
      if (salaryDrafts.has(p.id)) return;
      const latest = state.periods.find(x => x.id === p.id)?.salary ?? p.salary;
      salInput.value = String(latest);
      salHint.textContent = formatVnd(latest);
    });

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.textContent = '+500k';
    upBtn.setAttribute('aria-label', '+500,000 VND');
    upBtn.addEventListener('click', () => {
      salaryDrafts.delete(p.id);
      updatePeriod(p.id, { salary: Math.min(MAX_SALARY, p.salary + 500000) });
    });

    stepper.append(downBtn, salInput, upBtn);
    salGroup.append(salLabelRow, stepper, salErr);

    card.append(top, grid, salGroup);
    cards.push(card);
  });

  list.replaceChildren(...cards);
}

function updatePeriod(id, patch, rebuildList = true) {
  const updatedPeriods = state.periods.map(p => (p.id === id ? { ...p, ...patch } : p));
  state = normalizeState({ ...state, periods: updatedPeriods });
  saveState();
  render(rebuildList);
}

function renderReviewDueBanner(t) {
  const banner = el('reviewDueBanner');
  if (!banner) return;
  const notice = checkReviewDue(new Date());
  if (notice.due) {
    banner.textContent = t.reviewDueWarning
      .replace('{effectiveTo}', notice.effectiveTo || LAW_META.effectiveTo)
      .replace('{reviewDue}', notice.reviewDue || LAW_META.reviewDue)
      .replace('{localDate}', notice.localDate || '');
    banner.hidden = false;
  } else {
    banner.hidden = true;
  }
}

function render(rebuildList = false) {
  const code = currentLang();
  const t = messages[code];
  const res = calculateBhxh(state);
  state = res.config;
  const hasDraftError = salaryDrafts.size > 0;

  const sampleBadge = el('sampleBadge');
  if (sampleBadge) {
    sampleBadge.hidden = !isDefaultSample(state) || hasDraftError;
  }

  const pill = el('statusPill');
  const statusMap = {
    standard: t.statusStandard,
    under1y: t.statusUnder1y,
    empty: t.statusEmpty
  };

  if (hasDraftError) {
    pill.dataset.status = 'empty';
    pill.textContent = '—';
    el('lumpSumValue').textContent = '—';
    el('equivMonths').textContent = '';
    el('mbqtlVal').textContent = '—';
    el('preAmountVal').textContent = '—';
    el('from2014AmountVal').textContent = '—';
    el('totalTimeVal').textContent = '—';
    el('carryoverNote').hidden = true;
    el('overlapWarning').hidden = true;
    const draftNote = el('draftPausedNote');
    if (draftNote) {
      draftNote.textContent = t.draftPausedNote;
      draftNote.hidden = false;
    }
    el('copySummary').disabled = true;
  } else {
    pill.dataset.status = res.status;
    pill.textContent = statusMap[res.status];
    el('lumpSumValue').textContent = formatVnd(res.totalAmount);
    if (res.totalMonths > 0) {
      const countedTotalYrs = (res.effectivePreYears + res.effectiveFrom2014Years).toFixed(1).replace(/\.0$/, '');
      el('equivMonths').textContent = t.equivMonths
        .replace('{m}', String(res.equivalentMonths))
        .replace('{y}', countedTotalYrs);
    } else {
      el('equivMonths').textContent = t.equivMonthsEmpty;
    }

    el('mbqtlVal').textContent = formatVnd(res.mbqtl);
    el('preAmountVal').textContent = formatVnd(res.preAmount);
    el('from2014AmountVal').textContent = formatVnd(res.from2014Amount);
    const countedYears = res.underOneYear
      ? `${res.totalMonths} ${t.mosUnit}`
      : `${res.effectivePreYears + res.effectiveFrom2014Years} ${t.yrsUnit}`;
    el('totalTimeVal').textContent = countedYears;

    const carryNote = el('carryoverNote');
    if (res.preOddMonths > 0 && res.totalMonths >= 12) {
      carryNote.textContent = t.carryoverNote.replace('{odd}', String(res.preOddMonths));
      carryNote.hidden = false;
    } else {
      carryNote.hidden = true;
    }

    const overlapWarn = el('overlapWarning');
    if (res.overlapMonths > 0) {
      overlapWarn.textContent = t.overlapWarning.replace('{n}', String(res.overlapMonths));
      overlapWarn.hidden = false;
    } else {
      overlapWarn.hidden = true;
    }

    const draftNote = el('draftPausedNote');
    if (draftNote) draftNote.hidden = true;
    el('copySummary').disabled = false;
  }

  renderReviewDueBanner(t);

  for (const btn of document.querySelectorAll('[data-table]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.table === state.tableYear));
  }

  if (rebuildList) {
    buildPeriodNodes(res, t);
  } else {
    state.periods.forEach((p, idx) => {
      const card = document.querySelector(`[data-period-id="${p.id}"]`);
      if (!card) return;
      const detail = res.periodDetails[idx];
      const meta = card.querySelector('.period-meta');
      if (meta && detail) {
        const f1 = detail.minFactor.toFixed(2);
        const f2 = detail.maxFactor.toFixed(2);
        meta.textContent = f1 === f2
          ? t.periodMeta.replace('{m}', String(detail.months)).replace('{f}', f1)
          : t.periodMetaRange.replace('{m}', String(detail.months)).replace('{f1}', f1).replace('{f2}', f2);
      }
      const input = el('salary-' + p.id);
      if (input && document.activeElement !== input && !salaryDrafts.has(p.id)) {
        input.value = String(p.salary);
      }
      const hint = el('salary-hint-' + p.id);
      if (hint && !salaryDrafts.has(p.id)) {
        hint.textContent = formatVnd(p.salary);
      }
    });
  }

  renderChart(res, t, hasDraftError);
}

for (const btn of document.querySelectorAll('[data-table]')) {
  btn.onclick = () => {
    state = normalizeState({ ...state, tableYear: btn.dataset.table });
    saveState();
    render(true);
  };
}

el('addPeriod').onclick = () => {
  const last = state.periods.at(-1);
  const startYear = last ? Math.min(MAX_YEAR, last.endYear) : 2024;
  const startMonth = last ? (last.endMonth === 12 ? 1 : last.endMonth + 1) : 1;
  const nextStartYear = last && last.endMonth === 12 ? Math.min(MAX_YEAR, last.endYear + 1) : startYear;
  const nextSalary = last ? last.salary : 8000000;
  const newPeriod = {
    id: state.nextId,
    startYear: nextStartYear,
    startMonth,
    endYear: Math.max(nextStartYear, 2025),
    endMonth: 12,
    salary: nextSalary
  };
  state = normalizeState({
    ...state,
    nextId: state.nextId + 1,
    periods: [...state.periods, newPeriod]
  });
  saveState();
  render(true);
};

el('copySummary').onclick = async () => {
  if (salaryDrafts.size > 0) return;
  const t = messages[currentLang()];
  const res = calculateBhxh(state);
  const text = t.summaryTemplate
    .replace('{table}', res.tableYear)
    .replace('{total}', Math.round(res.totalAmount).toLocaleString('vi-VN'))
    .replace('{mbqtl}', Math.round(res.mbqtl).toLocaleString('vi-VN'))
    .replace('{preY}', String(res.effectivePreYears))
    .replace('{preAmt}', Math.round(res.preAmount).toLocaleString('vi-VN'))
    .replace('{postY}', String(res.effectiveFrom2014Years))
    .replace('{postAmt}', Math.round(res.from2014Amount).toLocaleString('vi-VN'))
    .replace('{months}', String(res.totalMonths))
    .replace('{eq}', String(res.equivalentMonths));
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      showToast(t.copied);
    } else {
      showToast(t.copyFallback);
    }
  } catch {
    showToast(t.copyFallback);
  }
};

el('resetBtn').onclick = () => {
  lastUndoSnapshot = cloneState(state);
  salaryDrafts.clear();
  state = normalizeState(null);
  saveState();
  render(true);
  showToast(messages[currentLang()].resetDone, { durationMs: 4200, canUndo: true });
};

undoBtn.onclick = () => {
  if (!lastUndoSnapshot) return;
  salaryDrafts.clear();
  state = normalizeState(lastUndoSnapshot);
  lastUndoSnapshot = null;
  saveState();
  render(true);
  clearTimeout(toastTimer);
  toast.classList.remove('show', 'has-action');
  undoBtn.hidden = true;
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
};

document.addEventListener('keydown', event => {
  if (event.key === '?' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (!dialog.open) {
      event.preventDefault();
      dialog.showModal();
    }
  }
});

window.addEventListener('error', () => {
  showToast('Unexpected error. Use Reset if display looks wrong.', { durationMs: 3000 });
});
window.addEventListener('unhandledrejection', () => {
  showToast('Unexpected error. Use Reset if display looks wrong.', { durationMs: 3000 });
});

translate();
