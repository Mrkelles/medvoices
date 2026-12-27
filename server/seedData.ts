import type { EditorialPost, JournalSubmission, NmaVideo } from '../src/types.ts';

export const SEED_POSTS: Omit<EditorialPost, 'id'>[] = [
  {
    slug: 'listening-before-prescribing-community-dialogue-primary-care',
    title: 'Listening Before Prescribing: How Ward-Level Dialogue Rebuilt Maternal Trust',
    section: 'dialogue',
    subPillar: 'community_engagement',
    excerpt:
      'When antenatal attendance fell across three rural wards, community health teams replaced top-down flyers with monthly courtyard dialogues led alongside village birth attendants and elders.',
    bodyParagraphs: [
      'Across many primary health centers, policy plans fail not from a shortage of clinical protocols, but from an absence of shared conversation. In early 2025, nurses and community medicine residents documented why expectant mothers delayed clinic visits until late in the third trimester.',
      'Rather than launching another billboard campaign, the local team convened open veranda roundtables with traditional birth attendants, market women leaders, and ward focal persons. Within two meetings, barriers became unmistakable: inflexible clinic hours during market days, fear of unannounced transport costs, and unfamiliar triage language.',
      'By adjusting clinic schedules to align with local transport rhythms and co-designing maternal emergency savings groups with community elders, facility-based deliveries rose steadily over four quarters while respectful maternity feedback scores climbed.',
    ],
    pullQuote:
      'Public health endures when clinical expertise sits at the same bench as community memory.',
    authorName: 'Dr. Amaka Okafor',
    authorCredentials: 'Consultant Community Physician, ISTH',
    imageUrl: '/src/assets/images/hero_public_health_dialogue_1798382035396.jpg',
    imageCaption:
      'Fig. 1 — Ward elders and primary care clinicians reviewing maternal referral registers during an open courtyard dialogue.',
    readingTime: '7 min read',
    featured: true,
    publishedAt: '2026-11-18T09:00:00.000Z',
  },
  {
    slug: 'mothers-on-the-veranda-immunization-outreach',
    title: 'Mothers on the Veranda: Closing Zero-Dose Immunization Gaps Through Peer Champions',
    section: 'dialogue',
    subPillar: 'community_engagement',
    excerpt:
      'Peer-led storytelling on clinic verandas demystified routine childhood vaccines and turned hesitant caregivers into neighborhood health advocates.',
    bodyParagraphs: [
      'Zero-dose clusters often cluster around information gaps rather than outright refusal. Field teams partnered with mothers whose children completed the full schedule to host informal morning briefings while babies were weighed.',
      'Questions about mild post-vaccine fever, missed doses after family travel, and card replacements were answered in local languages without judgment, restoring continuity of care across twelve settlements.',
    ],
    pullQuote:
      'Trusted neighbors carry public health messages across thresholds no megaphone can cross.',
    authorName: 'Dr. Sadiq Bello',
    authorCredentials: 'Immunization Field Epidemiologist',
    imageUrl: '/src/assets/images/pillar_community_engagement_1798382035969.jpg',
    imageCaption:
      'Fig. 2 — Community health outreach dialogue on routine infant immunization.',
    readingTime: '5 min read',
    featured: false,
    publishedAt: '2026-11-10T10:30:00.000Z',
  },
  {
    slug: 'financing-primary-health-centers-advocacy-brief',
    title: 'From Evidence to State Budgets: Physician Advocacy for Sustainable Primary Care Financing',
    section: 'dialogue',
    subPillar: 'advocacy',
    excerpt:
      'How district morbidity audits and clear policy briefs convinced local lawmakers to ring-fence essential medicine revolving funds.',
    bodyParagraphs: [
      'Clinicians witness the downstream cost of underfunded primary clinics every night in hospital emergency rooms. Yet translating clinical urgency into legislative budget lines requires concise, verifiable numbers paired with human stories.',
      'Working alongside medical association advocacy committees, community medicine fellows compiled a two-page cost-avoidance brief demonstrating how reliable solar cold-chain power and essential antihypertensives at ward clinics lowered acute stroke admissions.',
    ],
    pullQuote:
      'Advocacy is epidemiology translated into the language of public stewardship.',
    authorName: 'Prof. Chinedu Nwosu',
    authorCredentials: 'Health Policy & Systems Unit',
    imageUrl: '/src/assets/images/pillar_advocacy_forum_1798382036644.jpg',
    imageCaption:
      'Fig. 3 — Policy working group examining regional primary health coverage maps.',
    readingTime: '6 min read',
    featured: false,
    publishedAt: '2026-10-29T08:00:00.000Z',
  },
  {
    slug: 'town-hall-antimicrobial-stewardship-dialogue',
    title: 'Town Halls on Antibiotic Stewardship: Bridging Dispensaries, Pharmacists, and Clinicians',
    section: 'dialogue',
    subPillar: 'dialogue',
    excerpt:
      'Structured multi-stakeholder dialogues brought patent medicine vendors and hospital microbiologists together to curb non-prescription antibiotic dispensing.',
    bodyParagraphs: [
      'Antimicrobial resistance cannot be solved solely inside tertiary hospital wards. Most first-contact fever episodes begin at neighborhood medicine shops, where customer expectations for rapid antibiotics remain high.',
      'Through non-punitive quarterly dialogues, local pharmacy associations and community physicians agreed on shared rapid malaria testing protocols and clearer patient counseling scripts.',
    ],
    pullQuote: null,
    authorName: 'Dr. Halima Yusuf',
    authorCredentials: 'Infectious Disease & Stewardship Lead',
    imageUrl: '/src/assets/images/pillar_dialogue_stewardship_1798384365845.jpg',
    imageCaption:
      'Fig. 4 — Community antibiotic stewardship roundtable with clinicians, nurses, and neighborhood dispensers.',
    readingTime: '5 min read',
    featured: false,
    publishedAt: '2026-10-16T12:00:00.000Z',
  },
  {
    slug: 'clean-water-committees-cholera-mobilization',
    title: 'Rainy Season Preparedness: How Youth Water Committees Mobilized 40 Neighborhoods',
    section: 'dialogue',
    subPillar: 'community_mobilization',
    excerpt:
      'Rapid community mobilization turned borehole mapping, household chlorination training, and drain clearing into a coordinated seasonal shield against waterborne outbreaks.',
    bodyParagraphs: [
      'Two months ahead of peak rainfall, volunteer environmental health brigades mapped every shared well and market drainage channel across peri-urban settlements.',
      'By pairing youth mobilization with rapid oral rehydration corners at neighborhood hubs, communities reduced outbreak response time from days to hours.',
    ],
    pullQuote:
      'Preparedness is never an emergency siren; it is a neighborhood habit practiced before the first storm.',
    authorName: 'Tunde Adeyemi, MPH',
    authorCredentials: 'Environmental Health Mobilization Coordinator',
    imageUrl: '/src/assets/images/pillar_community_mobilization_1798384365372.jpg',
    imageCaption:
      'Fig. 5 — Youth environmental health volunteers auditing neighborhood water points ahead of seasonal rains.',
    readingTime: '4 min read',
    featured: false,
    publishedAt: '2026-10-04T09:15:00.000Z',
  },
  {
    slug: 'annual-community-medicine-grand-lecture-2026',
    title: 'Annual Public Health Lecture: Strengthening Resilient District Health Systems',
    section: 'lectures',
    subPillar: null,
    excerpt:
      'Keynote address exploring workforce retention, integrated disease surveillance, and community-owned health insurance across West African teaching hospitals.',
    bodyParagraphs: [
      'Delivered before medical residents, nursing leaders, and health commissioners, this year’s lecture traced five decades of community-oriented primary care and examined why integrated ward surveillance remains our sharpest early-warning tool.',
      'The full lecture outline covers practical financing reforms, rural residency rotations, and clinical governance benchmarks for district hospitals.',
    ],
    pullQuote:
      'Every resilient national health system is built upward from an empowered district clinic.',
    authorName: 'John Doe',
    authorCredentials: 'Editor-in-Chief & Professor of Community Medicine, ISTH',
    imageUrl: '/src/assets/images/lecture_hall_medicine_1798382036072.jpg',
    imageCaption:
      'Fig. 4 — Keynote public health lecture on community health systems strengthening.',
    readingTime: '11 min read',
    featured: false,
    publishedAt: '2026-11-02T14:00:00.000Z',
  },
  {
    slug: 'lecture-hypertension-screening-primary-care',
    title: 'Clinical Public Health Lecture: Task-Sharing Hypertension Care in Rural Clinics',
    section: 'lectures',
    subPillar: null,
    excerpt:
      'Evidence from stepped-care blood pressure protocols demonstrates how community health extension workers safely improve long-term medication adherence.',
    bodyParagraphs: [
      'Uncontrolled hypertension remains the silent driver of preventable cardiovascular mortality. This seminar walks clinicians through standardized blood pressure measurement, simplified drug titration algorithms, and monthly refill clubs.',
    ],
    pullQuote: null,
    authorName: 'Dr. Ngozi Eze',
    authorCredentials: 'Cardiovascular Epidemiology Unit',
    imageUrl: null,
    imageCaption: null,
    readingTime: '8 min read',
    featured: false,
    publishedAt: '2026-09-21T11:00:00.000Z',
  },
  {
    slug: 'lecture-one-health-zoonotic-surveillance-rural-belts',
    title: 'Departmental Lecture: One Health Surveillance and Early Lassa Fever Containment',
    section: 'lectures',
    subPillar: null,
    excerpt:
      'Linking veterinary field officers, primary clinic nurses, and hospital virology labs cuts diagnostic turnaround times and shields rural households during dry-season peaks.',
    bodyParagraphs: [
      'Emerging viral hemorrhagic fevers rarely respect administrative boundaries between human clinics, livestock markets, and household grain storage. Drawing on six years of collaborative field surveillance around Irrua and neighboring wards, this lecture examines how joint One Health case reviews detect clusters weeks earlier.',
      'Participants walk through community case definitions, safe sample transport protocols from peripheral primary health centers, and stigma-free household contact follow-up.',
    ],
    pullQuote:
      'Early warning succeeds when village health workers and laboratory teams speak the same reporting language.',
    authorName: 'Prof. Ehimare Okojie',
    authorCredentials: 'Infectious Disease & Outbreak Epidemiology, ISTH',
    imageUrl: null,
    imageCaption: null,
    readingTime: '9 min read',
    featured: false,
    publishedAt: '2026-08-14T10:00:00.000Z',
  },
  {
    slug: 'lecture-climate-resilience-urban-sanitation-planning',
    title: 'Grand Rounds Lecture: Climate Variability, Flood Preparedness, and Urban Sanitation',
    section: 'lectures',
    subPillar: null,
    excerpt:
      'How municipal health departments can pair seasonal rainfall forecasts with cholera prevention, vector control, and resilient clinic water systems.',
    bodyParagraphs: [
      'Shifts in seasonal rainfall intensity place unprecedented pressure on peri-urban drainage networks and shallow groundwater wells. This grand rounds lecture outlines practical vulnerability mapping for district medical officers.',
      'Key operational recommendations include pre-positioning oral rehydration therapy depots, elevating clinic solar backup batteries above flood lines, and training community environmental sanitation stewards.',
    ],
    pullQuote: null,
    authorName: 'Dr. Rukayat Balogun',
    authorCredentials: 'Environmental & Occupational Health Lecturer',
    imageUrl: null,
    imageCaption: null,
    readingTime: '7 min read',
    featured: false,
    publishedAt: '2026-07-09T13:30:00.000Z',
  },
  {
    slug: 'world-health-day-hypertension-diabetes-camp',
    title: 'World Health Day Commemoration: Free Screening & Nutrition Dialogue Across Five Markets',
    section: 'health_days',
    subPillar: null,
    excerpt:
      'More than 1,400 traders and elders received blood pressure, blood glucose, and BMI checks during this year’s World Health Day community outreach.',
    bodyParagraphs: [
      'To mark World Health Day, clinicians, medical students, and community volunteers brought portable screening stations directly into bustling open-air markets rather than waiting behind hospital gates.',
      'Nearly one in five adults screened had newly detected elevated blood pressure and were linked immediately to nearby primary health centers for follow-up care.',
    ],
    pullQuote:
      'Commemorative health days matter most when they leave lasting follow-up pathways behind.',
    authorName: 'ISTH Community Health Outreach Team',
    authorCredentials: 'Department of Public Health and Community Medicine',
    imageUrl: '/src/assets/images/health_day_observance_1798382036611.jpg',
    imageCaption:
      'Fig. 5 — Community nurses conducting free blood pressure checks during World Health Day.',
    readingTime: '5 min read',
    featured: false,
    publishedAt: '2026-04-07T08:30:00.000Z',
  },
  {
    slug: 'world-malaria-day-vector-control-dialogue',
    title: 'World Malaria Day: Seasonal Chemoprevention & Household Net Care Stories',
    section: 'health_days',
    subPillar: null,
    excerpt:
      'School health clubs and maternal clinics partnered on World Malaria Day to audit net longevity and promote early fever testing.',
    bodyParagraphs: [
      'Marking World Malaria Day under the theme of equitable access, ward volunteers paired rapid diagnostic demonstrations with household net repair workshops, emphasizing timely testing within 24 hours of fever onset.',
    ],
    pullQuote: null,
    authorName: 'Dr. Musa Danjuma',
    authorCredentials: 'Malaria Control & Prevention Desk',
    imageUrl: null,
    imageCaption: null,
    readingTime: '4 min read',
    featured: false,
    publishedAt: '2026-04-25T10:00:00.000Z',
  },
  {
    slug: 'world-immunization-week-catchup-clinics',
    title: 'World Immunization Week: Mobile Catch-Up Clinics Reach Remote Farming Settlements',
    section: 'health_days',
    subPillar: null,
    excerpt:
      'Coordinated outreach vans and community town criers helped 680 under-five children complete missed routine vaccinations during World Immunization Week.',
    bodyParagraphs: [
      'Distance and seasonal farm labor often pull caregivers away from fixed clinic schedules. During World Immunization Week, community health teams mapped hard-to-reach hamlets and held early-morning mobile sessions before families departed for the fields.',
      'By updating digital and paper child health cards on the spot and scheduling reminder calls with local focal persons, dropout rates across participating settlements fell sharply.',
    ],
    pullQuote:
      'Every immunization card updated under a village shade tree represents a protected childhood.',
    authorName: 'Dr. Evelyn Osagie',
    authorCredentials: 'Maternal & Child Health Outreach Lead, ISTH',
    imageUrl: null,
    imageCaption: null,
    readingTime: '5 min read',
    featured: false,
    publishedAt: '2026-04-30T09:00:00.000Z',
  },
  {
    slug: 'world-mental-health-day-youth-listening-circles',
    title: 'World Mental Health Day: Campus & Community Listening Circles Reduce Stigma',
    section: 'health_days',
    subPillar: null,
    excerpt:
      'Medical trainees, school counselors, and faith leaders joined forces on World Mental Health Day to normalize early psychological support.',
    bodyParagraphs: [
      'Emotional distress and caregiver burnout frequently go unspoken until crisis sets in. To commemorate World Mental Health Day, public health residents facilitated confidential listening circles across secondary schools and primary care centers.',
      'Participants learned practical stress-management tools, early warning signs of depression, and direct referral pathways to community mental health nurses.',
    ],
    pullQuote: null,
    authorName: 'Dr. Kemi Adewale',
    authorCredentials: 'Behavioral & Community Mental Health Unit',
    imageUrl: null,
    imageCaption: null,
    readingTime: '6 min read',
    featured: false,
    publishedAt: '2026-10-10T11:00:00.000Z',
  },
];

