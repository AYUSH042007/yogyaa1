import { User } from '../types';

export type StepStatus = 'done' | 'in_progress' | 'pending';

export interface ProfileProgressInput {
  fullName?: string | null;
  fatherName?: string | null;
  dob?: string | null;
  phone?: string | null;
  gender?: string | null;
  domicileState?: string | null;
  district?: string | null;
  districtOther?: string | null;
  category?: string | null;
  minorityCommunity?: string | null;
  annualIncome?: number | string | null;
  incomePreferNotToSay?: boolean | null;
  academicLevel?: string | null;
  schoolClass?: number | null;
  course?: string | null;
  courseOther?: string | null;
  board?: string | null;
  boardOther?: string | null;
  // Optional steps / account completion flags for step indicator refinement
  hasSpecialAnswers?: boolean;
  hasIdUploadedOrVerified?: boolean;
  profileComplete?: boolean;
}

export interface MissingFieldItem {
  key: string;
  label: string;
  step: number;
}

export interface StepCompletionDetail {
  step: number;
  requiredCount: number;
  filledCount: number;
  isComplete: boolean;
  hasPartialProgress: boolean;
}

export interface ProfileProgressResult {
  filledCount: number;
  totalCount: number;
  percentage: number;
  isComplete: boolean;
  missingCount: number;
  missingFields: MissingFieldItem[];
  firstMissingStep: number | null;
  steps: Record<number, StepCompletionDetail>;
}

function isNonEmpty(val?: string | null): boolean {
  return typeof val === 'string' && val.trim().length > 0;
}

function hasValidName(val?: string | null): boolean {
  return typeof val === 'string' && val.trim().length >= 3;
}

function hasValidPhone(val?: string | null): boolean {
  if (typeof val !== 'string') return false;
  let digits = val.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits);
}

function hasValidDob(val?: string | null): boolean {
  if (typeof val !== 'string' || !val.trim()) return false;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  const age = now.getFullYear() - d.getFullYear();
  return age >= 10 && age <= 45;
}

function hasValidIncome(val?: number | string | null, preferNotToSay?: boolean | null): boolean {
  if (preferNotToSay) return false;
  if (val === null || val === undefined) return false;
  if (typeof val === 'string' && val.trim() === '') return false;
  const num = Number(val);
  return !Number.isNaN(num) && Number.isFinite(num) && num >= 0 && num <= 100000000;
}

export function profileInputFromUser(user: User | null | undefined): ProfileProgressInput {
  if (!user) return {};
  const sc = user.specialCriteria;
  const hasSpecial = Boolean(
    sc &&
      (sc.hasDisability ||
        sc.isSingleGirlChild ||
        sc.isOrphan ||
        sc.isDefenceWard ||
        sc.isFreedomFighterWard ||
        sc.isFirstGenLearner ||
        sc.isCoveredOccupationWard ||
        sc.isBplOrRation ||
        sc.isHosteller ||
        sc.isSportsperson ||
        sc.isKanyashreeBeneficiary)
  );
  const hasId = Boolean(
    user.idVerification &&
      user.idVerification.status &&
      user.idVerification.status !== 'Unsubmitted' &&
      user.idVerification.status !== 'Rejected'
  );

  return {
    fullName: user.fullName || user.name || '',
    fatherName: user.fatherName || '',
    dob: user.dob || '',
    phone: user.phone || user.mobile || '',
    gender: user.gender || '',
    domicileState: user.domicileState || '',
    district: user.district || '',
    category: user.category || '',
    minorityCommunity: user.minorityCommunity || '',
    annualIncome: user.annualIncome,
    incomePreferNotToSay: Boolean(user.incomePreferNotToSay),
    academicLevel: user.academicLevel || '',
    schoolClass: user.schoolClass ?? null,
    course: user.course || '',
    courseOther: user.courseOther || '',
    board: user.board || user.lastExamPassed || '',
    boardOther: user.boardOther || '',
    hasSpecialAnswers: hasSpecial,
    hasIdUploadedOrVerified: hasId,
    profileComplete: Boolean(user.profileComplete)
  };
}

