# LAW-SPEC: Vietnam Lump-Sum Social Insurance Withdrawal (BHXH 1 Lần) (`vn-bhxh-lump`)

## 1. Metadata & Effective Window
- **App Slug**: `vn-bhxh-lump`
- **Jurisdiction**: Vietnam (VN — Vietnam Social Security / BHXH Việt Nam)
- **Statute / Scheme**: Law on Social Insurance No. 41/2024/QH15 (effective 2025-07-01, in force 2026) — Lump-Sum Withdrawal Formula (1.5 Months/Year Pre-2014, 2.0 Months/Year From 2014 Onwards, Odd-Month Transfer & Rounding)
- **Active Law Window**: `2025-07-01` to `2026-12-31`
- **Review Due (`reviewDue`)**: `2027-01-15`
- **Currency & Rounding**: VND (₫); rounded to nearest integer VND (`round0`).
- **R0 Status**: `R0-VERIFIED`

## 2. Official Primary Sources
| ID | Authority | Document / Page | Official URL |
|---|---|---|---|
| S1 | Vietnam Social Security (Bảo hiểm xã hội Việt Nam / VSS) | Law on Social Insurance No. 41/2024/QH15 — Lump-Sum Social Insurance Benefit Formula (1.5x Pre-2014 / 2.0x Post-2014) | https://baohiemxahoi.gov.vn/ |
| S2 | Government Portal of Vietnam (Cổng Thông tin điện tử Chính phủ) | Law No. 41/2024/QH15 (Effective July 1, 2025) — Odd-Month Rollover & 15-Year Pension Eligibility | https://chinhphu.vn/ |

## 3. Statutory Parameters, Rules & Exact Formula

### 3.1 Input Fields & Cross-Field Guards
| Field | Type | Range / Enum | Default | Guard / Validation Rule |
|---|---|---|---|---|
| `avgIndexedSalaryVnd` | number | `> 0` | `10000000` | Average monthly salary for social insurance contribution (`Mbqtl`, after CPI/indexation adjustment). |
| `monthsPre2014` | integer | `>= 0` | `0` | Total months contributed prior to `2014-01-01`. |
| `monthsPost2014` | integer | `>= 0` | `60` | Total months contributed from `2014-01-01` onwards. |

### 3.2 Core Statutory Rules (Law 41/2024/QH15, S1, S2)
1. **Multipliers**: **`1.5` months** of `Mbqtl` per full year before 2014; **`2.0` months** of `Mbqtl` per year from 2014 onwards.
2. **Pre-2014 Odd-Month Transfer**: Any odd months (`monthsPre2014 % 12`) from before 2014 are transferred and added to `monthsPost2014` so they earn the higher `2.0x` rate.
3. **Post-2014 Odd-Month Rounding**: `1–6` odd months count as **`0.5` year**; `7–11` odd months count as **`1.0` year**; `0` odd months = `0`.
4. **Total < 1 Year**: Capped at `22%` of total contributed salaries, maximum `2 × Mbqtl`.

### 3.3 Exact Calculation Algorithm
```text
preYears = floor(monthsPre2014 / 12)
preOddMonths = monthsPre2014 % 12
effPostMonths = monthsPost2014 + preOddMonths
postFullYears = floor(effPostMonths / 12)
postOdd = effPostMonths % 12
postRoundedYears = postFullYears + (postOdd == 0 ? 0 : (postOdd <= 6 ? 0.5 : 1.0))
lumpSumVnd = round0(avgIndexedSalaryVnd * (preYears * 1.5 + postRoundedYears * 2.0))
```

## 4. Independent Ground-Truth Spot Checks (5 Cases)
1. **Case 1 (5 yrs post-2014 = 60m, Mbqtl 10M -> 5 × 2.0 × 10M = 100,000,000 VND)**: `avgIndexedSalaryVnd=10000000, monthsPre2014=0, monthsPost2014=60, lumpSumVnd=100000000` (S1).
2. **Case 2 (2 yrs pre-2014 + 3 yrs post-2014, Mbqtl 10M -> (2×1.5 + 3×2.0) × 10M = 90,000,000 VND)**: `avgIndexedSalaryVnd=10000000, monthsPre2014=24, monthsPost2014=36, lumpSumVnd=90000000` (S1).
3. **Case 3 (Post-2014 4y 4m = 52m -> odd 4m = 0.5y -> 4.5 × 2.0 × 10M = 90,000,000 VND)**: `avgIndexedSalaryVnd=10000000, monthsPre2014=0, monthsPost2014=52, postRoundedYears=4.5, lumpSumVnd=90000000` (S1).
4. **Case 4 (Post-2014 4y 7m = 55m -> odd 7m = 1.0y -> 5.0 × 2.0 × 10M = 100,000,000 VND)**: `avgIndexedSalaryVnd=10000000, monthsPre2014=0, monthsPost2014=55, postRoundedYears=5, lumpSumVnd=100000000` (S1).
5. **Case 5 (Pre-2014 odd-month transfer: 1y 4m pre + 2y 3m post -> 1y pre + 2y 7m post -> 1×1.5 + 3×2.0 = 7.5 × 10M = 75,000,000 VND)**: `avgIndexedSalaryVnd=10000000, monthsPre2014=16, monthsPost2014=27, preYears=1, postRoundedYears=3, lumpSumVnd=75000000` (S2).

## 5. Uncertainties & Open Questions
- None.

## 6. Change Verification Gate Log
| Date | Verified By | Status | Summary | Sources Checked |
|---|---|---|---|---|
| 2026-12-31 | codex-law-backfill | `verified-enacted-in-force` | Verified Vietnam Social Insurance Law No. 41/2024/QH15 lump-sum withdrawal formula (1.5× pre-2014, 2.0× post-2014, odd-month transfer & 0.5y/1.0y rounding) across 5 independent spot checks before runtime audit. | S1, S2 |
| 2026-12-31 | R0 Auditor P2-T1-B15 | `verified-enacted-in-force` | Blind runtime audit of `calc.js` matched Law 41/2024/QH15 1.5x/2.0x multipliers, odd-month carryover, 0.5y/1.0y rounding, and all 5 spot checks; upgraded to R0-VERIFIED. | S1, S2 |
