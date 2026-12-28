import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter } from 'react-router'
import { Skeleton } from '@/components/ui/skeleton'
import { AssignmentsPage } from '@/features/admin/assignments-page'
import { EscalationsPage } from '@/features/admin/escalations-page'
import { ForgotPasswordPage } from '@/features/auth/forgot-password-page'
import { RedirectIfSignedIn, RequireRole, RootRedirect } from '@/features/auth/guards'
import { LoginPage } from '@/features/auth/login-page'
import { RegisterPage } from '@/features/auth/register-page'
import { ResetPasswordPage } from '@/features/auth/reset-password-page'
import { EmployeeDashboard } from '@/features/employee/employee-dashboard'
import { SubmitGrievancePage } from '@/features/employee/submit-grievance-page'
import { GrievanceDetailPage } from '@/features/grievances/grievance-detail-page'
import { AdminGrievancesPage, HandlerGrievancesPage, MyGrievancesPage } from '@/features/grievances/grievance-list-pages'
import { HandlerDashboard } from '@/features/handler/handler-dashboard'
import { NotificationsPage } from '@/features/notifications/notifications-page'
import { ProfilePage } from '@/features/profile/profile-page'
import { CategoriesPage } from '@/features/setup/categories-page'
import { DepartmentsPage } from '@/features/setup/departments-page'
import { UsersPage } from '@/features/users/users-page'
import { AppShell } from '@/layouts/app-shell'
import { AuthLayout } from '@/layouts/auth-layout'
import { ErrorPage } from './error-page'
import { NotFoundPage } from './not-found-page'

// Chart-heavy pages load on demand to keep the first load small.
const AdminDashboard = lazy(() => import('@/features/admin/admin-dashboard').then((m) => ({ default: m.AdminDashboard })))
const AnalyticsPage = lazy(() => import('@/features/analytics/analytics-page').then((m) => ({ default: m.AnalyticsPage })))

function Deferred({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div role="status" aria-label="Loading page" className="space-y-5">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-28" />
          <Skeleton className="h-80" />
        </div>
      }
    >
      {children}
    </Suspense>
  )
}

const account = [
  { path: 'notifications', element: <NotificationsPage /> },
  { path: 'profile', element: <ProfilePage /> },
]

export const router = createBrowserRouter([
  {
    errorElement: <ErrorPage />,
    children: [
      { path: '/', element: <RootRedirect /> },
      {
        element: <RedirectIfSignedIn />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              { path: '/login', element: <LoginPage /> },
              { path: '/register', element: <RegisterPage /> },
              { path: '/forgot-password', element: <ForgotPasswordPage /> },
              { path: '/reset-password', element: <ResetPasswordPage /> },
            ],
          },
        ],
      },
      {
        path: '/employee',
        element: <RequireRole role="employee" />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, element: <EmployeeDashboard /> },
              { path: 'grievances', element: <MyGrievancesPage /> },
              { path: 'grievances/new', element: <SubmitGrievancePage /> },
              { path: 'grievances/:id', element: <GrievanceDetailPage /> },
              ...account,
            ],
          },
        ],
      },
      {
        path: '/handler',
        element: <RequireRole role="handler" />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, element: <HandlerDashboard /> },
              { path: 'grievances', element: <HandlerGrievancesPage /> },
              { path: 'grievances/:id', element: <GrievanceDetailPage /> },
              ...account,
            ],
          },
        ],
      },
      {
        path: '/admin',
        element: <RequireRole role="admin" />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, element: <Deferred><AdminDashboard /></Deferred> },
              { path: 'grievances', element: <AdminGrievancesPage /> },
              { path: 'grievances/:id', element: <GrievanceDetailPage /> },
              { path: 'assignments', element: <AssignmentsPage /> },
              { path: 'escalations', element: <EscalationsPage /> },
              { path: 'analytics', element: <Deferred><AnalyticsPage /></Deferred> },
              { path: 'departments', element: <DepartmentsPage /> },
              { path: 'categories', element: <CategoriesPage /> },
              { path: 'users', element: <UsersPage /> },
              ...account,
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
