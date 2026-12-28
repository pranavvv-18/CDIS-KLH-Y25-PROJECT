import type { GrievanceDetail } from '@/types'
import type { GrievanceService } from '../contracts'
import { http, toForm } from './client'

export const httpGrievanceService: GrievanceService = {
  list: (params) => http.get('/grievances', { ...params }),
  get: (id) => http.get(`/grievances/${encodeURIComponent(id)}`),
  create({ attachments, ...fields }, onProgress) {
    return http.form<GrievanceDetail>('/grievances', toForm(fields, attachments), onProgress)
  },
  act(id, action) {
    const path = `/grievances/${id}/actions`
    if (action.type !== 'PROVIDE_INFO') return http.post(path, action)
    const { attachments, ...fields } = action
    return attachments.length ? http.form(path, toForm(fields, attachments)) : http.post(path, fields)
  },
  addRemark: (id, req) => http.post(`/grievances/${id}/remarks`, req),
  setPriority: (id, priority) => http.patch(`/grievances/${id}`, { priority }),
  getAttachmentUrl: async (id) => (await http.get<{ url: string }>(`/attachments/${id}/url`)).url,
}
