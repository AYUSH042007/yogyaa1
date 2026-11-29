import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateAllScholarships, evaluateEligibility, normalizeScholarshipCriteria } from '../src/services/matcher';
import { Scholarship, StudentProfile } from '../src/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const scholarshipsJsonPath = path.resolve(__dirname, '../src/data/scholarships.json');
const allScholarships: Scholarship[] = JSON.parse(fs.readFileSync(scholarshipsJsonPath, 'utf-8'));

function findScheme(id: string): Scholarship {
  const found = allScholarships.find((s) => s.id === id);
  assert.ok(found, `Expected scholarship ${id} to exist in scholarships.json`);
  return found;
}

interface ProfileOverrides {
  personal?: Partial<StudentProfile['personal']>;
  education?: Partial<StudentProfile['education']>;
  domicile?: Partial<StudentProfile['domicile']>;
  family?: Partial<StudentProfile['family']>;
  category?: StudentProfile['category'];
  minorityCommunity?: StudentProfile['minorityCommunity'];
  special?: Partial<StudentProfile['special']>;
}

function makeBaseProfile(overrides: ProfileOverrides = {}): StudentProfile {
  return {
    personal: {
      name: 'Test Student',
      dob: '2006-05-10',
      gender: 'female',
      mobile: '9876543210',
      email: 'test@example.com',
      ...overrides.personal
    },
    education: {
      level: 'UG',
      schoolClass: null,
      course: 'B.Sc Physics',
      college: 'Calcutta University',
      instituteType: 'govt',
      yearOfStudy: '1',
      percentageClass10: 82,
      percentageClass12: 78,
      currentMarksOrCGPA: 78,
      lastExamScale: 'percentage',
      lastExamPercentage: 78,
      entranceExamName: 'none',
      entranceExamRank: null,
      receivingOtherScholarship: 'no',
      ...overrides.education
    },
    domicile: {
      state: 'West Bengal',
      area: 'rural',
      isWestBengalResident: true,
      ...overrides.domicile
    },
    family: {
      annualIncome: 150000,
      incomeRange: '1L-2.5L',
      incomePreferNotToSay: false,
      ...overrides.family
    },
    category: overrides.category !== undefined ? overrides.category : 'General',
    minorityCommunity: overrides.minorityCommunity !== undefined ? overrides.minorityCommunity : 'none',
    special: {
      hasDisability: 'no',
      disabilityType: '',
      disabilityPercentage: null,
      isOrphan: 'no',
      isDefenceWard: 'no',
      isFreedomFighterWard: 'no',
      isFirstGenLearner: 'no',
      isCoveredOccupationWard: 'no',
      parentOccupation: 'none',
      isBplOrRation: 'no',
      isHosteller: 'no',
      isSingleGirlChild: 'no',
      isSportsperson: 'no',
      isKanyashreeBeneficiary: 'no',
      ...overrides.special
    }
  };
}

const ACTIVE_REF_DATE = new Date('2026-08-15T00:00:00Z');

test('1. Income above maxIncome resolves to not_eligible (FAIL)', () => {
  const svmcm = findScheme('wb-svmcm-ug'); // maxIncome 250000
  const profile = makeBaseProfile({
    family: {
      annualIncome: 400000,
      incomeRange: '2.5L-4.5L'
    }
  });

  const res = evaluateEligibility(svmcm, profile, 'en', ACTIVE_REF_DATE);
  assert.equal(res.group, 'not_eligible');
  assert.equal(res.status, 'Not eligible');
  const incomeCheck = res.criteriaChecks.find((c) => c.key === 'income');
  assert.equal(incomeCheck?.outcome, 'FAIL');
});

test('2. Income bracket straddling maxIncome resolves to almost_eligible (UNKNOWN)', () => {
  const scheme: Scholarship = {
    ...findScheme('wb-svmcm-ug'),
    id: 'test-straddle-income',
    deadline: '2026-12-31',
    criteria: {
      ...normalizeScholarshipCriteria(findScheme('wb-svmcm-ug')),
      maxIncome: 200000,
      reviewed: true
    }
  };
  const profile = makeBaseProfile({
    family: {
      annualIncome: null,
      incomeRange: '1L-2.5L' // 100,000..250,000 straddles 200,000!
    }
  });

  const res = evaluateEligibility(scheme, profile, 'en', ACTIVE_REF_DATE);
  assert.equal(res.group, 'almost_eligible');
  const incomeCheck = res.criteriaChecks.find((c) => c.key === 'income');
  assert.equal(incomeCheck?.outcome, 'UNKNOWN');
});

