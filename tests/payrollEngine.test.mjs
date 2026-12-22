import test from "node:test";
import assert from "node:assert/strict";
import {
  RATES_2027,
  getHourlyRate,
  calculateEmployeeAnnualCost,
  compareWageShift2026Vs2027,
} from "../src/lib/payrollEngine.mjs";

test("April 2027 statutory minimum wage rates match confirmed values", () => {
  assert.equal(getHourlyRate("21+", 2027), 13.21);
  assert.equal(getHourlyRate("18-20", 2027), 11.27);
  assert.equal(getHourlyRate("16-17", 2027), 8.31);
  assert.equal(getHourlyRate("apprentice", 2027), 8.31);
  assert.equal(RATES_2027.accommodationOffsetDaily, 11.53);
});

test("Employer NI (15% > £5k) and 3% qualifying pension compute accurately", () => {
  const res = calculateEmployeeAnnualCost({
    hourlyRate: 13.21,
    hoursPerWeek: 40,
    weeksPerYear: 52,
    includePension: true,
  });
  // baseGross = 27476.80
  assert.ok(Math.abs(res.baseGross - 27476.8) < 0.01);
  assert.ok(Math.abs(res.employerNi - (27476.8 - 5000) * 0.15) < 0.01);
  assert.ok(Math.abs(res.employerPension - (27476.8 - 6240) * 0.03) < 0.01);
  assert.ok(res.effectiveHourlyCost > 13.21);
});

test("Rolled-up holiday pay adds 12.07% and increases Employer NI base", () => {
  const noHol = calculateEmployeeAnnualCost({ hourlyRate: 13.21, hoursPerWeek: 20, includeRolledUpHoliday: false });
  const withHol = calculateEmployeeAnnualCost({ hourlyRate: 13.21, hoursPerWeek: 20, includeRolledUpHoliday: true });
  assert.ok(Math.abs(withHol.holidayPay - noHol.baseGross * 0.1207) < 0.01);
  assert.ok(withHol.employerNi > noHol.employerNi);
});

test("compareWageShift2026Vs2027 handles Employment Allowance and headcount", () => {
  const cmp = compareWageShift2026Vs2027({
    ageBand: "21+",
    hoursPerWeek: 37.5,
    headcount: 5,
    employmentAllowanceEligible: false,
  });
  assert.equal(cmp.rate2027, 13.21);
  assert.ok(cmp.annualIncrease > 5000);
  const withEa = compareWageShift2026Vs2027({
    ageBand: "21+",
    hoursPerWeek: 37.5,
    headcount: 5,
    employmentAllowanceEligible: true,
  });
  assert.ok(withEa.teamTotal2027 < cmp.teamTotal2027);
});
