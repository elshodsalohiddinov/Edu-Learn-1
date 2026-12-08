// ULTRA 5.0 API'lari: savol-javob, testlar, sertifikatlar, sharhlar, materiallar, bildirishnomalar, AI, statistika
import { api, ApiError, dataOf, unwrap } from './api';

// AI javobini oqim bilan o'qish (Server-Sent Events, POST). axios brauzerda oqimni bo'laklab bermaydi — shuning uchun fetch.
// onDelta(matn bo'lagi), onTool() — sayt bazasidan qidirilmoqda. Natija — /ai/chat bilan bir xil obyekt.
async function chatStream(body, { signal, onDelta, onTool } = {}) {
  let res;
  try {
    res = await fetch(`${api.defaults.baseURL}/ai/chat/stream`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError(0, "Server bilan aloqa yo'q. Internetni tekshiring.");
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    if (!data?.message && res.status >= 500) throw new ApiError(res.status, "Server vaqtincha ishlamayapti. Bir ozdan keyin qayta urinib ko'ring.", [], 'SERVER_DOWN');
    throw new ApiError(res.status, data?.message || 'Xatolik yuz berdi', data?.errors || [], data?.code);
  }
  // Proksi oqimni JSON'ga aylantirgan bo'lsa (kamdan-kam) — oddiy javob sifatida o'qiymiz
  if (!res.body || !(res.headers.get('content-type') || '').includes('text/event-stream')) return (await res.json())?.data;

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let result = null;
  const handle = (block) => {
    const line = block.split('\n').find((l) => l.startsWith('data: '));
    if (!line) return;
    let ev;
    try { ev = JSON.parse(line.slice(6)); } catch { return; }
    if (ev.t === 'delta') onDelta?.(ev.v);
    else if (ev.t === 'tool') onTool?.();
    else if (ev.t === 'done') result = ev.data;
    else if (ev.t === 'error') throw new ApiError(ev.status || 500, ev.message || 'Xatolik yuz berdi', [], ev.code);
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      handle(buf.slice(0, i));
      buf = buf.slice(i + 2);
    }
  }
  if (buf.trim()) handle(buf);
  if (!result) throw new ApiError(0, "Aloqa uzilib qoldi. Qayta urinib ko'ring.", [], 'STREAM_CUT');
  return result;
}

export const qaApi = {
  list: (lessonId, params) => api.get(`/lessons/${lessonId}/questions`, { params }).then(unwrap),
  ask: (lessonId, text) => api.post(`/lessons/${lessonId}/questions`, { text }).then(dataOf),
  edit: (id, text) => api.patch(`/questions/${id}`, { text }).then(dataOf),
  remove: (id) => api.delete(`/questions/${id}`),
  moderate: (id, status) => api.patch(`/questions/${id}/status`, { status }).then(dataOf),
  answer: (id, text) => api.post(`/questions/${id}/answers`, { text }).then(dataOf),
  editAnswer: (id, text) => api.patch(`/answers/${id}`, { text }).then(dataOf),
  removeAnswer: (id) => api.delete(`/answers/${id}`),
  moderateAnswer: (id, status) => api.patch(`/answers/${id}/status`, { status }).then(dataOf),
  inbox: (params) => api.get('/teacher/questions', { params }).then(unwrap),
};

export const quizApi = {
  forCourse: (courseId) => api.get(`/courses/${courseId}/quizzes`).then(unwrap),
  teacherList: () => api.get('/teacher/quizzes').then(dataOf),
  manage: (id) => api.get(`/quizzes/${id}/manage`).then(dataOf),
  create: (courseId, body) => api.post(`/courses/${courseId}/quizzes`, body).then(dataOf),
  update: (id, body) => api.put(`/quizzes/${id}`, body).then(dataOf),
  remove: (id) => api.delete(`/quizzes/${id}`),
  start: (id) => api.post(`/quizzes/${id}/start`).then(dataOf),
  submit: (id, body) => api.post(`/quizzes/${id}/submit`, body).then(dataOf),
  myQuizzes: () => api.get('/students/me/quizzes').then(dataOf),
};

export const certificatesApi = {
  mine: () => api.get('/certificates/me').then(dataOf),
  status: (courseId) => api.get(`/courses/${courseId}/certificate`).then(dataOf),
  claim: (courseId) => api.post(`/courses/${courseId}/certificate`).then(dataOf),
  verify: (code) => api.get(`/certificates/verify/${encodeURIComponent(code)}`).then(dataOf),
  pdfUrl: (code) => `/api/v1/certificates/${encodeURIComponent(code)}/pdf`,
};

export const reviewsApi = {
  list: (courseId, params) => api.get(`/courses/${courseId}/reviews`, { params }).then(unwrap),
  save: (courseId, body) => api.put(`/courses/${courseId}/review`, body).then(dataOf),
  removeMine: (courseId) => api.delete(`/courses/${courseId}/review`),
  moderate: (id, status) => api.patch(`/reviews/${id}/status`, { status }).then(dataOf),
};

export const materialsApi = {
  list: (lessonId) => api.get(`/lessons/${lessonId}/materials`).then(dataOf),
  addLink: (lessonId, body) => api.post(`/lessons/${lessonId}/materials/link`, body).then(dataOf),
  upload: (lessonId, formData, onUploadProgress) => api.post(`/lessons/${lessonId}/materials/file`, formData, { onUploadProgress, timeout: 120000 }).then(dataOf),
  remove: (id) => api.delete(`/materials/${id}`),
  downloadUrl: (id) => `/api/v1/materials/${id}/download`,
};

export const notificationsApi = {
  list: (params) => api.get('/notifications', { params }).then(unwrap),
  count: () => api.get('/notifications/unread-count').then(dataOf),
  read: (id) => api.patch(`/notifications/${id}/read`).then(dataOf),
  readAll: () => api.post('/notifications/read-all').then(dataOf),
};

export const aiApi = {
  status: () => api.get('/ai/status').then(dataOf),
  chat: (body, signal) => api.post('/ai/chat', body, { signal, timeout: 100000 }).then(dataOf),
  chatStream,
};

export const statsApi = {
  student: () => api.get('/stats/student').then(dataOf),
  teacher: () => api.get('/stats/teacher').then(dataOf),
  admin: () => api.get('/admin/stats').then(dataOf),
};

export const emailApi = {
  verify: (token) => api.post('/auth/verify-email', { token }).then(dataOf),
  resend: () => api.post('/auth/resend-verification').then(dataOf),
};