test('3. 55% student vs 60% merit scheme resolves to not_eligible (FAIL)', () => {
  const svmcm = findScheme('wb-svmcm-ug'); // minPercentage 60
  const profile = makeBaseProfile({
    education: {
      lastExamPercentage: 55,
      percentageClass12: 55,
      currentMarksOrCGPA: 55
    }
  });

  const res = evaluateEligibility(svmcm, profile, 'en', ACTIVE_REF_DATE);
  assert.equal(res.group, 'not_eligible');
  const marksCheck = res.criteriaChecks.find((c) => c.key === 'minPercentage');
  assert.equal(marksCheck?.outcome, 'FAIL');
});

test('4. Non-minority student vs minority scheme resolves to not_eligible (FAIL)', () => {
  const aikyashree = findScheme('wb-aikyashree-postmatric');
  const profile = makeBaseProfile({
    minorityCommunity: 'none',
    category: 'General'
  });

  const res = evaluateEligibility(aikyashree, profile, 'en', ACTIVE_REF_DATE);
  assert.equal(res.group, 'not_eligible');
  const minCheck = res.criteriaChecks.find((c) => c.key === 'minority');
  assert.equal(minCheck?.outcome, 'FAIL');
});

test('5. Male student vs girls-only scheme resolves to not_eligible (FAIL)', () => {
  const pragati = findScheme('cen-aicte-pragati-degree'); // girls-only
  const profile = makeBaseProfile({
    personal: {
      gender: 'male'
    },
    education: {
      level: 'UG',
      course: 'B.Tech CSE'
    }
  });

  const res = evaluateEligibility(pragati, profile, 'en', ACTIVE_REF_DATE);
  assert.equal(res.group, 'not_eligible');
  const genderCheck = res.criteriaChecks.find((c) => c.key === 'gender');
  assert.equal(genderCheck?.outcome, 'FAIL');
});

test('6. Wrong state vs state-restricted scheme fails; "all" states passes', () => {
  const svmcm = findScheme('wb-svmcm-ug'); // West Bengal only
  const maharashtraStudent = makeBaseProfile({
    domicile: {
      state: 'Maharashtra',
      isWestBengalResident: false
    }
  });
  const wbRes = evaluateEligibility(svmcm, maharashtraStudent, 'en', ACTIVE_REF_DATE);
  assert.equal(wbRes.group, 'not_eligible');
  assert.equal(wbRes.criteriaChecks.find((c) => c.key === 'state')?.outcome, 'FAIL');

  const nspMerit = findScheme('cen-pm-usp-csss'); // states: "all"
  const nspRes = evaluateEligibility(nspMerit, maharashtraStudent, 'en', ACTIVE_REF_DATE);
  assert.equal(nspRes.criteriaChecks.find((c) => c.key === 'state'), undefined);
});

test('7. Wrong education level, wrong school class, or wrong course resolves to FAIL', () => {
  const svmcmUG = findScheme('wb-svmcm-ug'); // UG only
  const pgStudent = makeBaseProfile({
    education: { level: 'PG', course: 'M.Sc Physics' }
  });
  assert.equal(evaluateEligibility(svmcmUG, pgStudent, 'en', ACTIVE_REF_DATE).group, 'not_eligible');

  const kanyashree = findScheme('wb-kanyashree-k1'); // school classes [8,9,10,11,12]
  const class6Student = makeBaseProfile({
    education: { level: 'school', schoolClass: 6, course: 'General' }
  });
  const classRes = evaluateEligibility(kanyashree, class6Student, 'en', ACTIVE_REF_DATE);
  assert.equal(classRes.group, 'not_eligible');
  assert.equal(classRes.criteriaChecks.find((c) => c.key === 'level')?.outcome, 'FAIL');

  const pragati = findScheme('cen-aicte-pragati-degree'); // technical / engineering / diploma
  const baStudent = makeBaseProfile({
    personal: { gender: 'female' },
    family: { annualIncome: 300000, incomeRange: '2.5L-4.5L' },
    education: { level: 'UG', course: 'B.A History' }
  });
  const courseRes = evaluateEligibility(pragati, baStudent, 'en', ACTIVE_REF_DATE);
  assert.equal(courseRes.group, 'not_eligible');
  assert.equal(courseRes.criteriaChecks.find((c) => c.key === 'course')?.outcome, 'FAIL');
});

