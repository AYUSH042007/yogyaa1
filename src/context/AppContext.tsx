import React, { createContext, useContext, useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { 
  Scholarship, 
  StudentProfile, 
  DocumentChecklist, 
  BookmarksMap, 
  BookmarkStatus,
  ApplicationStatus,
  MatchEvaluation,
  User,
  UserDocument,
  UploadedDocumentRecord,
  IdDocumentType,
  IdVerificationStatus
} from '../types';
import { evaluateAllScholarships, EvaluationCounts } from '../services/matcher';
import { 
  getScholarships, 
  fetchScholarshipsFromFirestore,
  signUpUser, 
  loginUser, 
  googleSignInUser, 
  checkRedirectResult,
  resetUserPassword, 
  resendVerificationEmail,
  reloadAuthUser,
  logoutUser, 
  deleteUserAccountAndData,
  subscribeToAuthChanges,
  fetchUserDataFromFirestore,
  fetchUserDocumentsFromFirestore,
  uploadUserDocumentToFirestore,
  deleteUserDocumentFromFirestore,
  submitIdVerificationDoc,
  saveProfileToFirestore,
  saveChecklistToFirestore,
  saveBookmarkToFirestore,
  saveDeadlineAlertsPreference,
  clearUserDataAndSignOut,
  saveOnboardingStep as persistOnboardingStep,
  completeOnboarding as persistCompleteOnboarding,
  mapUserToStudentProfile,
  setLocalDocumentPreview as persistSetPreview,
  getLocalDocumentPreview,
  STANDARD_DOCUMENTS
} from '../services/dataService';
import { useI18n } from './LanguageContext';
import { computeUserProfileCompletionPercentage } from '../utils/profileProgress';

export type LanguageCode = 'en' | 'hi' | 'bn';

interface AppContextType {
  user: User | null;
  isAuthenticated: boolean;
  loadingAuth: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string; user?: User }>;
  signUp: (data: { 
    fullName: string; 
    email: string; 
    password: string; 
    phone: string; 
    dob: string; 
    fatherName: string; 
  }) => Promise<{ success: boolean; error?: string; user?: User }>;
  googleSignIn: () => Promise<{ success: boolean; error?: string; redirecting?: boolean; user?: User }>;
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
  resendVerification: () => Promise<{ success: boolean; error?: string }>;
  checkVerificationStatus: () => Promise<boolean>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<{ success: boolean; error?: string }>;
  saveStep: (stepNumber: number, stepData: Partial<UserDocument>) => Promise<void>;
  finishOnboarding: (finalData: Partial<UserDocument>) => Promise<void>;
  scholarships: Scholarship[];
  profile: StudentProfile | null;
  checklist: DocumentChecklist;
  bookmarks: BookmarksMap;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  updateProfile: (newProfile: StudentProfile) => Promise<void>;
  updateDeadlineAlerts: (enabled: boolean) => Promise<void>;
  clearAllData: () => Promise<void>;
  toggleDocument: (docId: string, hasDocument: boolean) => Promise<void>;
  setDocPreview: (docId: string, url: string | undefined) => void;
  uploadedDocs: Record<string, UploadedDocumentRecord>;
  uploadDocument: (docId: string, docName: string, file: File) => Promise<UploadedDocumentRecord>;
  deleteUploadedDocument: (docId: string) => Promise<void>;
  submitIdVerification: (idType: IdDocumentType, file: File) => Promise<void>;
  idVerificationStatus: IdVerificationStatus;
  isIdVerified: boolean;
  updateBookmark: (id: string, status: BookmarkStatus | null, notes?: string, appliedDate?: string) => Promise<void>;
  profileCompletionPercentage: number;
  documentCompletionPercentage: number;
  userDoc: User | null;
  isEmailVerified: boolean;
  resendVerificationEmail: () => Promise<{ success: boolean; error?: string }>;
  updateApplicationStatus: (id: string, status: ApplicationStatus, notes?: string, appliedDate?: string) => Promise<void>;
  evaluations: Record<string, MatchEvaluation>;
  evaluationCounts: EvaluationCounts;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loadingAuth, setLoadingAuth] = useState<boolean>(true);
  const [scholarships, setScholarships] = useState<Scholarship[]>(() => getScholarships());
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [checklist, setChecklist] = useState<DocumentChecklist>({});
  const [uploadedDocs, setUploadedDocs] = useState<Record<string, UploadedDocumentRecord>>({});
  const [bookmarks, setBookmarks] = useState<BookmarksMap>({});
  const { lang: language, setLang: setLanguage, t } = useI18n();

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('yogya_theme_mode');
        if (saved === 'dark' || saved === 'light') return saved;
      } catch {
        // Ignore storage errors
      }
    }
    return 'dark';
  });

  // Cache scholarships in memory (and sessionStorage when fetched live) after first load
  const scholarshipsFetchedRef = useRef<boolean>(false);
  const refreshScholarships = useCallback(async (force = false) => {
    if (scholarshipsFetchedRef.current && !force) return;
    if (!force && typeof window !== 'undefined') {
      try {
        const cachedRaw = sessionStorage.getItem('yogya_scholarships_cache_v1');
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw) as { at: number; list: Scholarship[] };
          if (Array.isArray(parsed?.list) && parsed.list.length > 0 && Date.now() - parsed.at < 10 * 60 * 1000) {
            setScholarships(parsed.list);
            scholarshipsFetchedRef.current = true;
            return;
          }
        }
      } catch {
        // Ignore cache read error
      }
    }
    const list = await fetchScholarshipsFromFirestore();
    scholarshipsFetchedRef.current = true;
    if (list && list.length > 0) {
      setScholarships(list);
      try {
        sessionStorage.setItem(
          'yogya_scholarships_cache_v1',
          JSON.stringify({ at: Date.now(), list })
        );
      } catch {
        // Ignore cache write error
      }
    }
  }, []);

  useEffect(() => {
    void refreshScholarships(false);
  }, [refreshScholarships]);

  // Single Source of Truth: Firebase onAuthStateChanged
  useEffect(() => {
    // 1. Check for any pending redirect auth result
    checkRedirectResult().then(redirectUser => {
      if (redirectUser) {
        setUser(redirectUser);
      }
    });

    // 2. Subscribe to auth changes
    const unsubscribe = subscribeToAuthChanges(async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        // Derive initial profile from User
        setProfile(mapUserToStudentProfile(currentUser));

        // Load user's checklist, bookmarks & uploaded documents from Firestore
        const [data, docsList] = await Promise.all([
          fetchUserDataFromFirestore(currentUser.id),
          fetchUserDocumentsFromFirestore(currentUser.id)
        ]);

        const docsMap: Record<string, UploadedDocumentRecord> = {};
        docsList.forEach((docRec) => {
          docsMap[docRec.docId] = docRec;
          persistSetPreview(docRec.docId, docRec.jpegDataUrl, currentUser.id);
        });
        setUploadedDocs(docsMap);
        
        // Hydrate checklist
        const loadedChecklist: DocumentChecklist = {};
        if (data.checklist) {
          Object.keys(data.checklist).forEach(docId => {
            const uploaded = docsMap[docId];
            loadedChecklist[docId] = {
              hasDocument: data.checklist![docId]?.hasDocument ?? Boolean(uploaded),
              previewUrl: uploaded?.jpegDataUrl || getLocalDocumentPreview(docId, currentUser.id),
              fileName: uploaded?.fileName || (data.checklist![docId] as any)?.fileName,
              sizeBytes: uploaded?.sizeBytes || (data.checklist![docId] as any)?.sizeBytes,
              updatedAt: uploaded?.updatedAt || (data.checklist![docId] as any)?.updatedAt
            };
          });
        }
        docsList.forEach((docRec) => {
          if (!loadedChecklist[docRec.docId]) {
            loadedChecklist[docRec.docId] = {
              hasDocument: true,
              previewUrl: docRec.jpegDataUrl,
              fileName: docRec.fileName,
              sizeBytes: docRec.sizeBytes,
              updatedAt: docRec.updatedAt
            };
          }
        });
        setChecklist(loadedChecklist);

        // Hydrate bookmarks
        setBookmarks(data.bookmarks || {});
      } else {
        // Unauthenticated
        setProfile(null);
        setChecklist({});
        setUploadedDocs({});
        setBookmarks({});
      }

      setLoadingAuth(false);
    });

    return () => unsubscribe();
  }, []);

  // Sync profile whenever user updates
  useEffect(() => {
    if (user) {
      setProfile(mapUserToStudentProfile(user));
    }
  }, [user]);

  // Sync class-based theme, colorScheme, and <meta name="theme-color">
  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0E1830' : '#F6F4F1');
    }
  }, [theme]);

  // Follow system preference changes if user hasn't explicitly saved a choice
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = (e: MediaQueryListEvent) => {
      try {
        const saved = localStorage.getItem('yogya_theme_mode');
        if (saved === 'light' || saved === 'dark') return;
      } catch {
        // Ignore storage errors
      }
      setTheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener?.('change', handleSystemChange);
    return () => mq.removeEventListener?.('change', handleSystemChange);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(prev => {
      const next = prev === 'light' ? 'dark' : 'light';
      try {
        localStorage.setItem('yogya_theme_mode', next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const res = await loginUser(email, password, language);
      if (res.user) {
        setUser(res.user);
        setProfile(mapUserToStudentProfile(res.user));
        return { success: true, user: res.user };
      }
      return { success: false, error: res.error || t('err.login_failed') };
    } catch (err: any) {
      console.error(err?.code || 'auth/login-unexpected', err);
      return { success: false, error: err?.message || t('err.login_failed') };
    }
  };

  const signUp = async (data: { 
    fullName: string; 
    email: string; 
    password: string; 
    phone: string; 
    dob: string; 
    fatherName: string; 
  }) => {
    try {
      const res = await signUpUser(data, language);
      if (res.user) {
        setUser(res.user);
        setProfile(mapUserToStudentProfile(res.user));
        return { success: true, user: res.user };
      }
      return { success: false, error: res.error || t('err.signup_failed') };
    } catch (err: any) {
      console.error(err?.code || 'auth/signup-unexpected', err);
      return { success: false, error: err?.message || t('err.signup_failed') };
    }
  };

  const googleSignIn = async () => {
    try {
      const res = await googleSignInUser(language);
      if (res.redirecting) {
        return { success: true, redirecting: true };
      }
      if (res.user) {
        setUser(res.user);
        setProfile(mapUserToStudentProfile(res.user));
        return { success: true, user: res.user };
      }
      return { success: false, error: res.error || t('err.google_failed') };
    } catch (err: any) {
      console.error(err?.code || 'auth/google-unexpected', err);
      return { success: false, error: err?.message || t('err.google_failed') };
    }
  };

  const resetPassword = async (email: string) => {
    return await resetUserPassword(email, language);
  };

  const resendVerification = async () => {
    return await resendVerificationEmail(language);
  };

  const checkVerificationStatus = async () => {
    const isVerified = await reloadAuthUser();
    if (user && isVerified !== user.emailVerified) {
      setUser(prev => prev ? ({ ...prev, emailVerified: isVerified }) : null);
    }
    return isVerified;
  };

  const logout = async () => {
    await logoutUser();
    setUser(null);
    setProfile(null);
    setChecklist({});
    setUploadedDocs({});
    setBookmarks({});
  };

  const deleteAccount = async () => {
    if (!user) return { success: false, error: t('err.unknown') };
    const res = await deleteUserAccountAndData(user.id, language);
    if (res.success) {
      setUser(null);
      setProfile(null);
      setChecklist({});
      setUploadedDocs({});
      setBookmarks({});
    }
    return res;
  };

  const saveStep = async (stepNumber: number, stepData: Partial<UserDocument>) => {
    if (!user) return;
    await persistOnboardingStep(user.id, stepNumber, stepData);
    setUser(prev => prev ? ({ ...prev, ...stepData, onboardingStep: stepNumber }) : null);
  };

  const finishOnboarding = async (finalData: Partial<UserDocument>) => {
    if (!user) return;
    await persistCompleteOnboarding(user.id, finalData);
    setUser(prev => prev ? ({ ...prev, ...finalData, profileComplete: true, onboardingStep: 7 }) : null);
  };

  const updateProfile = async (newProfile: StudentProfile) => {
    const nowIso = new Date().toISOString();
    const stampedProfile: StudentProfile = {
      ...newProfile,
      isAccountVerified: newProfile.isAccountVerified ?? (user?.idVerification?.status === 'Verified'),
      idVerificationStatus: newProfile.idVerificationStatus ?? (user?.idVerification?.status || 'Unsubmitted'),
      updatedAt: nowIso
    };
    setProfile(stampedProfile);
    if (user) {
      await saveProfileToFirestore(user.id, stampedProfile);
      // Sync user state fields cleanly so profile remains synchronized across navigations
      setUser(prev => prev ? ({
        ...prev,
        fullName: newProfile.personal.name,
        name: newProfile.personal.name,
        fatherName: newProfile.personal.fatherName || prev.fatherName || '',
        phone: newProfile.personal.mobile,
        mobile: newProfile.personal.mobile,
        dob: newProfile.personal.dob,
        gender: newProfile.personal.gender,
        domicileState: newProfile.domicile.state,
        district: newProfile.domicile.district || '',
        area: newProfile.domicile.area || '',
        isWestBengalResident: newProfile.domicile.isWestBengalResident,
        annualIncome: newProfile.family.annualIncome,
        incomeRange: newProfile.family.incomeRange,
        incomePreferNotToSay: Boolean(newProfile.family.incomePreferNotToSay),
        category: newProfile.category,
        minorityCommunity: newProfile.minorityCommunity,
        academicLevel: newProfile.education.level,
        schoolClass: newProfile.education.schoolClass ?? null,
        course: newProfile.education.course,
        courseOther: newProfile.education.courseOther || '',
        board: newProfile.education.board || '',
        boardOther: newProfile.education.boardOther || '',
        yearOfPassing: newProfile.education.yearOfPassing || '',
        institute: newProfile.education.college,
        instituteType: newProfile.education.instituteType || '',
        yearOfStudy: newProfile.education.yearOfStudy || '',
        percentageOrCGPA: newProfile.education.currentMarksOrCGPA ?? newProfile.education.lastExamPercentage ?? null,
        lastExamScale: newProfile.education.lastExamScale || 'percentage',
        lastExamPercentage: newProfile.education.lastExamPercentage ?? null,
        percentageClass10: newProfile.education.percentageClass10 ?? null,
        percentageClass12: newProfile.education.percentageClass12 ?? null,
        entranceExamName: newProfile.education.entranceExamName || '',
        entranceExamOther: newProfile.education.entranceExamOther || '',
        entranceExamRank: newProfile.education.entranceExamRank ?? null,
        receivingOtherScholarship: newProfile.education.receivingOtherScholarship || '',
        hasDisability: newProfile.special.hasDisability,
        disabilityType: newProfile.special.disabilityType || '',
        disabilityPercentage: newProfile.special.disabilityPercentage ?? null,
        specialCriteria: {
          hasDisability: newProfile.special.hasDisability,
          disabilityType: newProfile.special.disabilityType || '',
          disabilityPercentage: newProfile.special.disabilityPercentage ?? null,
          isSingleGirlChild: newProfile.special.isSingleGirlChild,
          isOrphan: newProfile.special.isOrphan,
          isDefenceWard: newProfile.special.isDefenceWard,
          isFreedomFighterWard: newProfile.special.isFreedomFighterWard,
          isFirstGenLearner: newProfile.special.isFirstGenLearner,
          isCoveredOccupationWard: newProfile.special.isCoveredOccupationWard,
          parentOccupation: newProfile.special.parentOccupation || '',
          isBplOrRation: newProfile.special.isBplOrRation,
          isHosteller: newProfile.special.isHosteller,
          isSportsperson: newProfile.special.isSportsperson,
          isKanyashreeBeneficiary: newProfile.special.isKanyashreeBeneficiary
        },
        updatedAt: nowIso
      }) : null);
    }
  };

  const updateDeadlineAlerts = useCallback(async (enabled: boolean) => {
    const nextVal = Boolean(enabled);
    const prevVal = user?.deadlineAlerts ?? true;
    setUser(prev => prev ? ({ ...prev, deadlineAlerts: nextVal }) : null);
    if (user?.id) {
      try {
        await saveDeadlineAlertsPreference(user.id, nextVal);
      } catch (err) {
        setUser(prev => prev ? ({ ...prev, deadlineAlerts: prevVal }) : null);
        throw err;
      }
    }
  }, [user?.id, user?.deadlineAlerts]);

  const clearAllData = async () => {
    if (user) {
      await clearUserDataAndSignOut(user.id);
    } else {
      await logoutUser();
    }
    setUser(null);
    setProfile(null);
    setChecklist({});
    setUploadedDocs({});
    setBookmarks({});
  };

  const toggleDocument = async (docId: string, hasDocument: boolean) => {
    const updated = {
      ...checklist,
      [docId]: {
        ...checklist[docId],
        hasDocument
      }
    };
    setChecklist(updated);
    if (user) {
      await saveChecklistToFirestore(user.id, updated);
    }
  };

  const setDocPreview = (docId: string, url: string | undefined) => {
    persistSetPreview(docId, url, user?.id);
    setChecklist(prev => ({
      ...prev,
      [docId]: {
        ...prev[docId],
        previewUrl: url
      }
    }));
  };

  const uploadDocument = async (docId: string, docName: string, file: File): Promise<UploadedDocumentRecord> => {
    if (!user) throw new Error('Please log in to upload documents.');
    const rec = await uploadUserDocumentToFirestore(user.id, docId, docName, file);
    setUploadedDocs(prev => ({ ...prev, [docId]: rec }));
    setChecklist(prev => ({
      ...prev,
      [docId]: {
        hasDocument: true,
        previewUrl: rec.jpegDataUrl,
        fileName: rec.fileName,
        sizeBytes: rec.sizeBytes,
        updatedAt: rec.updatedAt
      }
    }));
    return rec;
  };

  const deleteUploadedDocument = async (docId: string): Promise<void> => {
    if (!user) throw new Error('Please log in to delete documents.');
    await deleteUserDocumentFromFirestore(user.id, docId);
    setUploadedDocs(prev => {
      const next = { ...prev };
      delete next[docId];
      return next;
    });
    setChecklist(prev => ({
      ...prev,
      [docId]: {
        hasDocument: false,
        previewUrl: undefined,
        fileName: undefined,
        sizeBytes: undefined
      }
    }));
  };

  const submitIdVerification = async (idType: IdDocumentType, file: File): Promise<void> => {
    if (!user) throw new Error('Please log in to upload your ID proof.');
    const { doc: docRecord, verification } = await submitIdVerificationDoc(user.id, idType, file);
    setUploadedDocs(prev => ({ ...prev, 'id-proof': docRecord }));
    setChecklist(prev => ({
      ...prev,
      'id-proof': {
        hasDocument: true,
        previewUrl: docRecord.jpegDataUrl,
        fileName: docRecord.fileName,
        sizeBytes: docRecord.sizeBytes,
        updatedAt: docRecord.updatedAt
      }
    }));
    setUser(prev => prev ? ({ ...prev, idVerification: verification }) : null);
  };

  const updateBookmark = async (
    id: string, 
    status: BookmarkStatus | null, 
    notes?: string,
    appliedDate?: string
  ) => {
    if (!user) return;
    const updated: BookmarksMap = { ...bookmarks };
    if (status === null) {
      delete updated[id];
    } else {
      updated[id] = {
        status,
        notes: notes ?? updated[id]?.notes,
        savedAt: updated[id]?.savedAt || new Date().toISOString(),
        appliedDate: appliedDate ?? updated[id]?.appliedDate
      };
    }
    setBookmarks(updated);
    await saveBookmarkToFirestore(user.id, bookmarks, id, status, notes, appliedDate);
  };

  // Completion calculation: strictly filled required fields / total required fields across all steps
  const profileCompletionPercentage = useMemo(
    () => computeUserProfileCompletionPercentage(user),
    [user]
  );

  const documentCompletionPercentage = useMemo(() => {
    const totalDocs = STANDARD_DOCUMENTS.length;
    if (totalDocs === 0) return 0;
    const haveCount = STANDARD_DOCUMENTS.filter(d => checklist[d.id]?.hasDocument).length;
    return Math.round((haveCount / totalDocs) * 100);
  }, [checklist]);

  // Shared single-source-of-truth evaluations & counts
  const { evaluations, counts: evaluationCounts } = useMemo(() => {
    return evaluateAllScholarships(scholarships, profile, language);
  }, [scholarships, profile, language]);

  const idVerificationStatus: IdVerificationStatus = user?.idVerification?.status || 'Unsubmitted';
  const isIdVerified = idVerificationStatus === 'Verified';

  const updateApplicationStatus = async (
    id: string, 
    status: ApplicationStatus, 
    notes?: string, 
    appliedDate?: string
  ) => {
    let bookmarkStatus: BookmarkStatus = 'not_started';
    const sLower = String(status).toLowerCase().replace(/\s+/g, '_');
    if (sLower === 'in_progress') bookmarkStatus = 'in_progress';
    else if (sLower === 'applied') bookmarkStatus = 'applied';
    else if (sLower === 'awarded') bookmarkStatus = 'awarded';
    else if (sLower === 'rejected') bookmarkStatus = 'rejected';
    else if (sLower === 'will_apply') bookmarkStatus = 'will_apply';
    else if (sLower === 'not_applying') bookmarkStatus = 'not_applying';
    else bookmarkStatus = 'not_started';

    await updateBookmark(id, bookmarkStatus, notes, appliedDate);
  };

  const contextValue = useMemo<AppContextType>(
    () => ({
      user,
      userDoc: user,
      isEmailVerified: isIdVerified,
      isIdVerified,
      idVerificationStatus,
      isAuthenticated: !!user,
      loadingAuth,
      login,
      signUp,
      googleSignIn,
      resetPassword,
      resendVerification,
      resendVerificationEmail: resendVerification,
      checkVerificationStatus,
      logout,
      deleteAccount,
      saveStep,
      finishOnboarding,
      scholarships,
      profile,
      checklist,
      uploadedDocs,
      uploadDocument,
      deleteUploadedDocument,
      submitIdVerification,
      bookmarks,
      theme,
      toggleTheme,
      language,
      setLanguage,
      updateProfile,
      updateDeadlineAlerts,
      clearAllData,
      toggleDocument,
      setDocPreview,
      updateBookmark,
      updateApplicationStatus,
      evaluations,
      evaluationCounts,
      profileCompletionPercentage,
      documentCompletionPercentage
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      user,
      isIdVerified,
      idVerificationStatus,
      loadingAuth,
      scholarships,
      profile,
      checklist,
      uploadedDocs,
      bookmarks,
      theme,
      toggleTheme,
      language,
      setLanguage,
      evaluations,
      evaluationCounts,
      profileCompletionPercentage,
      documentCompletionPercentage
    ]
  );

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
