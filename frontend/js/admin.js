const user = requireRole('admin');
if (user) document.getElementById('adminName').textContent = user.name;

document.getElementById('logoutBtn').addEventListener('click', logout);

let teachers = [];
let schedules = [];
let deleteTargetId = null;

const loadingState = document.getElementById('loadingState');
const errorState = document.getElementById('errorState');
const emptyState = document.getElementById('emptyState');
const tableWrapper = document.getElementById('tableWrapper');
const tableBody = document.getElementById('scheduleTableBody');

// ---- Initial load ----
async function init() {
  try {
    const teacherData = await apiRequest('/admin/teachers');
    teachers = teacherData.teachers;
    populateTeacherSelect();
  } catch (err) {
    console.error('Failed to load teachers:', err.message);
  }
  await loadSchedules();
}

function populateTeacherSelect() {
  const select = document.getElementById('fieldTeacher');
  select.innerHTML = teachers
    .map((t) => `<option value="${t._id}">${escapeHtml(t.name)}${t.department ? ` — ${escapeHtml(t.department)}` : ''}</option>`)
    .join('');
}

// ---- Fetch & render schedules ----
async function loadSchedules() {
  loadingState.classList.remove('hidden');
  errorState.classList.add('hidden');
  emptyState.classList.add('hidden');
  tableWrapper.classList.add('hidden');

  const params = new URLSearchParams();
  const teacherName = document.getElementById('filterTeacherName').value.trim();
  const course = document.getElementById('filterCourse').value.trim();
  const status = document.getElementById('filterStatus').value;
  if (teacherName) params.set('teacherName', teacherName);
  if (course) params.set('course', course);
  if (status) params.set('status', status);

  try {
    const data = await apiRequest(`/admin/schedules?${params.toString()}`);
    schedules = data.schedules;
    renderTable();
  } catch (err) {
    errorState.textContent = err.message;
    errorState.classList.remove('hidden');
  } finally {
    loadingState.classList.add('hidden');
  }
}

function renderTable() {
  if (schedules.length === 0) {
    emptyState.classList.remove('hidden');
    tableWrapper.classList.add('hidden');
    return;
  }
  emptyState.classList.add('hidden');
  tableWrapper.classList.remove('hidden');

  tableBody.innerHTML = schedules.map(renderRow).join('');

  document.querySelectorAll('[data-edit-id]').forEach((btn) => {
    btn.addEventListener('click', () => openEditModal(btn.dataset.editId));
  });
  document.querySelectorAll('[data-delete-id]').forEach((btn) => {
    btn.addEventListener('click', () => openDeleteModal(btn.dataset.deleteId));
  });
}

function renderRow(slot) {
  const isActive = slot.status === 'Active';
  const badgeClasses = isActive ? 'bg-leaf-100 text-leaf border-leaf/30' : 'bg-stone/10 text-stone border-stone/30';
  const teacherName = slot.teacher ? slot.teacher.name : 'Unassigned';

  return `
    <tr class="hover:bg-navy/5">
      <td class="px-4 py-3 font-medium">${escapeHtml(teacherName)}</td>
      <td class="px-4 py-3 font-mono text-xs text-stone">${slot.dayOfWeek}, ${slot.startTime}–${slot.endTime}</td>
      <td class="px-4 py-3">${isActive ? escapeHtml(slot.courseName) : '<span class="text-stone/60 italic">—</span>'}</td>
      <td class="px-4 py-3 text-stone">${escapeHtml(slot.section) || '—'}</td>
      <td class="px-4 py-3">
        <span class="text-[10px] font-semibold uppercase tracking-wide border ${badgeClasses} px-2 py-1 rounded-full whitespace-nowrap">${slot.status}</span>
      </td>
      <td class="px-4 py-3 text-right space-x-2 whitespace-nowrap">
        <button data-edit-id="${slot._id}" class="text-xs font-medium text-navy hover:underline">Edit</button>
        <button data-delete-id="${slot._id}" class="text-xs font-medium text-rust hover:underline">Delete</button>
      </td>
    </tr>
  `;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

document.getElementById('applyFilterBtn').addEventListener('click', loadSchedules);

// ---- Create / Edit modal ----
const editModal = document.getElementById('editModal');
const scheduleForm = document.getElementById('scheduleForm');
const modalError = document.getElementById('modalError');
const modalTitle = document.getElementById('modalTitle');

document.getElementById('openCreateBtn').addEventListener('click', () => openCreateModal());

function openCreateModal() {
  scheduleForm.reset();
  document.getElementById('editScheduleId').value = '';
  modalTitle.textContent = 'New Time Slot';
  modalError.classList.add('hidden');
  editModal.classList.remove('hidden');
}

function openEditModal(scheduleId) {
  const slot = schedules.find((s) => s._id === scheduleId);
  if (!slot) return;

  document.getElementById('editScheduleId').value = slot._id;
  document.getElementById('fieldTeacher').value = slot.teacher ? slot.teacher._id : '';
  document.getElementById('fieldDay').value = slot.dayOfWeek;
  document.getElementById('fieldStartTime').value = slot.startTime;
  document.getElementById('fieldEndTime').value = slot.endTime;
  document.getElementById('fieldCourseName').value = slot.courseName || '';
  document.getElementById('fieldSection').value = slot.section || '';
  document.getElementById('fieldCourseDuration').value = slot.courseDuration || '';
  document.getElementById('fieldOngoingTopic').value = slot.ongoingTopic || '';
  document.getElementById('fieldExpectedMonth').value = slot.expectedCompletionMonth || '';

  modalTitle.textContent = 'Edit Time Slot';
  modalError.classList.add('hidden');
  editModal.classList.remove('hidden');
}

function closeEditModal() {
  editModal.classList.add('hidden');
}
document.getElementById('closeModalBtn').addEventListener('click', closeEditModal);
document.getElementById('cancelEditBtn').addEventListener('click', closeEditModal);
editModal.addEventListener('click', (e) => { if (e.target === editModal) closeEditModal(); });

scheduleForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  modalError.classList.add('hidden');

  const id = document.getElementById('editScheduleId').value;
  const payload = {
    teacher: document.getElementById('fieldTeacher').value,
    dayOfWeek: document.getElementById('fieldDay').value,
    startTime: document.getElementById('fieldStartTime').value,
    endTime: document.getElementById('fieldEndTime').value,
    courseName: document.getElementById('fieldCourseName').value.trim(),
    section: document.getElementById('fieldSection').value.trim(),
    courseDuration: document.getElementById('fieldCourseDuration').value.trim(),
    ongoingTopic: document.getElementById('fieldOngoingTopic').value.trim(),
    expectedCompletionMonth: document.getElementById('fieldExpectedMonth').value,
  };

  const saveBtn = document.getElementById('saveEditBtn');
  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving…';

  try {
    if (id) {
      await apiRequest(`/admin/schedules/${id}`, { method: 'PUT', body: payload });
    } else {
      await apiRequest('/admin/schedules', { method: 'POST', body: payload });
    }
    closeEditModal();
    await loadSchedules();
  } catch (err) {
    modalError.textContent = err.message;
    modalError.classList.remove('hidden');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save';
  }
});