test('8. Merit scheme with missing marks resolves to almost_eligible (never Eligible by default)', () => {
  const svmcm = findScheme('wb-svmcm-ug');
  const profile = makeBaseProfile({
    education: {
      lastExamPercentage: null,
      percentageClass12: null,
      percentageClass10: null,
      currentMarksOrCGPA: null
    }
  });

  const res = evaluateEligibility(svmcm, profile, 'en', ACTIVE_REF_DATE);
  assert.notEqual(res.group, 'eligible');
  assert.equal(res.group, 'almost_eligible');
  assert.equal(res.criteriaChecks.find((c) => c.key === 'minPercentage')?.outcome, 'UNKNOWN');
});

test('9. hasDisability: "no" vs PwD scheme resolves to not_eligible (FAIL)', () => {
  const saksham = findScheme('cen-aicte-saksham-degree'); // requiresDisability: true
  const profile = makeBaseProfile({
    education: {
      level: 'UG',
      course: 'B.Tech Mechanical'
    },
    special: {
      hasDisability: 'no'
    }
  });

  const res = evaluateEligibility(saksham, profile, 'en', ACTIVE_REF_DATE);
  assert.equal(res.group, 'not_eligible');
  assert.equal(res.criteriaChecks.find((c) => c.key === 'disability')?.outcome, 'FAIL');
});

test('10. "prefer_not_to_say" on required criterion resolves to UNKNOWN, never PASS', () => {
  const saksham = findScheme('cen-aicte-saksham-degree');
  const profile = makeBaseProfile({
    family: {
      annualIncome: 200000,
      incomePreferNotToSay: false
    },
    education: {
      level: 'UG',
      course: 'B.Tech CSE'
    },
    special: {
      hasDisability: 'prefer_not_to_say'
    }
  });

  const res = evaluateEligibility(saksham, profile, 'en', ACTIVE_REF_DATE);
  assert.equal(res.group, 'almost_eligible');
  assert.equal(res.criteriaChecks.find((c) => c.key === 'disability')?.outcome, 'UNKNOWN');

  // Also check incomePreferNotToSay
  const svmcm = findScheme('wb-svmcm-ug');
  const prefIncomeProfile = makeBaseProfile({
    family: {
      annualIncome: 100000,
      incomeRange: 'prefer_not_to_say',
      incomePreferNotToSay: true
    }
  });
  const incRes = evaluateEligibility(svmcm, prefIncomeProfile, 'en', ACTIVE_REF_DATE);
  assert.equal(incRes.group, 'almost_eligible');
  assert.equal(incRes.criteriaChecks.find((c) => c.key === 'income')?.outcome, 'UNKNOWN');
});

test('11. Complete qualifying profile on reviewed=true scheme resolves to eligible (Likely eligible)', () => {
  const svmcm = findScheme('wb-svmcm-ug'); // West Bengal, UG, <=250k income, >=60% Class 12, reviewed: true
  const qualifyingProfile = makeBaseProfile({
    domicile: {
      state: 'West Bengal',
      isWestBengalResident: true
    },
    family: {
      annualIncome: 180000,
      incomeRange: '1L-2.5L',
      incomePreferNotToSay: false
    },
    education: {
      level: 'UG',
      course: 'B.Sc Physics',
      percentageClass12: 78,
      lastExamPercentage: 78,
      receivingOtherScholarship: 'no'
    }
  });

  const res = evaluateEligibility(svmcm, qualifyingProfile, 'en', ACTIVE_REF_DATE);
  assert.equal(res.group, 'eligible');
  assert.equal(res.status, 'Likely eligible');
  assert.equal(res.matchPercentage, 100);
  assert.ok(res.criteriaChecks.every((c) => c.outcome === 'PASS'));
});

