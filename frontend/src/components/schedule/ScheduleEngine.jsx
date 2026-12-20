import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import FeaturePageHeader from '../common/FeaturePageHeader';
import featureCropImg from '../../assets/feature-crop.jpg';
import {
  FARM_TASK_CATEGORIES,
  APPOINTMENT_TYPES_META,
  getTaskCategoryLabel,
  getAppointmentTypeLabel,
  computeTaskScheduleStatus,
  filterScheduleTasks,
  formatTimeWindow,
  formatBookingHourWindow,
  getBookingStatusLabel,
} from './scheduleUtils';

const EMPTY_TASK_FORM = {
  title: '',
  cropName: '',
  category: 'IRRIGATION',
  priority: 'MEDIUM',
  dueDate: '',
  startTime: '',
  endTime: '',
  location: '',
  notes: '',
};

const EMPTY_APPT_FORM = {
  title: '',
  appointmentType: 'MANDI_VISIT',
  scheduledDate: '',
  startTime: '',
  endTime: '',
  location: '',
  relatedCrop: '',
  notes: '',
};

export default function ScheduleEngine({ onOpenAuth, onSelectTab }) {
  const { language } = useLanguage();
  const { isAuthenticated, user, loading: authLoading } = useAuth();
  const isHindi = language === 'hi';

  const [sectionTab, setSectionTab] = useState('TASKS'); // 'TASKS' | 'APPOINTMENTS'

  // Tasks state
  const [tasks, setTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [taskError, setTaskError] = useState('');
  const [taskNotice, setTaskNotice] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'UPCOMING' | 'OVERDUE' | 'COMPLETED'
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');

  // Task Modals (Create / Edit / View Details)
  const [taskModalMode, setTaskModalMode] = useState(null); // null | 'create' | 'edit'
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [taskForm, setTaskForm] = useState(EMPTY_TASK_FORM);
  const [taskFormError, setTaskFormError] = useState('');
  const [savingTask, setSavingTask] = useState(false);
  const [viewingTask, setViewingTask] = useState(null);
  const [loadingTaskDetail, setLoadingTaskDetail] = useState(false);
  const [confirmDeleteTaskId, setConfirmDeleteTaskId] = useState(null);

  // Appointments & Yantra Bookings state
  const [appointments, setAppointments] = useState([]);
  const [yantraBookings, setYantraBookings] = useState([]);
  const [loadingAppts, setLoadingAppts] = useState(false);
  const [apptError, setApptError] = useState('');
  const [apptNotice, setApptNotice] = useState('');
  const [apptStatusFilter, setApptStatusFilter] = useState('ALL');
  const [apptDateFilter, setApptDateFilter] = useState('');

  // Appointment Modals
  const [apptModalMode, setApptModalMode] = useState(null); // null | 'create' | 'edit'
  const [editingApptId, setEditingApptId] = useState(null);
  const [apptForm, setApptForm] = useState(EMPTY_APPT_FORM);
  const [apptFormError, setApptFormError] = useState('');
  const [savingAppt, setSavingAppt] = useState(false);
  const [confirmDeleteApptId, setConfirmDeleteApptId] = useState(null);

  const loadScheduleData = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingTasks(true);
    setLoadingAppts(true);
    setTaskError('');
    setApptError('');

    const [tasksRes, apptsRes, summaryRes] = await Promise.all([
      api.getTasks(),
      api.getAppointments(),
      api.getScheduleSummary(),
    ]);

    if (tasksRes.ok && Array.isArray(tasksRes.data)) {
      setTasks(tasksRes.data);
    } else {
      setTaskError(
        tasksRes.error ||
          (isHindi ? 'खेती कार्यतालिका लोड नहीं हो सकी।' : 'Failed to load farming schedule.')
      );
    }
    setLoadingTasks(false);

    if (apptsRes.ok && Array.isArray(apptsRes.data)) {
      setAppointments(apptsRes.data);
    } else {
      setApptError(
        apptsRes.error ||
          (isHindi ? 'अपॉइंटमेंट लोड नहीं हो सके।' : 'Failed to load appointments.')
      );
    }

    if (summaryRes.ok && Array.isArray(summaryRes.data?.yantraBookings)) {
      setYantraBookings(summaryRes.data.yantraBookings);
    }
    setLoadingAppts(false);
  }, [isAuthenticated, isHindi]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let active = true;
    async function init() {
      const [tasksRes, apptsRes, summaryRes] = await Promise.all([
        api.getTasks(),
        api.getAppointments(),
        api.getScheduleSummary(),
      ]);
      if (!active) return;
      if (tasksRes.ok && Array.isArray(tasksRes.data)) {
        setTasks(tasksRes.data);
      } else {
        setTaskError(
          tasksRes.error ||
            (isHindi ? 'खेती कार्यतालिका लोड नहीं हो सकी।' : 'Failed to load farming schedule.')
        );
      }
      if (apptsRes.ok && Array.isArray(apptsRes.data)) {
        setAppointments(apptsRes.data);
      } else {
        setApptError(
          apptsRes.error ||
            (isHindi ? 'अपॉइंटमेंट लोड नहीं हो सके।' : 'Failed to load appointments.')
        );
      }
      if (summaryRes.ok && Array.isArray(summaryRes.data?.yantraBookings)) {
        setYantraBookings(summaryRes.data.yantraBookings);
      }
      setLoadingTasks(false);
      setLoadingAppts(false);
    }
    init();
    return () => {
      active = false;
    };
  }, [isAuthenticated, user?.id, isHindi]);

  // Derived counters & filters for Farming Tasks
  const taskCounts = useMemo(() => {
    let upcoming = 0;
    let overdue = 0;
    let completed = 0;
    for (const t of tasks) {
      const st = computeTaskScheduleStatus(t);
      if (st === 'COMPLETED') completed++;
      else if (st === 'OVERDUE') overdue++;
      else upcoming++;
    }
    return { total: tasks.length, upcoming, overdue, completed };
  }, [tasks]);

  const filteredTasks = useMemo(
    () =>
      filterScheduleTasks(tasks, {
        status: statusFilter,
        category: categoryFilter,
        date: dateFilter,
      }),
    [tasks, statusFilter, categoryFilter, dateFilter]
  );

  const filteredAppointments = useMemo(() => {
    return appointments.filter((a) => {
      if (apptStatusFilter !== 'ALL' && a.status !== apptStatusFilter) return false;
      if (apptDateFilter) {
        const day = a.scheduledDate ? new Date(a.scheduledDate).toISOString().slice(0, 10) : '';
        if (day !== apptDateFilter) return false;
      }
      return true;
    });
  }, [appointments, apptStatusFilter, apptDateFilter]);

  function showTaskFeedback(msg) {
    setTaskNotice(msg);
    setTimeout(() => setTaskNotice(''), 4000);
  }

  function showApptFeedback(msg) {
    setApptNotice(msg);
    setTimeout(() => setApptNotice(''), 4000);
  }

  function openCreateTask() {
    setEditingTaskId(null);
    setTaskForm({
      ...EMPTY_TASK_FORM,
      dueDate: new Date().toISOString().slice(0, 10),
    });
    setTaskFormError('');
    setTaskModalMode('create');
  }

  function openEditTask(task) {
    setEditingTaskId(task._id);
    setTaskForm({
      title: task.title || '',
      cropName: task.cropName || '',
      category: task.category || 'GENERAL',
      priority: task.priority || 'MEDIUM',
      dueDate: task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : '',
      startTime: task.startTime || '',
      endTime: task.endTime || '',
      location: task.location || '',
      notes: task.notes || '',
    });
    setTaskFormError('');
    setTaskModalMode('edit');
  }

  async function handleViewTaskDetails(taskId) {
    setLoadingTaskDetail(true);
    const res = await api.getTaskById(taskId);
    setLoadingTaskDetail(false);
    if (res.ok && res.data) {
      setViewingTask(res.data);
    } else {
      setTaskError(res.error || (isHindi ? 'कार्य विवरण लोड नहीं हो सका।' : 'Failed to load task details.'));
    }
  }

  async function handleSaveTask(e) {
    e.preventDefault();
    setTaskFormError('');

    if (!taskForm.title || taskForm.title.trim().length < 2) {
      setTaskFormError(
        isHindi ? 'कृपया कार्य का शीर्षक (कम से कम 2 अक्षर) दर्ज करें।' : 'Please enter a task title (at least 2 characters).'
      );
      return;
    }
    if (!taskForm.dueDate) {
      setTaskFormError(isHindi ? 'कृपया नियत तिथि चुनें।' : 'Please select a due date.');
      return;
    }
    if (taskForm.startTime && taskForm.endTime && taskForm.startTime > taskForm.endTime) {
      setTaskFormError(
        isHindi ? 'समाप्ति समय, प्रारंभ समय के बाद का होना चाहिए।' : 'End time must be after start time.'
      );
      return;
    }

    const payload = {
      title: taskForm.title.trim(),
      cropName: taskForm.cropName.trim() || undefined,
      category: taskForm.category,
      priority: taskForm.priority,
      dueDate: taskForm.dueDate,
      startTime: taskForm.startTime || undefined,
      endTime: taskForm.endTime || undefined,
      location: taskForm.location.trim() || undefined,
      notes: taskForm.notes.trim() || undefined,
    };

    setSavingTask(true);
    const res =
      taskModalMode === 'edit' && editingTaskId
        ? await api.updateTask(editingTaskId, payload)
        : await api.createTask(payload);
    setSavingTask(false);

    if (res.ok && res.data) {
      if (taskModalMode === 'edit') {
        setTasks((prev) => prev.map((t) => (t._id === editingTaskId ? res.data : t)));
        showTaskFeedback(isHindi ? 'कार्य अपडेट हो गया ✓' : 'Task updated in MongoDB ✓');
      } else {
        setTasks((prev) => [res.data, ...prev]);
        showTaskFeedback(isHindi ? 'नया कार्य सहेजा गया ✓' : 'Farming task saved ✓');
      }
      setTaskModalMode(null);
      setEditingTaskId(null);
    } else {
      setTaskFormError(
        res.error || (isHindi ? 'कार्य सहेजने में त्रुटि हुई।' : 'Could not save task.')
      );
    }
  }

  async function handleToggleTaskComplete(task) {
    const nextCompleted = !task.completed;
    const res = await api.updateTask(task._id, { completed: nextCompleted });
    if (res.ok && res.data) {
      setTasks((prev) => prev.map((t) => (t._id === task._id ? res.data : t)));
      if (viewingTask?._id === task._id) setViewingTask(res.data);
    } else {
      setTaskError(res.error || (isHindi ? 'कार्य स्थिति अपडेट नहीं हो सकी।' : 'Failed to update task status.'));
    }
  }

  async function handleDeleteTask(taskId) {
    const res = await api.deleteTask(taskId);
    setConfirmDeleteTaskId(null);
    if (res.ok) {
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
      if (viewingTask?._id === taskId) setViewingTask(null);
      showTaskFeedback(isHindi ? 'कार्य हटाया गया ✓' : 'Task deleted ✓');
    } else {
      setTaskError(res.error || (isHindi ? 'कार्य हटाया नहीं जा सका।' : 'Failed to delete task.'));
    }
  }

  function openCreateAppt() {
    setEditingApptId(null);
    setApptForm({
      ...EMPTY_APPT_FORM,
      scheduledDate: new Date().toISOString().slice(0, 10),
    });
    setApptFormError('');
    setApptModalMode('create');
  }

  function openEditAppt(appt) {
    setEditingApptId(appt._id);
    setApptForm({
      title: appt.title || '',
      appointmentType: appt.appointmentType || 'MANDI_VISIT',
      scheduledDate: appt.scheduledDate ? new Date(appt.scheduledDate).toISOString().slice(0, 10) : '',
      startTime: appt.startTime || '',
      endTime: appt.endTime || '',
      location: appt.location || '',
      relatedCrop: appt.relatedCrop || '',
      notes: appt.notes || '',
    });
    setApptFormError('');
    setApptModalMode('edit');
  }

  async function handleSaveAppt(e) {
    e.preventDefault();
    setApptFormError('');

    if (!apptForm.title || apptForm.title.trim().length < 2) {
      setApptFormError(
        isHindi ? 'कृपया अपॉइंटमेंट शीर्षक दर्ज करें।' : 'Please enter an appointment title.'
      );
      return;
    }
    if (!apptForm.scheduledDate) {
      setApptFormError(isHindi ? 'कृपया तारीख चुनें।' : 'Please select a scheduled date.');
      return;
    }
    if (apptForm.startTime && apptForm.endTime && apptForm.startTime > apptForm.endTime) {
      setApptFormError(
        isHindi ? 'समाप्ति समय, प्रारंभ समय के बाद का होना चाहिए।' : 'End time must be after start time.'
      );
      return;
    }

    const payload = {
      title: apptForm.title.trim(),
      appointmentType: apptForm.appointmentType,
      scheduledDate: apptForm.scheduledDate,
      startTime: apptForm.startTime || undefined,
      endTime: apptForm.endTime || undefined,
      location: apptForm.location.trim() || undefined,
      relatedCrop: apptForm.relatedCrop.trim() || undefined,
      notes: apptForm.notes.trim() || undefined,
    };

    setSavingAppt(true);
    const res =
      apptModalMode === 'edit' && editingApptId
        ? await api.updateAppointment(editingApptId, payload)
        : await api.createAppointment(payload);
    setSavingAppt(false);

    if (res.ok && res.data) {
      if (apptModalMode === 'edit') {
        setAppointments((prev) => prev.map((a) => (a._id === editingApptId ? res.data : a)));
        showApptFeedback(isHindi ? 'अपॉइंटमेंट अपडेट हुआ ✓' : 'Appointment updated ✓');
      } else {
        setAppointments((prev) => [res.data, ...prev]);
        showApptFeedback(isHindi ? 'अपॉइंटमेंट सहेजा गया ✓' : 'Appointment scheduled ✓');
      }
      setApptModalMode(null);
      setEditingApptId(null);
    } else {
      setApptFormError(
        res.error || (isHindi ? 'अपॉइंटमेंट सहेजा नहीं जा सका।' : 'Could not save appointment.')
      );
    }
  }

  async function handleUpdateApptStatus(apptId, status) {
    const res = await api.updateAppointment(apptId, { status });
    if (res.ok && res.data) {
      setAppointments((prev) => prev.map((a) => (a._id === apptId ? res.data : a)));
    } else {
      setApptError(res.error || (isHindi ? 'स्थिति अपडेट विफल।' : 'Failed to update appointment.'));
    }
  }

  async function handleDeleteAppt(apptId) {
    const res = await api.deleteAppointment(apptId);
    setConfirmDeleteApptId(null);
    if (res.ok) {
      setAppointments((prev) => prev.filter((a) => a._id !== apptId));
      showApptFeedback(isHindi ? 'अपॉइंटमेंट हटाया गया ✓' : 'Appointment deleted ✓');
    } else {
      setApptError(res.error || (isHindi ? 'अपॉइंटमेंट हटाया नहीं जा सका।' : 'Failed to delete appointment.'));
    }
  }

  // Show loading while AuthContext restores JWT session on page refresh
  if (authLoading) {
    return (
      <div className="py-20 text-center space-y-3">
        <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs text-slate-500 dark:text-[#B6C5B8]">
          {isHindi ? 'सत्र की जांच हो रही है...' : 'Verifying authenticated session...'}
        </p>
      </div>
    );
  }

  // Auth Gate when logged out (Never show fake tasks)
  if (!isAuthenticated) {
    return (
      <div className="space-y-6 pb-12 max-w-full overflow-x-hidden">
        <FeaturePageHeader
          tone="cream"
          image={featureCropImg}
          imageAlt={isHindi ? 'कृषि कार्यतालिका' : 'Farming Schedule'}
          badge={isHindi ? 'कृषि कार्यतालिका व अपॉइंटमेंट' : 'Farming Schedule & Appointments'}
          statusText={isHindi ? 'खाता आवश्यक' : 'Farmer Account Required'}
          title={
            isHindi
              ? 'हर महत्वपूर्ण कृषि कार्य और अपॉइंटमेंट को समय पर ट्रैक करें।'
              : 'Track farming operations, mandi visits, and machinery bookings.'
          }
          subtitle={
            isHindi
              ? 'अपने निजी खेत कार्य, मंडी अपॉइंटमेंट और कृषि यंत्र बुकिंग को MongoDB खाते में सुरक्षित रखने के लिए साइन इन करें।'
              : 'Sign in or register to save private field tasks, mandi appointments, and view your live Krishi Yantra bookings.'
          }
        />

        <div className="bg-white dark:bg-[#1E3025] border border-slate-200 dark:border-[#34483A] rounded-3xl p-8 sm:p-10 text-center max-w-xl mx-auto space-y-4 shadow-xs">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-[#075B35] dark:text-[#8BCF63] flex items-center justify-center text-3xl">
            <i className="ri-lock-2-line"></i>
          </div>
          <h2 className="font-serif font-bold text-xl text-slate-900 dark:text-[#F3F7F1]">
            {isHindi
              ? 'अपनी कार्यतालिका देखने के लिए साइन इन करें'
              : 'Sign in to manage your Farming Schedule'}
          </h2>
          <p className="text-xs text-slate-600 dark:text-[#B6C5B8] leading-relaxed">
            {isHindi
              ? 'आपके खेती कार्य और अपॉइंटमेंट केवल आपके खाते से जुड़े रहते हैं ताकि दूसरा उपयोगकर्ता उन्हें देख या बदल न सके।'
              : 'Your farming tasks and appointments are stored privately in MongoDB under your farmer account so they persist across refreshes and devices.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenAuth?.('login')}
              className="bg-[#075B35] hover:bg-[#054528] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white px-6 py-2.5 rounded-full text-xs font-bold transition shadow-xs cursor-pointer inline-flex items-center gap-1.5"
            >
              <i className="ri-login-box-line"></i>
              <span>{isHindi ? 'साइन इन करें' : 'Sign In'}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth?.('register')}
              className="bg-emerald-50 hover:bg-emerald-100 dark:bg-[#17251D] dark:hover:bg-slate-800 text-[#075B35] dark:text-[#8BCF63] border border-emerald-200 dark:border-[#34483A] px-6 py-2.5 rounded-full text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5"
            >
              <i className="ri-user-add-line"></i>
              <span>{isHindi ? 'नया किसान खाता बनाएं' : 'Register New Farmer'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12 max-w-full overflow-x-hidden">
      <FeaturePageHeader
        tone="cream"
        image={featureCropImg}
        imageAlt={isHindi ? 'कृषि कार्यतालिका' : 'Farming Schedule'}
        badge={isHindi ? 'कृषि कार्यतालिका व अपॉइंटमेंट' : 'Farming Schedule & Appointments'}
        statusText={
          isHindi
            ? `${taskCounts.upcoming} आगामी • ${taskCounts.overdue} विलंबित`
            : `${taskCounts.upcoming} Upcoming • ${taskCounts.overdue} Overdue`
        }
        title={
          isHindi
            ? 'हर महत्वपूर्ण कृषि कार्य में समय से आगे रहें।'
            : 'Stay ahead of critical crop milestones & bookings.'
        }
        subtitle={
          isHindi
            ? 'सिंचाई, बुवाई, उर्वरक, कीटनाशक, मृदा परीक्षण और अपने मंडी व कृषि यंत्र अपॉइंटमेंट प्रबंधित करें।'
            : 'Plan sowing, irrigation, spraying, soil testing, mandi visits, and track active Krishi Yantra machinery bookings.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {sectionTab === 'TASKS' ? (
              <button
                type="button"
                onClick={openCreateTask}
                className="bg-[#075B35] hover:bg-[#054528] text-white px-5 py-2.5 rounded-full text-xs font-bold shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <i className="ri-add-line text-sm text-[#a9e87a]"></i>
                <span>{isHindi ? 'नया कार्य जोड़ें' : 'Add Field Task'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={openCreateAppt}
                className="bg-[#075B35] hover:bg-[#054528] text-white px-5 py-2.5 rounded-full text-xs font-bold shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <i className="ri-calendar-event-line text-sm text-[#a9e87a]"></i>
                <span>{isHindi ? 'नया अपॉइंटमेंट जोड़ें' : 'New Appointment'}</span>
              </button>
            )}
          </div>
        }
      />

      {/* Section Switcher: Farming Tasks vs Appointments & Bookings */}
      <div
        role="tablist"
        aria-label={isHindi ? 'कार्यतालिका अनुभाग' : 'Schedule Sections'}
        className="inline-flex flex-wrap gap-2 bg-slate-100 dark:bg-[#17251D] p-1.5 rounded-2xl border border-slate-200 dark:border-[#34483A]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={sectionTab === 'TASKS'}
          onClick={() => setSectionTab('TASKS')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            sectionTab === 'TASKS'
              ? 'bg-[#075B35] dark:bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-[#B6C5B8] hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <i className="ri-list-check-2"></i>
          <span>
            {isHindi ? 'खेती कार्य' : 'Farming Tasks'} ({taskCounts.total})
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={sectionTab === 'APPOINTMENTS'}
          onClick={() => setSectionTab('APPOINTMENTS')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            sectionTab === 'APPOINTMENTS'
              ? 'bg-[#075B35] dark:bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-[#B6C5B8] hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <i className="ri-calendar-2-line"></i>
          <span>
            {isHindi ? 'अपॉइंटमेंट और यंत्र बुकिंग' : 'Appointments & Bookings'} (
            {appointments.length + yantraBookings.length})
          </span>
        </button>
      </div>

      {/* ────────────────── SECTION 1: FARMING TASKS ────────────────── */}
      {sectionTab === 'TASKS' && (
        <div className="space-y-5">
          {/* Stats Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#1E3025] border border-slate-200/80 dark:border-[#34483A] shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                  {isHindi ? 'कुल कार्य' : 'Total Tasks'}
                </span>
                <div className="text-2xl font-extrabold text-slate-900 dark:text-[#F3F7F1] mt-0.5">
                  {taskCounts.total}
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[#17251D] text-slate-600 dark:text-slate-300 flex items-center justify-center">
                <i className="ri-list-check-2"></i>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#1E3025] border border-slate-200/80 dark:border-[#34483A] shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase text-sky-600 dark:text-sky-400 tracking-wider">
                  {isHindi ? 'आगामी' : 'Upcoming'}
                </span>
                <div className="text-2xl font-extrabold text-sky-600 dark:text-sky-400 mt-0.5">
                  {taskCounts.upcoming}
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-300 flex items-center justify-center">
                <i className="ri-calendar-todo-line"></i>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#1E3025] border border-slate-200/80 dark:border-[#34483A] shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400 tracking-wider">
                  {isHindi ? 'विलंबित (Overdue)' : 'Overdue'}
                </span>
                <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-0.5">
                  {taskCounts.overdue}
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                <i className="ri-alarm-warning-line"></i>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#1E3025] border border-slate-200/80 dark:border-[#34483A] shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400 tracking-wider">
                  {isHindi ? 'पूर्ण' : 'Completed'}
                </span>
                <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {taskCounts.completed}
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                <i className="ri-checkbox-circle-line"></i>
              </div>
            </div>
          </div>

          {/* Feedback / Notice */}
          {taskNotice && (
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
              <i className="ri-checkbox-circle-line text-base"></i>
              <span>{taskNotice}</span>
            </div>
          )}

          {/* Filter Toolbar: Status pills + Category + Date */}
          <div className="bg-white dark:bg-[#1E3025] border border-slate-200/80 dark:border-[#34483A] rounded-2xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: 'ALL', label: isHindi ? `सभी (${taskCounts.total})` : `All (${taskCounts.total})` },
                { key: 'UPCOMING', label: isHindi ? `आगामी (${taskCounts.upcoming})` : `Upcoming (${taskCounts.upcoming})` },
                { key: 'OVERDUE', label: isHindi ? `विलंबित (${taskCounts.overdue})` : `Overdue (${taskCounts.overdue})` },
                { key: 'COMPLETED', label: isHindi ? `पूर्ण (${taskCounts.completed})` : `Completed (${taskCounts.completed})` },
              ].map((st) => (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setStatusFilter(st.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    statusFilter === st.key
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-[#B6C5B8] hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label={isHindi ? 'कार्य प्रकार चुनें' : 'Filter by task type'}
                className="bg-slate-50 dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-[#F3F7F1]"
              >
                <option value="ALL">{isHindi ? 'सभी कार्य प्रकार' : 'All Task Types'}</option>
                {FARM_TASK_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {isHindi ? cat.hi : cat.en}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label={isHindi ? 'तारीख के अनुसार फ़िल्टर' : 'Filter by date'}
                className="bg-slate-50 dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-1.5 text-xs text-slate-800 dark:text-[#F3F7F1]"
              />

              {(categoryFilter !== 'ALL' || dateFilter || statusFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('ALL');
                    setCategoryFilter('ALL');
                    setDateFilter('');
                  }}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline px-2 cursor-pointer"
                >
                  {isHindi ? 'फ़िल्टर साफ़ करें' : 'Reset'}
                </button>
              )}
            </div>
          </div>

          {/* Task List */}
          {loadingTasks ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="text-xs text-slate-500 dark:text-[#B6C5B8]">
                {isHindi ? 'कार्यतालिका लोड हो रही है...' : 'Loading farming schedule from MongoDB...'}
              </p>
            </div>
          ) : taskError ? (
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-300 text-xs flex items-center justify-between">
              <span>{taskError}</span>
              <button type="button" onClick={loadScheduleData} className="font-bold underline cursor-pointer">
                {isHindi ? 'पुनः प्रयास करें' : 'Retry'}
              </button>
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="py-14 text-center space-y-3 bg-white dark:bg-[#1E3025] rounded-3xl border border-slate-200/80 dark:border-[#34483A] p-8">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-[#17251D] text-slate-400 flex items-center justify-center text-2xl mx-auto">
                <i className="ri-calendar-event-line"></i>
              </div>
              <h4 className="text-base font-bold text-slate-900 dark:text-[#F3F7F1]">
                {isHindi ? 'कोई खेती कार्य नहीं मिला' : 'No farming tasks scheduled'}
              </h4>
              <p className="text-xs text-slate-500 dark:text-[#B6C5B8] max-w-sm mx-auto">
                {tasks.length === 0
                  ? isHindi
                    ? 'आपकी कार्यतालिका अभी खाली है। बुवाई, सिंचाई, खाद या मृदा परीक्षण जोड़ने के लिए "नया कार्य जोड़ें" दबाएं।'
                    : 'Your farming schedule is currently empty. Click "Add Field Task" to plan sowing, irrigation, spraying, or soil testing.'
                  : isHindi
                  ? 'चयनित फ़िल्टर के अनुसार कोई कार्य नहीं मिला।'
                  : 'No tasks match your current status/date filter.'}
              </p>
              {tasks.length === 0 && (
                <button
                  type="button"
                  onClick={openCreateTask}
                  className="bg-[#075B35] hover:bg-[#054528] text-white px-5 py-2 rounded-full text-xs font-bold transition cursor-pointer"
                >
                  {isHindi ? '+ पहला कार्य जोड़ें' : '+ Create First Task'}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTasks.map((task) => {
                const schStatus = computeTaskScheduleStatus(task);
                const timeWin = formatTimeWindow(task.startTime, task.endTime);

                return (
                  <div
                    key={task._id}
                    className={`p-4 sm:p-5 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      task.completed
                        ? 'bg-slate-50/70 dark:bg-[#17251D]/30 border-slate-200/60 dark:border-[#34483A] opacity-80'
                        : 'bg-white dark:bg-[#1E3025] border-slate-200/80 dark:border-[#34483A] shadow-xs'
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleTaskComplete(task)}
                        aria-label={task.completed ? 'Mark incomplete' : 'Mark completed'}
                        className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                          task.completed
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-600 hover:border-emerald-500 bg-slate-50 dark:bg-[#17251D] text-transparent'
                        }`}
                      >
                        <i className="ri-check-line text-sm font-bold"></i>
                      </button>

                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-sm font-bold ${
                              task.completed
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-[#F3F7F1]'
                            }`}
                          >
                            {task.title}
                          </span>

                          <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#17251D] text-slate-600 dark:text-slate-300">
                            {getTaskCategoryLabel(task.category, isHindi)}
                          </span>

                          {task.cropName && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                              🌾 {task.cropName}
                            </span>
                          )}

                          {schStatus === 'OVERDUE' && (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                              {isHindi ? 'विलंबित' : 'OVERDUE'}
                            </span>
                          )}

                          <span
                            className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                              task.priority === 'HIGH'
                                ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300'
                                : task.priority === 'MEDIUM'
                                ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300'
                                : 'bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300'
                            }`}
                          >
                            {task.priority || 'MEDIUM'}
                          </span>
                        </div>

                        {task.notes && (
                          <p className="text-xs text-slate-500 dark:text-[#B6C5B8] leading-relaxed">
                            {task.notes}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                          {task.dueDate && (
                            <span className="inline-flex items-center gap-1">
                              <i className="ri-calendar-line"></i>
                              {new Date(task.dueDate).toISOString().slice(0, 10)}
                            </span>
                          )}
                          {timeWin && (
                            <span className="inline-flex items-center gap-1">
                              <i className="ri-time-line"></i>
                              {timeWin}
                            </span>
                          )}
                          {task.location && (
                            <span className="inline-flex items-center gap-1">
                              <i className="ri-map-pin-line"></i>
                              {task.location}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Row Actions: View, Edit, Delete */}
                    <div className="flex items-center justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-[#34483A]">
                      <button
                        type="button"
                        onClick={() => handleViewTaskDetails(task._id)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-[#17251D] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
                      >
                        {isHindi ? 'देखें' : 'View'}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditTask(task)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 transition cursor-pointer"
                      >
                        {isHindi ? 'संपादित करें' : 'Edit'}
                      </button>

                      {confirmDeleteTaskId === task._id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(task._id)}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                          >
                            {isHindi ? 'हटाएं' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTaskId(null)}
                            className="px-2 py-1 rounded-lg text-[11px] text-slate-500 hover:underline cursor-pointer"
                          >
                            {isHindi ? 'रद्द' : 'Cancel'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTaskId(task._id)}
                          aria-label={isHindi ? 'कार्य हटाएं' : 'Delete task'}
                          className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                        >
                          <i className="ri-delete-bin-line text-base"></i>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ────────────────── SECTION 2: APPOINTMENTS & BOOKINGS ────────────────── */}
      {sectionTab === 'APPOINTMENTS' && (
        <div className="space-y-6">
          {apptNotice && (
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
              <i className="ri-checkbox-circle-line text-base"></i>
              <span>{apptNotice}</span>
            </div>
          )}

          {/* Authoritative Krishi Yantra Bookings Integration (Read-Only, Zero Duplication) */}
          <div className="bg-white dark:bg-[#1E3025] border border-emerald-200/80 dark:border-[#34483A] rounded-3xl p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#075B35] dark:text-[#8BCF63] block">
                  {isHindi ? 'कृषि यंत्र बुकिंग एकीकरण' : 'KRISHI YANTRA MACHINERY BOOKINGS'}
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-[#F3F7F1]">
                  {isHindi ? 'आपकी सक्रिय मशीनरी बुकिंग' : 'Active Machinery Bookings (Live Sync)'}
                </h3>
              </div>
              {onSelectTab && (
                <button
                  type="button"
                  onClick={() => onSelectTab('yantra')}
                  className="self-start sm:self-auto text-xs font-bold text-[#075B35] dark:text-[#8BCF63] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>{isHindi ? 'कृषि यंत्र में प्रबंधित करें →' : 'Manage in Krishi Yantra →'}</span>
                </button>
              )}
            </div>

            {yantraBookings.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-[#B6C5B8]">
                {isHindi
                  ? 'अभी कोई सक्रिय कृषि यंत्र बुकिंग नहीं है। नई बुकिंग के लिए कृषि यंत्र मॉड्यूल खोलें।'
                  : 'No active Krishi Yantra machinery bookings found for your account.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {yantraBookings.map((b) => (
                  <div
                    key={b._id}
                    className="p-4 rounded-2xl bg-[#f7faf7] dark:bg-[#17251D] border border-emerald-100 dark:border-[#34483A] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300">
                        {b.bookingCode}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                        {getBookingStatusLabel(b.status, isHindi)}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-[#F3F7F1]">
                      🚜 {isHindi && b.titleHi ? b.titleHi : b.title}
                    </h4>
                    <div className="text-xs text-slate-600 dark:text-[#B6C5B8] flex flex-wrap gap-3">
                      <span>
                        <i className="ri-calendar-line mr-1"></i>
                        {b.serviceDate}
                      </span>
                      <span>
                        <i className="ri-time-line mr-1"></i>
                        {formatBookingHourWindow(b.startHour, b.endHour)}
                      </span>
                      {(b.district || b.state) && (
                        <span>
                          <i className="ri-map-pin-line mr-1"></i>
                          {[b.district, b.state].filter(Boolean).join(', ')}
                        </span>
                      )}
                    </div>
                    {b.totalEstimatedInr != null && (
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {isHindi ? 'अनुमानित किराया:' : 'Estimated Total:'} ₹
                        {Number(b.totalEstimatedInr).toLocaleString('en-IN')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Farmer Appointments Filter & List */}
          <div className="space-y-4">
            <div className="bg-white dark:bg-[#1E3025] border border-slate-200/80 dark:border-[#34483A] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { key: 'ALL', label: isHindi ? 'सभी' : 'All' },
                  { key: 'SCHEDULED', label: isHindi ? 'निर्धारित' : 'Scheduled' },
                  { key: 'COMPLETED', label: isHindi ? 'पूर्ण' : 'Completed' },
                  { key: 'CANCELLED', label: isHindi ? 'रद्द' : 'Cancelled' },
                ].map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setApptStatusFilter(s.key)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      apptStatusFilter === s.key
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                        : 'text-slate-600 dark:text-[#B6C5B8] hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={apptDateFilter}
                  onChange={(e) => setApptDateFilter(e.target.value)}
                  aria-label={isHindi ? 'अपॉइंटमेंट तारीख' : 'Appointment date filter'}
                  className="bg-slate-50 dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3 py-1.5 text-xs text-slate-800 dark:text-[#F3F7F1]"
                />
                <button
                  type="button"
                  onClick={openCreateAppt}
                  className="bg-[#075B35] hover:bg-[#054528] text-white px-4 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  {isHindi ? '+ नया अपॉइंटमेंट' : '+ Schedule Visit'}
                </button>
              </div>
            </div>

            {loadingAppts ? (
              <div className="py-12 text-center">
                <div className="w-7 h-7 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
              </div>
            ) : apptError ? (
              <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-300 text-xs">
                {apptError}
              </div>
            ) : filteredAppointments.length === 0 ? (
              <div className="py-12 text-center bg-white dark:bg-[#1E3025] rounded-3xl border border-slate-200/80 dark:border-[#34483A] p-8 space-y-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-[#F3F7F1]">
                  {isHindi ? 'कोई अपॉइंटमेंट दर्ज नहीं है' : 'No farmer appointments scheduled'}
                </h4>
                <p className="text-xs text-slate-500 dark:text-[#B6C5B8] max-w-md mx-auto">
                  {isHindi
                    ? 'मंडी यात्रा, कृषि विशेषज्ञ परामर्श या अन्य कृषि भेंट जोड़ने के लिए "+ नया अपॉइंटमेंट" दबाएं।'
                    : 'Schedule your Mandi visits, agri expert consultations, or market trips so they persist securely in MongoDB.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredAppointments.map((appt) => {
                  const timeWin = formatTimeWindow(appt.startTime, appt.endTime);
                  return (
                    <div
                      key={appt._id}
                      className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#1E3025] border border-slate-200/80 dark:border-[#34483A] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900 dark:text-[#F3F7F1]">
                            {appt.title}
                          </span>
                          <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300">
                            {getAppointmentTypeLabel(appt.appointmentType, isHindi)}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              appt.status === 'COMPLETED'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : appt.status === 'CANCELLED'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            }`}
                          >
                            {appt.status}
                          </span>
                        </div>
                        {appt.notes && (
                          <p className="text-xs text-slate-500 dark:text-[#B6C5B8]">{appt.notes}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-[#B6C5B8]">
                          <span>
                            <i className="ri-calendar-line mr-1"></i>
                            {new Date(appt.scheduledDate).toISOString().slice(0, 10)}
                          </span>
                          {timeWin && (
                            <span>
                              <i className="ri-time-line mr-1"></i>
                              {timeWin}
                            </span>
                          )}
                          {appt.location && (
                            <span>
                              <i className="ri-map-pin-line mr-1"></i>
                              {appt.location}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                        {appt.status === 'SCHEDULED' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateApptStatus(appt._id, 'COMPLETED')}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                          >
                            {isHindi ? 'पूर्ण करें' : 'Complete'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditAppt(appt)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-[#17251D] text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          {isHindi ? 'संपादित' : 'Edit'}
                        </button>
                        {confirmDeleteApptId === appt._id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteAppt(appt._id)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-600 text-white cursor-pointer"
                            >
                              {isHindi ? 'हटाएं' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteApptId(null)}
                              className="px-2 py-1 text-[11px] text-slate-500 cursor-pointer"
                            >
                              {isHindi ? 'रद्द' : 'Cancel'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteApptId(appt._id)}
                            aria-label={isHindi ? 'अपॉइंटमेंट हटाएं' : 'Delete appointment'}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                          >
                            <i className="ri-delete-bin-line text-base"></i>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Agronomic Reference Footer */}
      <div className="p-6 rounded-3xl bg-slate-50 dark:bg-[#1E3025] border border-slate-200/80 dark:border-[#34483A]">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
          <i className="ri-book-read-line text-emerald-600"></i>
          <span>
            {isHindi
              ? 'ICAR महत्वपूर्ण फसल अवस्था संदर्भ'
              : 'ICAR Critical Growth Stages Reference (Rabi Cereals & Pulses)'}
          </span>
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-600 dark:text-[#B6C5B8]">
          <div className="p-3 rounded-2xl bg-white dark:bg-[#17251D] border border-slate-200/60 dark:border-[#34483A]/60">
            <span className="font-bold text-slate-900 dark:text-[#F3F7F1] block">1. CRI Stage (Wheat)</span>
            <span className="text-[11px] text-slate-500 block mt-0.5">20–25 DAS</span>
            <p className="text-[11px] mt-1">
              Crown root initiation is moisture-critical; timely first irrigation protects tillering.
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-white dark:bg-[#17251D] border border-slate-200/60 dark:border-[#34483A]/60">
            <span className="font-bold text-slate-900 dark:text-[#F3F7F1] block">2. Branching & Podding (Gram)</span>
            <span className="text-[11px] text-slate-500 block mt-0.5">40–45 DAS & 60–65 DAS</span>
            <p className="text-[11px] mt-1">
              Avoid excess standing water at active flowering to prevent flower drop.
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-white dark:bg-[#17251D] border border-slate-200/60 dark:border-[#34483A]/60">
            <span className="font-bold text-slate-900 dark:text-[#F3F7F1] block">3. Grain Filling (Wheat)</span>
            <span className="text-[11px] text-slate-500 block mt-0.5">85–95 DAS</span>
            <p className="text-[11px] mt-1">
              Schedule light irrigation after checking wind forecasts to reduce lodging risk.
            </p>
          </div>
        </div>
      </div>

      {/* Create / Edit Task Modal */}
      {taskModalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#1E3025] rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-[#34483A] relative my-6">
            <button
              type="button"
              onClick={() => setTaskModalMode(null)}
              aria-label="Close"
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-2 rounded-full cursor-pointer"
            >
              <i className="ri-close-line text-xl"></i>
            </button>

            <h3 className="text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1] mb-4">
              {taskModalMode === 'edit'
                ? isHindi
                  ? 'कार्य संपादित करें'
                  : 'Edit Farming Task'
                : isHindi
                ? 'नया खेती कार्य जोड़ें'
                : 'Add Farming Task'}
            </h3>

            {taskFormError && (
              <div className="mb-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs">
                {taskFormError}
              </div>
            )}

            <form onSubmit={handleSaveTask} className="space-y-3.5 max-h-[68vh] overflow-y-auto pr-1">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isHindi ? 'कार्य शीर्षक *' : 'Task Title *'}
                </label>
                <input
                  type="text"
                  required
                  value={taskForm.title}
                  onChange={(e) => setTaskForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder={isHindi ? 'उदा. पहली सिंचाई व यूरिया छिड़काव' : 'e.g. First CRI Irrigation'}
                  className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-4 py-2 text-sm text-slate-900 dark:text-[#F3F7F1]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'कार्य प्रकार' : 'Task Type'}
                  </label>
                  <select
                    value={taskForm.category}
                    onChange={(e) => setTaskForm((f) => ({ ...f, category: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                  >
                    {FARM_TASK_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {isHindi ? c.hi : c.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'प्राथमिकता' : 'Priority'}
                  </label>
                  <select
                    value={taskForm.priority}
                    onChange={(e) => setTaskForm((f) => ({ ...f, priority: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                  >
                    <option value="HIGH">{isHindi ? 'उच्च (High)' : 'High'}</option>
                    <option value="MEDIUM">{isHindi ? 'मध्यम (Medium)' : 'Medium'}</option>
                    <option value="LOW">{isHindi ? 'कम (Low)' : 'Low'}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'तारीख *' : 'Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={taskForm.dueDate}
                    onChange={(e) => setTaskForm((f) => ({ ...f, dueDate: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'प्रारंभ समय' : 'Start Time'}
                  </label>
                  <input
                    type="time"
                    value={taskForm.startTime}
                    onChange={(e) => setTaskForm((f) => ({ ...f, startTime: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'समाप्ति समय' : 'End Time'}
                  </label>
                  <input
                    type="time"
                    value={taskForm.endTime}
                    onChange={(e) => setTaskForm((f) => ({ ...f, endTime: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'फसल (वैकल्पिक)' : 'Related Crop (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={taskForm.cropName}
                    onChange={(e) => setTaskForm((f) => ({ ...f, cropName: e.target.value }))}
                    placeholder={isHindi ? 'उदा. गेहूं, धान' : 'e.g. Wheat, Tomato'}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'खेत / स्थान (वैकल्पिक)' : 'Field / Location (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={taskForm.location}
                    onChange={(e) => setTaskForm((f) => ({ ...f, location: e.target.value }))}
                    placeholder={isHindi ? 'उदा. उत्तरी खेत' : 'e.g. North Plot'}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isHindi ? 'विवरण / नोट्स' : 'Description / Notes'}
                </label>
                <textarea
                  rows={2}
                  value={taskForm.notes}
                  onChange={(e) => setTaskForm((f) => ({ ...f, notes: e.target.value }))}
                  className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-4 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTaskModalMode(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-500 cursor-pointer"
                >
                  {isHindi ? 'रद्द करें' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={savingTask}
                  className="px-6 py-2 bg-[#075B35] hover:bg-[#054528] text-white text-xs font-bold rounded-2xl cursor-pointer disabled:opacity-50"
                >
                  {savingTask
                    ? isHindi
                      ? 'सहेजा जा रहा है...'
                      : 'Saving...'
                    : taskModalMode === 'edit'
                    ? isHindi
                      ? 'अपडेट सहेजें'
                      : 'Save Changes'
                    : isHindi
                    ? 'कार्य सहेजें'
                    : 'Save Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Individual Task Details Modal */}
      {(viewingTask || loadingTaskDetail) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#1E3025] rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-[#34483A] relative space-y-4">
            <button
              type="button"
              onClick={() => setViewingTask(null)}
              aria-label="Close"
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-2 cursor-pointer"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
            {loadingTaskDetail ? (
              <div className="py-10 text-center text-xs text-slate-500">Loading...</div>
            ) : (
              <>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  {getTaskCategoryLabel(viewingTask.category, isHindi)}
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                  {viewingTask.title}
                </h3>
                <div className="text-xs text-slate-600 dark:text-[#B6C5B8] space-y-1.5">
                  <div>
                    <strong>{isHindi ? 'तारीख:' : 'Date:'}</strong>{' '}
                    {new Date(viewingTask.dueDate).toISOString().slice(0, 10)}
                  </div>
                  {formatTimeWindow(viewingTask.startTime, viewingTask.endTime) && (
                    <div>
                      <strong>{isHindi ? 'समय:' : 'Time:'}</strong>{' '}
                      {formatTimeWindow(viewingTask.startTime, viewingTask.endTime)}
                    </div>
                  )}
                  {viewingTask.cropName && (
                    <div>
                      <strong>{isHindi ? 'फसल:' : 'Crop:'}</strong> {viewingTask.cropName}
                    </div>
                  )}
                  {viewingTask.location && (
                    <div>
                      <strong>{isHindi ? 'स्थान:' : 'Location:'}</strong> {viewingTask.location}
                    </div>
                  )}
                  {viewingTask.notes && (
                    <div>
                      <strong>{isHindi ? 'नोट्स:' : 'Notes:'}</strong> {viewingTask.notes}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Appointment Modal */}
      {apptModalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#1E3025] rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-[#34483A] relative my-6">
            <button
              type="button"
              onClick={() => setApptModalMode(null)}
              aria-label="Close"
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-2 cursor-pointer"
            >
              <i className="ri-close-line text-xl"></i>
            </button>

            <h3 className="text-lg font-extrabold text-slate-900 dark:text-[#F3F7F1] mb-4">
              {apptModalMode === 'edit'
                ? isHindi
                  ? 'अपॉइंटमेंट संपादित करें'
                  : 'Edit Appointment'
                : isHindi
                ? 'नया अपॉइंटमेंट शेड्यूल करें'
                : 'Schedule New Appointment'}
            </h3>

            {apptFormError && (
              <div className="mb-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs">
                {apptFormError}
              </div>
            )}

            <form onSubmit={handleSaveAppt} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isHindi ? 'शीर्षक *' : 'Title *'}
                </label>
                <input
                  type="text"
                  required
                  value={apptForm.title}
                  onChange={(e) => setApptForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder={isHindi ? 'उदा. सीहोर मंडी बिक्री यात्रा' : 'e.g. Sehore Mandi Visit'}
                  className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-4 py-2 text-sm text-slate-900 dark:text-[#F3F7F1]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'अपॉइंटमेंट प्रकार' : 'Appointment Type'}
                  </label>
                  <select
                    value={apptForm.appointmentType}
                    onChange={(e) =>
                      setApptForm((f) => ({ ...f, appointmentType: e.target.value }))
                    }
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                  >
                    {APPOINTMENT_TYPES_META.map((t) => (
                      <option key={t.value} value={t.value}>
                        {isHindi ? t.hi : t.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'तारीख *' : 'Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={apptForm.scheduledDate}
                    onChange={(e) => setApptForm((f) => ({ ...f, scheduledDate: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'प्रारंभ समय' : 'Start Time'}
                  </label>
                  <input
                    type="time"
                    value={apptForm.startTime}
                    onChange={(e) => setApptForm((f) => ({ ...f, startTime: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'समाप्ति समय' : 'End Time'}
                  </label>
                  <input
                    type="time"
                    value={apptForm.endTime}
                    onChange={(e) => setApptForm((f) => ({ ...f, endTime: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'स्थान / मंडी' : 'Location'}
                  </label>
                  <input
                    type="text"
                    value={apptForm.location}
                    onChange={(e) => setApptForm((f) => ({ ...f, location: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isHindi ? 'संबंधित फसल' : 'Related Crop'}
                  </label>
                  <input
                    type="text"
                    value={apptForm.relatedCrop}
                    onChange={(e) => setApptForm((f) => ({ ...f, relatedCrop: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isHindi ? 'नोट्स' : 'Notes'}
                </label>
                <textarea
                  rows={2}
                  value={apptForm.notes}
                  onChange={(e) => setApptForm((f) => ({ ...f, notes: e.target.value }))}
                  className="w-full bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-2xl px-4 py-2 text-xs text-slate-900 dark:text-[#F3F7F1]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setApptModalMode(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-500 cursor-pointer"
                >
                  {isHindi ? 'रद्द करें' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={savingAppt}
                  className="px-6 py-2 bg-[#075B35] hover:bg-[#054528] text-white text-xs font-bold rounded-2xl cursor-pointer disabled:opacity-50"
                >
                  {savingAppt
                    ? isHindi
                      ? 'सहेजा जा रहा है...'
                      : 'Saving...'
                    : isHindi
                    ? 'अपॉइंटमेंट सहेजें'
                    : 'Save Appointment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
