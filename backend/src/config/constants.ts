export const CATEGORIES = [
  'admission',
  'academic',
  'library',
  'hospital',
  'placement',
  'examination',
] as const;

export type CategoryId = (typeof CATEGORIES)[number];

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  shortName: string;
  description: string;
  exampleQuestion: string;
  departmentContact: string;
}

export const CATEGORY_META: Record<CategoryId, CategoryMeta> = {
  admission: {
    id: 'admission',
    name: 'Admission Enquiry',
    shortName: 'Admissions',
    description: 'Eligibility, courses, fee structure, required documents, deadlines & scholarships.',
    exampleQuestion: 'What is the admission procedure and fee structure for B.Tech CSE?',
    departmentContact: 'Admissions Office (admissions@cit-demo.edu)',
  },
  academic: {
    id: 'academic',
    name: 'Student Academic Information',
    shortName: 'Academics',
    description: 'Syllabus, attendance policy, academic regulations, calendar & internal assessment.',
    exampleQuestion: 'What is the minimum attendance requirement to appear for semester exams?',
    departmentContact: 'Academic Section (academics@cit-demo.edu)',
  },
  library: {
    id: 'library',
    name: 'Library Assistance',
    shortName: 'Library',
    description: 'Timings, borrowing limits, book availability, late fines & digital resources.',
    exampleQuestion: 'What are the library timings and late return fine per day?',
    departmentContact: 'Central Library (library@cit-demo.edu)',
  },
  hospital: {
    id: 'hospital',
    name: 'Hospital Appointment Enquiry',
    shortName: 'Hospital',
    description: 'Departments, OPD timings, appointment booking procedure & contacts (admin info only).',
    exampleQuestion: 'What are the OPD timings and how do I book a hospital appointment?',
    departmentContact: 'CIT Campus Health Center (hospital@cit-demo.edu)',
  },
  placement: {
    id: 'placement',
    name: 'Campus Placement Information',
    shortName: 'Placements',
    description: 'Eligibility criteria, visiting companies, statistics, training & internships.',
    exampleQuestion: 'What are the placement eligibility criteria and average package?',
    departmentContact: 'Training & Placement Cell (placements@cit-demo.edu)',
  },
  examination: {
    id: 'examination',
    name: 'Examination FAQ',
    shortName: 'Examinations',
    description: 'Registration, hall tickets, timetables, backlog rules, revaluation & results.',
    exampleQuestion: 'How do I download my hall ticket and apply for revaluation?',
    departmentContact: 'Controller of Examinations (exams@cit-demo.edu)',
  },
};

export const NO_INFO_FALLBACK_MESSAGE =
  "I couldn't find this information in the available college documents. Please contact the concerned department.";

export const HOSPITAL_DISCLAIMER =
  'Note: I can only provide administrative hospital appointment and department information, not medical diagnoses or treatment advice.';

export const GENERAL_DISCLAIMER =
  'AI-generated response based on available CIT demonstration documents. Official college notices always take priority.';

export const ALLOWED_MIME_TYPES: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'text/plain': '.txt',
  'text/markdown': '.md',
};

export const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md'];
