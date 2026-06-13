import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

export interface ExamQuestion {
  id: string;
  question: string;
  que_trans: string;
  option1: string;
  option2: string;
  option3: string;
  option4: string;
  option1t: string;
  option2t: string;
  option3t: string;
  option4t: string;
  photo?: string | null;
  given_ans: string | null;
}

export interface ExamInfo {
  id: string;
  exam_title: string;
  exam_type: string;
  exam_lang: string;
  exam_duration: number;  // minutes
  mark_per_que: number;
}

export interface ScheduleInfo {
  id: string;
  schedule_name: string;
  scheduled_time: string;
  exam_id: string;
}

interface ExamState {
  questions: ExamQuestion[];
  timeLeft: number;           // seconds remaining
  examInfo: ExamInfo | null;
  scheduleInfo: ScheduleInfo | null;
  isStarted: boolean;
}

const STORAGE_KEY = 'examinfo';

const loadExamFromStorage = (): Partial<ExamState> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {};
};

const savedExam = loadExamFromStorage();

const initialState: ExamState = {
  questions: savedExam.questions || [],
  timeLeft: savedExam.timeLeft || 0,
  examInfo: savedExam.examInfo || null,
  scheduleInfo: savedExam.scheduleInfo || null,
  isStarted: false,
};

// Fisher-Yates shuffle
function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const examSlice = createSlice({
  name: 'exam',
  initialState,
  reducers: {
    initExam: (
      state,
      action: PayloadAction<{
        questions: Omit<ExamQuestion, 'given_ans'>[];
        examInfo: ExamInfo;
        scheduleInfo: ScheduleInfo;
      }>
    ) => {
      const { questions, examInfo, scheduleInfo } = action.payload;
      // Shuffle questions (Fisher-Yates)
      const shuffled = shuffleArray(questions).map(q => ({ ...q, given_ans: null }));
      state.questions = shuffled;
      state.timeLeft = examInfo.exam_duration * 60;
      state.examInfo = examInfo;
      state.scheduleInfo = scheduleInfo;
      state.isStarted = false;
      // Persist to localStorage
      const toSave = { questions: shuffled, timeLeft: state.timeLeft, examInfo, scheduleInfo };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    },

    startExam: (state) => {
      state.isStarted = true;
    },

    setAnswer: (state, action: PayloadAction<{ questionId: string; answer: string }>) => {
      const q = state.questions.find(q => q.id === action.payload.questionId);
      if (q) {
        q.given_ans = action.payload.answer;
        // Persist answers
        const saved = { questions: state.questions, timeLeft: state.timeLeft, examInfo: state.examInfo, scheduleInfo: state.scheduleInfo };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
      }
    },

    decrementTimer: (state) => {
      if (state.timeLeft > 0) {
        state.timeLeft -= 1;
        // Persist every tick
        const saved = { questions: state.questions, timeLeft: state.timeLeft, examInfo: state.examInfo, scheduleInfo: state.scheduleInfo };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
      }
    },

    resetExamInfo: (state) => {
      state.questions = [];
      state.timeLeft = 0;
      state.examInfo = null;
      state.scheduleInfo = null;
      state.isStarted = false;
      localStorage.removeItem(STORAGE_KEY);
    },
  },
});

export const { initExam, startExam, setAnswer, decrementTimer, resetExamInfo } = examSlice.actions;
export default examSlice.reducer;
