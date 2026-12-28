/** Form schemas shared by every form, so validation reads the same everywhere. */
import { z } from 'zod'
import { ORGANISATION } from '@/config/organisation'
import { PRIORITIES, ROLES } from '@/types'

const workEmail = z
  .string()
  .trim()
  .min(1, 'Enter your work email.')
  .pipe(z.email('Enter a valid email address.'))
  .refine((v) => v.toLowerCase().endsWith(`@${ORGANISATION.emailDomain}`), `Use an email ending in @${ORGANISATION.emailDomain}.`)

const fullName = z.string().trim().min(3, 'Enter the full name.').max(80, 'Keep the name under 80 characters.')
const employeeCode = z.string().trim().regex(/^[A-Za-z]{2,6}-\d{3,6}$/, 'Use the format DEMO-2045.')
const designation = z.string().trim().min(2, 'Enter a job title.').max(60, 'Keep the job title under 60 characters.')
const departmentId = z.string().min(1, 'Choose a department.')
const locationId = z.string().min(1, 'Choose a work location.')
const phone = z
  .string()
  .trim()
  .refine((v) => v === '' || /^[+\d][\d\s-]{7,18}$/.test(v), 'Enter a valid phone number, or leave it empty.')

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email address.').pipe(z.email('Enter a valid email address.')),
  password: z.string().min(1, 'Enter your password.'),
  rememberMe: z.boolean(),
})
export type LoginValues = z.infer<typeof loginSchema>

const password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .regex(/[A-Za-z]/, 'Include at least one letter.')
  .regex(/\d/, 'Include at least one number.')

const passwordsMatch = (v: { newPassword: string; confirmPassword: string }) => v.newPassword === v.confirmPassword
const mismatch = { message: 'Passwords do not match.', path: ['confirmPassword'] }

export const registerSchema = z
  .object({ fullName, email: workEmail, employeeCode, designation, departmentId, locationId, newPassword: password, confirmPassword: z.string().min(1, 'Enter the password again.') })
  .refine(passwordsMatch, mismatch)
export type RegisterValues = z.infer<typeof registerSchema>

export const forgotSchema = z.object({ email: workEmail })
export type ForgotValues = z.infer<typeof forgotSchema>

export const resetSchema = z.object({ newPassword: password, confirmPassword: z.string().min(1, 'Enter the password again.') }).refine(passwordsMatch, mismatch)
export type ResetValues = z.infer<typeof resetSchema>

export const grievanceSchema = z.object({
  title: z.string().trim().min(8, 'Write a title of at least 8 characters.').max(100, 'Keep the title under 100 characters.'),
  categoryId: z.string().min(1, 'Choose a category.'),
  departmentId,
  locationId,
  description: z
    .string()
    .trim()
    .min(30, 'Describe what happened in at least 30 characters.')
    .max(2000, 'Keep the description under 2,000 characters.'),
  priority: z.enum(PRIORITIES),
  isConfidential: z.boolean(),
})
export type GrievanceValues = z.infer<typeof grievanceSchema>

export const departmentSchema = z.object({
  code: z.string().trim().regex(/^[A-Za-z]{2,6}$/, 'Use 2 to 6 letters.'),
  name: z.string().trim().min(3, 'Enter a department name.').max(60, 'Keep the name under 60 characters.'),
  description: z.string().trim().max(200, 'Keep the description under 200 characters.'),
  isActive: z.boolean(),
})
export type DepartmentValues = z.infer<typeof departmentSchema>

export const locationSchema = z.object({
  name: z.string().trim().min(3, 'Enter a location name.').max(60, 'Keep the name under 60 characters.'),
  description: z.string().trim().max(200, 'Keep the description under 200 characters.'),
  isActive: z.boolean(),
})
export type LocationValues = z.infer<typeof locationSchema>

export const categorySchema = z.object({
  name: z.string().trim().min(3, 'Enter a category name.').max(60, 'Keep the name under 60 characters.'),
  description: z.string().trim().max(200, 'Keep the description under 200 characters.'),
  responsibleDepartmentId: z.string(),
  isActive: z.boolean(),
})
export type CategoryValues = z.infer<typeof categorySchema>

export const userSchema = z.object({ role: z.enum(ROLES), fullName, email: workEmail, phone, employeeCode, designation, departmentId, locationId })
export type UserValues = z.infer<typeof userSchema>

export const profileSchema = z.object({ fullName, phone, locationId })
export type ProfileValues = z.infer<typeof profileSchema>

export const passwordChangeSchema = z
  .object({ currentPassword: z.string().min(1, 'Enter your current password.'), newPassword: password, confirmPassword: z.string().min(1, 'Enter the new password again.') })
  .refine(passwordsMatch, mismatch)
export type PasswordChangeValues = z.infer<typeof passwordChangeSchema>
