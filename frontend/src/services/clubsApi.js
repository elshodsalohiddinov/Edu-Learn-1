// To'garaklar API (backend: src/routes/clubs.js)
import { api, dataOf, unwrap } from './api';

export const clubsApi = {
  list: (params) => api.get('/clubs', { params }).then(unwrap),
  get: (slug) => api.get(`/clubs/${slug}`).then(dataOf),
  apply: (id, body) => api.post(`/clubs/${id}/applications`, body).then(dataOf),
  // Talaba
  mine: () => api.get('/my/club-applications').then(dataOf),
  cancelMine: (id) => api.post(`/my/club-applications/${id}/cancel`).then(dataOf),
  // O'qituvchi
  teacherClubs: () => api.get('/teacher/clubs').then(dataOf),
  teacherUpdate: (id, body) => api.patch(`/teacher/clubs/${id}`, body).then(dataOf),
  teacherApplications: (params) => api.get('/teacher/club-applications', { params }).then(unwrap),
  teacherDecide: (id, body) => api.patch(`/teacher/club-applications/${id}/status`, body).then(dataOf),
  // Admin
  adminClubs: (params) => api.get('/admin/clubs', { params }).then(unwrap),
  adminCreate: (body) => api.post('/admin/clubs', body).then(dataOf),
  adminUpdate: (id, body) => api.patch(`/admin/clubs/${id}`, body).then(dataOf),
  adminRemove: (id) => api.delete(`/admin/clubs/${id}`).then(dataOf),
  adminApplications: (params) => api.get('/admin/club-applications', { params }).then(unwrap),
  adminDecide: (id, body) => api.patch(`/admin/club-applications/${id}/status`, body).then(dataOf),
  adminStats: () => api.get('/admin/clubs/statistics').then(dataOf),
};
