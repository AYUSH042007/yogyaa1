import type { EducationLevel } from '../types';

export interface SelectOption {
  value: string;
  label: string;
  group?: string;
  keywords?: string;
}

export const EDUCATION_BOARD_OPTIONS: SelectOption[] = [
  { value: 'CBSE', label: 'CBSE (Central Board of Secondary Education)', group: 'National Boards' },
  { value: 'ICSE', label: 'ICSE (CISCE — Class 10)', group: 'National Boards' },
  { value: 'ISC', label: 'ISC (CISCE — Class 12)', group: 'National Boards' },
  { value: 'NIOS', label: 'NIOS (National Institute of Open Schooling)', group: 'National Boards' },
  { value: 'WBBSE', label: 'WBBSE (West Bengal Board of Secondary Education)', group: 'West Bengal Boards' },
  { value: 'WBCHSE', label: 'WBCHSE (West Bengal Council of Higher Secondary Education)', group: 'West Bengal Boards' },
  { value: 'WBBME', label: 'WBBME (West Bengal Board of Madrasah Education)', group: 'West Bengal Boards' },
  { value: 'WBCROS', label: 'WBCROS (West Bengal Council of Rabindra Open Schooling)', group: 'West Bengal Boards' },
  { value: 'BIEAP', label: 'BIEAP (Andhra Pradesh Intermediate)', group: 'State Boards' },
  { value: 'BSEAP', label: 'BSEAP (Andhra Pradesh Secondary)', group: 'State Boards' },
  { value: 'AHSEC', label: 'AHSEC (Assam Higher Secondary)', group: 'State Boards' },
  { value: 'SEBA', label: 'SEBA (Board of Secondary Education, Assam)', group: 'State Boards' },
  { value: 'BSEB', label: 'BSEB (Bihar School Examination Board)', group: 'State Boards' },
  { value: 'CGBSE', label: 'CGBSE (Chhattisgarh Board)', group: 'State Boards' },
  { value: 'GBSHSE', label: 'GBSHSE (Goa Board)', group: 'State Boards' },
  { value: 'GSEB', label: 'GSEB (Gujarat Secondary & Higher Secondary)', group: 'State Boards' },
  { value: 'HBSE', label: 'HBSE / BSEH (Haryana Board)', group: 'State Boards' },
  { value: 'HPBOSE', label: 'HPBOSE (Himachal Pradesh Board)', group: 'State Boards' },
  { value: 'JKBOSE', label: 'JKBOSE (Jammu & Kashmir Board)', group: 'State Boards' },
  { value: 'JAC', label: 'JAC (Jharkhand Academic Council)', group: 'State Boards' },
  { value: 'KSEAB', label: 'KSEAB / KSEEB (Karnataka State Board)', group: 'State Boards' },
  { value: 'KBPE', label: 'KBPE / DHSE Kerala (Kerala Board)', group: 'State Boards' },
  { value: 'MPBSE', label: 'MPBSE (Madhya Pradesh Board)', group: 'State Boards' },
  { value: 'MSBSHSE', label: 'MSBSHSE (Maharashtra State Board)', group: 'State Boards' },
  { value: 'BOSEM', label: 'BOSEM / COHSEM (Manipur Board)', group: 'State Boards' },
  { value: 'MBOSE', label: 'MBOSE (Meghalaya Board)', group: 'State Boards' },
  { value: 'MBSE', label: 'MBSE (Mizoram Board)', group: 'State Boards' },
  { value: 'NBSE', label: 'NBSE (Nagaland Board)', group: 'State Boards' },
  { value: 'CHSE Odisha', label: 'CHSE / BSE Odisha (Odisha Board)', group: 'State Boards' },
  { value: 'PSEB', label: 'PSEB (Punjab School Education Board)', group: 'State Boards' },
  { value: 'RBSE', label: 'RBSE (Rajasthan Board)', group: 'State Boards' },
  { value: 'TNBSE', label: 'TNBSE (Tamil Nadu State Board)', group: 'State Boards' },
  { value: 'TSBIE', label: 'TSBIE / BSETS (Telangana Board)', group: 'State Boards' },
  { value: 'TBSE', label: 'TBSE (Tripura Board)', group: 'State Boards' },
  { value: 'UPMSP', label: 'UPMSP (Uttar Pradesh Madhyamik Shiksha Parishad)', group: 'State Boards' },
  { value: 'UBSE', label: 'UBSE (Uttarakhand Board)', group: 'State Boards' },
  { value: 'University', label: 'State / Central / Autonomous University (UG/PG/Diploma)', group: 'Higher Education & Technical' },
  { value: 'WBSCTVESD', label: 'WBSCTVESD (WB State Council of Technical & Vocational Education)', group: 'Higher Education & Technical' },
  { value: 'Other', label: 'Other Board / University (specify)', group: 'Other' }
];

