import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User as UserIcon,
  MapPin,
  Users,
  GraduationCap,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  AlertTriangle,
  IndianRupee,
  FolderOpen,
  Save,
  ShieldCheck,
  Clock,
  Circle,
  Edit3,
  Upload,
  FileCheck2,
  Eye,
  RefreshCw,
  BadgeCheck,
  X
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import {
  computeProfileProgress,
  getStepStatus,
  profileInputFromUser
} from '../utils/profileProgress';
import { SearchableSelect } from './SearchableSelect';
import {
  EDUCATION_BOARD_OPTIONS,
  COURSES_BY_LEVEL,
  YEAR_OF_STUDY_BY_LEVEL,
  PASSING_YEAR_OPTIONS,
  INDIAN_STATE_OPTIONS,
  getDistrictOptionsForState,
  ENTRANCE_EXAM_OPTIONS,
  INSTITUTE_TYPE_OPTIONS,
  MINORITY_COMMUNITY_OPTIONS,
  CATEGORY_OPTIONS
} from '../data/indianEducationOptions';
import {
  cleanIndianPhoneNumber,
  isValidIndianPhoneNumber,
  isValidDOB,
  calculateAge
} from '../services/dataService';
import {
  isValidPersonName,
  getMaxDobIso,
  MIN_STUDENT_AGE
} from '../utils/validation';
import {
  EducationLevel,
  CategoryType,
  MinorityCommunity,
  CoveredOccupation,
  InstituteType,
  AreaType,
  MarksScale,
  TriStateAnswer,
  EntranceExamName,
  DisabilityType,
  IdDocumentType,
  StudentProfile,
  UserDocument
} from '../types';

interface Props {
  mode: 'onboarding' | 'profile';
}

const STEPS = [
  { id: 1, title: 'Personal', icon: UserIcon },
  { id: 2, title: 'Domicile', icon: MapPin },
  { id: 3, title: 'Category & Income', icon: Users },
  { id: 4, title: 'Academics & Exams', icon: GraduationCap },
  { id: 5, title: 'Special Criteria', icon: Sparkles },
  { id: 6, title: 'ID Verification', icon: FileCheck2 },
  { id: 7, title: 'Review & Save', icon: ShieldCheck }
];

const ID_PROOF_INPUT_ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';
const ID_TYPE_OPTIONS: { value: IdDocumentType; label: string; hint: string }[] = [
  { value: 'government_id', label: 'Government ID', hint: 'Aadhaar, Voter ID, PAN, or Passport' },
  { value: 'college_id', label: 'College ID', hint: 'Official college or university ID card' },
  { value: 'school_id', label: 'School ID', hint: 'Official school identity card (Class 9–12)' }
];

