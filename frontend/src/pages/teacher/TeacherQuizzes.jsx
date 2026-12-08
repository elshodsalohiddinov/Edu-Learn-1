// O'qituvchi: testlar (yaratish, tahrirlash, nashr qilish, o'chirish).
// Har bir savolda 4 ta variant va aynan bitta to'g'ri javob (server ham tekshiradi).
// Talabalar topshirgan testning savollarini o'zgartirib bo'lmaydi — server 409 qaytaradi, biz buni tushuntiramiz.
import { useState } from 'react';
import toast from 'react-hot-toast';
import { ClipboardCheck, Eye, EyeOff, Pencil, Plus, Trash2, Award } from 'lucide-react';
import { EmptyState, ErrorState, PageHeader, Spinner } from '../../components/ui';
import { Modal, useConfirm } from '../../components/Modal';
import { useFetch, useTitle } from '../../hooks/useFetch';
import { quizApi } from '../../services/ultraApi';
import { teacherApi } from '../../services/coursesApi';
import { cn } from '../../utils/format';

const emptyQuestion = () => ({ text: '', options: [0, 1, 2, 3].map((i) => ({ text: '', isCorrect: i === 0 })) });
const emptyQuiz = () => ({ title: '', description: '', passPercent: 70, maxAttempts: 3, timeLimitMinutes: '', isFinal: false, isPublished: false, questions: [emptyQuestion()] });

function QuizEditor({ open, onClose, courses, initial, onSaved }) {
  const [courseId, setCourseId] = useState(initial?.courseId ? String(initial.courseId) : String(courses[0]?.id || ''));
  const [q, setQ] = useState(() => (initial ? {
    ...initial,
    timeLimitMinutes: initial.timeLimitMinutes ?? '',
    questions: initial.questions.map((x) => ({ text: x.text, options: x.options.map(({ text, isCorrect }) => ({ text, isCorrect })) })),
  } : emptyQuiz()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = initial?.attemptCount > 0;

  const set = (patch) => setQ((s) => ({ ...s, ...patch }));
  const setQuestion = (i, patch) => setQ((s) => ({ ...s, questions: s.questions.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  const setOption = (i, k, patch) => setQuestion(i, { options: q.questions[i].options.map((o, j) => (j === k ? { ...o, ...patch } : o)) });
  const setCorrect = (i, k) => setQuestion(i, { options: q.questions[i].options.map((o, j) => ({ ...o, isCorrect: j === k })) });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const body = {
      title: q.title, description: q.description, passPercent: Number(q.passPercent), maxAttempts: Number(q.maxAttempts),
      timeLimitMinutes: q.timeLimitMinutes === '' ? null : Number(q.timeLimitMinutes), isFinal: q.isFinal, isPublished: q.isPublished,
      questions: q.questions,
    };
    setBusy(true);
    try {
      if (initial) await quizApi.update(initial.id, body); else await quizApi.create(Number(courseId), body);
      toast.success(initial ? 'Test saqlandi' : 'Test yaratildi');
      onSaved();
      onClose();
    } catch (err) {
      setError(err.errors?.length ? err.errors.map((x) => `${x.path || ''} ${x.message}`.trim()).slice(0, 4).join('; ') : err.message);
    } finally {
      setBusy(false);
    }
  };

