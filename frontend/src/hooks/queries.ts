/**
 * TanStack Query bindings for every service call. Components use these hooks;
 * they never call services or touch mock data directly.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/services'
import type {
  AddRemarkRequest,
  AssignRequest,
  CategoryInput,
  CreateGrievanceRequest,
  DepartmentInput,
  GrievanceAction,
  GrievanceDetail,
  GrievanceListParams,
  LocationInput,
  Priority,
  ProgressCallback,
  ReportParams,
  UpdateProfileRequest,
  UserInput,
  UserListParams,
} from '@/types'

/** After any change, refresh everything on screen: lists, counts, notifications and analytics all move together. */
function useRefreshAll() {
  const qc = useQueryClient()
  return (detail?: GrievanceDetail) => {
    if (detail) qc.setQueryData(['grievances', 'detail', detail.id], detail)
    void qc.invalidateQueries()
  }
}

// ---- Grievances ----------------------------------------------------------------

export function useGrievances(params: GrievanceListParams) {
  return useQuery({ queryKey: ['grievances', 'list', params], queryFn: () => api.grievances.list(params), placeholderData: keepPreviousData })
}

export function useGrievance(id: string) {
  return useQuery({ queryKey: ['grievances', 'detail', id], queryFn: () => api.grievances.get(id), retry: false })
}

export function useCreateGrievance() {
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: ({ req, onProgress }: { req: CreateGrievanceRequest; onProgress?: ProgressCallback }) => api.grievances.create(req, onProgress),
    onSuccess: refresh,
  })
}

export function useGrievanceAction(id: string) {
  const refresh = useRefreshAll()
  return useMutation({ mutationFn: (action: GrievanceAction) => api.grievances.act(id, action), onSuccess: refresh })
}

export function useAddRemark(id: string) {
  const refresh = useRefreshAll()
  return useMutation({ mutationFn: (req: AddRemarkRequest) => api.grievances.addRemark(id, req), onSuccess: refresh })
}

export function useSetPriority(id: string) {
  const refresh = useRefreshAll()
  return useMutation({ mutationFn: (priority: Priority) => api.grievances.setPriority(id, priority), onSuccess: refresh })
}

export function useAttachmentUrl() {
  return useMutation({ mutationFn: (attachmentId: string) => api.grievances.getAttachmentUrl(attachmentId) })
}

// ---- Assignments -----------------------------------------------------------------

export function useAssign(id: string) {
  const refresh = useRefreshAll()
  return useMutation({ mutationFn: (req: AssignRequest) => api.assignments.assign(id, req), onSuccess: refresh })
}

export function useWorkload(enabled = true) {
  return useQuery({ queryKey: ['workload'], queryFn: () => api.assignments.workload(), enabled })
}

// ---- Setup data --------------------------------------------------------------------

export function useCategories() {
  return useQuery({ queryKey: ['categories'], queryFn: () => api.categories.list(), staleTime: 60_000 })
}

export function useDepartments() {
  return useQuery({ queryKey: ['departments'], queryFn: () => api.departments.list(), staleTime: 60_000 })
}

export function useLocations() {
  return useQuery({ queryKey: ['locations'], queryFn: () => api.locations.list(), staleTime: 60_000 })
}

export function useSaveCategory() {
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: CategoryInput }) => (id ? api.categories.update(id, input) : api.categories.create(input)),
    onSuccess: () => refresh(),
  })
}

export function useSaveDepartment() {
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: DepartmentInput }) => (id ? api.departments.update(id, input) : api.departments.create(input)),
    onSuccess: () => refresh(),
  })
}

export function useSaveLocation() {
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: LocationInput }) => (id ? api.locations.update(id, input) : api.locations.create(input)),
    onSuccess: () => refresh(),
  })
}

// ---- Users -------------------------------------------------------------------------

export function useUsers(params: UserListParams) {
  return useQuery({ queryKey: ['users', params], queryFn: () => api.users.list(params), placeholderData: keepPreviousData })
}

export function useSaveUser() {
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: UserInput }) => (id ? api.users.update(id, input) : api.users.create(input)),
    onSuccess: () => refresh(),
  })
}

export function useSetUserActive() {
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => api.users.setActive(id, isActive),
    onSuccess: () => refresh(),
  })
}

// ---- Notifications --------------------------------------------------------------------

export function useNotifications() {
  return useQuery({ queryKey: ['notifications'], queryFn: () => api.notifications.list() })
}

export function useMarkNotifications() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string | 'all') => (id === 'all' ? api.notifications.markAllRead() : api.notifications.markRead(id)),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] }),
  })
}

// ---- Analytics -----------------------------------------------------------------------

export function useMyTotals() {
  return useQuery({ queryKey: ['analytics', 'me'], queryFn: () => api.analytics.myTotals() })
}

export function useAdminDashboard() {
  return useQuery({ queryKey: ['analytics', 'dashboard'], queryFn: () => api.analytics.dashboard() })
}

export function useReport(params: ReportParams) {
  return useQuery({ queryKey: ['analytics', 'report', params], queryFn: () => api.analytics.report(params), placeholderData: keepPreviousData })
}

export function useActivity(limit = 8) {
  return useQuery({ queryKey: ['activity', limit], queryFn: () => api.analytics.activity(limit) })
}

// ---- Account -----------------------------------------------------------------------------

export function useRegistrationOptions() {
  return useQuery({ queryKey: ['registration-options'], queryFn: () => api.auth.registrationOptions() })
}

export function useUpdateProfile() {
  return useMutation({ mutationFn: (req: UpdateProfileRequest) => api.auth.updateProfile(req) })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (v: { currentPassword: string; newPassword: string }) => api.auth.changePassword(v.currentPassword, v.newPassword),
  })
}

export function useResetDemo() {
  return useMutation({ mutationFn: () => api.demo.reset() })
}