test('12. Expired deadline or CLOSED/DISCONTINUED status resolves to not_eligible with isExpiredOrClosed', () => {
  const svmcm = findScheme('wb-svmcm-ug');
  const qualifyingProfile = makeBaseProfile();

  // Reference date well after scheme deadline (2026-10-31)
  const afterDeadlineRes = evaluateEligibility(svmcm, qualifyingProfile, 'en', new Date('2027-01-15T00:00:00Z'));
  assert.equal(afterDeadlineRes.group, 'not_eligible');
  assert.equal(afterDeadlineRes.isExpiredOrClosed, true);
  assert.equal(afterDeadlineRes.criteriaChecks.find((c) => c.key === 'deadline')?.outcome, 'FAIL');

  const closedScheme: Scholarship = { ...svmcm, status: 'CLOSED' };
  const closedRes = evaluateEligibility(closedScheme, qualifyingProfile, 'en', ACTIVE_REF_DATE);
  assert.equal(closedRes.group, 'not_eligible');
  assert.equal(closedRes.isExpiredOrClosed, true);
  assert.equal(closedRes.criteriaChecks.find((c) => c.key === 'status')?.outcome, 'FAIL');
});

test('13. Scheme with reviewed=false sets criteriaIncomplete, never gives 100%, and stays in Check Details', () => {
  const unreviewed = allScholarships.find((s) => s.id === 'wb-aikyashree-mcm' && s.criteria?.reviewed === false);
  assert.ok(unreviewed, 'Expected wb-aikyashree-mcm open reviewed=false scheme in dataset');

  const profile = makeBaseProfile({
    personal: {
      gender: 'female'
    },
    domicile: {
      state: 'West Bengal',
      isWestBengalResident: true
    },
    family: {
      annualIncome: 150000,
      incomeRange: '1L-2.5L'
    },
    category: 'General',
    minorityCommunity: 'Muslim',
    education: {
      level: 'UG',
      course: 'B.Tech / B.E. CSE',
      percentageClass10: 85,
      percentageClass12: 85,
      lastExamPercentage: 85,
      currentMarksOrCGPA: 85,
      receivingOtherScholarship: 'no'
    }
  });

  const res = evaluateEligibility(unreviewed, profile, 'en', ACTIVE_REF_DATE);
  assert.equal(res.criteriaIncomplete, true);
  assert.equal(res.group, 'almost_eligible');
  assert.equal(res.badgeTier, 'check_details');
  assert.equal(res.badgeLabel, 'Check 1 detail');
  assert.ok(res.matchPercentage <= 99, `Expected unreviewed scheme < 100%, got ${res.matchPercentage}`);
  assert.ok(res.missingRequirements.length >= 1);
});

test('16. Not eligible populates gapAnalysis with changeable gaps (marks %, income) vs fixed criteria', () => {
  const svmcm = findScheme('wb-svmcm-ug'); // min 60% class 12, maxIncome 250000, West Bengal
  const shortMarksProfile = makeBaseProfile({
    domicile: { state: 'Maharashtra', isWestBengalResident: false },
    family: { annualIncome: 320000 },
    education: { level: 'UG', percentageClass12: 53, lastExamPercentage: 53 }
  });
  const res = evaluateEligibility(svmcm, shortMarksProfile, 'en', ACTIVE_REF_DATE);
  assert.equal(res.group, 'not_eligible');
  assert.ok(res.gapAnalysis && res.gapAnalysis.length >= 3);
  const marksGap = res.gapAnalysis!.find((g) => g.key === 'minPercentage');
  assert.ok(marksGap?.changeable);
  assert.match(marksGap!.message, /60%.*53%.*7% short/i);
  const stateGap = res.gapAnalysis!.find((g) => g.key === 'state');
  assert.equal(stateGap?.changeable, false);
});

