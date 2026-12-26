'use strict';

// Official Vietnam Social Insurance (BHXH) CPI adjustment coefficients (hệ số trượt giá).
// 2026: Công văn 340/BHXH-CSXH (Nghị định 158/2025/NĐ-CP & 159/2025/NĐ-CP).
// 2025: Thông tư 01/2025/TT-BLĐTBXH.
const CPI_TABLES = Object.freeze({
  '2026': Object.freeze({
    pre1995: 5.81,
    1995: 4.91, 1996: 4.65, 1997: 4.50, 1998: 4.18, 1999: 4.01,
    2000: 4.07, 2001: 4.09, 2002: 3.94, 2003: 3.81, 2004: 3.54,
    2005: 3.27, 2006: 3.05, 2007: 2.81, 2008: 2.29, 2009: 2.14,
    2010: 1.96, 2011: 1.65, 2012: 1.51, 2013: 1.42, 2014: 1.36,
    2015: 1.36, 2016: 1.32, 2017: 1.28, 2018: 1.23, 2019: 1.20,
    2020: 1.16, 2021: 1.14, 2022: 1.11, 2023: 1.07, 2024: 1.03,
    2025: 1.00, 2026: 1.00
  }),
  '2025': Object.freeze({
    pre1995: 5.63,
    1995: 4.78, 1996: 4.51, 1997: 4.37, 1998: 4.06, 1999: 3.89,
    2000: 3.95, 2001: 3.97, 2002: 3.82, 2003: 3.70, 2004: 3.43,
    2005: 3.17, 2006: 2.95, 2007: 2.72, 2008: 2.21, 2009: 2.07,
    2010: 1.90, 2011: 1.60, 2012: 1.47, 2013: 1.37, 2014: 1.32,
    2015: 1.31, 2016: 1.28, 2017: 1.23, 2018: 1.19, 2019: 1.16,
    2020: 1.12, 2021: 1.10, 2022: 1.07, 2023: 1.04, 2024: 1.00,
    2025: 1.00, 2026: 1.00
  })
});

const MIN_YEAR = 1990;
const MAX_YEAR = 2026;
const MAX_SALARY = 500000000;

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