export function computeProfileProgress(input: ProfileProgressInput): ProfileProgressResult {
  const missingFields: MissingFieldItem[] = [];

  // Step 1: Personal (5 required fields)
  const step1Fields: Array<{ key: string; label: string; filled: boolean }> = [
    { key: 'fullName', label: 'Full Name', filled: hasValidName(input.fullName) },
    { key: 'fatherName', label: "Father's / Guardian's Name", filled: hasValidName(input.fatherName) },
    { key: 'dob', label: 'Date of Birth', filled: hasValidDob(input.dob) },
    { key: 'phone', label: 'Mobile Number', filled: hasValidPhone(input.phone) },
    { key: 'gender', label: 'Gender', filled: isNonEmpty(input.gender) }
  ];

  // Step 2: Domicile (2 required fields: State, District)
  const districtFilled =
    isNonEmpty(input.district) &&
    (input.district !== 'Other' || isNonEmpty(input.districtOther));
  const step2Fields: Array<{ key: string; label: string; filled: boolean }> = [
    { key: 'domicileState', label: 'Domicile State', filled: isNonEmpty(input.domicileState) },
    { key: 'district', label: 'District', filled: districtFilled }
  ];

  // Step 3: Category & Income (3 required fields: Category, Minority Community, Annual Income)
  const categoryFilled =
    isNonEmpty(input.category) && input.category !== 'prefer_not_to_say';
  const step3Fields: Array<{ key: string; label: string; filled: boolean }> = [
    { key: 'category', label: 'Social Category', filled: categoryFilled },
    { key: 'minorityCommunity', label: 'Minority Status', filled: isNonEmpty(input.minorityCommunity) },
    {
      key: 'annualIncome',
      label: 'Annual Family Income',
      filled: hasValidIncome(input.annualIncome, input.incomePreferNotToSay)
    }
  ];

  // Step 4: Academics & Exams (3 or 4 required fields depending on schoolClass)
  const levelVal = (input.academicLevel || '').trim();
  const isSchool = levelVal === 'school';
  const courseFilled =
    isNonEmpty(input.course) &&
    (input.course !== 'Other' || isNonEmpty(input.courseOther));
  const boardFilled =
    isNonEmpty(input.board) &&
    (input.board !== 'Other' || isNonEmpty(input.boardOther));

  const step4Fields: Array<{ key: string; label: string; filled: boolean }> = [
    { key: 'academicLevel', label: 'Education Level', filled: isNonEmpty(levelVal) },
    ...(isSchool
      ? [
          {
            key: 'schoolClass',
            label: 'School Class',
            filled: input.schoolClass != null && input.schoolClass >= 9 && input.schoolClass <= 12
          }
        ]
      : []),
    { key: 'course', label: 'Course / Stream', filled: courseFilled },
    { key: 'board', label: 'Board / University', filled: boardFilled }
  ];

  // Step 6: Account ID Verification (1 required field)
  const step6Fields: Array<{ key: string; label: string; filled: boolean }> = [
    { key: 'idProof', label: 'Account Verification ID', filled: Boolean(input.hasIdUploadedOrVerified) }
  ];

  const grouped: Array<{ step: number; fields: typeof step1Fields }> = [
    { step: 1, fields: step1Fields },
    { step: 2, fields: step2Fields },
    { step: 3, fields: step3Fields },
    { step: 4, fields: step4Fields },
    { step: 6, fields: step6Fields }
  ];

  let totalCount = 0;
  let filledCount = 0;
  const steps: Record<number, StepCompletionDetail> = {};

  grouped.forEach(({ step, fields }) => {
    const stepFilled = fields.filter((f) => f.filled).length;
    totalCount += fields.length;
    filledCount += stepFilled;
    fields.forEach((f) => {
      if (!f.filled) {
        missingFields.push({ key: f.key, label: f.label, step });
      }
    });
    steps[step] = {
      step,
      requiredCount: fields.length,
      filledCount: stepFilled,
      isComplete: stepFilled === fields.length,
      hasPartialProgress: stepFilled > 0 && stepFilled < fields.length
    };
  });

  const requiredStepsComplete = missingFields.length === 0;

  // Step 5 (Special Criteria) is optional
  steps[5] = {
    step: 5,
    requiredCount: 0,
    filledCount: 0,
    isComplete: Boolean(input.hasSpecialAnswers || input.profileComplete),
    hasPartialProgress: false
  };
  steps[7] = {
    step: 7,
    requiredCount: 0,
    filledCount: 0,
    isComplete: requiredStepsComplete && Boolean(input.profileComplete),
    hasPartialProgress: requiredStepsComplete && !input.profileComplete
  };

  const percentage = totalCount > 0 ? Math.round((filledCount / totalCount) * 100) : 0;
  const firstMissingStep = missingFields.length > 0 ? missingFields[0].step : null;

  return {
    filledCount,
    totalCount,
    percentage,
    isComplete: requiredStepsComplete,
    missingCount: missingFields.length,
    missingFields,
    firstMissingStep,
    steps
  };
}

export function getStepStatus(
  step: number,
  currentStep: number,
  progress: ProfileProgressResult
): StepStatus {
  const detail = progress.steps[step];
  if (detail?.isComplete) return 'done';
  if (step === currentStep || detail?.hasPartialProgress) return 'in_progress';
  return 'pending';
}

export function computeUserProfileCompletionPercentage(user: User | null | undefined): number {
  if (!user) return 0;
  return computeProfileProgress(profileInputFromUser(user)).percentage;
}
