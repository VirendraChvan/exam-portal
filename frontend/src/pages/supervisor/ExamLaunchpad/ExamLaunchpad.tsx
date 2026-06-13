import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Rocket, Plus, Trash2, Edit3, Users, Calendar,
  BookOpen, Clock, Camera, CameraOff, Monitor, X, CheckCircle, Search
} from 'lucide-react';
import { launchpadAPI, examAPI, candidateAPI } from '../../../api/apiClient';
import type { RootState } from '../../../store';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import Spinner from '../../../components/common/Spinner';
import { format } from 'date-fns';

interface Candidate { id: string; email_id: string; name_of_cand: string; roll_no: number; photo: string; }
interface Group { id: string; group_name: string; candidate_count: number; candidates: Candidate[]; schedule_ids: string[]; supervisor_id: string; created_at: string; }
interface Exam { id: string; exam_title: string; exam_duration: number; mark_per_que: number; }
interface Schedule { id: string; schedule_name: string; scheduled_time: string; exam_id: string; camera_status: string; exam?: Exam; group_ids: string[]; supervisor_id: string; }

export default function ExamLaunchpad() {
  const { user } = useSelector((s: RootState) => s.auth);
  const navigate = useNavigate();
  const [groups, setGroups] = useState<Group[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'groups' | 'schedules'>('schedules');

  // Group form
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [groupForm, setGroupForm] = useState({ name: '', selectedCandidates: [] as string[] });
  const [savingGroup, setSavingGroup] = useState(false);
  const [editGroup, setEditGroup] = useState<Group | null>(null);
  const [deleteGroup, setDeleteGroup] = useState<Group | null>(null);

  // Schedule form
  const [showSchedForm, setShowSchedForm] = useState(false);
  const [schedForm, setSchedForm] = useState({ name: '', time: '', examId: '', groupIds: [] as string[], cameraStatus: 'Off' });
  const [savingSched, setSavingSched] = useState(false);
  const [editSched, setEditSched] = useState<Schedule | null>(null);
  const [deleteSched, setDeleteSched] = useState<Schedule | null>(null);

  // Search state
  const [scheduleSearch, setScheduleSearch] = useState('');
  const [groupSearch, setGroupSearch] = useState('');

  const load = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [g, s, e, c] = await Promise.all([
        launchpadAPI.getGroups(user),
        launchpadAPI.getSchedules(user),
        examAPI.getExams(user),
        candidateAPI.getCandidates(user),
      ]);
      setGroups(g.data || []);
      setSchedules(s.data || []);
      setExams(e.data || []);
      setCandidates(c.data || []);
    } catch { toast.error('Failed to load launchpad data'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [user]);

  // ── Groups ──
  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupForm.name) { toast.error('Group name required'); return; }
    // Frontend duplicate check
    const duplicate = groups.some(g => g.group_name.trim().toLowerCase() === groupForm.name.trim().toLowerCase());
    if (duplicate) { toast.error(`A group named "${groupForm.name}" already exists.`); return; }
    setSavingGroup(true);
    try {
      await launchpadAPI.createGroup(user!, { groupName: groupForm.name, selectedCandidates: groupForm.selectedCandidates });
      toast.success('Group created!');
      setShowGroupForm(false); setGroupForm({ name: '', selectedCandidates: [] });
      load();
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed'); }
    finally { setSavingGroup(false); }
  };

  const handleUpdateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editGroup) return;
    try {
      await launchpadAPI.updateGroup(user!, editGroup.id, { groupName: editGroup.group_name, selectedCandidates: editGroup.candidates.map(c => c.id) });
      toast.success('Group updated!'); setEditGroup(null); load();
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed'); }
  };

  const handleDeleteGroup = async () => {
    if (!deleteGroup) return;
    try {
      await launchpadAPI.deleteGroup(user!, deleteGroup.id);
      setGroups(p => p.filter(g => g.id !== deleteGroup.id));
      toast.success('Group deleted.'); setDeleteGroup(null);
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed'); }
  };

  // ── Schedules ──
  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedForm.name || !schedForm.time || !schedForm.examId) { toast.error('Name, time, and exam are required'); return; }
    // Frontend duplicate check
    const duplicate = schedules.some(s => s.schedule_name.trim().toLowerCase() === schedForm.name.trim().toLowerCase());
    if (duplicate) { toast.error(`A schedule named "${schedForm.name}" already exists.`); return; }
    setSavingSched(true);
    try {
      await launchpadAPI.createSchedule(user!, { scheduleName: schedForm.name, scheduledTime: new Date(schedForm.time).toISOString(), Exam: schedForm.examId, candGroups: schedForm.groupIds });
      toast.success('Schedule created!'); setShowSchedForm(false);
      setSchedForm({ name: '', time: '', examId: '', groupIds: [], cameraStatus: 'Off' });
      load();
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed'); }
    finally { setSavingSched(false); }
  };

  const handleUpdateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSched) return;
    try {
      await launchpadAPI.updateSchedule(user!, editSched.id, {
        scheduleName: editSched.schedule_name,
        scheduledTime: editSched.scheduled_time,
        Exam: editSched.exam_id,
        cameraStatus: editSched.camera_status,
        candGroups: editSched.group_ids,
      });
      toast.success('Schedule updated!'); setEditSched(null); load();
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed'); }
  };

  const handleDeleteSchedule = async () => {
    if (!deleteSched) return;
    try {
      await launchpadAPI.deleteSchedule(user!, deleteSched.id);
      setSchedules(p => p.filter(s => s.id !== deleteSched.id));
      toast.success('Schedule deleted.'); setDeleteSched(null);
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Failed'); }
  };

  const toggleCandidateSelection = (candidateId: string, selectedList: string[], setter: (ids: string[]) => void) => {
    setter(selectedList.includes(candidateId) ? selectedList.filter(id => id !== candidateId) : [...selectedList, candidateId]);
  };

  if (loading) return <div style={{ textAlign: 'center', padding: 80 }}><Spinner size="lg" /></div>;

  return (
    <div>
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">Exam Launchpad</h1>
          <p className="page-subtitle">Organize candidate groups and schedule exam sessions</p>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 28, padding: '4px', background: 'rgba(255,255,255,0.04)', borderRadius: 10, width: 'fit-content' }}>
        {(['schedules', 'groups'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{ padding: '8px 20px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: 600, transition: 'all 0.2s', background: tab === t ? 'linear-gradient(135deg, var(--color-primary-500), var(--color-primary-600))' : 'transparent', color: tab === t ? '#fff' : 'var(--text-secondary)' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {t === 'schedules' ? <Calendar size={14} /> : <Users size={14} />}
              {t === 'schedules' ? 'Schedules' : 'Candidate Groups'}
            </div>
          </button>
        ))}
      </div>

      {/* ── Schedules Tab ── */}
      {tab === 'schedules' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20, gap: 12 }}>
            <div style={{ position: 'relative', flex: 1, maxWidth: 320 }}>
              <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
              <input
                className="form-input"
                style={{ paddingLeft: 36 }}
                placeholder="Search schedules..."
                value={scheduleSearch}
                onChange={e => setScheduleSearch(e.target.value)}
              />
            </div>
            <button className="btn btn-primary" onClick={() => setShowSchedForm(s => !s)} style={{ gap: 8 }}>
              <Plus size={15} /> New Schedule
            </button>
          </div>

          {showSchedForm && (
            <div className="glass-card animate-slide-up mb-8" style={{ padding: 28 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Create Exam Schedule</h3>
              <form onSubmit={handleCreateSchedule}>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Schedule Name</label>
                    <input className="form-input" value={schedForm.name} onChange={e => setSchedForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Morning Batch — CS Mid-Term" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Scheduled Time</label>
                    <input className="form-input" type="datetime-local" value={schedForm.time} onChange={e => setSchedForm(f => ({ ...f, time: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Select Exam</label>
                    <select className="form-select" value={schedForm.examId} onChange={e => setSchedForm(f => ({ ...f, examId: e.target.value }))}>
                      <option value="">Choose exam...</option>
                      {exams.map(e => <option key={e.id} value={e.id}>{e.exam_title}</option>)}
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Assign Candidate Groups</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {groups.map(g => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => toggleCandidateSelection(g.id, schedForm.groupIds, ids => setSchedForm(f => ({ ...f, groupIds: ids })))}
                        style={{ padding: '6px 14px', borderRadius: 999, border: `1px solid ${schedForm.groupIds.includes(g.id) ? 'var(--color-primary-500)' : 'var(--border-color)'}`, background: schedForm.groupIds.includes(g.id) ? 'rgba(249,115,22,0.15)' : 'transparent', color: schedForm.groupIds.includes(g.id) ? 'var(--color-primary-300)' : 'var(--text-secondary)', fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                      >
                        {schedForm.groupIds.includes(g.id) && <CheckCircle size={12} style={{ marginRight: 5 }} />}
                        {g.group_name} ({g.candidate_count})
                      </button>
                    ))}
                    {groups.length === 0 && <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>No groups yet — create groups first.</p>}
                  </div>
                </div>
                <div className="flex gap-3">
                  <button type="submit" className="btn btn-primary" disabled={savingSched} style={{ gap: 8 }}>
                    {savingSched ? <Spinner size="sm" /> : <><Plus size={15} /> Create Schedule</>}
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => setShowSchedForm(false)}>Cancel</button>
                </div>
              </form>
            </div>
          )}

          {schedules.filter(s =>
            s.schedule_name.toLowerCase().includes(scheduleSearch.toLowerCase()) ||
            (s.exam?.exam_title || '').toLowerCase().includes(scheduleSearch.toLowerCase())
          ).length === 0 ? (
            <div style={{ textAlign: 'center', padding: 80, color: 'var(--text-muted)' }}>
              <Rocket size={56} style={{ opacity: 0.25, marginBottom: 16 }} />
              <p>No schedules yet. Create your first exam session above.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {schedules.filter(s =>
                s.schedule_name.toLowerCase().includes(scheduleSearch.toLowerCase()) ||
                (s.exam?.exam_title || '').toLowerCase().includes(scheduleSearch.toLowerCase())
              ).map(s => {
                const assignedGroups = groups.filter(g => (s.group_ids || []).includes(g.id));
                return (
                <div key={s.id} className="glass-card" style={{ padding: '20px 24px', display: 'flex', alignItems: 'flex-start', gap: 20 }}>
                  <div style={{ width: 48, height: 48, borderRadius: 12, background: 'rgba(249,115,22,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Calendar size={22} color="var(--color-primary-400)" />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: 15, fontWeight: 700 }}>{s.schedule_name}</h3>
                      <span className={`badge ${s.camera_status === 'On' ? 'badge-success' : 'badge-secondary'}`} style={{ fontSize: 11, gap: 4 }}>
                        {s.camera_status === 'On' ? <Camera size={10} /> : <CameraOff size={10} />}
                        Camera {s.camera_status || 'Off'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: assignedGroups.length > 0 ? 8 : 0 }}>
                      <span style={{ fontSize: 13, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                        <Clock size={13} /> {s.scheduled_time ? format(new Date(s.scheduled_time), 'dd MMM yyyy, hh:mm a') : '—'}
                      </span>
                      {s.exam && <span style={{ fontSize: 13, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}><BookOpen size={13} /> {s.exam.exam_title}</span>}
                    </div>
                    {/* Assigned Groups */}
                    {assignedGroups.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                        <Users size={12} color="var(--color-accent-400)" style={{ marginTop: 2 }} />
                        {assignedGroups.slice(0, 4).map(g => (
                          <span key={g.id} style={{ fontSize: 11, fontWeight: 600, padding: '2px 9px', borderRadius: 999, background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.2)', color: 'var(--color-accent-300)' }}>
                            {g.group_name}
                          </span>
                        ))}
                        {assignedGroups.length > 4 && (
                          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>+{assignedGroups.length - 4} more</span>
                        )}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                    <button className="btn btn-accent btn-sm" onClick={() => navigate(`${s.id}`)} style={{ gap: 6 }}>
                      <Monitor size={13} /> Monitor
                    </button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setEditSched(s)} style={{ gap: 6 }}><Edit3 size={13} /> Edit</button>
                    <button className="btn btn-danger btn-sm" onClick={() => setDeleteSched(s)} style={{ gap: 6 }}><Trash2 size={13} /> Delete</button>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Groups Tab ── */}
      {tab === 'groups' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20, gap: 12 }}>
            <div style={{ position: 'relative', flex: 1, maxWidth: 320 }}>
              <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
              <input
                className="form-input"
                style={{ paddingLeft: 36 }}
                placeholder="Search groups..."
                value={groupSearch}
                onChange={e => setGroupSearch(e.target.value)}
              />
            </div>
            <button className="btn btn-primary" onClick={() => setShowGroupForm(s => !s)} style={{ gap: 8 }}>
              <Plus size={15} /> New Group
            </button>
          </div>

          {showGroupForm && (
            <div className="glass-card animate-slide-up mb-8" style={{ padding: 28 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Create Candidate Group</h3>
              <form onSubmit={handleCreateGroup}>
                <div className="form-group">
                  <label className="form-label">Group Name</label>
                  <input className="form-input" value={groupForm.name} onChange={e => setGroupForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Batch A — CS Department" />
                </div>
                <div className="form-group">
                  <label className="form-label">Select Candidates ({groupForm.selectedCandidates.length} selected)</label>
                  <div style={{ maxHeight: 200, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, padding: 4 }}>
                    {candidates.map(c => (
                      <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 12px', borderRadius: 8, cursor: 'pointer', background: groupForm.selectedCandidates.includes(c.id) ? 'rgba(249,115,22,0.08)' : 'transparent', border: `1px solid ${groupForm.selectedCandidates.includes(c.id) ? 'rgba(249,115,22,0.2)' : 'var(--border-color)'}`, transition: 'all 0.15s' }}>
                        <input type="checkbox" checked={groupForm.selectedCandidates.includes(c.id)} onChange={() => toggleCandidateSelection(c.id, groupForm.selectedCandidates, ids => setGroupForm(f => ({ ...f, selectedCandidates: ids })))} style={{ accentColor: 'var(--color-primary-500)', width: 16, height: 16 }} />
                        <span style={{ fontSize: 14, color: 'var(--text-primary)', fontWeight: 500 }}>{c.name_of_cand}</span>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 'auto' }}>#{c.roll_no}</span>
                      </label>
                    ))}
                    {candidates.length === 0 && <p style={{ fontSize: 13, color: 'var(--text-muted)', padding: 12 }}>No candidates yet — add candidates first.</p>}
                  </div>
                </div>
                <div className="flex gap-3">
                  <button type="submit" className="btn btn-primary" disabled={savingGroup} style={{ gap: 8 }}>
                    {savingGroup ? <Spinner size="sm" /> : <><Plus size={15} /> Create Group</>}
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => setShowGroupForm(false)}>Cancel</button>
                </div>
              </form>
            </div>
          )}

          {groups.filter(g => g.group_name.toLowerCase().includes(groupSearch.toLowerCase())).length === 0 ? (
            <div style={{ textAlign: 'center', padding: 80, color: 'var(--text-muted)' }}>
              <Users size={56} style={{ opacity: 0.25, marginBottom: 16 }} />
              <p>{groupSearch ? 'No groups match your search.' : 'No candidate groups yet. Create one above.'}</p>
            </div>
          ) : (
            <div className="grid-3">
              {groups.filter(g => g.group_name.toLowerCase().includes(groupSearch.toLowerCase())).map(g => (
                <div key={g.id} className="glass-card" style={{ padding: 24 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                    <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(59,130,246,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Users size={18} color="var(--color-accent-400)" />
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-ghost btn-icon" onClick={() => setEditGroup({ ...g })}><Edit3 size={13} /></button>
                      <button className="btn btn-danger btn-icon" onClick={() => setDeleteGroup(g)}><Trash2 size={13} /></button>
                    </div>
                  </div>
                  <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>{g.group_name}</h3>
                  <span className="badge badge-accent">{g.candidate_count} Candidates</span>
                  {g.candidates.slice(0, 3).map(c => (
                    <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                      <img src={c.photo?.startsWith('uploads/') ? `/uploads/${c.photo.replace('uploads/', '')}` : `/${c.photo}`} alt={c.name_of_cand} className="avatar" style={{ width: 24, height: 24 }} onError={e => { (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(c.name_of_cand)}&background=3b82f6&color=fff&size=24`; }} />
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{c.name_of_cand}</span>
                    </div>
                  ))}
                  {g.candidate_count > 3 && <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>+{g.candidate_count - 3} more</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Edit Schedule Modal */}
      {editSched && (
        <div className="modal-overlay" onClick={() => setEditSched(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 540 }}>
            <div className="flex justify-between items-center mb-6">
              <h3 style={{ fontSize: 17, fontWeight: 700 }}>Edit Schedule</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setEditSched(null)}><X size={16} /></button>
            </div>
            <form onSubmit={handleUpdateSchedule}>
              <div className="form-group">
                <label className="form-label">Schedule Name</label>
                <input className="form-input" value={editSched.schedule_name} onChange={e => setEditSched(s => s ? { ...s, schedule_name: e.target.value } : s)} />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Scheduled Date &amp; Time</label>
                  <input
                    className="form-input"
                    type="datetime-local"
                    value={editSched.scheduled_time
                      ? new Date(new Date(editSched.scheduled_time).getTime() - new Date(editSched.scheduled_time).getTimezoneOffset() * 60000).toISOString().slice(0, 16)
                      : ''}
                    onChange={e => setEditSched(s => s ? { ...s, scheduled_time: new Date(e.target.value).toISOString() } : s)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Select Exam</label>
                  <select className="form-select" value={editSched.exam_id} onChange={e => setEditSched(s => s ? { ...s, exam_id: e.target.value } : s)}>
                    <option value="">Choose exam...</option>
                    {exams.map(ex => <option key={ex.id} value={ex.id}>{ex.exam_title}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Camera Status</label>
                <select className="form-select" value={editSched.camera_status} onChange={e => setEditSched(s => s ? { ...s, camera_status: e.target.value } : s)}>
                  <option value="Off">Camera Off</option>
                  <option value="On">Camera On (Live Proctoring)</option>
                </select>
              </div>
              <div className="flex gap-3">
                <button type="submit" className="btn btn-primary" style={{ gap: 8 }}><CheckCircle size={15} /> Save</button>
                <button type="button" className="btn btn-ghost" onClick={() => setEditSched(null)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Group Modal */}
      {editGroup && (
        <div className="modal-overlay" onClick={() => setEditGroup(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-6">
              <h3 style={{ fontSize: 17, fontWeight: 700 }}>Edit Group</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setEditGroup(null)}><X size={16} /></button>
            </div>
            <form onSubmit={handleUpdateGroup}>
              <div className="form-group">
                <label className="form-label">Group Name</label>
                <input className="form-input" value={editGroup.group_name} onChange={e => setEditGroup(g => g ? { ...g, group_name: e.target.value } : g)} />
              </div>
              <div className="form-group">
                <label className="form-label">Candidates</label>
                <div style={{ maxHeight: 200, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {candidates.map(c => {
                    const selected = editGroup.candidates.some(ec => ec.id === c.id);
                    return (
                      <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 12px', borderRadius: 8, cursor: 'pointer', background: selected ? 'rgba(249,115,22,0.08)' : 'transparent', border: `1px solid ${selected ? 'rgba(249,115,22,0.2)' : 'var(--border-color)'}` }}>
                        <input type="checkbox" checked={selected} onChange={() => {
                          setEditGroup(g => {
                            if (!g) return g;
                            const newCands = selected ? g.candidates.filter(ec => ec.id !== c.id) : [...g.candidates, c];
                            return { ...g, candidates: newCands };
                          });
                        }} style={{ accentColor: 'var(--color-primary-500)' }} />
                        <span style={{ fontSize: 14 }}>{c.name_of_cand}</span>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 'auto' }}>#{c.roll_no}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="flex gap-3">
                <button type="submit" className="btn btn-primary" style={{ gap: 8 }}><CheckCircle size={15} /> Save</button>
                <button type="button" className="btn btn-ghost" onClick={() => setEditGroup(null)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog isOpen={!!deleteGroup} title="Delete Group" message={`Delete "${deleteGroup?.group_name}"?`} onConfirm={handleDeleteGroup} onCancel={() => setDeleteGroup(null)} />
      <ConfirmDialog isOpen={!!deleteSched} title="Delete Schedule" message={`Delete "${deleteSched?.schedule_name}"?`} onConfirm={handleDeleteSchedule} onCancel={() => setDeleteSched(null)} />
    </div>
  );
}
