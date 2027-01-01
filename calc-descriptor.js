'use strict';
// Auto-generated calculator-kit descriptor payload for classic script & CommonJS adapters.
(function (root) {
  const descriptor = Object.freeze({
  "schemaVersion": "1.0.0",
  "id": "vn-bhxh-lump",
  "revision": "1.0.0",
  "mode": "production",
  "templates": [
    "A",
    "D"
  ],
  "crossPeriodPolicy": "eventDate",
  "LAW_META": {
    "region": "VN",
    "jurisdiction": "VN-National",
    "taxYear": 2026,
    "effectiveFrom": "2025-07-01",
    "effectiveTo": "2026-12-31",
    "reviewDue": "2027-01-15",
    "authority": "Vietnam Social Security (BHXH Việt Nam) · Law 41/2024/QH15",
    "officialUrl": "https://baohiemxahoi.gov.vn/",
    "checkedAt": "2026-12-31",
    "timeZone": "Asia/Ho_Chi_Minh",
    "sources": [
      "Law on Social Insurance No. 41/2024/QH15 (effective 2025-07-01): 1.5x/yr pre-2014, 2.0x/yr from 2014+, pre-2014 odd-month transfer, 1-6m=0.5y / 7-11m=1.0y rounding, <12m 22% capped at 2x MBQTL",
      "Công văn 340/BHXH-CSXH (2026 CPI adjustment coefficients under Decrees 158 & 159/2025/NĐ-CP)",
      "Thông tư 01/2025/TT-BLĐTBXH (2025 CPI adjustment coefficients)"
    ],
    "exclusions": [
      "Excludes state budget subsidies for voluntary social insurance and sector-specific early retirement eligibility assessments"
    ],
    "assumptions": [
      "Computed from entered contribution periods and selected official 2025/2026 CPI adjustment table; confirm exact payout via VssID or BHXH Việt Nam"
    ]
  },
  "ruleSets": [
    {
      "id": "vn-bhxh-41-2024-qh15",
      "from": "2025-07-01",
      "toExclusive": "2027-01-01",
      "paramsRef": "vn2026"
    }
  ],
  "format": {
    "currency": "VND",
    "moneyDigits": 0,
    "decimal": ".",
    "group": ",",
    "date": "YYYY-MM-DD",
    "rounding": "HALF_UP"
  },
  "inputs": [
    {
      "id": "avgIndexedSalaryVnd",
      "type": "integer",
      "min": "0",
      "max": "5000000000",
      "default": "10000000",
      "privacy": "private",
      "required": true
    },
    {
      "id": "monthsPre2014",
      "type": "integer",
      "min": "0",
      "max": "12000",
      "default": "0",
      "privacy": "public",
      "required": true
    },
    {
      "id": "monthsPost2014",
      "type": "integer",
      "min": "0",
      "max": "12000",
      "default": "60",
      "privacy": "public",
      "required": true
    },
    {
      "id": "useCustomTotal",
      "type": "boolean",
      "default": false,
      "privacy": "public",
      "required": false
    },
    {
      "id": "totalIndexedSalaryVnd",
      "type": "integer",
      "min": "0",
      "max": "50000000000000",
      "default": "0",
      "privacy": "private",
      "required": false,
      "emptyValue": "0"
    },
    {
      "id": "totalIndexedHundredths",
      "type": "integer",
      "min": "0",
      "max": "99",
      "default": "0",
      "privacy": "private",
      "required": false,
      "emptyValue": "0"
    }
  ],
  "presets": [
    {
      "id": "case-1-post-5y",
      "kind": "official",
      "values": {
        "avgIndexedSalaryVnd": "10000000",
        "monthsPre2014": "0",
        "monthsPost2014": "60",
        "useCustomTotal": false,
        "totalIndexedSalaryVnd": "0",
        "totalIndexedHundredths": "0"
      }
    },
    {
      "id": "case-5-carryover",
      "kind": "official",
      "values": {
        "avgIndexedSalaryVnd": "10000000",
        "monthsPre2014": "16",
        "monthsPost2014": "27",
        "useCustomTotal": false,
        "totalIndexedSalaryVnd": "0",
        "totalIndexedHundredths": "0"
      }
    }
  ],
  "params": {
    "vn2026": {
      "monthsPerYear": "12",
      "preMultiplierNum": "3",
      "preMultiplierDen": "2",
      "under1yRateNum": "22",
      "under1yRateDen": "100",
      "under1yCapMonths": "2",
      "maxSalaryVnd": "5000000000",
      "maxMonthsPerBucket": "12000",
      "oddMonthRounding": [
        {
          "min": "0",
          "max": "0",
          "value": "0"
        },
        {
          "min": "1",
          "max": "6",
          "value": "5"
        },
        {
          "min": "7",
          "max": "11",
          "value": "10"
        }
      ]
    }
  },
  "nodes": [
    {
      "id": "checkedSalary",
      "op": "round.clamp",
      "args": [
        "$in.avgIndexedSalaryVnd"
      ],
      "errorField": "avgIndexedSalaryVnd",
      "hardMin": {
        "int": "0"
      },
      "hardMax": "$p.maxSalaryVnd"
    },
    {
      "id": "checkedPreMonths",
      "op": "round.clamp",
      "args": [
        "$in.monthsPre2014"
      ],
      "errorField": "monthsPre2014",
      "hardMin": {
        "int": "0"
      },
      "hardMax": "$p.maxMonthsPerBucket"
    },
    {
      "id": "checkedPostMonths",
      "op": "round.clamp",
      "args": [
        "$in.monthsPost2014"
      ],
      "errorField": "monthsPost2014",
      "hardMin": {
        "int": "0"
      },
      "hardMax": "$p.maxMonthsPerBucket"
    },
    {
      "id": "totalMonths",
      "op": "math.add",
      "args": [
        "$n.checkedPreMonths",
        "$n.checkedPostMonths"
      ]
    },
    {
      "id": "preYears",
      "op": "math.divRound",
      "args": [
        "$n.checkedPreMonths",
        "$p.monthsPerYear"
      ],
      "rounding": "FLOOR"
    },
    {
      "id": "preYearsInMonths",
      "op": "math.mul",
      "args": [
        "$n.preYears",
        "$p.monthsPerYear"
      ]
    },
    {
      "id": "preOddMonths",
      "op": "math.sub",
      "args": [
        "$n.checkedPreMonths",
        "$n.preYearsInMonths"
      ]
    },
    {
      "id": "effPostMonths",
      "op": "math.add",
      "args": [
        "$n.checkedPostMonths",
        "$n.preOddMonths"
      ]
    },
    {
      "id": "postFullYears",
      "op": "math.divRound",
      "args": [
        "$n.effPostMonths",
        "$p.monthsPerYear"
      ],
      "rounding": "FLOOR"
    },
    {
      "id": "postYearsInMonths",
      "op": "math.mul",
      "args": [
        "$n.postFullYears",
        "$p.monthsPerYear"
      ]
    },
    {
      "id": "postOddMonths",
      "op": "math.sub",
      "args": [
        "$n.effPostMonths",
        "$n.postYearsInMonths"
      ]
    },
    {
      "id": "roundedOddTenths",
      "op": "lookup.range",
      "args": [
        "$p.oddMonthRounding",
        "$n.postOddMonths"
      ],
      "field": "value"
    },
    {
      "id": "roundedOddHalf",
      "op": "math.divRound",
      "args": [
        "$n.roundedOddTenths",
        {
          "int": "5"
        }
      ],
      "rounding": "FLOOR"
    },
    {
      "id": "postFullHalf",
      "op": "math.mul",
      "args": [
        "$n.postFullYears",
        {
          "int": "2"
        }
      ]
    },
    {
      "id": "postHalfUnits",
      "op": "math.add",
      "args": [
        "$n.postFullHalf",
        "$n.roundedOddHalf"
      ]
    },
    {
      "id": "postFullTenths",
      "op": "math.mul",
      "args": [
        "$n.postFullYears",
        {
          "int": "10"
        }
      ]
    },
    {
      "id": "postRoundedYearsTenths",
      "op": "math.add",
      "args": [
        "$n.postFullTenths",
        "$n.roundedOddTenths"
      ]
    },
    {
      "id": "isEmpty",
      "op": "logic.eq",
      "args": [
        "$n.totalMonths",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "isGt0",
      "op": "logic.gt",
      "args": [
        "$n.totalMonths",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "isLt12",
      "op": "logic.lt",
      "args": [
        "$n.totalMonths",
        "$p.monthsPerYear"
      ]
    },
    {
      "id": "underOneYear",
      "op": "logic.and",
      "args": [
        "$n.isGt0",
        "$n.isLt12"
      ]
    },
    {
      "id": "preTimesSalary",
      "op": "math.mul",
      "args": [
        "$n.preYears",
        "$n.checkedSalary"
      ]
    },
    {
      "id": "stdPreAmount",
      "op": "math.mulDivRound",
      "args": [
        "$n.preTimesSalary",
        "$p.preMultiplierNum",
        "$p.preMultiplierDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "stdPostAmount",
      "op": "math.mul",
      "args": [
        "$n.postHalfUnits",
        "$n.checkedSalary"
      ]
    },
    {
      "id": "stdTotalAmount",
      "op": "math.add",
      "args": [
        "$n.stdPreAmount",
        "$n.stdPostAmount"
      ]
    },
    {
      "id": "defaultTotalIndexedVnd",
      "op": "math.mul",
      "args": [
        "$n.checkedSalary",
        "$n.totalMonths"
      ]
    },
    {
      "id": "defaultTotalIndexedX100",
      "op": "math.mul",
      "args": [
        "$n.defaultTotalIndexedVnd",
        {
          "int": "100"
        }
      ]
    },
    {
      "id": "customWholeX100",
      "op": "math.mul",
      "args": [
        "$in.totalIndexedSalaryVnd",
        {
          "int": "100"
        }
      ]
    },
    {
      "id": "customTotalIndexedX100",
      "op": "math.add",
      "args": [
        "$n.customWholeX100",
        "$in.totalIndexedHundredths"
      ]
    },
    {
      "id": "effectiveTotalIndexedX100",
      "op": "logic.if",
      "args": [
        "$in.useCustomTotal",
        "$n.customTotalIndexedX100",
        "$n.defaultTotalIndexedX100"
      ]
    },
    {
      "id": "underRateDenX100",
      "op": "math.mul",
      "args": [
        "$p.under1yRateDen",
        {
          "int": "100"
        }
      ]
    },
    {
      "id": "rawUnder1yVnd",
      "op": "math.mulDivRound",
      "args": [
        "$n.effectiveTotalIndexedX100",
        "$p.under1yRateNum",
        "$n.underRateDenX100"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "capUnder1yVnd",
      "op": "math.mul",
      "args": [
        "$p.under1yCapMonths",
        "$n.checkedSalary"
      ]
    },
    {
      "id": "under1yTotalVnd",
      "op": "math.min",
      "args": [
        "$n.rawUnder1yVnd",
        "$n.capUnder1yVnd"
      ]
    },
    {
      "id": "preAmountNonEmpty",
      "op": "logic.if",
      "args": [
        "$n.underOneYear",
        {
          "int": "0"
        },
        "$n.stdPreAmount"
      ]
    },
    {
      "id": "preAmountVnd",
      "op": "logic.if",
      "args": [
        "$n.isEmpty",
        {
          "int": "0"
        },
        "$n.preAmountNonEmpty"
      ]
    },
    {
      "id": "postAmountNonEmpty",
      "op": "logic.if",
      "args": [
        "$n.underOneYear",
        "$n.under1yTotalVnd",
        "$n.stdPostAmount"
      ]
    },
    {
      "id": "postAmountVnd",
      "op": "logic.if",
      "args": [
        "$n.isEmpty",
        {
          "int": "0"
        },
        "$n.postAmountNonEmpty"
      ]
    },
    {
      "id": "lumpSumNonEmpty",
      "op": "logic.if",
      "args": [
        "$n.underOneYear",
        "$n.under1yTotalVnd",
        "$n.stdTotalAmount"
      ]
    },
    {
      "id": "lumpSumVnd",
      "op": "logic.if",
      "args": [
        "$n.isEmpty",
        {
          "int": "0"
        },
        "$n.lumpSumNonEmpty"
      ]
    },
    {
      "id": "preEqMonthsX100",
      "op": "math.mul",
      "args": [
        "$n.preYears",
        {
          "int": "150"
        }
      ]
    },
    {
      "id": "postEqMonthsX100",
      "op": "math.mul",
      "args": [
        "$n.postHalfUnits",
        {
          "int": "100"
        }
      ]
    },
    {
      "id": "stdEqMonthsX100",
      "op": "math.add",
      "args": [
        "$n.preEqMonthsX100",
        "$n.postEqMonthsX100"
      ]
    },
    {
      "id": "hasPositiveSalary",
      "op": "logic.gt",
      "args": [
        "$n.checkedSalary",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "underEqDivX100",
      "op": "math.mulDivRound",
      "args": [
        "$n.under1yTotalVnd",
        {
          "int": "100"
        },
        "$n.checkedSalary"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "underEqRawX100",
      "op": "logic.if",
      "args": [
        "$n.hasPositiveSalary",
        "$n.underEqDivX100",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "eqMonthsNonEmptyX100",
      "op": "logic.if",
      "args": [
        "$n.underOneYear",
        "$n.underEqRawX100",
        "$n.stdEqMonthsX100"
      ]
    },
    {
      "id": "equivalentMonthsX100",
      "op": "logic.if",
      "args": [
        "$n.isEmpty",
        {
          "int": "0"
        },
        "$n.eqMonthsNonEmptyX100"
      ]
    },
    {
      "id": "statusNonEmpty",
      "op": "logic.if",
      "args": [
        "$n.underOneYear",
        {
          "literal": "under1y"
        },
        {
          "literal": "standard"
        }
      ]
    },
    {
      "id": "statusCode",
      "op": "logic.if",
      "args": [
        "$n.isEmpty",
        {
          "literal": "empty"
        },
        "$n.statusNonEmpty"
      ]
    }
  ],
  "outputs": [
    {
      "id": "statusCode",
      "ref": "$n.statusCode",
      "type": "string"
    },
    {
      "id": "totalMonths",
      "ref": "$n.totalMonths",
      "type": "integer"
    },
    {
      "id": "preYears",
      "ref": "$n.preYears",
      "type": "integer"
    },
    {
      "id": "preOddMonths",
      "ref": "$n.preOddMonths",
      "type": "integer"
    },
    {
      "id": "effPostMonths",
      "ref": "$n.effPostMonths",
      "type": "integer"
    },
    {
      "id": "postFullYears",
      "ref": "$n.postFullYears",
      "type": "integer"
    },
    {
      "id": "postOddMonths",
      "ref": "$n.postOddMonths",
      "type": "integer"
    },
    {
      "id": "roundedOddTenths",
      "ref": "$n.roundedOddTenths",
      "type": "integer"
    },
    {
      "id": "postRoundedYearsTenths",
      "ref": "$n.postRoundedYearsTenths",
      "type": "integer"
    },
    {
      "id": "underOneYear",
      "ref": "$n.underOneYear",
      "type": "boolean"
    },
    {
      "id": "rawUnder1yVnd",
      "ref": "$n.rawUnder1yVnd",
      "type": "money"
    },
    {
      "id": "capUnder1yVnd",
      "ref": "$n.capUnder1yVnd",
      "type": "money"
    },
    {
      "id": "preAmountVnd",
      "ref": "$n.preAmountVnd",
      "type": "money"
    },
    {
      "id": "postAmountVnd",
      "ref": "$n.postAmountVnd",
      "type": "money"
    },
    {
      "id": "lumpSumVnd",
      "ref": "$n.lumpSumVnd",
      "type": "money"
    },
    {
      "id": "equivalentMonthsX100",
      "ref": "$n.equivalentMonthsX100",
      "type": "integer"
    }
  ],
  "layout": {
    "blocks": [
      {
        "type": "header"
      },
      {
        "type": "quickInputs"
      },
      {
        "type": "kpi",
        "refs": [
          "lumpSumVnd",
          "preAmountVnd",
          "postAmountVnd"
        ]
      },
      {
        "type": "chart"
      },
      {
        "type": "actions"
      },
      {
        "type": "sources"
      }
    ],
    "mobileTabs": [
      "input",
      "result",
      "detail"
    ]
  },
  "privacy": {
    "storage": "optIn",
    "share": "none",
    "shareFields": [],
    "allowSensitiveShare": false
  },
  "oracles": {
    "manifest": "tools/oracles/index.json",
    "required": [
      "LAW-SPEC-CASE-1",
      "LAW-SPEC-CASE-2",
      "LAW-SPEC-CASE-3",
      "LAW-SPEC-CASE-4",
      "LAW-SPEC-CASE-5",
      "LAW-SPEC-UNDER1Y-5M",
      "LAW-SPEC-UNDER1Y-11M-CAP",
      "LAW-SPEC-ODD-6M-BOUNDARY",
      "LAW-SPEC-PRE-ODD-CARRY-12M",
      "LAW-SPEC-EMPTY-0M"
    ]
  },
  "acceptance": {
    "capabilities": [
      "amount",
      "boundary",
      "field"
    ],
    "print": false,
    "offline": true
  }
});
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = descriptor;
  } else {
    root.CalculatorDescriptor = descriptor;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