// ---- Add Teacher modal ----
const addTeacherModal = document.getElementById('addTeacherModal');
const addTeacherForm = document.getElementById('addTeacherForm');
const addTeacherError = document.getElementById('addTeacherError');
const addTeacherSuccess = document.getElementById('addTeacherSuccess');

document.getElementById('openAddTeacherBtn').addEventListener('click', () => {
  addTeacherForm.reset();
  addTeacherError.classList.add('hidden');
  addTeacherSuccess.classList.add('hidden');
  addTeacherModal.classList.remove('hidden');
});

function closeAddTeacherModal() {
  addTeacherModal.classList.add('hidden');
}
document.getElementById('closeAddTeacherBtn').addEventListener('click', closeAddTeacherModal);
document.getElementById('cancelAddTeacherBtn').addEventListener('click', closeAddTeacherModal);
addTeacherModal.addEventListener('click', (e) => { if (e.target === addTeacherModal) closeAddTeacherModal(); });

addTeacherForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  addTeacherError.classList.add('hidden');
  addTeacherSuccess.classList.add('hidden');

  const payload = {
    name: document.getElementById('newTeacherName').value.trim(),
    email: document.getElementById('newTeacherEmail').value.trim(),
    department: document.getElementById('newTeacherDepartment').value.trim(),
    password: document.getElementById('newTeacherPassword').value,
    role: 'teacher',
  };

  const saveBtn = document.getElementById('saveAddTeacherBtn');
  saveBtn.disabled = true;
  saveBtn.textContent = 'Creating…';

  try {
    await apiRequest('/auth/register', { method: 'POST', body: payload });
    addTeacherSuccess.textContent = `Teacher account created for ${payload.name}.`;
    addTeacherSuccess.classList.remove('hidden');
    addTeacherForm.reset();

    // Refresh the teacher list so the new teacher shows up immediately
    // in the "New Time Slot" dropdown without needing a page reload.
    const teacherData = await apiRequest('/admin/teachers');
    teachers = teacherData.teachers;
    populateTeacherSelect();
  } catch (err) {
    addTeacherError.textContent = err.message;
    addTeacherError.classList.remove('hidden');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Create Teacher';
  }
});

// ---- Delete modal ----
const deleteModal = document.getElementById('deleteModal');

function openDeleteModal(scheduleId) {
  deleteTargetId = scheduleId;
  deleteModal.classList.remove('hidden');
}
function closeDeleteModal() {
  deleteTargetId = null;
  deleteModal.classList.add('hidden');
}
document.getElementById('cancelDeleteBtn').addEventListener('click', closeDeleteModal);
deleteModal.addEventListener('click', (e) => { if (e.target === deleteModal) closeDeleteModal(); });

document.getElementById('confirmDeleteBtn').addEventListener('click', async () => {
  if (!deleteTargetId) return;
  const btn = document.getElementById('confirmDeleteBtn');
  btn.disabled = true;
  btn.textContent = 'Deleting…';

  try {
    await apiRequest(`/admin/schedules/${deleteTargetId}`, { method: 'DELETE' });
    closeDeleteModal();
    await loadSchedules();
  } catch (err) {
    errorState.textContent = err.message;
    errorState.classList.remove('hidden');
    closeDeleteModal();
  } finally {
    btn.disabled = false;
    btn.textContent = 'Delete';
  }
});

init();
