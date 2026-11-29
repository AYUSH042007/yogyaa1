import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeProfileProgress,
  computeUserProfileCompletionPercentage,
  getStepStatus,
  profileInputFromUser
} from '../src/utils/profileProgress.ts';
import type { User } from '../src/types';

function makeBaseUser(overrides: Partial<User> = {}): User {
  return {
    id: 'u-1',
    uid: 'u-1',
    name: 'Ananya Chatterjee',
    fullName: 'Ananya Chatterjee',
    fatherName: 'Subrata Chatterjee',
    email: 'ananya@example.com',
    phone: '9876543210',
    mobile: '9876543210',
    dob: '2004-06-15',
    gender: '',
    domicileState: '',
    district: '',
    category: '',
    minorityCommunity: '',
    annualIncome: null,
    incomeRange: '',
    incomePreferNotToSay: false,
    academicLevel: '',
    schoolClass: null,
    course: '',
    board: '',
    institute: '',
    onboardingStep: 1,
    profileComplete: false,
    emailVerified: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  };
}

test('Signup account fields (name, fatherName, dob, phone) count automatically without re-entry and open at first missing step', () => {
  const newUser = makeBaseUser();
  const progress = computeProfileProgress(profileInputFromUser(newUser));
  assert.equal(progress.filledCount, 4);
  assert.equal(progress.totalCount, 14);
  assert.equal(progress.percentage, Math.round((4 / 14) * 100));
  assert.equal(progress.firstMissingStep, 1);
  assert.equal(progress.isComplete, false);
  assert.equal(getStepStatus(1, 1, progress), 'in_progress');
  assert.equal(getStepStatus(2, 1, progress), 'pending');

  // Once Gender is filled, Step 1 is done and firstMissingStep jumps to Step 2
  const afterStep1 = computeProfileProgress(
    profileInputFromUser(makeBaseUser({ gender: 'female' }))
  );
  assert.equal(afterStep1.filledCount, 5);
  assert.equal(afterStep1.firstMissingStep, 2);
  assert.equal(getStepStatus(1, 2, afterStep1), 'done');
});

test('Required income, state, category, education, and Step 6 ID verification govern 100% completion', () => {
  // Prefer-not-to-say on category or income must NOT reach 100%
  const skippedIncomeOrCat = makeBaseUser({
    gender: 'female',
    domicileState: 'West Bengal',
    district: 'Kolkata',
    category: 'prefer_not_to_say' as any,
    minorityCommunity: 'none',
    annualIncome: null,
    incomePreferNotToSay: true,
    academicLevel: 'UG',
    course: 'B.Tech',
    board: 'WBCHSE',
    idVerification: {
      idType: 'government_id',
      status: 'Pending',
      documentId: 'id-proof',
      fileName: 'aadhaar.jpg',
      submittedAt: '2026-01-01T00:00:00.000Z'
    },
    profileComplete: true
  });
  const incompleteProgress = computeProfileProgress(profileInputFromUser(skippedIncomeOrCat));
  assert.equal(incompleteProgress.isComplete, false);
  assert.equal(incompleteProgress.missingCount, 2);
  assert.equal(incompleteProgress.firstMissingStep, 3);
  assert.ok(incompleteProgress.percentage < 100);
  assert.equal(computeUserProfileCompletionPercentage(skippedIncomeOrCat), incompleteProgress.percentage);

  // School level additionally requires schoolClass (15 total required fields including ID verification)
  const schoolMissingClass = makeBaseUser({
    gender: 'female',
    domicileState: 'West Bengal',
    district: 'Kolkata',
    category: 'General',
    minorityCommunity: 'none',
    annualIncome: 150000,
    academicLevel: 'school',
    schoolClass: null,
    course: 'Science',
    board: 'WBBSE',
    idVerification: {
      idType: 'school_id',
      status: 'Pending',
      documentId: 'id-proof',
      fileName: 'school_id.jpg',
      submittedAt: '2026-01-01T00:00:00.000Z'
    }
  });
  const schoolProgress = computeProfileProgress(profileInputFromUser(schoolMissingClass));
  assert.equal(schoolProgress.totalCount, 15);
  assert.equal(schoolProgress.missingCount, 1);
  assert.equal(schoolProgress.firstMissingStep, 4);
  assert.equal(schoolProgress.isComplete, false);

  // Complete UG profile without uploaded ID stops at Step 6
  const ugMissingId = makeBaseUser({
    gender: 'female',
    domicileState: 'West Bengal',
    district: 'Kolkata',
    category: 'SC',
    minorityCommunity: 'none',
    annualIncome: 0,
    academicLevel: 'UG',
    course: 'B.Tech',
    board: 'WBCHSE'
  });
  const missingIdProgress = computeProfileProgress(profileInputFromUser(ugMissingId));
  assert.equal(missingIdProgress.isComplete, false);
  assert.equal(missingIdProgress.missingCount, 1);
  assert.equal(missingIdProgress.firstMissingStep, 6);
  assert.ok(missingIdProgress.percentage < 100);

  // Rejected ID also prompts re-upload at Step 6
  const rejectedIdProgress = computeProfileProgress(
    profileInputFromUser({
      ...ugMissingId,
      idVerification: {
        idType: 'government_id',
        status: 'Rejected',
        documentId: 'id-proof',
        rejectionReason: 'Blurry image'
      }
    })
  );
  assert.equal(rejectedIdProgress.isComplete, false);
  assert.equal(rejectedIdProgress.firstMissingStep, 6);

  // Uploaded (Pending) or Verified ID completes 100% even with Step 5 Special Criteria optional
  const fullUgUser = makeBaseUser({
    ...ugMissingId,
    idVerification: {
      idType: 'college_id',
      status: 'Verified',
      documentId: 'id-proof',
      reviewedAt: '2026-01-02T00:00:00.000Z'
    }
  });
  const completeProgress = computeProfileProgress(profileInputFromUser(fullUgUser));
  assert.equal(completeProgress.percentage, 100);
  assert.equal(completeProgress.missingCount, 0);
  assert.equal(completeProgress.firstMissingStep, null);
  assert.equal(completeProgress.isComplete, true);
  assert.equal(getStepStatus(1, 1, completeProgress), 'done');
  assert.equal(getStepStatus(2, 1, completeProgress), 'done');
  assert.equal(getStepStatus(3, 1, completeProgress), 'done');
  assert.equal(getStepStatus(4, 1, completeProgress), 'done');
  assert.equal(getStepStatus(6, 1, completeProgress), 'done');
});