export const SEED_NMA_VIDEOS: Omit<NmaVideo, 'id'>[] = [
  {
    title: 'NMA Health Policy Forum: Universal Health Coverage & Community Financing',
    description:
      'Physicians and public health leaders examine practical pathways to expand health insurance enrolment for informal-sector families across Nigeria.',
    series: 'NMA TV Policy Roundtable',
    duration: '28:14',
    airedAt: 'Nov 2026',
    thumbnailUrl: '/src/assets/images/nma_tv_broadcast_studio_1798382037093.jpg',
    videoUrl: 'https://www.youtube.com/@NigerianMedicalAssociationtv',
  },
  {
    title: 'Presidential Address on Medical Workforce Welfare & Rural Primary Care',
    description:
      'Official Nigerian Medical Association broadcast highlighting collaborative efforts to retain doctors in underserved community facilities.',
    series: 'NMA TV Official Broadcast',
    duration: '16:40',
    airedAt: 'Oct 2026',
    thumbnailUrl: null,
    videoUrl: 'https://www.youtube.com/@NigerianMedicalAssociationtv',
  },
  {
    title: 'Public Awareness Special: Seasonal Outbreak Readiness & Hygiene',
    description:
      'Community physicians answer live viewer questions on clean water storage, oral rehydration, and early clinic presentation.',
    series: 'NMA TV Community Desk',
    duration: '21:05',
    airedAt: 'Sep 2026',
    thumbnailUrl: null,
    videoUrl: 'https://www.youtube.com/@NigerianMedicalAssociationtv',
  },
];