export const COURSES_BY_LEVEL: Record<EducationLevel | 'default', SelectOption[]> = {
  school: [
    { value: 'General (Class 9-10)', label: 'General / All Subjects (Class 9–10)' },
    { value: 'Science (PCM)', label: 'Higher Secondary — Science (PCM)' },
    { value: 'Science (PCB)', label: 'Higher Secondary — Science (PCB)' },
    { value: 'Science (PCMB)', label: 'Higher Secondary — Science (PCMB)' },
    { value: 'Commerce', label: 'Higher Secondary — Commerce' },
    { value: 'Arts / Humanities', label: 'Higher Secondary — Arts / Humanities' },
    { value: 'Vocational / ITI Track', label: 'Vocational / NSQF Track' },
    { value: 'Other', label: 'Other Stream (specify)' }
  ],
  diploma: [
    { value: 'Polytechnic Engineering', label: 'Polytechnic / Diploma in Engineering' },
    { value: 'Diploma in Computer Science', label: 'Diploma in Computer Science & Tech' },
    { value: 'Diploma in Mechanical Engineering', label: 'Diploma in Mechanical Engineering' },
    { value: 'Diploma in Electrical Engineering', label: 'Diploma in Electrical Engineering' },
    { value: 'Diploma in Civil Engineering', label: 'Diploma in Civil Engineering' },
    { value: 'Diploma in Electronics', label: 'Diploma in Electronics & Telecom' },
    { value: 'D.Pharm (Pharmacy)', label: 'Diploma in Pharmacy (D.Pharm)' },
    { value: 'GNM / ANM Nursing', label: 'Nursing Diploma (GNM / ANM)' },
    { value: 'ITI Certificate', label: 'ITI Vocational Trade' },
    { value: 'Other', label: 'Other Diploma / Trade (specify)' }
  ],
  UG: [
    { value: 'B.Tech / B.E. CSE', label: 'B.Tech / B.E. — Computer Science & IT', group: 'Engineering & Technology' },
    { value: 'B.Tech / B.E. ECE / EEE', label: 'B.Tech / B.E. — Electronics / Electrical', group: 'Engineering & Technology' },
    { value: 'B.Tech / B.E. Mechanical / Civil', label: 'B.Tech / B.E. — Mechanical / Civil / Core', group: 'Engineering & Technology' },
    { value: 'B.Tech / B.E. Engineering', label: 'B.Tech / B.E. — Other Engineering Branch', group: 'Engineering & Technology' },
    { value: 'B.Arch', label: 'B.Arch (Architecture)', group: 'Engineering & Technology' },
    { value: 'MBBS', label: 'MBBS (Medicine)', group: 'Medical & Health Sciences' },
    { value: 'BDS / BAMS / BHMS', label: 'BDS / BAMS / BHMS / Allied Medicine', group: 'Medical & Health Sciences' },
    { value: 'B.Pharm', label: 'B.Pharm (Pharmacy)', group: 'Medical & Health Sciences' },
    { value: 'B.Sc Nursing', label: 'B.Sc Nursing', group: 'Medical & Health Sciences' },
    { value: 'B.Sc Physics', label: 'B.Sc — Physics', group: 'Basic & Natural Sciences' },
    { value: 'B.Sc Chemistry', label: 'B.Sc — Chemistry', group: 'Basic & Natural Sciences' },
    { value: 'B.Sc Mathematics', label: 'B.Sc — Mathematics / Statistics', group: 'Basic & Natural Sciences' },
    { value: 'B.Sc Biology / Life Sciences', label: 'B.Sc — Biology / Biotechnology / Life Sciences', group: 'Basic & Natural Sciences' },
    { value: 'B.Sc General / Computer Science', label: 'B.Sc — Computer Science / General Science', group: 'Basic & Natural Sciences' },
    { value: 'BCA', label: 'BCA (Computer Applications)', group: 'Computing & Management' },
    { value: 'BBA / BMS', label: 'BBA / BMS (Management)', group: 'Computing & Management' },
    { value: 'B.Com', label: 'B.Com (Commerce & Accountancy)', group: 'Commerce, Arts & Law' },
    { value: 'B.A. Humanities / Social Sciences', label: 'B.A. (Arts / Humanities / Languages)', group: 'Commerce, Arts & Law' },
    { value: 'LLB / BA LLB', label: 'LLB / Integrated B.A. LLB (Law)', group: 'Commerce, Arts & Law' },
    { value: 'B.Ed', label: 'B.Ed (Education)', group: 'Commerce, Arts & Law' },
    { value: 'B.Des / Fine Arts', label: 'B.Des / Fine Arts / Design', group: 'Commerce, Arts & Law' },
    { value: 'Other', label: 'Other Undergraduate Course (specify)', group: 'Other' }
  ],
  PG: [
    { value: 'M.Tech / M.E.', label: 'M.Tech / M.E. (Engineering & Technology)' },
    { value: 'MCA', label: 'MCA (Master of Computer Applications)' },
    { value: 'MBA / PGDM', label: 'MBA / PGDM (Management)' },
    { value: 'M.Sc Physics / Chemistry / Maths', label: 'M.Sc (Physical / Mathematical Sciences)' },
    { value: 'M.Sc Life Sciences / Biotech', label: 'M.Sc (Biology / Biotechnology / Life Sciences)' },
    { value: 'M.Sc Computer Science / IT', label: 'M.Sc (Computer Science / Data Science)' },
    { value: 'M.Pharm / MD / MS', label: 'M.Pharm / MD / MS / Medical PG' },
    { value: 'M.Com', label: 'M.Com (Commerce)' },
    { value: 'M.A.', label: 'M.A. (Arts / Humanities / Social Work)' },
    { value: 'LLM', label: 'LLM (Law)' },
    { value: 'M.Ed', label: 'M.Ed (Education)' },
    { value: 'Other', label: 'Other Postgraduate Course (specify)' }
  ],
  research: [
    { value: 'PhD Engineering & Technology', label: 'Ph.D. — Engineering & Technology' },
    { value: 'PhD Basic & Natural Sciences', label: 'Ph.D. — Physics / Chemistry / Maths / Life Sciences' },
    { value: 'PhD Humanities & Social Sciences', label: 'Ph.D. — Humanities / Social Sciences / Economics' },
    { value: 'PhD Medical & Life Sciences', label: 'Ph.D. — Medical / Pharmaceutical Sciences' },
    { value: 'M.Phil / Integrated PhD', label: 'M.Phil / Integrated Ph.D.' },
    { value: 'Post-Doctoral Fellowship', label: 'Post-Doctoral Research Fellowship' },
    { value: 'Other', label: 'Other Research Field (specify)' }
  ],
  default: [
    { value: 'General', label: 'General Studies' },
    { value: 'Other', label: 'Other Course (specify)' }
  ]
};

