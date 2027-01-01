'use strict';

// Single-engine Vietnam BHXH Lump-Sum adapter powered by calculator-kit.
// Source of truth for statutory Law 41/2024/QH15 rules:
//   tools/calculator-kit/descriptor.json -> calc-descriptor.js + calc-kit.js.
// Multi-period CPI adjustment uses exact integer hundredths (BigInt) to eliminate float drift.
(function (root) {
  const CK = (typeof module === 'object' && module.exports)
    ? require('./calc-kit.js')
    : root.CalculatorKit;
  const DESC = (typeof module === 'object' && module.exports)
    ? require('./calc-descriptor.js')
    : root.CalculatorDescriptor;

  if (!CK || !DESC) {
    throw new Error('vn-bhxh-lump: calc-kit.js and calc-descriptor.js must be loaded before calc.js');
  }

  const engine = CK.createCalculatorEngine(DESC);
  const primaryRuleSet = DESC.ruleSets[0];

  const LAW_META = Object.freeze({
    ruleSetId: primaryRuleSet.id,
    region: DESC.LAW_META.region,
    jurisdiction: DESC.LAW_META.jurisdiction,
    taxYear: DESC.LAW_META.taxYear,
    effectiveFrom: DESC.LAW_META.effectiveFrom,
    effectiveTo: DESC.LAW_META.effectiveTo,
    reviewDue: DESC.LAW_META.reviewDue,
    authority: DESC.LAW_META.authority,
    officialUrl: DESC.LAW_META.officialUrl,
    checkedAt: DESC.LAW_META.checkedAt,
    currency: DESC.format.currency,
    timeZone: DESC.LAW_META.timeZone
  });

  const STORAGE_KEYS = Object.freeze({
    stateV1: 'vn-bhxh-lump.state.v1',
    language: 'vn-bhxh-lump.language'
  });

  // Official Vietnam Social Insurance (BHXH) CPI adjustment coefficients (hệ số trượt giá)
  // stored as exact integer hundredths (x100) for zero floating-point drift.
  // 2026: Công văn 340/BHXH-CSXH (Nghị định 158/2025/NĐ-CP & 159/2025/NĐ-CP).
  // 2025: Thông tư 01/2025/TT-BLĐTBXH.
  const CPI_TABLES_X100 = Object.freeze({
    '2026': Object.freeze({
      pre1995: 581,
      1995: 491, 1996: 465, 1997: 450, 1998: 418, 1999: 401,
      2000: 407, 2001: 409, 2002: 394, 2003: 381, 2004: 354,
      2005: 327, 2006: 305, 2007: 281, 2008: 229, 2009: 214,
      2010: 196, 2011: 165, 2012: 151, 2013: 142, 2014: 136,
      2015: 136, 2016: 132, 2017: 128, 2018: 123, 2019: 120,
      2020: 116, 2021: 114, 2022: 111, 2023: 107, 2024: 103,
      2025: 100, 2026: 100
    }),
    '2025': Object.freeze({
      pre1995: 563,
      1995: 478, 1996: 451, 1997: 437, 1998: 406, 1999: 389,
      2000: 395, 2001: 397, 2002: 382, 2003: 370, 2004: 343,
      2005: 317, 2006: 295, 2007: 272, 2008: 221, 2009: 207,
      2010: 190, 2011: 160, 2012: 147, 2013: 137, 2014: 132,
      2015: 131, 2016: 128, 2017: 123, 2018: 119, 2019: 116,
      2020: 112, 2021: 110, 2022: 107, 2023: 104, 2024: 100,
      2025: 100, 2026: 100
    })
  });

  function buildDecimalTable(x100Table) {
    const out = {};
    for (const [k, v] of Object.entries(x100Table)) out[k] = v / 100;
    return Object.freeze(out);
  }

  const CPI_TABLES = Object.freeze({
    '2026': buildDecimalTable(CPI_TABLES_X100['2026']),
    '2025': buildDecimalTable(CPI_TABLES_X100['2025'])
  });

  const MIN_YEAR = 1990;
  const MAX_YEAR = 2026;
  const MAX_SALARY = 500000000;
  const MAX_SALARY_BIG = BigInt(MAX_SALARY);

  const DEFAULT_PERIODS = Object.freeze([
    Object.freeze({ id: 1, startYear: 2012, startMonth: 1, endYear: 2013, endMonth: 12, salary: 4500000 }),
    Object.freeze({ id: 2, startYear: 2014, startMonth: 1, endYear: 2020, endMonth: 6, salary: 7000000 }),
    Object.freeze({ id: 3, startYear: 2020, startMonth: 7, endYear: 2025, endMonth: 12, salary: 10000000 })
  ]);

  function clampInt(value, min, max, fallback) {
    const n = Math.trunc(Number(value));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function getCpiFactorX100(year, tableYear = '2026') {
    const table = CPI_TABLES_X100[tableYear === '2025' ? '2025' : '2026'];
    const y = Math.trunc(Number(year));
    if (!Number.isFinite(y) || y < 1995) return table.pre1995;
    if (y > 2026) return 100;
    return table[y] ?? 100;
  }

  function getCpiFactor(year, tableYear = '2026') {
    return getCpiFactorX100(year, tableYear) / 100;
  }

  function parseSalaryDraft(raw) {
    const text = typeof raw === 'number' && Number.isFinite(raw) ? String(raw) : String(raw ?? '');
    const parsed = CK.parseStrictInputNumber(text, {
      digits: 0,
      decimal: '.',
      group: ',',
      allowGrouping: true,
      allowSpaceGrouping: true,
      signed: false,
      min: 0n,
      max: MAX_SALARY_BIG
    });
    if (parsed.status === 'ok') {
      return { ok: true, value: CK.toSafeIntegerOrThrow(parsed.value), reason: null };
    }
    return {
      ok: false,
      value: null,
      reason: parsed.status === 'missing' ? 'empty' : 'invalid'
    };
  }

  function normalizePeriod(raw, fallbackId = 1) {
    const id = clampInt(raw?.id, 1, 999999, fallbackId);
    const startYear = clampInt(raw?.startYear, MIN_YEAR, MAX_YEAR, 2020);
    const startMonth = clampInt(raw?.startMonth, 1, 12, 1);
    let endYear = clampInt(raw?.endYear, MIN_YEAR, MAX_YEAR, startYear);
    let endMonth = clampInt(raw?.endMonth, 1, 12, 12);
    if (endYear < startYear || (endYear === startYear && endMonth < startMonth)) {
      endYear = startYear;
      endMonth = startMonth;
    }
    const salaryNum = Number(raw?.salary);
    const salary = Number.isFinite(salaryNum)
      ? Math.max(0, Math.min(MAX_SALARY, Math.round(salaryNum)))
      : 6000000;
    return { id, startYear, startMonth, endYear, endMonth, salary };
  }

  function normalizeState(raw) {
    const tableYear = raw?.tableYear === '2025' ? '2025' : '2026';
    let periods;
    if (Array.isArray(raw?.periods)) {
      periods = raw.periods.slice(0, 24).map((p, idx) => normalizePeriod(p, idx + 1));
    } else {
      periods = DEFAULT_PERIODS.map(p => ({ ...p }));
    }
    let nextId = clampInt(raw?.nextId, 1, 999999, 10);
    for (const p of periods) {
      if (p.id >= nextId) nextId = p.id + 1;
    }
    return { schemaVersion: 1, tableYear, nextId, periods };
  }

  function isValidPersistedState(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
    if (raw.schemaVersion !== undefined && raw.schemaVersion !== 1) return false;
    if (raw.tableYear !== '2025' && raw.tableYear !== '2026') return false;
    if (!Array.isArray(raw.periods) || raw.periods.length > 24) return false;
    const seen = new Set();
    for (const p of raw.periods) {
      if (!p || typeof p !== 'object' || Array.isArray(p)) return false;
      if (!Number.isInteger(p.id) || p.id < 1 || seen.has(p.id)) return false;
      seen.add(p.id);
      if (!Number.isInteger(p.startYear) || p.startYear < MIN_YEAR || p.startYear > MAX_YEAR) return false;
      if (!Number.isInteger(p.endYear) || p.endYear < MIN_YEAR || p.endYear > MAX_YEAR) return false;
      if (!Number.isInteger(p.startMonth) || p.startMonth < 1 || p.startMonth > 12) return false;
      if (!Number.isInteger(p.endMonth) || p.endMonth < 1 || p.endMonth > 12) return false;
      if (!Number.isInteger(p.salary) || p.salary < 0 || p.salary > MAX_SALARY) return false;
    }
    return true;
  }

  function roundOddMonthsToYears(oddMonths) {
    if (oddMonths <= 0) return 0;
    if (oddMonths <= 6) return 0.5;
    return 1.0;
  }

  function checkReviewDue(now = new Date()) {
    const notice = CK.checkLawReviewDue(LAW_META, now);
    return {
      due: Boolean(notice.due),
      localDate: notice.localDate,
      reviewDue: LAW_META.reviewDue,
      effectiveTo: LAW_META.effectiveTo
    };
  }

  function computeFromSummary(input, options) {
    const evalDate = (options && options.evaluationDate) || '2026-12-31';
    const res = engine.evaluate({
      avgIndexedSalaryVnd: String(input.avgIndexedSalaryVnd ?? ''),
      monthsPre2014: String(input.monthsPre2014 ?? ''),
      monthsPost2014: String(input.monthsPost2014 ?? ''),
      useCustomTotal: Boolean(input.useCustomTotal),
      totalIndexedSalaryVnd: String(input.totalIndexedSalaryVnd ?? '0'),
      totalIndexedHundredths: String(input.totalIndexedHundredths ?? '0')
    }, { evaluationDate: evalDate });

    if (!res || !res.actionsAllowed) {
      return {
        ok: false,
        status: res?.status || 'invalid',
        errorField: res?.errorField || null,
        reason: res?.reason || 'invalid-input'
      };
    }

    const o = res.snapshot.outputs;
    return {
      ok: true,
      ruleSetId: res.snapshot.ruleSetId,
      evaluationDate: res.snapshot.evaluationDate,
      statusCode: o.statusCode,
      totalMonths: CK.toSafeIntegerOrThrow(o.totalMonths),
      preYears: CK.toSafeIntegerOrThrow(o.preYears),
      preOddMonths: CK.toSafeIntegerOrThrow(o.preOddMonths),
      effPostMonths: CK.toSafeIntegerOrThrow(o.effPostMonths),
      postFullYears: CK.toSafeIntegerOrThrow(o.postFullYears),
      postOddMonths: CK.toSafeIntegerOrThrow(o.postOddMonths),
      roundedOddTenths: CK.toSafeIntegerOrThrow(o.roundedOddTenths),
      postRoundedYearsTenths: CK.toSafeIntegerOrThrow(o.postRoundedYearsTenths),
      underOneYear: Boolean(o.underOneYear),
      rawUnder1yVnd: CK.toSafeIntegerOrThrow(o.rawUnder1yVnd),
      capUnder1yVnd: CK.toSafeIntegerOrThrow(o.capUnder1yVnd),
      preAmountVnd: CK.toSafeIntegerOrThrow(o.preAmountVnd),
      postAmountVnd: CK.toSafeIntegerOrThrow(o.postAmountVnd),
      lumpSumVnd: CK.toSafeIntegerOrThrow(o.lumpSumVnd),
      equivalentMonthsX100: CK.toSafeIntegerOrThrow(o.equivalentMonthsX100)
    };
  }

  function calculateBhxh(rawState) {
    const config = normalizeState(rawState);
    const tableYear = config.tableYear;

    let totalMonths = 0;
    let pre2014Months = 0;
    let from2014Months = 0;
    let totalNominalBig = 0n;
    let totalIndexedX100Big = 0n;
    let overlapMonths = 0;

    const seenMonths = new Set();
    const yearMap = new Map();
    const periodDetails = [];

    for (const p of config.periods) {
      let pMonths = 0;
      let pIndexedX100 = 0n;
      let pNominalBig = 0n;
      let pPreMonths = 0;
      let pFrom2014Months = 0;
      let minFactorX100 = Infinity;
      let maxFactorX100 = 0;
      const salaryBig = BigInt(p.salary);

      let y = p.startYear;
      let m = p.startMonth;
      const endIdx = p.endYear * 12 + p.endMonth;

      while (y * 12 + m <= endIdx) {
        const monthKey = y * 12 + m;
        if (seenMonths.has(monthKey)) overlapMonths++;
        else seenMonths.add(monthKey);

        const factorX100 = getCpiFactorX100(y, tableYear);
        const indexedX100 = salaryBig * BigInt(factorX100);

        pMonths++;
        totalMonths++;
        pNominalBig += salaryBig;
        totalNominalBig += salaryBig;
        pIndexedX100 += indexedX100;
        totalIndexedX100Big += indexedX100;

        if (y < 2014) {
          pPreMonths++;
          pre2014Months++;
        } else {
          pFrom2014Months++;
          from2014Months++;
        }

        if (factorX100 < minFactorX100) minFactorX100 = factorX100;
        if (factorX100 > maxFactorX100) maxFactorX100 = factorX100;

        const entry = yearMap.get(y) || {
          year: y,
          months: 0,
          nominalBig: 0n,
          indexedX100Big: 0n,
          factor: factorX100 / 100
        };
        entry.months++;
        entry.nominalBig += salaryBig;
        entry.indexedX100Big += indexedX100;
        yearMap.set(y, entry);

        m++;
        if (m > 12) {
          m = 1;
          y++;
        }
      }

      periodDetails.push({
        id: p.id,
        months: pMonths,
        preMonths: pPreMonths,
        from2014Months: pFrom2014Months,
        nominalTotal: CK.toSafeIntegerOrThrow(pNominalBig),
        indexedTotal: CK.toSafeIntegerOrThrow(CK.divRoundBigInt(pIndexedX100, 100n, 'HALF_UP')),
        minFactor: Number.isFinite(minFactorX100) ? minFactorX100 / 100 : 1,
        maxFactor: maxFactorX100 > 0 ? maxFactorX100 / 100 : 1
      });
    }

    const mbqtlBig = totalMonths > 0
      ? CK.divRoundBigInt(totalIndexedX100Big, BigInt(totalMonths) * 100n, 'HALF_UP')
      : 0n;
    const totalIndexedWholeBig = totalIndexedX100Big / 100n;
    const totalIndexedRemBig = totalIndexedX100Big % 100n;

    // Statutory Law 41/2024/QH15 formula delegated to compiled calculator-kit engine
    const evalDate = tableYear === '2025' ? '2025-12-31' : '2026-12-31';
    const core = engine.evaluate({
      avgIndexedSalaryVnd: mbqtlBig.toString(),
      monthsPre2014: String(pre2014Months),
      monthsPost2014: String(from2014Months),
      useCustomTotal: true,
      totalIndexedSalaryVnd: totalIndexedWholeBig.toString(),
      totalIndexedHundredths: totalIndexedRemBig.toString()
    }, { evaluationDate: evalDate });

    if (!core || !core.actionsAllowed) {
      throw new Error(`calculator-kit evaluation failed: ${core?.reason || 'unknown'}`);
    }

    const o = core.snapshot.outputs;
    const yearBreakdown = [...yearMap.values()]
      .sort((a, b) => a.year - b.year)
      .map(item => ({
        year: item.year,
        months: item.months,
        nominal: CK.toSafeIntegerOrThrow(item.nominalBig),
        indexed: Number(item.indexedX100Big) / 100,
        factor: item.factor
      }));

    return {
      config,
      ruleSetId: core.snapshot.ruleSetId,
      evaluationDate: core.snapshot.evaluationDate,
      tableYear,
      status: o.statusCode,
      totalMonths: CK.toSafeIntegerOrThrow(o.totalMonths),
      pre2014Months,
      from2014Months,
      preWholeYears: CK.toSafeIntegerOrThrow(o.preYears),
      preOddMonths: CK.toSafeIntegerOrThrow(o.preOddMonths),
      adjustedFrom2014Months: CK.toSafeIntegerOrThrow(o.effPostMonths),
      from2014WholeYears: CK.toSafeIntegerOrThrow(o.postFullYears),
      from2014OddMonths: CK.toSafeIntegerOrThrow(o.postOddMonths),
      roundedOddYears: CK.toSafeIntegerOrThrow(o.roundedOddTenths) / 10,
      effectivePreYears: CK.toSafeIntegerOrThrow(o.preYears),
      effectiveFrom2014Years: CK.toSafeIntegerOrThrow(o.postRoundedYearsTenths) / 10,
      underOneYear: Boolean(o.underOneYear),
      overlapMonths,
      totalNominalSalary: CK.toSafeIntegerOrThrow(totalNominalBig),
      totalIndexedSalary: CK.toSafeIntegerOrThrow(CK.divRoundBigInt(totalIndexedX100Big, 100n, 'HALF_UP')),
      mbqtl: CK.toSafeIntegerOrThrow(mbqtlBig),
      preAmount: CK.toSafeIntegerOrThrow(o.preAmountVnd),
      from2014Amount: CK.toSafeIntegerOrThrow(o.postAmountVnd),
      totalAmount: CK.toSafeIntegerOrThrow(o.lumpSumVnd),
      equivalentMonths: CK.toSafeIntegerOrThrow(o.equivalentMonthsX100) / 100,
      periodDetails,
      yearBreakdown
    };
  }

  const api = {
    LAW_META,
    STORAGE_KEYS,
    CPI_TABLES,
    CPI_TABLES_X100,
    DEFAULT_PERIODS,
    MIN_YEAR,
    MAX_YEAR,
    MAX_SALARY,
    getCpiFactor,
    getCpiFactorX100,
    parseSalaryDraft,
    normalizePeriod,
    normalizeState,
    isValidPersistedState,
    roundOddMonthsToYears,
    checkReviewDue,
    computeFromSummary,
    calculateBhxh
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.VnBhxhCalc = api;
    // Preserve global bindings used directly by app.js and legacy inline scripts.
    root.LAW_META = LAW_META;
    root.CPI_TABLES = CPI_TABLES;
    root.DEFAULT_PERIODS = DEFAULT_PERIODS;
    root.MIN_YEAR = MIN_YEAR;
    root.MAX_YEAR = MAX_YEAR;
    root.MAX_SALARY = MAX_SALARY;
    root.getCpiFactor = getCpiFactor;
    root.parseSalaryDraft = parseSalaryDraft;
    root.normalizePeriod = normalizePeriod;
    root.normalizeState = normalizeState;
    root.isValidPersistedState = isValidPersistedState;
    root.roundOddMonthsToYears = roundOddMonthsToYears;
    root.checkReviewDue = checkReviewDue;
    root.computeFromSummary = computeFromSummary;
    root.calculateBhxh = calculateBhxh;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