export const SEED_PUBLISHED_ARTICLES: Array<
  Omit<JournalSubmission, 'id' | 'authorUserId' | 'latestPayment'>
> = [
  {
    accessionCode: 'EJPHCM-2026-0401',
    clerkUserId: 'seed_author_1',
    authorEmail: 'research@isth-community.example',
    authorName: 'Dr. Blessing Ibhafidon',
    title:
      'Community Health Insurance Enrolment and Care-Seeking Behaviour Among Market Women in Edo Central',
    articleType: 'Original Research',
    authorsList: 'Blessing Ibhafidon, Osaze Ehigie, John Doe',
    affiliations: 'Department of Public Health and Community Medicine, ISTH, Irrua',
    abstract:
      'Background: Out-of-pocket healthcare spending remains a primary barrier to timely outpatient care among informal-sector women. Methods: A cross-sectional community survey of 420 market traders across four local markets evaluated insurance awareness, enrolment determinants, and utilization of accredited primary health centers. Results: Enrolment stood at 28.6%, strongly associated with cooperative group sensitization (aOR 3.4, 95% CI 2.1–5.6) and proximity to an accredited clinic. Conclusion: Collective market-association registration markedly accelerates financial protection and early care-seeking.',
    keywords: 'Community health insurance, primary health care, market women, financial protection',
    conflictOfInterest: 'None declared',
    r2ObjectKey: 'published/ejphcm-2026-0401.pdf',
    fileName: 'EJPHCM-2026-0401-Ibhafidon.pdf',
    fileMime: 'application/pdf',
    fileSize: 482190,
    status: 'published',
    editorNote: 'Accepted following editorial verification and APC settlement.',
    volume: 'Vol. 4',
    issue: 'Issue 2',
    pages: 'pp. 12–21',
    publishedAt: '2026-10-15T10:00:00.000Z',
    createdAt: '2026-09-01T10:00:00.000Z',
    updatedAt: '2026-10-15T10:00:00.000Z',
  },
  {
    accessionCode: 'EJPHCM-2026-0402',
    clerkUserId: 'seed_author_2',
    authorEmail: 'epidemiology@isth-community.example',
    authorName: 'Dr. Ibrahim Danladi',
    title:
      'Integrating Lassa Fever Risk Communication Into Routine Primary Care Antenatal Clinics: A Field Evaluation',
    articleType: 'Field Report',
    authorsList: 'Ibrahim Danladi, Grace Omoigui, Samuel Akpan',
    affiliations: 'Department of Public Health and Community Medicine, ISTH; State Disease Surveillance Unit',
    abstract:
      'Summary: Early symptom recognition and safe food storage counseling are critical in endemic rural belts. Over twelve months across fourteen primary health facilities, embedding three-minute visual counselling guides during routine antenatal visits improved household rodent-proofing knowledge from 41% to 84% without extending clinic wait times.',
    keywords: 'Lassa fever, risk communication, antenatal care, community medicine',
    conflictOfInterest: 'None declared',
    r2ObjectKey: 'published/ejphcm-2026-0402.pdf',
    fileName: 'EJPHCM-2026-0402-Danladi.pdf',
    fileMime: 'application/pdf',
    fileSize: 391400,
    status: 'published',
    editorNote: 'Accepted for Vol. 4 Issue 2.',
    volume: 'Vol. 4',
    issue: 'Issue 2',
    pages: 'pp. 22–28',
    publishedAt: '2026-10-15T10:00:00.000Z',
    createdAt: '2026-09-12T10:00:00.000Z',
    updatedAt: '2026-10-15T10:00:00.000Z',
  },
  {
    accessionCode: 'EJPHCM-2026-0403',
    clerkUserId: 'seed_author_3',
    authorEmail: 'policy@isth-community.example',
    authorName: 'Prof. Folake Adebisi',
    title:
      'Task-Shifting Non-Communicable Disease Screening to Community Health Extension Workers: A Five-Year Review',
    articleType: 'Review',
    authorsList: 'Folake Adebisi, Kenneth Okoro',
    affiliations: 'College of Medicine & Department of Community Medicine, ISTH',
    abstract:
      'Objective: To synthesize West African implementation studies evaluating blood pressure and glycemic screening led by Community Health Extension Workers (CHEWs). Findings: Across 18 evaluated programs, protocol-guided CHEW screening achieved >90% concordance with physician diagnostic thresholds while doubling 6-month follow-up retention when paired with monthly community refill groups.',
    keywords: 'Task-shifting, hypertension, CHEWs, primary healthcare, systematic review',
    conflictOfInterest: 'None declared',
    r2ObjectKey: 'published/ejphcm-2026-0403.pdf',
    fileName: 'EJPHCM-2026-0403-Adebisi.pdf',
    fileMime: 'application/pdf',
    fileSize: 615200,
    status: 'published',
    editorNote: 'Published open access.',
    volume: 'Vol. 4',
    issue: 'Issue 1',
    pages: 'pp. 4–11',
    publishedAt: '2026-06-20T10:00:00.000Z',
    createdAt: '2026-05-10T10:00:00.000Z',
    updatedAt: '2026-06-20T10:00:00.000Z',
  },
];