export const YEAR_OF_STUDY_BY_LEVEL: Record<EducationLevel | 'default', SelectOption[]> = {
  school: [
    { value: 'Class 9', label: 'Class 9' },
    { value: 'Class 10', label: 'Class 10' },
    { value: 'Class 11', label: 'Class 11' },
    { value: 'Class 12', label: 'Class 12' }
  ],
  diploma: [
    { value: '1st Year', label: '1st Year' },
    { value: '2nd Year', label: '2nd Year' },
    { value: '3rd Year', label: '3rd Year' }
  ],
  UG: [
    { value: '1st Year', label: '1st Year' },
    { value: '2nd Year', label: '2nd Year' },
    { value: '3rd Year', label: '3rd Year' },
    { value: '4th Year', label: '4th Year' },
    { value: '5th Year', label: '5th Year (MBBS / B.Arch / Integrated)' }
  ],
  PG: [
    { value: '1st Year', label: '1st Year' },
    { value: '2nd Year', label: '2nd Year' },
    { value: '3rd Year', label: '3rd Year (MCA / MD / MS)' }
  ],
  research: [
    { value: '1st Year', label: '1st Year Scholar' },
    { value: '2nd Year', label: '2nd Year Scholar' },
    { value: '3rd Year', label: '3rd Year (SRF Stage)' },
    { value: '4th Year', label: '4th Year' },
    { value: '5th Year / Research', label: '5th Year / Thesis Stage' }
  ],
  default: [
    { value: '1st Year', label: '1st Year' },
    { value: '2nd Year', label: '2nd Year' },
    { value: '3rd Year', label: '3rd Year' },
    { value: '4th Year', label: '4th Year' }
  ]
};