test('14. Additional strict rules: notReceivingOtherScholarship, age cutoff, CGPA scale, OBC-NCL alias, covered occupation', () => {
  const svmcm = findScheme('wb-svmcm-ug');
  const exclusiveScheme: Scholarship = {
    ...svmcm,
    id: 'test-exclusive',
    criteria: {
      ...normalizeScholarshipCriteria(svmcm),
      notReceivingOtherScholarship: true,
      reviewed: true
    }
  };
  const otherScholProfile = makeBaseProfile({
    education: {
      receivingOtherScholarship: 'yes'
    }
  });
  const otherRes = evaluateEligibility(exclusiveScheme, otherScholProfile, 'en', ACTIVE_REF_DATE);
  assert.equal(otherRes.group, 'not_eligible');
  assert.equal(otherRes.criteriaChecks.find((c) => c.key === 'otherScholarship')?.outcome, 'FAIL');

  // OBC-NCL maps seamlessly to schemes allowing OBC
  const obcScheme: Scholarship = {
    ...svmcm,
    id: 'test-obc',
    criteria: {
      ...normalizeScholarshipCriteria(svmcm),
      categories: ['OBC'],
      reviewed: true
    }
  };
  const obcNclStudent = makeBaseProfile({
    category: 'OBC-NCL'
  });
  assert.equal(evaluateEligibility(obcScheme, obcNclStudent, 'en', ACTIVE_REF_DATE).group, 'eligible');

  // Age check against ageReferenceDate
  const ageScheme: Scholarship = {
    ...svmcm,
    id: 'test-age',
    criteria: {
      ...normalizeScholarshipCriteria(svmcm),
      minAge: 18,
      maxAge: 21,
      ageReferenceDate: '2026-08-15',
      reviewed: true
    }
  };
  const tooOldProfile = makeBaseProfile({
    personal: { dob: '2000-01-01' } // 26 years old on 2026-08-15
  });
  const ageRes = evaluateEligibility(ageScheme, tooOldProfile, 'en', ACTIVE_REF_DATE);
  assert.equal(ageRes.group, 'not_eligible');
  assert.equal(ageRes.criteriaChecks.find((c) => c.key === 'age')?.outcome, 'FAIL');

  // Covered occupation check
  const beediScheme = findScheme('cen-beedi-cine-worker');
  const beediWard = makeBaseProfile({
    education: { level: 'UG', percentageClass12: 75, lastExamPercentage: 75 },
    special: { isCoveredOccupationWard: 'yes', parentOccupation: 'beedi' }
  });
  const nonBeediWard = makeBaseProfile({
    education: { level: 'UG', percentageClass12: 75, lastExamPercentage: 75 },
    special: { isCoveredOccupationWard: 'no', parentOccupation: 'none' }
  });
  assert.equal(
    evaluateEligibility(beediScheme, beediWard, 'en', ACTIVE_REF_DATE).criteriaChecks.find((c) => c.key === 'occupation')?.outcome,
    'PASS'
  );
  assert.equal(
    evaluateEligibility(beediScheme, nonBeediWard, 'en', ACTIVE_REF_DATE).criteriaChecks.find((c) => c.key === 'occupation')?.outcome,
    'FAIL'
  );

  // CGPA /10 converted cleanly (8.0 * 9.5 = 76% >= 60%)
  const cgpaProfile = makeBaseProfile({
    education: {
      lastExamScale: 'cgpa_10',
      currentMarksOrCGPA: 8.0,
      lastExamPercentage: null,
      percentageClass12: null
    }
  });
  assert.equal(
    evaluateEligibility(svmcm, cgpaProfile, 'en', ACTIVE_REF_DATE).criteriaChecks.find((c) => c.key === 'minPercentage')?.outcome,
    'UNKNOWN'
  );
  // Note: wb-svmcm-ug specifies percentageBasis: 'class12'; test cgpa against latest-basis scheme
  const latestMarksScheme: Scholarship = {
    ...svmcm,
    id: 'test-cgpa-latest',
    criteria: {
      ...normalizeScholarshipCriteria(svmcm),
      percentageBasis: 'latest',
      minPercentage: 60,
      reviewed: true
    }
  };
  assert.equal(
    evaluateEligibility(latestMarksScheme, cgpaProfile, 'en', ACTIVE_REF_DATE).criteriaChecks.find((c) => c.key === 'minPercentage')?.outcome,
    'PASS'
  );
});

test('15. Dataset sanity: all 103 scholarships have valid canonical criteria & incompleteReasons when unreviewed', () => {
  assert.equal(allScholarships.length, 103);
  for (const s of allScholarships) {
    assert.ok(s.criteria, `Scheme ${s.id} missing criteria object`);
    assert.ok(Array.isArray(s.criteria.levels) && s.criteria.levels.length > 0, `Scheme ${s.id} missing criteria.levels`);
    assert.ok(Array.isArray(s.criteria.courses), `Scheme ${s.id} missing criteria.courses array`);
    assert.ok(s.criteria.states === 'all' || Array.isArray(s.criteria.states), `Scheme ${s.id} invalid criteria.states`);
    assert.equal(typeof s.criteria.reviewed, 'boolean', `Scheme ${s.id} missing criteria.reviewed boolean`);
    if (!s.criteria.reviewed) {
      assert.ok(
        Array.isArray(s.criteria.incompleteReasons) && s.criteria.incompleteReasons.length > 0,
        `Unreviewed scheme ${s.id} must specify non-empty incompleteReasons`
      );
    }
  }
});

