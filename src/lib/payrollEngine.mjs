/**
 * PayShift UK — April 2027 Small Employer True Cost Engine
 * Models UK National Minimum/Living Wage (2026/27 vs 1 April 2027 confirmed rates),
 * Employer Class 1 NIC (15% above £5,000 secondary threshold),
 * Auto-Enrolment qualifying earnings pension (3% between £6,240 and £50,270),
 * and optional rolled-up holiday pay (12.07%).
 */

export const RATES_2027 = {
  nlw21Plus: 13.21,
  dev18to20: 11.27,
  under18OrApprentice: 8.31,
  accommodationOffsetDaily: 11.53,
};

export const RATES_2026 = {
  nlw21Plus: 12.71, // 50p below £13.21 (confirmed 3.9% rise)
  dev18to20: 10.60,
  under18OrApprentice: 7.80,
};

export const EMPLOYER_NI_RATE = 0.15;
export const EMPLOYER_NI_THRESHOLD = 5000;
export const PENSION_EMPLOYER_RATE = 0.03;
export const PENSION_LOWER_BAND = 6240;
export const PENSION_UPPER_BAND = 50270;
export const ROLLED_UP_HOLIDAY_RATE = 0.1207;

export function getHourlyRate(ageBand, year = 2027) {
  const table = year === 2027 ? RATES_2027 : RATES_2026;
  if (ageBand === "18-20") return table.dev18to20;
  if (ageBand === "16-17" || ageBand === "apprentice") return table.under18OrApprentice;
  return table.nlw21Plus;
}

export function calculateEmployeeAnnualCost({
  hourlyRate,
  hoursPerWeek = 37.5,
  weeksPerYear = 52,
  includeRolledUpHoliday = false,
  includePension = true,
} = {}) {
  const rate = Math.max(0, Number(hourlyRate) || 0);
  const hrs = Math.max(0, Number(hoursPerWeek) || 0);
  const wks = Math.max(0, Number(weeksPerYear) || 0);

  const baseGross = rate * hrs * wks;
  const holidayPay = includeRolledUpHoliday ? baseGross * ROLLED_UP_HOLIDAY_RATE : 0;
  const totalGross = baseGross + holidayPay;

  const niable = Math.max(0, totalGross - EMPLOYER_NI_THRESHOLD);
  const employerNi = niable * EMPLOYER_NI_RATE;

  const qualifyingPensionEarnings = Math.max(
    0,
    Math.min(totalGross, PENSION_UPPER_BAND) - PENSION_LOWER_BAND
  );
  const employerPension = includePension ? qualifyingPensionEarnings * PENSION_EMPLOYER_RATE : 0;

  const totalCost = totalGross + employerNi + employerPension;
  const totalHours = hrs * wks;

  return {
    hourlyRate: rate,
    baseGross,
    holidayPay,
    totalGross,
    employerNi,
    employerPension,
    totalCost,
    effectiveHourlyCost: totalHours > 0 ? totalCost / totalHours : 0,
  };
}

export function compareWageShift2026Vs2027({
  ageBand = "21+",
  hoursPerWeek = 37.5,
  headcount = 5,
  currentHourlyOverride = null,
  includeRolledUpHoliday = false,
  includePension = true,
  employmentAllowanceEligible = false,
} = {}) {
  const staff = Math.max(1, Math.round(Number(headcount) || 1));
  const rate2026 = currentHourlyOverride && currentHourlyOverride > 0
    ? Number(currentHourlyOverride)
    : getHourlyRate(ageBand, 2026);
  const rate2027 = Math.max(rate2026, getHourlyRate(ageBand, 2027));

  const per2026 = calculateEmployeeAnnualCost({
    hourlyRate: rate2026,
    hoursPerWeek,
    includeRolledUpHoliday,
    includePension,
  });
  const per2027 = calculateEmployeeAnnualCost({
    hourlyRate: rate2027,
    hoursPerWeek,
    includeRolledUpHoliday,
    includePension,
  });

  const eaCap = employmentAllowanceEligible ? 10500 : 0;
  const teamNi2026 = Math.max(0, per2026.employerNi * staff - eaCap);
  const teamNi2027 = Math.max(0, per2027.employerNi * staff - eaCap);

  const teamTotal2026 = (per2026.totalGross + per2026.employerPension) * staff + teamNi2026;
  const teamTotal2027 = (per2027.totalGross + per2027.employerPension) * staff + teamNi2027;
  const annualIncrease = teamTotal2027 - teamTotal2026;

  return {
    ageBand,
    staff,
    rate2026,
    rate2027,
    per2026,
    per2027,
    teamNi2026,
    teamNi2027,
    teamTotal2026,
    teamTotal2027,
    annualIncrease,
    monthlyIncrease: annualIncrease / 12,
    pctIncrease: teamTotal2026 > 0 ? (annualIncrease / teamTotal2026) * 100 : 0,
  };
}