const TriStateField: React.FC<{
  label: string;
  whyWeAsk: string;
  value: TriStateAnswer;
  onChange: (val: TriStateAnswer) => void;
  children?: React.ReactNode;
}> = ({ label, whyWeAsk, value, onChange, children }) => {
  const options: { id: TriStateAnswer; text: string }[] = [
    { id: 'yes', text: 'Yes' },
    { id: 'no', text: 'No' },
    { id: 'prefer_not_to_say', text: 'Prefer not to say' }
  ];

  return (
    <div className="p-4 rounded-2xl border border-border bg-surface-subtle space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="text-xs sm:text-sm font-bold text-text">{label}</div>
          <p className="text-xs text-text-muted leading-relaxed">
            <span className="font-semibold text-primary-text">Why we ask: </span>
            {whyWeAsk}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 shrink-0" role="radiogroup" aria-label={label}>
          {options.map((opt) => {
            const active = value === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange(opt.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-[10px] border text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-surface border-border text-text-muted hover:text-text hover:border-border-strong'
                }`}
              >
                {opt.text}
              </button>
            );
          })}
        </div>
      </div>
      {children}
    </div>
  );
};

function normalizeLevelValue(raw?: string): EducationLevel | '' {
  if (!raw) return '';
  if (raw === 'school' || raw === 'class-9-10' || raw === 'class-11-12') return 'school';
  if (raw === 'diploma') return 'diploma';
  if (raw === 'UG') return 'UG';
  if (raw === 'PG') return 'PG';
  if (raw === 'research' || raw === 'PhD') return 'research';
  return '';
}

export const StudentProfileWizard: React.FC<Props> = ({ mode }) => {
  const navigate = useNavigate();
  const {
    user,
    profile,
    saveStep,
    finishOnboarding,
    updateProfile,
    uploadedDocs,
    submitIdVerification,
    idVerificationStatus,
    isIdVerified,
    evaluationCounts
  } = useApp();
  const { showToast } = useToast();

  const requiredCategoryOptions = useMemo(
    () => CATEGORY_OPTIONS.filter((opt) => opt.value !== 'prefer_not_to_say'),
    []
  );

  // Account-saved signup fields: prefilled automatically and never asked again if already saved
  const accountHasFullName = Boolean(isValidPersonName(user?.fullName || user?.name || ''));
  const accountHasFatherName = Boolean(isValidPersonName(user?.fatherName || ''));
  const accountHasDob = Boolean(user?.dob && isValidDOB(user.dob).valid);
  const accountHasPhone = Boolean((user?.phone || user?.mobile) && isValidIndianPhoneNumber(user?.phone || user?.mobile || '').valid);
  const allSignupPersonalSaved =
    accountHasFullName && accountHasFatherName && accountHasDob && accountHasPhone;

  const initialProgress = useMemo(
    () => computeProfileProgress(profileInputFromUser(user)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [currentStep, setCurrentStep] = useState<number>(() => {
    if (initialProgress.firstMissingStep) return initialProgress.firstMissingStep;
    if (mode === 'onboarding' && user?.onboardingStep && user.onboardingStep >= 1 && user.onboardingStep <= 7) {
      return user.onboardingStep;
    }
    return 1;
  });
  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(false);
  const userTouchedStepRef = useRef<boolean>(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedIdType, setSelectedIdType] = useState<IdDocumentType>(
    user?.idVerification?.idType || uploadedDocs['id-proof']?.idType || 'government_id'
  );
  const [idUploading, setIdUploading] = useState(false);
  const [showIdPreviewModal, setShowIdPreviewModal] = useState(false);

  // Step 1: Personal (prefilled from account)
  const [fullName, setFullName] = useState(user?.fullName || user?.name || profile?.personal.name || '');
  const [fatherName, setFatherName] = useState(user?.fatherName || profile?.personal.fatherName || '');
  const [dob, setDob] = useState(user?.dob || profile?.personal.dob || '');
  const [gender, setGender] = useState<string>(user?.gender || profile?.personal.gender || '');
  const [phone, setPhone] = useState(user?.phone || user?.mobile || profile?.personal.mobile || '');

  // Step 2: Domicile
  const [domicileState, setDomicileState] = useState(user?.domicileState || profile?.domicile.state || '');
  const [district, setDistrict] = useState(user?.district || profile?.domicile.district || '');
  const [districtOther, setDistrictOther] = useState('');
  const [area, setArea] = useState<AreaType | 'prefer_not_to_say' | ''>(
    (user?.area as any) || profile?.domicile.area || ''
  );

  // Step 3: Category, Minority, Income (Category & Income required, no Skip / Prefer not to say)
  const [category, setCategory] = useState<CategoryType | ''>(() => {
    const raw = (user?.category as string) || profile?.category || '';
    return raw === 'prefer_not_to_say' ? '' : (raw as CategoryType | '');
  });
  const [minorityCommunity, setMinorityCommunity] = useState<MinorityCommunity | 'prefer_not_to_say' | ''>(
    (user?.minorityCommunity as any) || profile?.minorityCommunity || ''
  );
  const [annualIncomeStr, setAnnualIncomeStr] = useState<string>(() => {
    if (user?.incomePreferNotToSay || profile?.family.incomePreferNotToSay) return '';
    const val = user?.annualIncome ?? profile?.family.annualIncome;
    return val != null ? String(val) : '';
  });
  const [incomeRange, setIncomeRange] = useState<string>(() => {
    const raw = user?.incomeRange || profile?.family.incomeRange || '';
    return raw === 'prefer_not_to_say' ? '' : raw;
  });
  const [incomePreferNotToSay, setIncomePreferNotToSay] = useState<boolean>(false);

  // Step 4: Academics & Entrance Exam
  const [academicLevel, setAcademicLevel] = useState<EducationLevel | ''>(() =>
    normalizeLevelValue(user?.academicLevel || profile?.education.level)
  );
  const [schoolClass, setSchoolClass] = useState<number | null>(
    user?.schoolClass ?? profile?.education.schoolClass ?? null
  );
  const [course, setCourse] = useState<string>(user?.course || profile?.education.course || '');
  const [courseOther, setCourseOther] = useState<string>(user?.courseOther || profile?.education.courseOther || '');
  const [yearOfStudy, setYearOfStudy] = useState<string>(user?.yearOfStudy || profile?.education.yearOfStudy || '');
  const [board, setBoard] = useState<string>(user?.board || profile?.education.board || user?.lastExamPassed || '');
  const [boardOther, setBoardOther] = useState<string>(user?.boardOther || profile?.education.boardOther || '');
  const [yearOfPassing, setYearOfPassing] = useState<string>(user?.yearOfPassing || profile?.education.yearOfPassing || '2025');
  const [instituteType, setInstituteType] = useState<InstituteType | ''>(
    (user?.instituteType as InstituteType) || profile?.education.instituteType || ''
  );
  const [institute, setInstitute] = useState<string>(user?.institute || profile?.education.college || '');
  const [lastExamScale, setLastExamScale] = useState<MarksScale>(
    user?.lastExamScale || profile?.education.lastExamScale || 'percentage'
  );
  const [percentageOrCGPA, setPercentageOrCGPA] = useState<string>(() => {
    const val = user?.percentageOrCGPA ?? profile?.education.currentMarksOrCGPA;
    return val != null ? String(val) : '';
  });
  const [percentageClass10, setPercentageClass10] = useState<string>(() => {
    const val = user?.percentageClass10 ?? profile?.education.percentageClass10;
    return val != null ? String(val) : '';
  });
  const [percentageClass12, setPercentageClass12] = useState<string>(() => {
    const val = user?.percentageClass12 ?? profile?.education.percentageClass12;
    return val != null ? String(val) : '';
  });
  const [entranceExamName, setEntranceExamName] = useState<EntranceExamName | ''>(
    (user?.entranceExamName as EntranceExamName) || profile?.education.entranceExamName || ''
  );
  const [entranceExamOther, setEntranceExamOther] = useState<string>(
    user?.entranceExamOther || profile?.education.entranceExamOther || ''
  );
  const [entranceExamRank, setEntranceExamRank] = useState<string>(() => {
    const r = user?.entranceExamRank ?? profile?.education.entranceExamRank;
    return r != null ? String(r) : '';
  });
  const [receivingOtherScholarship, setReceivingOtherScholarship] = useState<TriStateAnswer>(
    (user?.receivingOtherScholarship as TriStateAnswer) || profile?.education.receivingOtherScholarship || ''
  );

  // Step 5: Special Criteria
  const sc = user?.specialCriteria || profile?.special || ({} as any);
  const [hasDisability, setHasDisability] = useState<TriStateAnswer>((sc.hasDisability as TriStateAnswer) || '');
  const [disabilityType, setDisabilityType] = useState<DisabilityType | ''>(sc.disabilityType || '');
  const [disabilityPercentage, setDisabilityPercentage] = useState<string>(
    sc.disabilityPercentage != null ? String(sc.disabilityPercentage) : ''
  );
  const [isSingleGirlChild, setIsSingleGirlChild] = useState<TriStateAnswer>(sc.isSingleGirlChild || '');
  const [isOrphan, setIsOrphan] = useState<TriStateAnswer>(sc.isOrphan || '');
  const [isDefenceWard, setIsDefenceWard] = useState<TriStateAnswer>(sc.isDefenceWard || '');
  const [isFreedomFighterWard, setIsFreedomFighterWard] = useState<TriStateAnswer>(sc.isFreedomFighterWard || '');
  const [isFirstGenLearner, setIsFirstGenLearner] = useState<TriStateAnswer>(sc.isFirstGenLearner || '');
  const [isCoveredOccupationWard, setIsCoveredOccupationWard] = useState<TriStateAnswer>(sc.isCoveredOccupationWard || '');
  const [parentOccupation, setParentOccupation] = useState<CoveredOccupation | ''>(sc.parentOccupation || '');
  const [isBplOrRation, setIsBplOrRation] = useState<TriStateAnswer>(sc.isBplOrRation || '');
  const [isHosteller, setIsHosteller] = useState<TriStateAnswer>(sc.isHosteller || '');
  const [isSportsperson, setIsSportsperson] = useState<TriStateAnswer>(sc.isSportsperson || '');
  const [isKanyashreeBeneficiary, setIsKanyashreeBeneficiary] = useState<TriStateAnswer>(sc.isKanyashreeBeneficiary || '');

  // Step 7: Declaration
  const [declarationChecked, setDeclarationChecked] = useState(mode === 'profile');

  // Re-hydrate if user loads asynchronously & jump to first missing step until user explicitly navigates
  useEffect(() => {
    if (!user) return;
    setFullName((prev) => prev || user.fullName || user.name || '');
    setFatherName((prev) => prev || user.fatherName || '');
    setDob((prev) => prev || user.dob || '');
    setPhone((prev) => prev || user.phone || user.mobile || '');
    setGender((prev) => prev || user.gender || '');
    setDomicileState((prev) => prev || user.domicileState || '');
    setDistrict((prev) => prev || user.district || '');
    if (!userTouchedStepRef.current) {
      const hydratedProgress = computeProfileProgress(profileInputFromUser(user));
      if (hydratedProgress.firstMissingStep) {
        setCurrentStep(hydratedProgress.firstMissingStep);
      }
    }
  }, [user?.id]);

  const districtOptions = useMemo(() => {
    if (!domicileState) return [{ value: 'Other', label: 'Other District (specify)' }];
    return getDistrictOptionsForState(domicileState);
  }, [domicileState]);

  useEffect(() => {
    if (domicileState && district && !districtOptions.some((o) => o.value === district)) {
      setDistrictOther(district);
    }
  }, [domicileState, district, districtOptions]);

  const courseOptions = useMemo(() => {
    return COURSES_BY_LEVEL[academicLevel || 'default'] || COURSES_BY_LEVEL.default;
  }, [academicLevel]);

  const yearOptions = useMemo(() => {
    return YEAR_OF_STUDY_BY_LEVEL[academicLevel || 'default'] || YEAR_OF_STUDY_BY_LEVEL.default;
  }, [academicLevel]);

  const computedLastExamPct = (): number | null => {
    const raw = parseFloat(percentageOrCGPA);
    if (Number.isNaN(raw) || raw <= 0) return null;
    if (lastExamScale === 'cgpa_4') return Number(((raw / 4) * 100).toFixed(2));
    if (lastExamScale === 'cgpa_10') return Number((raw * 9.5).toFixed(2));
    return raw;
  };

  const resolvedDistrict = district === 'Other' ? districtOther.trim() || 'Other' : district;

  const buildStudentProfilePayload = (): StudentProfile => {
    const parsedIncome =
      annualIncomeStr.trim() !== ''
        ? Math.max(0, Math.round(Number(annualIncomeStr)))
        : null;
    const parsedMarks = percentageOrCGPA.trim() !== '' ? Number(percentageOrCGPA) : null;
    const parsed10 = percentageClass10.trim() !== '' ? Number(percentageClass10) : null;
    const parsed12 = percentageClass12.trim() !== '' ? Number(percentageClass12) : null;
    const parsedRank =
      entranceExamName && entranceExamName !== 'none' && entranceExamRank.trim() !== ''
        ? Math.max(1, Math.round(Number(entranceExamRank)))
        : null;
    const parsedDisPct =
      hasDisability === 'yes' && disabilityPercentage.trim() !== ''
        ? Math.min(100, Math.max(0, Number(disabilityPercentage)))
        : null;

    return {
      personal: {
        name: fullName.trim(),
        fatherName: fatherName.trim(),
        dob,
        gender: (gender as StudentProfile['personal']['gender']) || '',
        mobile: cleanIndianPhoneNumber(phone),
        email: user?.email || ''
      },
      education: {
        level: academicLevel,
        schoolClass: academicLevel === 'school' ? schoolClass : null,
        course: course === 'Other' ? courseOther.trim() || 'Other' : course,
        courseOther: course === 'Other' ? courseOther.trim() : '',
        board,
        boardOther: board === 'Other' ? boardOther.trim() : '',
        yearOfPassing,
        college: institute.trim(),
        instituteType,
        yearOfStudy,
        percentageClass10: parsed10,
        percentageClass12: parsed12,
        currentMarksOrCGPA: parsedMarks,
        lastExamScale,
        lastExamPercentage: computedLastExamPct(),
        entranceExamName,
        entranceExamOther: entranceExamName === 'others' ? entranceExamOther.trim() : '',
        entranceExamRank: parsedRank,
        receivingOtherScholarship
      },
      domicile: {
        state: domicileState,
        district: resolvedDistrict,
        area,
        isWestBengalResident: domicileState.toLowerCase() === 'west bengal'
      },
      family: {
        annualIncome: parsedIncome,
        incomeRange,
        incomePreferNotToSay: false
      },
      category,
      minorityCommunity,
      special: {
        hasDisability,
        disabilityType: hasDisability === 'yes' ? disabilityType : '',
        disabilityPercentage: parsedDisPct,
        isOrphan,
        isDefenceWard,
        isFreedomFighterWard,
        isFirstGenLearner,
        isCoveredOccupationWard,
        parentOccupation: isCoveredOccupationWard === 'yes' ? parentOccupation : '',
        isBplOrRation,
        isHosteller,
        isSportsperson,
        isKanyashreeBeneficiary,
        isSingleGirlChild
      },
      isAccountVerified: isIdVerified,
      idVerificationStatus,
      updatedAt: new Date().toISOString()
    };
  };

  const buildFirestoreStepData = (stepNum: number): Partial<UserDocument> => {
    const p = buildStudentProfilePayload();
    return {
      fullName: p.personal.name,
      fatherName: p.personal.fatherName || '',
      phone: p.personal.mobile,
      dob: p.personal.dob,
      gender: p.personal.gender,
      domicileState: p.domicile.state,
      district: p.domicile.district || '',
      area: p.domicile.area || '',
      isWestBengalResident: p.domicile.isWestBengalResident,
      category: p.category,
      minorityCommunity: p.minorityCommunity,
      annualIncome: p.family.annualIncome,
      incomeRange: p.family.incomeRange,
      incomePreferNotToSay: Boolean(p.family.incomePreferNotToSay),
      academicLevel: p.education.level,
      schoolClass: p.education.schoolClass ?? null,
      course: p.education.course,
      courseOther: p.education.courseOther || '',
      board: p.education.board || '',
      boardOther: p.education.boardOther || '',
      yearOfPassing: p.education.yearOfPassing || '',
      institute: p.education.college,
      instituteType: p.education.instituteType || '',
      yearOfStudy: p.education.yearOfStudy || '',
      percentageOrCGPA: p.education.currentMarksOrCGPA,
      lastExamScale: p.education.lastExamScale,
      lastExamPercentage: p.education.lastExamPercentage,
      percentageClass10: p.education.percentageClass10 ?? null,
      percentageClass12: p.education.percentageClass12 ?? null,
      entranceExamName: p.education.entranceExamName || '',
      entranceExamOther: p.education.entranceExamOther || '',
      entranceExamRank: p.education.entranceExamRank ?? null,
      receivingOtherScholarship: p.education.receivingOtherScholarship || '',
      lastExamPassed: p.education.board || '',
      hasDisability: p.special.hasDisability,
      disabilityType: p.special.disabilityType || '',
      disabilityPercentage: p.special.disabilityPercentage ?? null,
      specialCriteria: p.special,
      onboardingStep: stepNum
    };
  };

  const validateStep = (step: number): string | null => {
    if (step === 1) {
      if (!isValidPersonName(fullName)) {
        return 'Please enter a valid full name (at least 3 characters; letters, spaces, dots, hyphens, and apostrophes).';
      }
      if (!isValidPersonName(fatherName)) {
        return "Please enter a valid father's or guardian's full name (at least 3 characters).";
      }
      const dobRes = isValidDOB(dob);
      if (!dobRes.valid) return dobRes.error || 'Please enter a valid Date of Birth.';
      if (!gender) return 'Please select your gender.';
      const phRes = isValidIndianPhoneNumber(phone);
      if (!phRes.valid) return phRes.error || 'Please enter a valid 10-digit Indian mobile number.';
    }
    if (step === 2) {
      if (!domicileState) return 'Please select your domicile state.';
      if (!district) return 'Please select your district.';
      if (district === 'Other' && !districtOther.trim()) return 'Please type your district name.';
    }
    if (step === 3) {
      if (!category) return 'Please select your social category.';
      if (!minorityCommunity) return 'Please select your minority community status (or None).';
      if (annualIncomeStr.trim() === '') {
        return 'Please enter your total annual family income in ₹ INR (enter 0 if none).';
      }
      const inc = Number(annualIncomeStr);
      if (Number.isNaN(inc) || inc < 0 || inc > 100000000) {
        return 'Annual family income must be between ₹0 and ₹10,00,00,000.';
      }
    }
    if (step === 4) {
      if (!academicLevel) return 'Please select your current education level.';
      if (academicLevel === 'school' && !schoolClass) return 'Please select your current school class (9–12).';
      if (!course) return 'Please select your course or stream.';
      if (course === 'Other' && !courseOther.trim()) return 'Please specify your course or stream name.';
      if (!board) return 'Please select your last qualified board or university.';
      if (board === 'Other' && !boardOther.trim()) return 'Please specify your board or university name.';
      if (percentageOrCGPA.trim() !== '') {
        const m = Number(percentageOrCGPA);
        const maxVal = lastExamScale === 'cgpa_4' ? 4 : lastExamScale === 'cgpa_10' ? 10 : 100;
        if (Number.isNaN(m) || m < 0 || m > maxVal) {
          return `Marks/CGPA must be between 0 and ${maxVal} for the selected scale.`;
        }
      }
      if (percentageClass10.trim() !== '') {
        const c10 = Number(percentageClass10);
        if (Number.isNaN(c10) || c10 < 0 || c10 > 100) return 'Class 10 percentage must be between 0 and 100.';
      }
      if (percentageClass12.trim() !== '') {
        const c12 = Number(percentageClass12);
        if (Number.isNaN(c12) || c12 < 0 || c12 > 100) return 'Class 12 percentage must be between 0 and 100.';
      }
      if (entranceExamName === 'others' && !entranceExamOther.trim()) {
        return 'Please specify your entrance exam name.';
      }
      if (entranceExamName && entranceExamName !== 'none' && entranceExamRank.trim() !== '') {
        const rk = Number(entranceExamRank);
        if (Number.isNaN(rk) || rk < 1 || rk > 5000000) {
          return 'Entrance exam rank must be a whole number between 1 and 50,00,000.';
        }
      }
    }
    if (step === 6) {
      const hasValidIdProof =
        (idVerificationStatus === 'Pending' || idVerificationStatus === 'Verified') ||
        (Boolean(uploadedDocs['id-proof']) && idVerificationStatus !== 'Rejected');
      if (!hasValidIdProof) {
        return idVerificationStatus === 'Rejected'
          ? 'Your previous ID was rejected. Please re-upload a clear ID document (Government, College, or School ID) to continue.'
          : 'Please upload a valid Government, College, or School ID document for account verification.';
      }
    }
    if (step === 7 && mode === 'onboarding' && !declarationChecked) {
      return 'Please confirm the declaration checkbox to complete your profile.';
    }
    return null;
  };

  const handleIdUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setIdUploading(true);
    try {
      await submitIdVerification(selectedIdType, file);
      showToast({
        variant: 'success',
        title: 'ID uploaded for verification',
        message: 'Converted without cropping to JPEG (≤ 250 KB) and submitted for admin verification.'
      });
    } catch (err: any) {
      const msg = err?.message || 'Only PDF, JPG, JPEG, or PNG files up to 2 MB are allowed.';
      setErrorMsg(msg);
      showToast({
        variant: 'error',
        title: 'ID upload failed',
        message: msg
      });
    } finally {
      setIdUploading(false);
    }
  };

  const handleSaveAndNext = async () => {
    setErrorMsg(null);
    const err = validateStep(currentStep);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setSaving(true);
    userTouchedStepRef.current = true;
    try {
      const nextStep = Math.min(7, currentStep + 1);
      if (mode === 'onboarding') {
        await saveStep(nextStep, buildFirestoreStepData(nextStep));
      } else {
        await updateProfile(buildStudentProfilePayload());
      }
      setCurrentStep(nextStep);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e: any) {
      setErrorMsg(e?.message || 'Unable to save step right now. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleSkipOptionalStep = () => {
    setErrorMsg(null);
    userTouchedStepRef.current = true;
    setCurrentStep((s) => Math.min(7, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBack = () => {
    setErrorMsg(null);
    userTouchedStepRef.current = true;
    setCurrentStep((s) => Math.max(1, s - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpStep = (targetStep: number) => {
    if (mode !== 'profile' && targetStep > currentStep && targetStep !== progress.firstMissingStep) {
      return;
    }
    userTouchedStepRef.current = true;
    setErrorMsg(null);
    setCurrentStep(targetStep);
  };

  const handleComplete = async () => {
    setErrorMsg(null);
    for (let s = 1; s <= 7; s++) {
      const err = validateStep(s);
      if (err) {
        userTouchedStepRef.current = true;
        setCurrentStep(s);
        setErrorMsg(err);
        return;
      }
    }
    setSaving(true);
    try {
      if (mode === 'onboarding') {
        await finishOnboarding(buildFirestoreStepData(7));
        showToast({ variant: 'success', title: 'Profile complete!', message: 'Your scholarship matches are ready.' });
        navigate('/dashboard', { replace: true });
      } else {
        await updateProfile(buildStudentProfilePayload());
        setIsEditingProfile(false);
        showToast({ variant: 'success', title: 'Profile saved', message: 'All eligibility matches refreshed.' });
      }
    } catch (e: any) {
      setErrorMsg(e?.message || 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  const uploadedDocsCount = Object.keys(uploadedDocs).length;
  const idProofDoc = uploadedDocs['id-proof'];
  const hasIdUploadedOrVerified =
    idVerificationStatus === 'Pending' ||
    idVerificationStatus === 'Verified' ||
    (Boolean(idProofDoc) && idVerificationStatus !== 'Rejected');

  const hasSpecialAnswers = Boolean(
    hasDisability ||
      isSingleGirlChild ||
      isOrphan ||
      isDefenceWard ||
      isFreedomFighterWard ||
      isFirstGenLearner ||
      isCoveredOccupationWard ||
      isBplOrRation ||
      isHosteller ||
      isSportsperson ||
      isKanyashreeBeneficiary
  );

  const progress = useMemo(
    () =>
      computeProfileProgress({
        fullName,
        fatherName,
        dob,
        phone,
        gender,
        domicileState,
        district,
        districtOther,
        category,
        minorityCommunity,
        annualIncome: annualIncomeStr,
        incomePreferNotToSay: false,
        academicLevel,
        schoolClass,
        course,
        courseOther,
        board,
        boardOther,
        hasSpecialAnswers,
        hasIdUploadedOrVerified,
        profileComplete: Boolean(user?.profileComplete)
      }),
    [
      fullName,
      fatherName,
      dob,
      phone,
      gender,
      domicileState,
      district,
      districtOther,
      category,
      minorityCommunity,
      annualIncomeStr,
      academicLevel,
      schoolClass,
      course,
      courseOther,
      board,
      boardOther,
      hasSpecialAnswers,
      hasIdUploadedOrVerified,
      user?.profileComplete
    ]
  );

  const progressPct = progress.percentage;
  const activeStepIndex = Math.max(0, STEPS.findIndex((s) => s.id === currentStep));
  const activeStepDef = STEPS[activeStepIndex] || STEPS[0];

  if (mode === 'profile' && progress.isComplete && !isEditingProfile) {
    return (
      <div className="max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-2 space-y-6">
        <div className="bg-surface border border-success-border rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-success-soft text-success-text border border-success-border flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-display font-bold text-xl sm:text-2xl text-text">
                    Profile complete ✓
                  </h1>
                  {isIdVerified ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-success-soft text-success-text border border-success-border text-xs font-bold">
                      <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Verified</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingProfile(true);
                        setCurrentStep(6);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-warning-soft text-warning-text border border-warning-border text-xs font-bold cursor-pointer hover:opacity-90"
                    >
                      <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>
                        {idVerificationStatus === 'Pending' ? 'ID Pending Verification' : 'Verify ID'}
                      </span>
                    </button>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-text-muted">
                  All {progress.totalCount} required profile details are saved ({progressPct}%). You are matched across all active schemes.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsEditingProfile(true);
                setCurrentStep(1);
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-[10px] border border-border-strong bg-surface-elevated hover:border-primary text-xs sm:text-sm font-semibold text-primary-text transition-colors cursor-pointer self-start sm:self-center shrink-0"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Edit profile</span>
            </button>
          </div>

          <div className="w-full h-2 rounded-full bg-surface-elevated overflow-hidden">
            <div className="h-full bg-success-text rounded-full w-full" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-surface-elevated border border-border space-y-1">
              <div className="text-text-muted font-semibold">Account Holder</div>
              <div className="text-text font-bold truncate">{fullName}</div>
              <div className="text-text-muted truncate">{phone}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-surface-elevated border border-border space-y-1">
              <div className="text-text-muted font-semibold">Domicile</div>
              <div className="text-text font-bold truncate">{domicileState}</div>
              <div className="text-text-muted truncate">{resolvedDistrict}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-surface-elevated border border-border space-y-1">
              <div className="text-text-muted font-semibold">Category &amp; Income</div>
              <div className="text-text font-bold truncate">{category}</div>
              <div className="text-text-muted font-mono">
                ₹{Number(annualIncomeStr || 0).toLocaleString('en-IN')} / yr
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-surface-elevated border border-border space-y-1">
              <div className="text-text-muted font-semibold">Education</div>
              <div className="text-text font-bold truncate">
                {academicLevel}
                {academicLevel === 'school' && schoolClass ? ` (Class ${schoolClass})` : ''}
              </div>
              <div className="text-text-muted truncate">{course === 'Other' ? courseOther : course}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border text-xs">
            <span className="text-success-text font-bold">
              Eligible matches: {evaluationCounts.eligible} · Check details: {evaluationCounts.almost_eligible}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  document.getElementById('profile-documents')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="min-h-[40px] px-3.5 py-2 rounded-[10px] border border-border-strong bg-surface-elevated hover:border-primary text-text font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 text-primary-text" aria-hidden="true" />
                <span>Documents ({uploadedDocsCount})</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/scholarships')}
                className="min-h-[40px] px-4 py-2 rounded-[10px] bg-action hover:bg-action-hover text-action-fg font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Browse Matches</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      {/* Header & Progress */}
      <div className="bg-surface border border-border rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text">
                {mode === 'onboarding' ? 'Complete Student Profile' : 'Unified Student Profile'}
              </span>
              {mode === 'profile' && progress.isComplete && isEditingProfile && (
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(false)}
                  className="text-xs font-semibold text-primary-text underline cursor-pointer"
                >
                  Back to summary
                </button>
              )}
            </div>
            <h1 className="font-display font-bold text-xl sm:text-2xl text-text">
              Step {activeStepIndex + 1} of {STEPS.length}: {activeStepDef.title}
            </h1>
          </div>
          <div className="text-left sm:text-right shrink-0">
            <div className="text-xs text-text-muted font-medium">
              Required Progress ({progress.filledCount}/{progress.totalCount})
            </div>
            <div className="font-mono font-bold text-lg text-primary-text tabular-nums">{progressPct}%</div>
          </div>
        </div>

        {/* Continuous progress bar */}
        <div className="w-full h-2 rounded-full bg-surface-elevated overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-200 rounded-full"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Missing required data banner with one-tap jump */}
        {progress.missingCount > 0 && progress.firstMissingStep !== null && (
          <div className="p-3 rounded-xl bg-warning-soft border border-warning-border flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2 text-warning-text font-bold min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {progress.missingCount} {progress.missingCount === 1 ? 'field' : 'fields'} left
                {progress.missingFields[0] ? ` · Next: ${progress.missingFields[0].label}` : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                userTouchedStepRef.current = true;
                setErrorMsg(null);
                setCurrentStep(progress.firstMissingStep!);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-[8px] bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <span>Jump to Step {progress.firstMissingStep}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Clickable step pills with explicit Done / In progress / Pending icons */}
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-1 sm:gap-2 pt-1">
          {STEPS.map((st, idx) => {
            const status = getStepStatus(st.id, currentStep, progress);
            const isCurrent = st.id === currentStep;
            const clickable =
              mode === 'profile' || st.id <= currentStep || st.id === progress.firstMissingStep;
            const StatusIcon =
              status === 'done' ? CheckCircle2 : status === 'in_progress' ? Clock : Circle;
            const statusLabel =
              status === 'done' ? 'Done' : status === 'in_progress' ? 'In progress' : 'Pending';
            const displayStepNum = idx + 1;

            return (
              <button
                key={st.id}
                type="button"
                disabled={!clickable}
                onClick={() => handleJumpStep(st.id)}
                title={`${st.title} (${statusLabel})`}
                aria-label={`Step ${displayStepNum}: ${st.title} — ${statusLabel}`}
                className={`min-h-[44px] px-1 py-1.5 rounded-[10px] border text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  isCurrent
                    ? 'bg-primary text-primary-foreground border-primary'
                    : status === 'done'
                    ? 'bg-success-soft text-success-text border-success-border cursor-pointer'
                    : status === 'in_progress'
                    ? 'bg-warning-soft text-warning-text border-warning-border cursor-pointer'
                    : clickable
                    ? 'bg-surface-elevated text-text-muted border-border hover:border-border-strong cursor-pointer'
                    : 'bg-surface-elevated text-text-muted/50 border-border cursor-not-allowed'
                }`}
              >
                <div className="flex items-center gap-1 min-w-0 max-w-full">
                  <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline truncate">{st.title.split(' ')[0]}</span>
                  <span className="md:hidden font-mono">{displayStepNum}</span>
                </div>
                <span className="hidden sm:inline text-[9px] font-semibold opacity-90 leading-none truncate max-w-full">
                  {statusLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-danger-soft border border-danger-border text-danger-text text-xs sm:text-sm font-semibold flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Step Content Card */}
      <div className="bg-surface border border-border rounded-2xl p-4 sm:p-6 space-y-5">
        {/* STEP 1: PERSONAL */}
        {currentStep === 1 && (
          <div className="space-y-4">
            <h2 className="font-bold text-lg text-text">Personal Information</h2>

            {/* Prefilled non-re-entry summary for signup details already stored on the account */}
            {(accountHasFullName || accountHasFatherName || accountHasDob || accountHasPhone) && (
              <div className="p-4 rounded-2xl bg-surface-elevated border border-border space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-success-text">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Saved from your account</span>
                  </span>
                  {allSignupPersonalSaved && (
                    <span className="text-[11px] text-text-muted font-medium">No re-entry needed</span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {accountHasFullName && (
                    <div>
                      <span className="text-text-muted block">Full Name</span>
                      <strong className="text-text">{fullName}</strong>
                    </div>
                  )}
                  {accountHasFatherName && (
                    <div>
                      <span className="text-text-muted block">Father's / Guardian's Name</span>
                      <strong className="text-text">{fatherName}</strong>
                    </div>
                  )}
                  {accountHasDob && (
                    <div>
                      <span className="text-text-muted block">Date of Birth</span>
                      <strong className="text-text">
                        {dob} ({calculateAge(dob)} yrs)
                      </strong>
                    </div>
                  )}
                  {accountHasPhone && (
                    <div>
                      <span className="text-text-muted block">Mobile Number</span>
                      <strong className="text-text font-mono">{phone}</strong>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {!accountHasFullName && (
                <div className="space-y-1.5">
                  <label htmlFor="prof-name" className="block text-xs font-bold text-text">
                    Full Name (as per Marksheet) <span className="text-danger-text">*</span>
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-surface-elevated border border-border focus:border-primary focus:outline-none text-sm text-text"
                    placeholder="e.g., Ananya Chatterjee"
                  />
                </div>
              )}

              {!accountHasFatherName && (
                <div className="space-y-1.5">
                  <label htmlFor="prof-father" className="block text-xs font-bold text-text">
                    Father's / Guardian's Full Name <span className="text-danger-text">*</span>
                  </label>
                  <input
                    id="prof-father"
                    type="text"
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-surface-elevated border border-border focus:border-primary focus:outline-none text-sm text-text"
                    placeholder="e.g., Subrata Chatterjee"
                  />
                </div>
              )}

              {!accountHasDob && (
                <div className="space-y-1.5">
                  <label htmlFor="prof-dob" className="block text-xs font-bold text-text">
                    Date of Birth <span className="text-danger-text">*</span>
                  </label>
                  <input
                    id="prof-dob"
                    type="date"
                    value={dob}
                    max={getMaxDobIso(MIN_STUDENT_AGE)}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-surface-elevated border border-border focus:border-primary focus:outline-none text-sm text-text"
                  />
                  {dob && (
                    <span className="text-xs text-primary-text font-semibold block">
                      Age: {calculateAge(dob)} years
                    </span>
                  )}
                </div>
              )}

              {!accountHasPhone && (
                <div className="space-y-1.5">
                  <label htmlFor="prof-mobile" className="block text-xs font-bold text-text">
                    Mobile Number (10 digits) <span className="text-danger-text">*</span>
                  </label>
                  <input
                    id="prof-mobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={13}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-surface-elevated border border-border focus:border-primary focus:outline-none text-sm text-text font-mono"
                    placeholder="9876543210"
                  />
                </div>
              )}

              <div className="space-y-1.5 sm:col-span-2">
                <span className="block text-xs font-bold text-text">
                  Gender <span className="text-danger-text">*</span>
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { value: 'female', label: 'Female' },
                    { value: 'male', label: 'Male' },
                    { value: 'other', label: 'Other' },
                    { value: 'prefer_not_to_say', label: 'Prefer not to say' }
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setGender(opt.value)}
                      className={`min-h-[44px] px-3 rounded-[10px] border text-xs font-bold transition-colors cursor-pointer ${
                        gender === opt.value
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-surface-elevated text-text-muted border-border hover:border-border-strong'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: DOMICILE */}
        {currentStep === 2 && (
          <div className="space-y-4">
            <h2 className="font-bold text-lg text-text">Domicile & Permanent Residence</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SearchableSelect
                id="domicile-state"
                label="Domicile State / UT"
                value={domicileState}
                options={INDIAN_STATE_OPTIONS}
                placeholder="Select your domicile state"
                searchPlaceholder="Search Indian states..."
                required
                onChange={(val) => {
                  setDomicileState(val);
                  setDistrict('');
                  setDistrictOther('');
                }}
              />

              <SearchableSelect
                id="domicile-district"
                label="District"
                value={districtOptions.some((d) => d.value === district) ? district : district ? 'Other' : ''}
                options={districtOptions}
                placeholder={domicileState ? 'Select your district' : 'Select a state first'}
                searchPlaceholder="Search districts..."
                required
                disabled={!domicileState}
                onChange={(val) => {
                  setDistrict(val);
                  if (val !== 'Other') setDistrictOther('');
                }}
                otherValue={districtOther}
                onOtherChange={setDistrictOther}
                otherInputLabel="Specify District Name"
                otherInputPlaceholder="Enter your district name"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-text">Residential Area Type</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { value: 'urban', label: 'Urban' },
                  { value: 'semi_urban', label: 'Semi-Urban' },
                  { value: 'rural', label: 'Rural' },
                  { value: 'prefer_not_to_say', label: 'Prefer not to say' }
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setArea(opt.value as any)}
                    className={`min-h-[44px] px-3 rounded-[10px] border text-xs font-bold cursor-pointer ${
                      area === opt.value
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-surface-elevated text-text-muted border-border hover:border-border-strong'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: CATEGORY, MINORITY & INCOME */}
        {currentStep === 3 && (
          <div className="space-y-5">
            <h2 className="font-bold text-lg text-text">Category, Minority & Family Income</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SearchableSelect
                id="social-category"
                label="Social Category"
                value={category}
                options={requiredCategoryOptions}
                placeholder="Select social category"
                required
                onChange={(val) => setCategory(val as any)}
              />

              <SearchableSelect
                id="minority-community"
                label="Notified Minority Community"
                value={minorityCommunity}
                options={MINORITY_COMMUNITY_OPTIONS}
                placeholder="Select minority status"
                required
                onChange={(val) => setMinorityCommunity(val as any)}
              />
            </div>

            <div className="p-4 rounded-2xl bg-surface-elevated border border-border space-y-3">
              <label htmlFor="annual-income" className="text-xs sm:text-sm font-bold text-text flex items-center gap-1.5">
                <IndianRupee className="w-4 h-4 text-primary-text" />
                <span>Total Annual Family Income (₹ INR) <span className="text-danger-text">*</span></span>
              </label>

              <input
                id="annual-income"
                type="number"
                required
                min={0}
                max={100000000}
                step={1000}
                value={annualIncomeStr}
                onChange={(e) => {
                  setIncomePreferNotToSay(false);
                  setAnnualIncomeStr(e.target.value);
                  const n = Number(e.target.value);
                  if (!Number.isNaN(n)) {
                    if (n <= 100000) setIncomeRange('under_1L');
                    else if (n <= 250000) setIncomeRange('1L_to_2.5L');
                    else if (n <= 600000) setIncomeRange('2.5L_to_6L');
                    else if (n <= 800000) setIncomeRange('6L_to_8L');
                    else setIncomeRange('above_8L');
                  }
                }}
                placeholder="e.g., 180000"
                className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-surface border border-border focus:border-primary focus:outline-none text-sm text-text font-mono"
              />
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Below ₹1L', val: '90000', range: 'under_1L' },
                  { label: '₹1L – ₹2.5L', val: '200000', range: '1L_to_2.5L' },
                  { label: '₹2.5L – ₹6L', val: '400000', range: '2.5L_to_6L' },
                  { label: '₹6L – ₹8L', val: '750000', range: '6L_to_8L' },
                  { label: 'Above ₹8L', val: '950000', range: 'above_8L' }
                ].map((preset) => (
                  <button
                    key={preset.range}
                    type="button"
                    onClick={() => {
                      setIncomePreferNotToSay(false);
                      setAnnualIncomeStr(preset.val);
                      setIncomeRange(preset.range);
                    }}
                    className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                      incomeRange === preset.range
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-surface text-text-muted border-border hover:border-border-strong'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: ACADEMICS & ENTRANCE EXAMS */}
        {currentStep === 4 && (
          <div className="space-y-5">
            <h2 className="font-bold text-lg text-text">Academic & Entrance Exam Details</h2>

            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-text">
                Current Education Level <span className="text-danger-text">*</span>
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {[
                  { id: 'school', label: 'School (9–12)' },
                  { id: 'diploma', label: 'Diploma / ITI' },
                  { id: 'UG', label: 'Undergraduate' },
                  { id: 'PG', label: 'Postgraduate' },
                  { id: 'research', label: 'PhD / Research' }
                ].map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => {
                      setAcademicLevel(lvl.id as EducationLevel);
                      setCourse('');
                      setCourseOther('');
                      setYearOfStudy('');
                    }}
                    className={`min-h-[44px] px-3 rounded-[10px] border text-xs font-bold cursor-pointer ${
                      academicLevel === lvl.id
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-surface-elevated text-text-muted border-border hover:border-border-strong'
                    }`}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
            </div>

            {academicLevel === 'school' && (
              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-text">
                  Current School Class <span className="text-danger-text">*</span>
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {[9, 10, 11, 12].map((cls) => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setSchoolClass(cls)}
                      className={`min-h-[44px] rounded-[10px] border text-xs font-bold cursor-pointer ${
                        schoolClass === cls
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-surface-elevated text-text-muted border-border'
                      }`}
                    >
                      Class {cls}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SearchableSelect
                id="edu-course"
                label="Course / Stream"
                value={courseOptions.some((c) => c.value === course) ? course : course ? 'Other' : ''}
                options={courseOptions}
                placeholder="Select course or stream"
                searchPlaceholder="Search B.Tech, MBBS, B.Sc, B.Com..."
                required
                onChange={(val) => {
                  setCourse(val);
                  if (val !== 'Other') setCourseOther('');
                }}
                otherValue={courseOther}
                onOtherChange={setCourseOther}
                otherInputLabel="Specify Course / Stream"
                otherInputPlaceholder="Enter exact course name"
              />

              <SearchableSelect
                id="edu-year"
                label="Current Year of Study"
                value={yearOfStudy}
                options={yearOptions}
                placeholder="Select current year"
                onChange={(val) => setYearOfStudy(val)}
              />

              <SearchableSelect
                id="edu-board"
                label="Last Qualified Board / University"
                value={EDUCATION_BOARD_OPTIONS.some((b) => b.value === board) ? board : board ? 'Other' : ''}
                options={EDUCATION_BOARD_OPTIONS}
                placeholder="Select CBSE, ICSE, WBBSE, WBCHSE..."
                searchPlaceholder="Search boards (CBSE, WBBSE, WBCHSE...)"
                required
                onChange={(val) => {
                  setBoard(val);
                  if (val !== 'Other') setBoardOther('');
                }}
                otherValue={boardOther}
                onOtherChange={setBoardOther}
                otherInputLabel="Specify Board / University"
                otherInputPlaceholder="Enter board or university name"
              />

              <SearchableSelect
                id="edu-passing-year"
                label="Year of Last Qualifying Exam"
                value={yearOfPassing}
                options={PASSING_YEAR_OPTIONS}
                placeholder="Select passing year"
                onChange={(val) => setYearOfPassing(val)}
              />

              <SearchableSelect
                id="edu-inst-type"
                label="Institution Type"
                value={instituteType}
                options={INSTITUTE_TYPE_OPTIONS}
                placeholder="Select institution type"
                onChange={(val) => setInstituteType(val as InstituteType)}
              />

              <div className="space-y-1.5">
                <label htmlFor="edu-institute" className="block text-xs font-bold text-text">
                  School / College / University Name
                </label>
                <input
                  id="edu-institute"
                  type="text"
                  value={institute}
                  onChange={(e) => setInstitute(e.target.value)}
                  placeholder="e.g., Jadavpur University"
                  className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-surface-elevated border border-border focus:border-primary focus:outline-none text-sm text-text"
                />
              </div>
            </div>

            {/* Marks & Percentages (strict numeric inputs) */}
            <div className="p-4 rounded-2xl bg-surface-elevated border border-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="marks-scale" className="block text-xs font-bold text-text">
                  Marks Scale
                </label>
                <select
                  id="marks-scale"
                  value={lastExamScale}
                  onChange={(e) => setLastExamScale(e.target.value as MarksScale)}
                  className="w-full min-h-[44px] px-3 rounded-[10px] bg-surface border border-border text-sm text-text"
                >
                  <option value="percentage">Percentage (0–100%)</option>
                  <option value="cgpa_10">CGPA (Out of 10)</option>
                  <option value="cgpa_4">CGPA (Out of 4)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="marks-score" className="block text-xs font-bold text-text">
                  Last Qualifying Score
                </label>
                <input
                  id="marks-score"
                  type="number"
                  min={0}
                  max={lastExamScale === 'cgpa_4' ? 4 : lastExamScale === 'cgpa_10' ? 10 : 100}
                  step="0.01"
                  value={percentageOrCGPA}
                  onChange={(e) => setPercentageOrCGPA(e.target.value)}
                  placeholder={lastExamScale === 'percentage' ? 'e.g., 78.5' : 'e.g., 8.4'}
                  className="w-full min-h-[44px] px-3 rounded-[10px] bg-surface border border-border text-sm text-text font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="marks-10" className="block text-xs font-bold text-text">
                  Class 10 Percentage (%)
                </label>
                <input
                  id="marks-10"
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={percentageClass10}
                  onChange={(e) => setPercentageClass10(e.target.value)}
                  placeholder="0–100"
                  className="w-full min-h-[44px] px-3 rounded-[10px] bg-surface border border-border text-sm text-text font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="marks-12" className="block text-xs font-bold text-text">
                  Class 12 Percentage (%)
                </label>
                <input
                  id="marks-12"
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={percentageClass12}
                  onChange={(e) => setPercentageClass12(e.target.value)}
                  placeholder="0–100"
                  className="w-full min-h-[44px] px-3 rounded-[10px] bg-surface border border-border text-sm text-text font-mono"
                />
              </div>
            </div>

            {/* Entrance Exam */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SearchableSelect
                id="entrance-exam"
                label="National / State Entrance Exam"
                value={entranceExamName}
                options={ENTRANCE_EXAM_OPTIONS}
                placeholder="Select entrance exam (if any)"
                onChange={(val) => {
                  setEntranceExamName(val as EntranceExamName);
                  if (val !== 'others') setEntranceExamOther('');
                }}
                otherValue={entranceExamOther}
                onOtherChange={setEntranceExamOther}
                otherInputLabel="Specify Entrance Exam Name"
                otherInputPlaceholder="e.g., WBJEE / NID / NATA"
              />

              {entranceExamName && entranceExamName !== 'none' && (
                <div className="space-y-1.5">
                  <label htmlFor="entrance-rank" className="block text-xs font-bold text-text">
                    All-India / State Rank (Numeric)
                  </label>
                  <input
                    id="entrance-rank"
                    type="number"
                    min={1}
                    max={5000000}
                    step={1}
                    value={entranceExamRank}
                    onChange={(e) => setEntranceExamRank(e.target.value)}
                    placeholder="e.g., 14500"
                    className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-surface-elevated border border-border focus:border-primary focus:outline-none text-sm text-text font-mono"
                  />
                </div>
              )}
            </div>

            <TriStateField
              label="Are you currently receiving any other Government scholarship?"
              whyWeAsk="Many Central and State schemes restrict receiving two full scholarships in the same academic year."
              value={receivingOtherScholarship}
              onChange={setReceivingOtherScholarship}
            />
          </div>
        )}

        {/* STEP 5: SPECIAL CRITERIA */}
        {currentStep === 5 && (
          <div className="space-y-4">
            <h2 className="font-bold text-lg text-text">Special Eligibility Categories</h2>

            <TriStateField
              label="Person with Benchmark Disability (PwD / Divyangjan)"
              whyWeAsk="Unlocks Saksham, NHFDC Divyangjan, and Pre/Post-Matric Disability scholarships (40%+ UDID)."
              value={hasDisability}
              onChange={setHasDisability}
            >
              {hasDisability === 'yes' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <select
                    value={disabilityType}
                    onChange={(e) => setDisabilityType(e.target.value as DisabilityType)}
                    className="min-h-[44px] px-3 rounded-[10px] bg-surface border border-border text-sm text-text"
                  >
                    <option value="">Select disability type</option>
                    <option value="locomotor">Locomotor</option>
                    <option value="visual">Visual</option>
                    <option value="hearing">Hearing</option>
                    <option value="speech">Speech / Language</option>
                    <option value="intellectual">Intellectual</option>
                    <option value="multiple">Multiple</option>
                    <option value="other">Other</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={disabilityPercentage}
                    onChange={(e) => setDisabilityPercentage(e.target.value)}
                    placeholder="Disability % (e.g., 40)"
                    className="min-h-[44px] px-3 rounded-[10px] bg-surface border border-border text-sm text-text font-mono"
                  />
                </div>
              )}
            </TriStateField>

            <TriStateField
              label="Single Girl Child in Family"
              whyWeAsk="Required for UGC Indira Gandhi PG Single Girl Child and CBSE Single Girl Child schemes."
              value={isSingleGirlChild}
              onChange={setIsSingleGirlChild}
            />
            <TriStateField
              label="Orphan / Single-Parent / Destitute Ward"
              whyWeAsk="Unlocks PM CARES for Children and state social welfare protection stipends."
              value={isOrphan}
              onChange={setIsOrphan}
            />
            <TriStateField
              label="Ward of Armed Forces / CAPF / Ex-Servicemen"
              whyWeAsk="Matches Prime Minister's Scholarship Scheme (PMSS) for CAPF, Assam Rifles, and RPF wards."
              value={isDefenceWard}
              onChange={setIsDefenceWard}
            />
            <TriStateField
              label="Ward / Grandchild of Freedom Fighter"
              whyWeAsk="Matches dedicated State & Central Freedom Fighter Ward education grants."
              value={isFreedomFighterWard}
              onChange={setIsFreedomFighterWard}
            />
            <TriStateField
              label="First-Generation College Learner in Family"
              whyWeAsk="Several foundation scholarships give priority to first-generation degree students."
              value={isFirstGenLearner}
              onChange={setIsFirstGenLearner}
            />
            <TriStateField
              label="Ward of Beedi / Cine / Mine / Construction Worker"
              whyWeAsk="Matches Ministry of Labour & Employment scholarships for covered worker families."
              value={isCoveredOccupationWard}
              onChange={setIsCoveredOccupationWard}
            >
              {isCoveredOccupationWard === 'yes' && (
                <select
                  value={parentOccupation}
                  onChange={(e) => setParentOccupation(e.target.value as CoveredOccupation)}
                  className="w-full min-h-[44px] px-3 rounded-[10px] bg-surface border border-border text-sm text-text mt-2"
                >
                  <option value="">Select occupation category</option>
                  <option value="beedi_worker">Beedi Worker</option>
                  <option value="cine_worker">Cine Worker</option>
                  <option value="mine_worker">Iron / Manganese / Chrome Ore Mine Worker</option>
                  <option value="construction_worker">Registered Construction Worker</option>
                  <option value="other_manual">Other Covered Manual / Sanitation Worker</option>
                </select>
              )}
            </TriStateField>
            <TriStateField
              label="BPL / Antyodaya Ration Card Holder"
              whyWeAsk="Used as income verification by several state welfare and foundation grants."
              value={isBplOrRation}
              onChange={setIsBplOrRation}
            />
            <TriStateField
              label="Residing in Hostel / Paying Guest (Away from Home)"
              whyWeAsk="Hostellers receive higher maintenance allowances under Post-Matric & Oasis schemes."
              value={isHosteller}
              onChange={setIsHosteller}
            />
            <TriStateField
              label="National / State Level Sportsperson"
              whyWeAsk="Matches SAI and ONGC / IOCL Sports Scholarship fellowships."
              value={isSportsperson}
              onChange={setIsSportsperson}
            />
            <TriStateField
              label="Registered Kanyashree (K1 / K2 / K3) Beneficiary"
              whyWeAsk="Matches West Bengal Kanyashree K3 PG and Pragati STEM track checks."
              value={isKanyashreeBeneficiary}
              onChange={setIsKanyashreeBeneficiary}
            />
          </div>
        )}

        {/* STEP 6: ACCOUNT ID VERIFICATION */}
        {currentStep === 6 && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-lg text-text flex items-center gap-2">
                  <span>Account ID Verification</span>
                  <span className="text-danger-text text-sm">*</span>
                </h2>
                <p className="text-xs sm:text-sm text-text-muted mt-1 leading-relaxed">
                  Upload 1 valid photo ID (Government ID, College ID, or School ID) as part of registration. Admin staff will verify your ID to add the <strong className="text-text">Verified badge</strong> to your account and Application Kit PDFs.
                </p>
              </div>

              <div className="shrink-0">
                {idVerificationStatus === 'Verified' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-soft text-success-text border border-success-border text-xs font-bold">
                    <BadgeCheck className="w-4 h-4 shrink-0" />
                    <span>Verified Account</span>
                  </span>
                ) : idVerificationStatus === 'Pending' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-warning-soft text-warning-text border border-warning-border text-xs font-bold">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>Pending Admin Verification</span>
                  </span>
                ) : idVerificationStatus === 'Rejected' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-danger-soft text-danger-text border border-danger-border text-xs font-bold">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Re-upload Needed</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-elevated text-text-muted border border-border text-xs font-semibold">
                    <span>Not Submitted</span>
                  </span>
                )}
              </div>
            </div>

            {idVerificationStatus === 'Rejected' && (
              <div className="p-4 rounded-2xl bg-danger-soft border border-danger-border text-danger-text text-xs space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>ID Verification Returned by Staff</span>
                </div>
                <p>
                  {user?.idVerification?.rejectionReason ||
                    'Your uploaded ID could not be verified. Please upload a clearer photo or scan.'}
                </p>
              </div>
            )}

            {idVerificationStatus === 'Verified' && (
              <div className="p-4 rounded-2xl bg-success-soft border border-success-border text-success-text text-xs flex items-start gap-2.5">
                <BadgeCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Account Verified ✓</div>
                  <p className="mt-0.5">
                    Your Verified badge is active on your profile, dashboard, and downloaded Application Kit PDFs.
                    {user?.idVerification?.reviewedAt ? ` Verified on ${new Date(user.idVerification.reviewedAt).toLocaleDateString('en-IN')}.` : ''}
                  </p>
                </div>
              </div>
            )}

            {/* ID Type Selection */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-text">
                1. Select ID Document Type <span className="text-danger-text">*</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {ID_TYPE_OPTIONS.map((opt) => {
                  const active = selectedIdType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSelectedIdType(opt.value)}
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-primary/10 border-primary text-text'
                          : 'bg-surface-elevated border-border text-text-muted hover:border-border-strong hover:text-text'
                      }`}
                    >
                      <div className="text-xs font-bold text-text">{opt.label}</div>
                      <div className="text-[11px] text-text-muted mt-0.5">{opt.hint}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* File Upload Box / Uploaded Preview */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-text">
                2. Upload ID Proof (PDF, JPG, JPEG, or PNG ≤ 2 MB → compressed to JPEG ≤ 250 KB) <span className="text-danger-text">*</span>
              </div>

              {idProofDoc ? (
                <div className="p-4 rounded-2xl bg-surface-elevated border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setShowIdPreviewModal(true)}
                      className="w-16 h-16 rounded-xl border border-border bg-white overflow-hidden shrink-0 cursor-pointer"
                      title="Preview uploaded ID"
                    >
                      <img
                        src={idProofDoc.jpegDataUrl}
                        alt={idProofDoc.docName || 'Uploaded ID Proof'}
                        className="w-full h-full object-contain"
                      />
                    </button>
                    <div className="min-w-0 space-y-1 text-xs">
                      <div className="font-bold text-text truncate">
                        {idProofDoc.docName || 'Account ID Proof'}
                      </div>
                      <div className="text-text-muted truncate">{idProofDoc.fileName}</div>
                      <div className="font-mono text-[11px] text-text-muted">
                        {Math.max(1, Math.round(idProofDoc.sizeBytes / 1024))} KB JPEG · {idProofDoc.width}×{idProofDoc.height}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowIdPreviewModal(true)}
                      className="min-h-[40px] px-3 rounded-[10px] border border-border bg-surface hover:border-border-strong text-xs font-semibold text-text inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-primary-text" />
                      <span>Preview</span>
                    </button>
                    <label className="min-h-[40px] px-3.5 rounded-[10px] bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                      <RefreshCw className={`w-3.5 h-3.5 ${idUploading ? 'animate-spin' : ''}`} />
                      <span>{idUploading ? 'Uploading...' : 'Replace ID'}</span>
                      <input
                        type="file"
                        accept={ID_PROOF_INPUT_ACCEPT}
                        disabled={idUploading}
                        onChange={handleIdUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <label className="p-6 rounded-2xl border-2 border-dashed border-border-strong hover:border-primary bg-surface-elevated hover:bg-surface-subtle transition-colors flex flex-col items-center justify-center text-center gap-2 cursor-pointer">
                  <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary-text flex items-center justify-center">
                    <Upload className={`w-5 h-5 ${idUploading ? 'animate-bounce' : ''}`} />
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-text">
                    {idUploading ? 'Compressing without cropping to JPEG...' : 'Click to upload your ID document'}
                  </div>
                  <div className="text-[11px] text-text-muted max-w-md">
                    PDF, JPG, JPEG, or PNG up to 2 MB. Converted automatically without cropping into a ≤ 250 KB JPEG for fast admin verification.
                  </div>
                  <input
                    type="file"
                    accept={ID_PROOF_INPUT_ACCEPT}
                    disabled={idUploading}
                    onChange={handleIdUpload}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
          </div>
        )}

        {/* STEP 7: REVIEW & SAVE */}
        {currentStep === 7 && (
          <div className="space-y-5">
            <h2 className="font-bold text-lg text-text">Review Your Complete Profile</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
              <div className="p-3.5 rounded-xl bg-surface-elevated border border-border space-y-1">
                <div className="font-bold text-primary-text text-xs uppercase">Personal</div>
                <div className="text-text font-semibold">{fullName || '—'}</div>
                <div className="text-text-muted">Father: {fatherName || '—'}</div>
                <div className="text-text-muted">DOB: {dob || '—'} · Gender: {gender || '—'}</div>
                <div className="text-text-muted">Phone: {phone || '—'}</div>
              </div>

              <div className="p-3.5 rounded-xl bg-surface-elevated border border-border space-y-1">
                <div className="font-bold text-primary-text text-xs uppercase">Domicile & Category</div>
                <div className="text-text font-semibold">{domicileState || '—'} ({resolvedDistrict || '—'})</div>
                <div className="text-text-muted">Category: {category || '—'} · Minority: {minorityCommunity || '—'}</div>
                <div className="text-text-muted">
                  Income: {incomePreferNotToSay ? 'Prefer not to say' : annualIncomeStr ? `₹${Number(annualIncomeStr).toLocaleString('en-IN')}` : '—'}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-surface-elevated border border-border space-y-1">
                <div className="font-bold text-primary-text text-xs uppercase">Academics & Exam</div>
                <div className="text-text font-semibold">{academicLevel || '—'} — {course === 'Other' ? courseOther : course || '—'}</div>
                <div className="text-text-muted">Board: {board === 'Other' ? boardOther : board || '—'} ({yearOfPassing})</div>
                <div className="text-text-muted">Marks: {percentageOrCGPA || '—'} ({lastExamScale}) · Inst: {instituteType || '—'}</div>
                <div className="text-text-muted">
                  Exam: {entranceExamName === 'others' ? entranceExamOther : entranceExamName || 'None'}
                  {entranceExamRank ? ` (Rank ${entranceExamRank})` : ''}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-surface-elevated border border-border space-y-1">
                <div className="font-bold text-primary-text text-xs uppercase">ID Verification &amp; Live Matches</div>
                <div className="text-text font-semibold flex items-center gap-1.5 flex-wrap">
                  {isIdVerified ? (
                    <span className="inline-flex items-center gap-1 text-success-text">
                      <BadgeCheck className="w-4 h-4 shrink-0" />
                      <span>ID Verified ({user?.idVerification?.fileName || idProofDoc?.fileName || 'Confirmed'})</span>
                    </span>
                  ) : hasIdUploadedOrVerified ? (
                    <span className="text-primary-text">
                      ID Submitted — Pending Admin Verification ({user?.idVerification?.fileName || idProofDoc?.fileName || 'Uploaded'})
                    </span>
                  ) : (
                    <span className="text-danger-text">ID Proof not uploaded yet (Step 6)</span>
                  )}
                </div>
                <div className="text-text-muted">
                  {uploadedDocsCount} {uploadedDocsCount === 1 ? 'document' : 'documents'} in profile vault
                </div>
                <div className="text-success-text font-bold">
                  Eligible schemes: {evaluationCounts.eligible} · Check details: {evaluationCounts.almost_eligible}
                </div>
              </div>
            </div>

            {mode === 'onboarding' && (
              <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-surface-elevated border border-border text-xs sm:text-sm text-text cursor-pointer">
                <input
                  type="checkbox"
                  checked={declarationChecked}
                  onChange={(e) => setDeclarationChecked(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-primary"
                />
                <span>
                  I confirm that the above details are accurate to the best of my knowledge for scholarship eligibility matching.
                </span>
              </label>
            )}
          </div>
        )}

        {/* Footer Controls */}
        <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            disabled={currentStep === 1 || saving}
            className={`min-h-[44px] px-4 py-2 rounded-[10px] border border-border bg-surface-elevated text-sm font-bold inline-flex items-center gap-2 transition-colors ${
              currentStep === 1 ? 'opacity-40 cursor-not-allowed text-text-muted' : 'text-text hover:border-border-strong cursor-pointer'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            {currentStep === 5 && (
              <button
                type="button"
                onClick={handleSkipOptionalStep}
                disabled={saving}
                className="min-h-[44px] px-4 py-2 rounded-[10px] border border-border bg-surface-elevated hover:border-border-strong text-text-muted hover:text-text text-sm font-semibold cursor-pointer"
              >
                Skip (Optional)
              </button>
            )}

            {mode === 'profile' && (
              <button
                type="button"
                onClick={handleComplete}
                disabled={saving}
                className="min-h-[44px] px-4 py-2 rounded-[10px] border border-border bg-surface-elevated hover:border-border-strong text-text text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4 text-primary-text" />
                <span>{saving ? 'Saving...' : 'Save All'}</span>
              </button>
            )}

            {currentStep < 7 ? (
              <button
                type="button"
                onClick={handleSaveAndNext}
                disabled={saving}
                className="min-h-[44px] px-5 py-2 rounded-[10px] bg-action hover:bg-action-hover text-action-fg text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <span>{saving ? 'Saving...' : 'Save & Continue'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleComplete}
                disabled={saving}
                className="min-h-[44px] px-5 py-2 rounded-[10px] bg-action hover:bg-action-hover text-action-fg text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {saving
                    ? 'Saving...'
                    : mode === 'onboarding'
                    ? 'Complete Profile & Go to Dashboard'
                    : 'Save Complete Profile'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {evaluationCounts.almost_eligible > 0 && currentStep === 7 && (
        <div className="p-4 rounded-2xl bg-warning-soft border border-warning-border text-warning-text text-xs flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Tip: Fill in optional numeric fields (Class 10%, Class 12%, Annual Income, and Entrance Rank) to resolve "CHECK DETAILS" schemes cleanly.
          </span>
        </div>
      )}

      {showIdPreviewModal && idProofDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay">
          <div className="bg-surface-elevated rounded-2xl p-5 max-w-lg w-full border border-border space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border gap-2">
              <div className="font-bold text-sm text-text truncate">
                {idProofDoc.docName || 'Uploaded ID Proof'}
              </div>
              <button
                type="button"
                onClick={() => setShowIdPreviewModal(false)}
                aria-label="Close ID preview"
                className="p-1.5 rounded-lg text-text-muted hover:text-text cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl overflow-hidden bg-surface-subtle max-h-[60vh] flex items-center justify-center p-2">
              <img
                src={idProofDoc.jpegDataUrl}
                alt={idProofDoc.docName || 'ID Proof'}
                className="max-h-[55vh] w-auto object-contain rounded-lg bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