test('17. CHECK OFFICIAL SITE status does not block eligibility or emit Cycle status UNKNOWN check', () => {
  const wbfs = findScheme('wb-freeship-scheme'); // status: 'CHECK OFFICIAL SITE', reviewed: false
  const qualifyingProfile = makeBaseProfile({
    domicile: {
      state: 'West Bengal',
      isWestBengalResident: true
    },
    family: {
      annualIncome: 180000,
      incomeRange: '1L-2.5L',
      incomePreferNotToSay: false
    },
    education: {
      level: 'UG',
      course: 'B.Tech CSE',
      instituteType: 'private',
      entranceExamName: 'WBJEE',
      receivingOtherScholarship: 'no'
    }
  });

  const unreviewedRes = evaluateEligibility(wbfs, qualifyingProfile, 'en', ACTIVE_REF_DATE);
  assert.notEqual(unreviewedRes.group, 'not_eligible');
  assert.equal(unreviewedRes.criteriaChecks.find((c) => c.key === 'status'), undefined);
  assert.ok(unreviewedRes.matchPercentage <= 99);

  const reviewedCheckSiteScheme: Scholarship = {
    ...wbfs,
    id: 'test-check-site-reviewed',
    criteria: {
      ...normalizeScholarshipCriteria(wbfs),
      reviewed: true,
      incompleteReasons: []
    }
  };
  const res = evaluateEligibility(reviewedCheckSiteScheme, qualifyingProfile, 'en', ACTIVE_REF_DATE);
  assert.equal(res.group, 'eligible');
  assert.equal(res.matchPercentage, 100);
  assert.equal(res.badgeLabel, '100% Eligible');
  assert.equal(res.criteriaChecks.find((c) => c.key === 'status'), undefined);
});

test('18. All applicable criteria PASS gives 100% and "100% Eligible" badge', () => {
  const svmcm = findScheme('wb-svmcm-ug'); // 4 rules: level, state, minPercentage, maxIncome; reviewed: true
  const profile = makeBaseProfile({
    domicile: { state: 'West Bengal', isWestBengalResident: true },
    family: { annualIncome: 200000, incomeRange: '1L-2.5L', incomePreferNotToSay: false },
    education: { level: 'UG', percentageClass12: 75, lastExamPercentage: 75 }
  });

  const res = evaluateEligibility(svmcm, profile, 'en', ACTIVE_REF_DATE);
  assert.equal(res.group, 'eligible');
  assert.equal(res.badgeTier, 'eligible');
  assert.equal(res.badgeLabel, '100% Eligible');
  assert.equal(res.matchPercentage, 100);
  assert.equal(res.matchedRulesCount, res.totalApplicableRules);
  assert.ok(res.criteriaChecks.every((c) => c.outcome === 'PASS'));
});

test('19. One missing field gives "Check 1 detail" and never 100%; floored percentage', () => {
  const svmcm = findScheme('wb-svmcm-ug'); // 4 rules, reviewed: true
  const oneMissingProfile = makeBaseProfile({
    domicile: { state: 'West Bengal', isWestBengalResident: true },
    family: { annualIncome: 200000, incomeRange: '1L-2.5L', incomePreferNotToSay: false },
    education: { level: 'UG', percentageClass12: null, lastExamPercentage: null, currentMarksOrCGPA: null }
  });

  const res = evaluateEligibility(svmcm, oneMissingProfile, 'en', ACTIVE_REF_DATE);
  assert.equal(res.group, 'almost_eligible');
  assert.equal(res.badgeTier, 'check_details');
  assert.equal(res.badgeLabel, 'Check 1 detail');
  assert.equal(res.matchPercentage, 75); // 3 / 4 * 100 = 75, never 100
  assert.ok(res.matchPercentage < 100);

  // 3 missing fields -> "Check 3 details"
  const threeMissingProfile = makeBaseProfile({
    domicile: { state: '', isWestBengalResident: false },
    family: { annualIncome: null, incomeRange: '' },
    education: { level: 'UG', percentageClass12: null, lastExamPercentage: null, currentMarksOrCGPA: null }
  });
  const res3 = evaluateEligibility(svmcm, threeMissingProfile, 'en', ACTIVE_REF_DATE);
  assert.equal(res3.group, 'almost_eligible');
  assert.equal(res3.badgeTier, 'check_details');
  assert.equal(res3.badgeLabel, 'Check 3 details');
  assert.equal(res3.matchPercentage, 25); // 1 / 4 * 100 = 25
});

