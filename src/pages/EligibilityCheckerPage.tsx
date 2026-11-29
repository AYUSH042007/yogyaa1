import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  AlertCircle,
  XCircle,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  RotateCcw,
  Save
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { evaluateAllScholarships } from '../services/matcher';
import { ScholarshipCard } from '../components/ScholarshipCard';
import { SearchableSelect } from '../components/SearchableSelect';
import { UIButton, UIInput, UIProgressBar, UISelect } from '../components/UIKit';
import { formatNumber } from '../services/i18n';
import {
  CATEGORY_OPTIONS,
  COURSES_BY_LEVEL,
  ENTRANCE_EXAM_OPTIONS,
  INDIAN_STATE_OPTIONS
} from '../data/indianEducationOptions';
import type { CategoryType, EducationLevel, EntranceExamName, StudentProfile } from '../types';

export const EligibilityCheckerPage: React.FC = () => {
  const { scholarships, profile, updateProfile, isAuthenticated } = useApp();
  const { lang, t } = useI18n();
  const { showToast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [showResults, setShowResults] = useState(false);
  const [resultTab, setResultTab] = useState<'eligible' | 'almost_eligible' | 'not_eligible'>('eligible');

  const [level, setLevel] = useState<EducationLevel>(profile?.education.level || 'UG');
  const [course, setCourse] = useState(profile?.education.course || '');
  const [courseOther, setCourseOther] = useState(profile?.education.courseOther || '');
  const [marks, setMarks] = useState<string>(
    profile?.education.lastExamPercentage != null ? String(profile.education.lastExamPercentage) : ''
  );
  const [entranceExamName, setEntranceExamName] = useState<EntranceExamName>(
    profile?.education.entranceExamName || 'none'
  );
  const [entranceExamOther, setEntranceExamOther] = useState(
    profile?.education.entranceExamOther || ''
  );
  const [entranceExamRank, setEntranceExamRank] = useState<string>(
    profile?.education.entranceExamRank != null ? String(profile.education.entranceExamRank) : ''
  );

  const [state, setState] = useState(profile?.domicile.state || '');
  const [gender, setGender] = useState<'female' | 'male' | 'other' | ''>(
    profile?.personal.gender === 'female' ||
      profile?.personal.gender === 'male' ||
      profile?.personal.gender === 'other'
      ? profile.personal.gender
      : ''
  );
  const [category, setCategory] = useState<CategoryType | ''>(
    profile?.category && profile.category !== 'prefer_not_to_say'
      ? (profile.category as CategoryType)
      : ''
  );
  const [annualIncome, setAnnualIncome] = useState<string>(
    profile?.family.annualIncome != null ? String(profile.family.annualIncome) : ''
  );
  const [hasDisability, setHasDisability] = useState<boolean>(
    profile?.special.hasDisability === 'yes'
  );
  const [isMinority, setIsMinority] = useState<boolean>(
    Boolean(
      profile?.minorityCommunity &&
        profile.minorityCommunity !== 'none' &&
        profile.minorityCommunity !== 'prefer_not_to_say'
    )
  );

  const courseOptions = useMemo(
    () => COURSES_BY_LEVEL[level] || COURSES_BY_LEVEL.default,
    [level]
  );

  const parsedMarks = useMemo(() => {
    if (marks.trim() === '') return null;
    const n = Number(marks);
    return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : null;
  }, [marks]);

  const parsedIncome = useMemo(() => {
    if (annualIncome.trim() === '') return null;
    const n = Number(annualIncome);
    return Number.isFinite(n) ? Math.max(0, Math.round(n)) : null;
  }, [annualIncome]);

  const parsedRank = useMemo(() => {
    if (entranceExamName === 'none' || !entranceExamName || entranceExamRank.trim() === '') {
      return null;
    }
    const n = Number(entranceExamRank);
    return Number.isFinite(n) && n >= 1 ? Math.round(n) : null;
  }, [entranceExamName, entranceExamRank]);

  const syntheticProfile: StudentProfile = useMemo(
    () => ({
      personal: {
        name: profile?.personal.name || 'Student',
        fatherName: profile?.personal.fatherName || '',
        dob: profile?.personal.dob || '',
        gender,
        mobile: profile?.personal.mobile || '',
        email: profile?.personal.email || ''
      },
      education: {
        level,
        schoolClass: level === 'school' ? (profile?.education.schoolClass ?? null) : null,
        course: course === 'Other' ? courseOther.trim() || 'Other' : course,
        courseOther: course === 'Other' ? courseOther.trim() : '',
        board: profile?.education.board || '',
        boardOther: profile?.education.boardOther || '',
        yearOfPassing: profile?.education.yearOfPassing || '',
        college: profile?.education.college || '',
        instituteType: profile?.education.instituteType || '',
        yearOfStudy: profile?.education.yearOfStudy || '',
        percentageClass10: profile?.education.percentageClass10 ?? parsedMarks,
        percentageClass12: profile?.education.percentageClass12 ?? parsedMarks,
        currentMarksOrCGPA: parsedMarks,
        lastExamScale: 'percentage',
        lastExamPercentage: parsedMarks,
        entranceExamName,
        entranceExamOther: entranceExamName === 'others' ? entranceExamOther.trim() : '',
        entranceExamRank: parsedRank,
        receivingOtherScholarship: profile?.education.receivingOtherScholarship || ''
      },
      domicile: {
        state,
        district: profile?.domicile.district || '',
        area: profile?.domicile.area || '',
        isWestBengalResident: state === 'West Bengal'
      },
      family: {
        annualIncome: parsedIncome,
        incomeRange: profile?.family.incomeRange || '',
        incomePreferNotToSay: false
      },
      category: category || '',
      minorityCommunity: isMinority ? 'Muslim' : profile?.minorityCommunity || 'none',
      special: {
        hasDisability: hasDisability ? 'yes' : profile?.special.hasDisability || '',
        disabilityType: profile?.special.disabilityType || '',
        disabilityPercentage: hasDisability ? (profile?.special.disabilityPercentage ?? 40) : null,
        isOrphan: profile?.special.isOrphan || '',
        isDefenceWard: profile?.special.isDefenceWard || '',
        isFreedomFighterWard: profile?.special.isFreedomFighterWard || '',
        isFirstGenLearner: profile?.special.isFirstGenLearner || '',
        isCoveredOccupationWard: profile?.special.isCoveredOccupationWard || '',
        parentOccupation: profile?.special.parentOccupation || '',
        isBplOrRation: profile?.special.isBplOrRation || '',
        isHosteller: profile?.special.isHosteller || '',
        isSingleGirlChild: profile?.special.isSingleGirlChild || '',
        isSportsperson: profile?.special.isSportsperson || '',
        isKanyashreeBeneficiary: profile?.special.isKanyashreeBeneficiary || ''
      }
    }),
    [
      profile,
      gender,
      level,
      course,
      courseOther,
      parsedMarks,
      entranceExamName,
      entranceExamOther,
      parsedRank,
      state,
      parsedIncome,
      category,
      isMinority,
      hasDisability
    ]
  );

  const { evaluations: evaluationsMap, grouped } = useMemo(() => {
    const { evaluations } = evaluateAllScholarships(scholarships, syntheticProfile, lang);
    const eligible: typeof scholarships = [];
    const almost: typeof scholarships = [];
    const notEligible: typeof scholarships = [];
    scholarships.forEach((s) => {
      const ev = evaluations[s.id];
      if (ev.group === 'eligible') eligible.push(s);
      else if (ev.group === 'almost_eligible') almost.push(s);
      else notEligible.push(s);
    });
    const byClosestMatch = (a: (typeof scholarships)[number], b: (typeof scholarships)[number]) => {
      const diff = evaluations[b.id].matchPercentage - evaluations[a.id].matchPercentage;
      return diff !== 0 ? diff : a.name.localeCompare(b.name);
    };
    eligible.sort(byClosestMatch);
    almost.sort(byClosestMatch);
    notEligible.sort(byClosestMatch);
    return {
      evaluations,
      grouped: { eligible, almost, notEligible }
    };
  }, [scholarships, syntheticProfile, lang]);

  const handleSaveToProfile = async () => {
    if (!isAuthenticated) {
      showToast({
        variant: 'info',
        title: 'Sign in to save your answers',
        message: 'Sign in to sync your eligibility profile.'
      });
      return;
    }
    await updateProfile(syntheticProfile);
    showToast({
      variant: 'success',
      title: 'Saved to your student profile',
      message: 'All scholarship match counts now reflect these answers.'
    });
  };

  const progressPct = showResults ? 100 : step === 1 ? 33 : step === 2 ? 66 : 95;
  const activeList =
    resultTab === 'eligible'
      ? grouped.eligible
      : resultTab === 'almost_eligible'
      ? grouped.almost
      : grouped.notEligible;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-12 space-y-6">
      {/* Header */}
      <div className="space-y-2 max-w-2xl">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-elevated border border-border text-xs font-bold text-primary-text">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('elig.badge')}</span>
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-text">{t('elig.title')}</h1>
        <p className="text-sm sm:text-base text-text-muted">{t('elig.sub')}</p>
      </div>

      {/* Progress Bar Card */}
      <div className="rounded-2xl bg-surface border border-border p-4 sm:p-5 space-y-4">
        <UIProgressBar
          value={progressPct}
          showPercent={false}
          label={
            showResults
              ? t('elig.results_title')
              : `Step ${formatNumber(step)} of ${formatNumber(3)} — ${
                  step === 1 ? t('elig.step1') : step === 2 ? t('elig.step2') : t('elig.step3')
                }`
          }
        />
        <div className="grid grid-cols-3 gap-2 text-xs font-semibold">
          {[
            { n: 1 as const, label: t('elig.step1') },
            { n: 2 as const, label: t('elig.step2') },
            { n: 3 as const, label: t('elig.step3') }
          ].map((s) => (
            <button
              key={s.n}
              type="button"
              onClick={() => {
                setShowResults(false);
                setStep(s.n);
              }}
              className={`min-h-[44px] px-2 sm:px-3 py-2 rounded-[10px] border text-center transition-colors cursor-pointer ${
                !showResults && step === s.n
                  ? 'bg-primary text-primary-foreground border-primary font-bold'
                  : 'bg-surface-elevated text-text-muted border-border hover:text-text'
              }`}
            >
              {formatNumber(s.n)}. {s.label}
            </button>
          ))}
        </div>
      </div>

      {!showResults ? (
        <div className="rounded-2xl bg-surface border border-border p-5 sm:p-8 max-w-2xl space-y-6">
          {step === 1 && (
            <div className="space-y-5">
              <h2 className="text-lg font-bold text-text">{t('elig.step1')}</h2>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-text">Current education level</label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {(
                    [
                      { id: 'school', label: 'School' },
                      { id: 'diploma', label: 'Diploma' },
                      { id: 'UG', label: 'UG' },
                      { id: 'PG', label: 'PG' },
                      { id: 'research', label: 'PhD' }
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setLevel(item.id);
                        setCourse('');
                        setCourseOther('');
                      }}
                      className={`min-h-[44px] px-3 rounded-[10px] border text-sm font-bold transition-colors cursor-pointer ${
                        level === item.id
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-surface-elevated text-text-muted border-border hover:text-text'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <SearchableSelect
                label="Course / Stream"
                value={course}
                onChange={(val) => setCourse(val)}
                options={courseOptions}
                placeholder="Select course or stream..."
                searchPlaceholder="Search course..."
              />

              {course === 'Other' && (
                <UIInput
                  label="Specify your course or stream"
                  value={courseOther}
                  onChange={(e) => setCourseOther(e.target.value)}
                  placeholder="Enter exact course name"
                />
              )}

              <UIInput
                label="Last qualifying exam percentage (%)"
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={marks}
                onChange={(e) => setMarks(e.target.value)}
                placeholder="Leave blank if awaiting results"
                hint="Numeric 0–100. Leaving blank marks merit rules as CHECK DETAILS."
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <SearchableSelect
                  label="Entrance Exam Qualified (if any)"
                  value={entranceExamName}
                  onChange={(val) => setEntranceExamName(val as EntranceExamName)}
                  options={ENTRANCE_EXAM_OPTIONS}
                  placeholder="Select exam..."
                  searchPlaceholder="Search JEE, NEET, WBJEE..."
                />

                {entranceExamName && entranceExamName !== 'none' && (
                  <UIInput
                    label="Entrance Exam Rank"
                    type="number"
                    min={1}
                    max={2500000}
                    value={entranceExamRank}
                    onChange={(e) => setEntranceExamRank(e.target.value)}
                    placeholder="e.g. 12500"
                  />
                )}
              </div>

              {entranceExamName === 'others' && (
                <UIInput
                  label="Specify other entrance exam"
                  value={entranceExamOther}
                  onChange={(e) => setEntranceExamOther(e.target.value)}
                  placeholder="Enter exam name"
                />
              )}

              <div className="flex justify-end pt-2">
                <UIButton variant="primary" onClick={() => setStep(2)}>
                  <span>{t('btn.next')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </UIButton>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <h2 className="text-lg font-bold text-text">{t('elig.step2')}</h2>

              <SearchableSelect
                label="State of domicile"
                value={state}
                onChange={(val) => setState(val)}
                options={INDIAN_STATE_OPTIONS}
                placeholder="Select domicile state / UT..."
                searchPlaceholder="Search Indian state..."
              />

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-text">Gender</label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'female', label: 'Female' },
                      { id: 'male', label: 'Male' },
                      { id: 'other', label: 'Other' }
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGender(g.id)}
                      className={`min-h-[44px] px-3 rounded-[10px] border text-sm font-bold transition-colors cursor-pointer ${
                        gender === g.id
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-surface-elevated text-text-muted border-border hover:text-text'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              <SearchableSelect
                label="Social category"
                value={category}
                onChange={(val) => setCategory((val === 'prefer_not_to_say' ? '' : val) as CategoryType | '')}
                options={CATEGORY_OPTIONS.filter((c) => c.value !== 'prefer_not_to_say')}
                placeholder="Select category..."
              />

              <div className="flex items-center justify-between gap-3 pt-2">
                <UIButton variant="secondary" onClick={() => setStep(1)}>
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>{t('btn.back')}</span>
                </UIButton>
                <UIButton variant="primary" onClick={() => setStep(3)}>
                  <span>{t('btn.next')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </UIButton>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <h2 className="text-lg font-bold text-text">{t('elig.step3')}</h2>

              <UISelect
                label="Annual household income (₹)"
                value={annualIncome}
                onChange={(e) => setAnnualIncome(e.target.value)}
              >
                <option value="">Not specified (marks income-capped schemes as CHECK DETAILS)</option>
                <option value="90000">Under ₹1,00,000 / year</option>
                <option value="200000">₹1,00,000 – ₹2,50,000 / year</option>
                <option value="400000">₹2,50,001 – ₹4,50,000 / year</option>
                <option value="600000">₹4,50,001 – ₹6,00,000 / year</option>
                <option value="800000">₹6,00,001 – ₹8,00,000 / year</option>
                <option value="1000000">Above ₹8,00,000 / year</option>
              </UISelect>

              <div className="space-y-3">
                <label className="flex items-center gap-3 min-h-[44px] p-3 rounded-[10px] bg-surface-elevated border border-border cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isMinority}
                    onChange={(e) => setIsMinority(e.target.checked)}
                    className="w-5 h-5 rounded accent-primary"
                  />
                  <span className="text-sm font-medium text-text">
                    I belong to a notified minority community (Muslim, Christian, Sikh, Buddhist, Jain, Parsi)
                  </span>
                </label>

                <label className="flex items-center gap-3 min-h-[44px] p-3 rounded-[10px] bg-surface-elevated border border-border cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasDisability}
                    onChange={(e) => setHasDisability(e.target.checked)}
                    className="w-5 h-5 rounded accent-primary"
                  />
                  <span className="text-sm font-medium text-text">
                    Benchmark disability (40%+ PwD / UDID card holder)
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <UIButton variant="secondary" onClick={() => setStep(2)}>
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>{t('btn.back')}</span>
                </UIButton>
                <UIButton
                  variant="gold"
                  size="lg"
                  onClick={() => {
                    setShowResults(true);
                    setResultTab(grouped.eligible.length > 0 ? 'eligible' : 'almost_eligible');
                  }}
                >
                  <span>{t('elig.see_matches')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </UIButton>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary Bar */}
          <div className="rounded-2xl bg-surface border border-border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-text">{t('elig.results_title')}</h2>
              <p className="text-xs sm:text-sm text-text-muted mt-1 break-words">
                {level}
                {parsedMarks != null ? ` · ${parsedMarks}%` : ''}
                {state ? ` · ${state}` : ''}
                {category ? ` · ${category}` : ''}
                {parsedIncome != null ? ` · ₹${formatNumber(parsedIncome)}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <UIButton variant="secondary" onClick={() => setShowResults(false)}>
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>{t('elig.recheck')}</span>
              </UIButton>
              <UIButton variant="primary" onClick={handleSaveToProfile}>
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>Save to profile</span>
              </UIButton>
            </div>
          </div>

          {/* 3 Result Group Tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={resultTab === 'eligible'}
              onClick={() => setResultTab('eligible')}
              className={`min-h-[56px] flex items-center justify-between gap-3 p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                resultTab === 'eligible'
                  ? 'bg-success-soft border-success-border text-success-text'
                  : 'bg-surface border-border text-text hover:border-border-strong'
              }`}
            >
              <span className="flex items-center gap-2 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5 text-success-text shrink-0" />
                <span>ELIGIBLE</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-background border border-border text-xs font-bold text-text tabular-nums">
                {formatNumber(grouped.eligible.length)}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={resultTab === 'almost_eligible'}
              onClick={() => setResultTab('almost_eligible')}
              className={`min-h-[56px] flex items-center justify-between gap-3 p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                resultTab === 'almost_eligible'
                  ? 'bg-warning-soft border-warning-border text-warning-text'
                  : 'bg-surface border-border text-text hover:border-border-strong'
              }`}
            >
              <span className="flex items-center gap-2 font-bold text-sm">
                <AlertCircle className="w-5 h-5 text-warning-text shrink-0" />
                <span>CHECK DETAILS</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-background border border-border text-xs font-bold text-text tabular-nums">
                {formatNumber(grouped.almost.length)}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={resultTab === 'not_eligible'}
              onClick={() => setResultTab('not_eligible')}
              className={`min-h-[56px] flex items-center justify-between gap-3 p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                resultTab === 'not_eligible'
                  ? 'bg-danger-soft border-danger-border text-danger-text'
                  : 'bg-surface border-border text-text hover:border-border-strong'
              }`}
            >
              <span className="flex items-center gap-2 font-bold text-sm">
                <XCircle className="w-5 h-5 text-danger-text shrink-0" />
                <span>NOT ELIGIBLE</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-background border border-border text-xs font-bold text-text tabular-nums">
                {formatNumber(grouped.notEligible.length)}
              </span>
            </button>
          </div>

          {activeList.length === 0 ? (
            <div className="rounded-2xl bg-surface border border-border p-10 text-center space-y-3">
              <p className="font-bold text-lg text-text">{t('dir.no_scholarships_found')}</p>
              <p className="text-sm text-text-muted">
                Try editing your answers or switching to CHECK DETAILS.
              </p>
              <div className="pt-2 flex justify-center gap-3">
                <UIButton variant="secondary" onClick={() => setShowResults(false)}>
                  {t('elig.recheck')}
                </UIButton>
                <Link
                  to="/scholarships"
                  className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-[10px] bg-primary text-primary-foreground text-sm font-bold"
                >
                  {t('nav.browse')}
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {activeList.slice(0, 18).map((s) => (
                <ScholarshipCard
                  key={s.id}
                  scholarship={s}
                  evaluationOverride={evaluationsMap[s.id]}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
