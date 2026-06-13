import axios from 'axios';

const API_BASE = '/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Global response error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired — clear session and redirect to login
      localStorage.clear();
      window.location.href = '/login-user';
    }
    return Promise.reject(error);
  }
);

// ─── Auth APIs ───
export const authAPI = {
  login: (data: { EmailId: string; Password: string }) =>
    api.post('/user/login', data),
  forgotPassword: (emailID: string) =>
    api.post('/user/forgotPassword', { emailID }),
  resetPassword: (data: { emailId: string; otp: string; newPassword: string }) =>
    api.post('/user/reset-password', data),
};

// ─── Exam Management APIs ───
export const examAPI = {
  getExams: (svUser: string) => api.get(`/Manage-exam/${svUser}`),
  addExam: (data: FormData) => api.post('/Manage-exam/AddExam', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  updateExam: (examId: string, data: FormData) => api.put(`/Manage-exam/update/${examId}`, data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  deleteExam: (examId: string) => api.delete(`/Manage-exam/delete-exam/${examId}`),
  addQuestion: (examId: string, data: FormData) => api.post(`/Manage-exam/${examId}/questions`, data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  updateQuestion: (examId: string, qid: string, data: FormData) => api.put(`/Manage-exam/update/${examId}/questions/${qid}`, data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  deleteQuestion: (examId: string, qid: string) => api.delete(`/Manage-exam/${examId}/${qid}`),
  uploadQuestionsExcel: (examId: string, file: File) => {
    const fd = new FormData(); fd.append('file', file);
    return api.post(`/Manage-exam/${examId}/upload-csvQ`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
};

// ─── Candidate Management APIs ───
export const candidateAPI = {
  getCandidates: (createdby: string) => api.get(`/Candidates/Candidate-list/${createdby}`),
  deleteCandidate: (emailID: string) => api.delete(`/Candidates/Delete-Candidate/${emailID}`),
  updateCandidate: (emailID: string, data: FormData) => api.put(`/Candidates/Update-Candidate/${emailID}`, data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  uploadCandidatesExcel: (createdby: string, file: File) => {
    const fd = new FormData(); fd.append('file', file);
    return api.post(`/Candidates/Upload-Candidate/${createdby}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
};

// ─── Signup API (multipart) ───
export const signupAPI = {
  createAccount: (data: FormData) => api.post('/user/signup', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
};

// ─── Exam Launchpad APIs ───
export const launchpadAPI = {
  getGroups: (svUser: string) => api.get(`/ExamLaunchpad/candidate-groups/${svUser}`),
  createGroup: (svUser: string, data: object) => api.post(`/ExamLaunchpad/candidate-groups/Create-group/${svUser}`, data),
  updateGroup: (svUser: string, groupId: string, data: object) => api.put(`/ExamLaunchpad/candidate-groups/update-group/${svUser}/${groupId}`, data),
  deleteGroup: (svUser: string, groupId: string) => api.delete(`/ExamLaunchpad/candidate-groups/delete-group/${svUser}/${groupId}`),
  getSchedules: (svUser: string) => api.get(`/ExamLaunchpad/exam-schedules/${svUser}`),
  createSchedule: (svUser: string, data: object) => api.post(`/ExamLaunchpad/exam-schedules/Create-schedules/${svUser}`, data),
  updateSchedule: (svUser: string, esId: string, data: object) => api.put(`/ExamLaunchpad/exam-schedules/update-schedule/${svUser}/${esId}`, data),
  deleteSchedule: (svUser: string, esId: string) => api.delete(`/ExamLaunchpad/exam-schedules/delete-schedule/${svUser}/${esId}`),
};

// ─── Result Management APIs ───
export const resultAPI = {
  getResults: (emailID: string) => api.get(`/ManageResult/${emailID}`),
  getResultDetail: (resultID: string) => api.get(`/ManageResult/detail/${resultID}`),
  deleteResult: (resultID: string) => api.delete(`/ManageResult/DeleteResult/${resultID}`),
};

// ─── Supervisor Profile APIs ───
export const profileAPI = {
  getProfile: (svUser: string) => api.get(`/ProfileSv/${svUser}`),
  updateProfile: (emailID: string, data: FormData) => api.put(`/ProfileSv/Update-supervisor/${emailID}`, data, { headers: { 'Content-Type': 'multipart/form-data' } }),
};

// ─── Candidate Exam APIs ───
export const candidateExamAPI = {
  getScheduleExam: (emailId: string) => api.get(`/Candidate-exam/GetScheduleExam/${emailId}`),
  getCandidateData: (emailId: string) => api.get(`/Candidate-exam/GetOnlyCandidateData/${emailId}`),
  getExamQuestions: (examId: string) => api.get(`/Candidate-exam/GetExamQuestions/${examId}`),
  submitExam: (data: object) => api.post('/Candidate-exam/SubmitExam', data),
  checkSubmission: (scheduleId: string, emailId: string) =>
    api.get(`/Candidate-exam/check-submission/${scheduleId}/${emailId}`),
};

// ─── Super Admin APIs ───
export const adminAPI = {
  getSupervisors: (createdby: string) => api.get(`/ManageSV/SV-list/${createdby}`),
  createSupervisor: (data: FormData) => api.post('/ManageSV/SV-create', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  deleteSupervisor: (emailID: string) => api.delete(`/ManageSV/SV-delete/${emailID}`),
};

// ─── AI Question Generator APIs ───
export const aiAPI = {
  generateQuestions: (examId: string, data: FormData) =>
    api.post(`/AI-questions/${examId}/generate`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 180000, // 3 minutes for AI processing
    }),
  updateExamLanguage: (examId: string, secondaryLanguage: string) => {
    const fd = new FormData();
    fd.append('secondary_language', secondaryLanguage);
    return api.patch(`/AI-questions/${examId}/update-language`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export default api;