export const PASSING_YEAR_OPTIONS: SelectOption[] = Array.from({ length: 14 }, (_, idx) => {
  const yr = String(2027 - idx);
  return { value: yr, label: yr };
});

export const INDIAN_STATE_OPTIONS: SelectOption[] = [
  'West Bengal',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry'
].map((s) => ({ value: s, label: s }));

export const DISTRICTS_BY_STATE: Record<string, string[]> = {
  'West Bengal': [
    'Alipurduar', 'Bankura', 'Birbhum', 'Cooch Behar', 'Dakshin Dinajpur',
    'Darjeeling', 'Hooghly', 'Howrah', 'Jalpaiguri', 'Jhargram',
    'Kalimpong', 'Kolkata', 'Malda', 'Murshidabad', 'Nadia',
    'North 24 Parganas', 'Paschim Bardhaman', 'Paschim Medinipur',
    'Purba Bardhaman', 'Purba Medinipur', 'Purulia',
    'South 24 Parganas', 'Uttar Dinajpur'
  ],
  'Maharashtra': [
    'Mumbai City', 'Mumbai Suburban', 'Pune', 'Nagpur', 'Thane', 'Nashik',
    'Aurangabad (Chhatrapati Sambhajinagar)', 'Kolhapur', 'Solapur', 'Amravati', 'Satara'
  ],
  'Karnataka': [
    'Bengaluru Urban', 'Bengaluru Rural', 'Mysuru', 'Mangaluru (Dakshina Kannada)',
    'Hubballi-Dharwad', 'Belagavi', 'Kalaburagi', 'Tumakuru', 'Shivamogga', 'Udupi'
  ],
  'Tamil Nadu': [
    'Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem',
    'Tirunelveli', 'Vellore', 'Erode', 'Thanjavur', 'Kanyakumari'
  ],
  'Delhi': [
    'Central Delhi', 'East Delhi', 'New Delhi', 'North Delhi', 'North East Delhi',
    'North West Delhi', 'Shahdara', 'South Delhi', 'South East Delhi', 'South West Delhi', 'West Delhi'
  ],
  'Uttar Pradesh': [
    'Lucknow', 'Kanpur Nagar', 'Varanasi', 'Prayagraj', 'Agra', 'Ghaziabad',
    'Gautam Buddha Nagar (Noida)', 'Meerut', 'Gorakhpur', 'Bareilly', 'Aligarh'
  ],
  'Bihar': [
    'Patna', 'Gaya', 'Muzaffarpur', 'Bhagalpur', 'Darbhanga', 'Purnia', 'Nalanda', 'Begusarai'
  ],
  'Assam': [
    'Kamrup Metropolitan (Guwahati)', 'Kamrup', 'Dibrugarh', 'Jorhat', 'Cachar (Silchar)',
    'Nagaon', 'Sivasagar', 'Tinsukia', 'Sonitpur (Tezpur)'
  ],
  'Odisha': [
    'Khordha (Bhubaneswar)', 'Cuttack', 'Puri', 'Sambalpur', 'Sundargarh (Rourkela)', 'Ganjam', 'Balasore'
  ],
  'Gujarat': [
    'Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Gandhinagar', 'Bhavnagar', 'Jamnagar'
  ],
  'Rajasthan': [
    'Jaipur', 'Jodhpur', 'Udaipur', 'Kota', 'Ajmer', 'Bikaner', 'Alwar'
  ],
  'Kerala': [
    'Thiruvananthapuram', 'Ernakulam (Kochi)', 'Kozhikode', 'Thrissur', 'Kollam', 'Kottayam', 'Kannur'
  ],
  'Telangana': [
    'Hyderabad', 'Rangareddy', 'Medchal-Malkajgiri', 'Warangal', 'Karimnagar', 'Nizamabad'
  ],
  'Andhra Pradesh': [
    'Visakhapatnam', 'NTR (Vijayawada)', 'Guntur', 'Tirupati', 'East Godavari', 'Kurnool'
  ],
  'Jharkhand': [
    'Ranchi', 'East Singhbhum (Jamshedpur)', 'Dhanbad', 'Bokaro', 'Hazaribagh', 'Deoghar'
  ],
  'Madhya Pradesh': [
    'Bhopal', 'Indore', 'Jabalpur', 'Gwalior', 'Ujjain', 'Rewa', 'Sagar'
  ],
  'Punjab': [
    'Ludhiana', 'Amritsar', 'Jalandhar', 'Patiala', 'SAS Nagar (Mohali)', 'Bathinda'
  ],
  'Haryana': [
    'Gurugram', 'Faridabad', 'Panchkula', 'Ambala', 'Karnal', 'Hisar', 'Rohtak'
  ]
};

