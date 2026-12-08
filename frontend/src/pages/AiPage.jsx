// Eski "AI yordamchi" sahifasi (/student/ai, /teacher/ai) o'rniga endi sayt bo'ylab o'ng burchakdagi "AI ustoz" ishlaydi.
// Eski havolalar buzilmasin: panelga yo'naltiriladi va AI ustoz ochiladi.
import { useEffect } from 'react';
import { Navigate } from 'react-router';
import { useAuth, HOME_BY_ROLE } from '../contexts/AuthContext';
import { openAiTutor } from '../components/AiWidget';

export default function AiPage() {
  const { user } = useAuth();
  // Navigate darhol bu komponentni o'chiradi — taymer ataylab bekor qilinmaydi
  useEffect(() => { setTimeout(() => openAiTutor(), 150); }, []);
  return <Navigate to={HOME_BY_ROLE[user?.role] || '/'} replace />;
}