function getCpiFactor(year, tableYear = '2026') {
  const table = CPI_TABLES[tableYear === '2025' ? '2025' : '2026'];
  const y = Math.trunc(Number(year));
  if (!Number.isFinite(y) || y < 1995) return table.pre1995;
  if (y > 2026) return 1.00;
  return table[y] ?? 1.00;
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

function roundOddMonthsToYears(oddMonths) {
  if (oddMonths <= 0) return 0;
  if (oddMonths <= 6) return 0.5;
  return 1.0;
}

function calculateBhxh(rawState) {
  const config = normalizeState(rawState);
  const tableYear = config.tableYear;

  let totalMonths = 0;
  let pre2014Months = 0;
  let from2014Months = 0;
  let totalNominalSalary = 0;
  let totalIndexedSalary = 0;
  let overlapMonths = 0;

  const seenMonths = new Set();
  const yearMap = new Map();
  const periodDetails = [];

  for (const p of config.periods) {
    let pMonths = 0;
    let pIndexed = 0;
    let pNominal = 0;
    let pPreMonths = 0;
    let pFrom2014Months = 0;
    let minFactor = Infinity;
    let maxFactor = 0;

    let y = p.startYear;
    let m = p.startMonth;
    const endIdx = p.endYear * 12 + p.endMonth;

    while (y * 12 + m <= endIdx) {
      const monthKey = y * 12 + m;
      if (seenMonths.has(monthKey)) overlapMonths++;
      else seenMonths.add(monthKey);

      const factor = getCpiFactor(y, tableYear);
      const indexed = p.salary * factor;

      pMonths++;
      totalMonths++;
      pNominal += p.salary;
      totalNominalSalary += p.salary;
      pIndexed += indexed;
      totalIndexedSalary += indexed;

      if (y < 2014) {
        pPreMonths++;
        pre2014Months++;
      } else {
        pFrom2014Months++;
        from2014Months++;
      }

      if (factor < minFactor) minFactor = factor;
      if (factor > maxFactor) maxFactor = factor;

      const entry = yearMap.get(y) || { year: y, months: 0, nominal: 0, indexed: 0, factor };
      entry.months++;
      entry.nominal += p.salary;
      entry.indexed += indexed;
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
      nominalTotal: Math.round(pNominal),
      indexedTotal: Math.round(pIndexed),
      minFactor: Number.isFinite(minFactor) ? minFactor : 1,
      maxFactor: maxFactor || 1
    });
  }

  const mbqtl = totalMonths > 0 ? Math.round(totalIndexedSalary / totalMonths) : 0;

  // Law on Social Insurance 41/2024/QH15 (Clause 3 Art. 70 & Clause 6 Art. 5):
  // Odd months before 2014 are carried forward into the 2014+ period before rounding.
  const preWholeYears = Math.floor(pre2014Months / 12);
  const preOddMonths = pre2014Months % 12;
  const adjustedFrom2014Months = from2014Months + preOddMonths;
  const from2014WholeYears = Math.floor(adjustedFrom2014Months / 12);
  const from2014OddMonths = adjustedFrom2014Months % 12;
  const roundedOddYears = roundOddMonthsToYears(from2014OddMonths);

  const effectivePreYears = preWholeYears;
  const effectiveFrom2014Years = from2014WholeYears + roundedOddYears;
  const underOneYear = totalMonths > 0 && totalMonths < 12;

  let preAmount = 0;
  let from2014Amount = 0;
  let totalAmount = 0;
  let equivalentMonths = 0;

  if (totalMonths === 0) {
    totalAmount = 0;
  } else if (underOneYear) {
    // Under 12 months: 22% of indexed salaries contributed, capped at 2x MBQTL.
    const rawUnder = Math.round(0.22 * totalIndexedSalary);
    const capUnder = Math.round(2 * mbqtl);
    totalAmount = Math.min(rawUnder, capUnder);
    from2014Amount = totalAmount;
    equivalentMonths = mbqtl > 0 ? +(totalAmount / mbqtl).toFixed(2) : 0;
  } else {
    preAmount = Math.round(effectivePreYears * 1.5 * mbqtl);
    from2014Amount = Math.round(effectiveFrom2014Years * 2.0 * mbqtl);
    totalAmount = preAmount + from2014Amount;
    equivalentMonths = +(effectivePreYears * 1.5 + effectiveFrom2014Years * 2.0).toFixed(2);
  }

  const yearBreakdown = [...yearMap.values()].sort((a, b) => a.year - b.year);
  const status = totalMonths === 0 ? 'empty' : underOneYear ? 'under1y' : 'standard';

  return {
    config,
    tableYear,
    status,
    totalMonths,
    pre2014Months,
    from2014Months,
    preWholeYears,
    preOddMonths,
    adjustedFrom2014Months,
    from2014WholeYears,
    from2014OddMonths,
    roundedOddYears,
    effectivePreYears,
    effectiveFrom2014Years,
    underOneYear,
    overlapMonths,
    totalNominalSalary: Math.round(totalNominalSalary),
    totalIndexedSalary: Math.round(totalIndexedSalary),
    mbqtl,
    preAmount,
    from2014Amount,
    totalAmount,
    equivalentMonths,
    periodDetails,
    yearBreakdown
  };
}

if (typeof module !== 'undefined') {
  module.exports = {
    CPI_TABLES,
    DEFAULT_PERIODS,
    MIN_YEAR,
    MAX_YEAR,
    getCpiFactor,
    normalizePeriod,
    normalizeState,
    roundOddMonthsToYears,
    calculateBhxh
  };
}