export function getDistrictOptionsForState(state: string): SelectOption[] {
  const list = DISTRICTS_BY_STATE[state] || [];
  return [
    ...list.map((d) => ({ value: d, label: d })),
    { value: 'Other', label: 'Other District (specify)' }
  ];
}

export const ENTRANCE_EXAM_OPTIONS: SelectOption[] = [
  { value: 'none', label: 'None / Direct Admission' },
  { value: 'JEE', label: 'JEE Main / JEE Advanced' },
  { value: 'NEET', label: 'NEET UG / NEET PG' },
  { value: 'WBJEE', label: 'WBJEE (West Bengal Joint Entrance)' },
  { value: 'CUET', label: 'CUET (Central Universities Entrance)' },
  { value: 'GATE', label: 'GATE (Graduate Aptitude Test in Engineering)' },
  { value: 'NET', label: 'UGC-NET / CSIR-NET' },
  { value: 'CLAT', label: 'CLAT (Common Law Admission Test)' },
  { value: 'others', label: 'Other Entrance Exam (specify)' }
];

export const INSTITUTE_TYPE_OPTIONS: SelectOption[] = [
  { value: 'govt', label: 'Government School / College / University' },
  { value: 'aided', label: 'Government-Aided Institution' },
  { value: 'private', label: 'Private / Self-Financing Institution' }
];

export const MINORITY_COMMUNITY_OPTIONS: SelectOption[] = [
  { value: 'none', label: 'None (Not a notified minority community)' },
  { value: 'Muslim', label: 'Muslim' },
  { value: 'Christian', label: 'Christian' },
  { value: 'Sikh', label: 'Sikh' },
  { value: 'Buddhist', label: 'Buddhist' },
  { value: 'Jain', label: 'Jain' },
  { value: 'Parsi', label: 'Parsi (Zoroastrian)' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' }
];

export const CATEGORY_OPTIONS: SelectOption[] = [
  { value: 'General', label: 'General (Unreserved)' },
  { value: 'EWS', label: 'EWS (Economically Weaker Section)' },
  { value: 'OBC-NCL', label: 'OBC-NCL (Non-Creamy Layer)' },
  { value: 'SC', label: 'SC (Scheduled Caste)' },
  { value: 'ST', label: 'ST (Scheduled Tribe)' },
  { value: 'EBC', label: 'EBC (Economically Backward Class)' },
  { value: 'DNT', label: 'DNT / NT (Denotified / Nomadic Tribe)' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' }
];
