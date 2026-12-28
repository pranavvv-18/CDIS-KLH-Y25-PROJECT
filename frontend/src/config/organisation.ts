/**
 * Single-organisation configuration. The application serves one organisation;
 * there is no tenant model. Aparna Enterprises Limited is the case-study
 * organisation for an academic prototype. Nothing here is official branding.
 */
export const ORGANISATION = {
  name: 'Aparna Enterprises Limited',
  shortName: 'AEL',
  location: 'Hyderabad, Telangana, India',
  /** Reserved `.example` domain, so no real mailbox can ever be implied. */
  emailDomain: 'ael-demo.example',
} as const

export const PRODUCT = {
  name: 'Aparna Grievance Management System',
  subtitle: 'Employee Grievance & Resolution Portal',
  project: 'Cloud-Based Employee Grievance Management System',
  course: 'Cloud Infrastructure and Services (25CS2206E)',
  academicYear: 'A.Y. 2026–2027',
  team: ['Samrat Reddy', 'Vaka Pranav', 'S. Ashwanth Reddy'],
  guide: 'Dr. S. Vinay Kumar',
  disclaimer: 'Academic prototype. Not an official Aparna Enterprises product.',
} as const

/** Upload rules shared by the forms, the validator and the docs. */
export const UPLOAD_RULES = {
  maxFiles: 5,
  maxFileBytes: 5 * 1024 * 1024,
  accept: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  acceptLabel: 'JPG, PNG, WebP or PDF',
} as const

/**
 * Where a handler can escalate. Illustrative names for the demo, not AEL's
 * real reporting structure. In this build every escalation is decided on the
 * administrator's Escalations page.
 */
export const ESCALATION_AUTHORITIES = [
  'Department head',
  'HR grievance committee',
  'Safety committee',
  'Senior management review',
] as const