test('20. One failed criterion (rest PASS) gives "Mostly matches: 1 requirement missing" and names what is missing', () => {
  const svmcm = findScheme('wb-svmcm-ug'); // 4 rules: level, state, minPercentage=60, maxIncome=250k
  const oneFailProfile = makeBaseProfile({
    domicile: { state: 'West Bengal', isWestBengalResident: true },
    family: { annualIncome: 200000, incomeRange: '1L-2.5L', incomePreferNotToSay: false },
    education: { level: 'UG', percentageClass12: 53, lastExamPercentage: 53 }
  });

  const res = evaluateEligibility(svmcm, oneFailProfile, 'en', ACTIVE_REF_DATE);
  assert.equal(res.group, 'not_eligible'); // Included in Not Eligible tab
  assert.equal(res.badgeTier, 'mostly_matches');
  assert.equal(res.badgeLabel, 'Mostly matches: 1 requirement missing');
  assert.equal(res.matchPercentage, 75); // 3 / 4 = 75%
  assert.ok(res.failedDetails.some((d) => /Needs 60% marks, you have 53%/i.test(d)));
  assert.match(res.summaryReason, /Needs 60% marks, you have 53%/i);
});

test('21. Two failed criteria gives "Not eligible", floored % match, and sorts behind 1-fail schemes', () => {
  const base = findScheme('wb-svmcm-ug');
  const fiveCriteriaScheme: Scholarship = {
    ...base,
    id: 'test-five-criteria',
    criteria: {
      ...normalizeScholarshipCriteria(base),
      genders: ['female'],
      reviewed: true,
      incompleteReasons: []
    }
  };
  // 5 criteria: level (PASS), state (PASS), gender (PASS), minPercentage (FAIL 53 vs 60), maxIncome (FAIL 4L vs 2.5L) => 3/5 = 60%
  const twoFailProfile = makeBaseProfile({
    personal: { gender: 'female' },
    domicile: { state: 'West Bengal', isWestBengalResident: true },
    family: { annualIncome: 400000, incomeRange: '2.5L-4.5L' },
    education: { level: 'UG', percentageClass12: 53, lastExamPercentage: 53 }
  });

  const twoFailRes = evaluateEligibility(fiveCriteriaScheme, twoFailProfile, 'en', ACTIVE_REF_DATE);
  assert.equal(twoFailRes.group, 'not_eligible');
  assert.equal(twoFailRes.badgeTier, 'not_eligible');
  assert.equal(twoFailRes.badgeLabel, 'Not eligible');
  assert.equal(twoFailRes.matchPercentage, 60); // 3 / 5 = 60%
  assert.equal(twoFailRes.failedDetails.length, 2);

  // Verify shared evaluateAllScholarships & closest match ordering
  const oneFailScheme: Scholarship = {
    ...fiveCriteriaScheme,
    id: 'test-one-fail',
    criteria: { ...fiveCriteriaScheme.criteria!, maxIncome: 500000 }
  };
  const { evaluations, counts } = evaluateAllScholarships(
    [fiveCriteriaScheme, oneFailScheme],
    twoFailProfile,
    'en',
    ACTIVE_REF_DATE
  );
  assert.equal(counts.not_eligible, 2);
  assert.ok(evaluations['test-one-fail'].matchPercentage > evaluations['test-five-criteria'].matchPercentage);
});

test('22. Incomplete or unreviewed scheme never gives 100% even when all structured rules pass', () => {
  const base = findScheme('wb-svmcm-ug');
  const incompleteScheme: Scholarship = {
    ...base,
    id: 'test-incomplete-scheme',
    criteria: {
      ...normalizeScholarshipCriteria(base),
      reviewed: false,
      incompleteReasons: ['Additional board cutoff confirmation required on portal']
    }
  };
  const qualifyingProfile = makeBaseProfile({
    domicile: { state: 'West Bengal', isWestBengalResident: true },
    family: { annualIncome: 180000, incomeRange: '1L-2.5L', incomePreferNotToSay: false },
    education: { level: 'UG', percentageClass12: 88, lastExamPercentage: 88 }
  });

  const res = evaluateEligibility(incompleteScheme, qualifyingProfile, 'en', ACTIVE_REF_DATE);
  assert.equal(res.criteriaIncomplete, true);
  assert.notEqual(res.matchPercentage, 100);
  assert.ok(res.matchPercentage <= 99);
  assert.equal(res.group, 'almost_eligible');
  assert.equal(res.badgeTier, 'check_details');
  assert.equal(res.badgeLabel, 'Check 1 detail');

  // Verify floor rounding (e.g., 2 PASS / 3 total = 66%, never rounded up to 67%)
  const threeRuleScheme: Scholarship = {
    ...base,
    id: 'test-floor-rounding',
    criteria: {
      ...normalizeScholarshipCriteria(base),
      maxIncome: null, // 3 rules left: level, state, minPercentage
      reviewed: true,
      incompleteReasons: []
    }
  };
  const twoOfThreeProfile = makeBaseProfile({
    domicile: { state: 'West Bengal', isWestBengalResident: true },
    education: { level: 'UG', percentageClass12: 50, lastExamPercentage: 50 }
  });
  const floorRes = evaluateEligibility(threeRuleScheme, twoOfThreeProfile, 'en', ACTIVE_REF_DATE);
  assert.equal(floorRes.matchPercentage, 66);
});

test('23. Whole-token course matching rejects B.A Bengali, B.A Political Science, MBBS on Engineering/Basic Science while matching B.Tech (CSE)', () => {
  const engineeringScheme = findScheme('cen-aicte-pragati-degree');
  const itEngineeringScheme = findScheme('pvt-google-generation-apac');
  const basicScienceScheme = findScheme('cen-inspire-she');
  const genericScienceScheme = findScheme('pvt-dr-reddy-sashakt');

  for (const courseName of ['B.A Bengali', 'B.A Political Science', 'MBBS']) {
    const profile = makeBaseProfile({
      personal: { gender: 'female' },
      family: { annualIncome: 150000, incomeRange: '1L-2.5L', incomePreferNotToSay: false },
      education: { level: 'UG', course: courseName, percentageClass12: 88, lastExamPercentage: 88 }
    });

    assert.equal(
      evaluateEligibility(engineeringScheme, profile, 'en', ACTIVE_REF_DATE).criteriaChecks.find((c) => c.key === 'course')?.outcome,
      'FAIL',
      `${courseName} must not match Engineering (${engineeringScheme.id})`
    );
    assert.equal(
      evaluateEligibility(itEngineeringScheme, profile, 'en', ACTIVE_REF_DATE).criteriaChecks.find((c) => c.key === 'course')?.outcome,
      'FAIL',
      `${courseName} must not match CS/IT Engineering (${itEngineeringScheme.id})`
    );
    assert.equal(
      evaluateEligibility(basicScienceScheme, profile, 'en', ACTIVE_REF_DATE).criteriaChecks.find((c) => c.key === 'course')?.outcome,
      'FAIL',
      `${courseName} must not match Basic Science (${basicScienceScheme.id})`
    );
    assert.equal(
      evaluateEligibility(genericScienceScheme, profile, 'en', ACTIVE_REF_DATE).criteriaChecks.find((c) => c.key === 'course')?.outcome,
      'FAIL',
      `${courseName} must not match Pure/Basic Science (${genericScienceScheme.id})`
    );
  }

  const btechProfile = makeBaseProfile({
    personal: { gender: 'female' },
    family: { annualIncome: 150000, incomeRange: '1L-2.5L', incomePreferNotToSay: false },
    education: { level: 'UG', course: 'B.Tech (CSE)', percentageClass12: 88, lastExamPercentage: 88 }
  });
  assert.equal(
    evaluateEligibility(engineeringScheme, btechProfile, 'en', ACTIVE_REF_DATE).criteriaChecks.find((c) => c.key === 'course')?.outcome,
    'PASS',
    'B.Tech (CSE) must match Engineering'
  );
  assert.equal(
    evaluateEligibility(itEngineeringScheme, btechProfile, 'en', ACTIVE_REF_DATE).criteriaChecks.find((c) => c.key === 'course')?.outcome,
    'PASS',
    'B.Tech (CSE) must match CS/IT Engineering'
  );
});

