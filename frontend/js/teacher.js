const user = requireRole('teacher');
if (user) document.getElementById('teacherName').textContent = user.name;

document.getElementById('logoutBtn').addEventListener('click', logout);

let allSchedules = [];
let activeFilter = 'all';

const grid = document.getElementById('scheduleGrid');
const loadingState = document.getElementById('loadingState');
const errorState = document.getElementById('errorState');
const emptyState = document.getElementById('emptyState');

// ---- Fetch & render ----
async function loadSchedules() {
  loadingState.classList.remove('hidden');
  errorState.classList.add('hidden');
  emptyState.classList.add('hidden');
  grid.innerHTML = '';

  try {
    const data = await apiRequest('/teacher/schedules');
    allSchedules = data.schedules;
    renderSchedules();
  } catch (err) {
    errorState.textContent = err.message;
    errorState.classList.remove('hidden');
  } finally {
    loadingState.classList.add('hidden');
  }
}

function renderSchedules() {
  const filtered = activeFilter === 'all' ? allSchedules : allSchedules.filter((s) => s.status === activeFilter);

  if (filtered.length === 0) {
    grid.innerHTML = '';
    emptyState.classList.remove('hidden');
    return;
  }
  emptyState.classList.add('hidden');

  grid.innerHTML = filtered.map(renderCard).join('');

  // Attach edit handlers after DOM insertion
  document.querySelectorAll('[data-edit-id]').forEach((btn) => {
    btn.addEventListener('click', () => openEditModal(btn.dataset.editId));
  });
}

function renderCard(slot) {
  const isActive = slot.status === 'Active';
  const badgeClasses = isActive ? 'bg-leaf-100 text-leaf border-leaf/30' : 'bg-stone/10 text-stone border-stone/30';
  const barColor = isActive ? 'bg-leaf' : 'bg-stone';

  return `
    <div class="bg-white border border-stone/20 rounded-sm shadow-sm overflow-hidden flex">
      <div class="w-1.5 ${barColor}"></div>
      <div class="p-4 flex-1">
        <div class="flex items-start justify-between gap-2">
          <div>
            <p class="text-[11px] font-mono uppercase tracking-wide text-stone">${slot.dayOfWeek}</p>
            <p class="font-display font-semibold text-sm">${slot.startTime} – ${slot.endTime}</p>
          </div>
          <span class="text-[10px] font-semibold uppercase tracking-wide border ${badgeClasses} px-2 py-1 rounded-full whitespace-nowrap">${slot.status}</span>
        </div>

        <div class="mt-3 space-y-1 text-sm min-h-[3.5rem]">
          ${isActive ? `
            <p class="font-medium">${escapeHtml(slot.courseName)}</p>
            ${slot.section ? `<p class="text-stone text-xs">Section: ${escapeHtml(slot.section)}</p>` : ''}
            ${slot.ongoingTopic ? `<p class="text-stone text-xs">Topic: ${escapeHtml(slot.ongoingTopic)}</p>` : ''}
          ` : `<p class="text-stone/70 italic text-xs">No class currently assigned to this slot.</p>`}
        </div>

        <button data-edit-id="${slot._id}"
          class="mt-3 w-full text-xs font-medium border border-navy text-navy hover:bg-navy hover:text-white transition-colors rounded-sm py-1.5">
          ${isActive ? 'Edit Details' : 'Add Class'}
        </button>
      </div>
    </div>
  `;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

// ---- Filters ----
document.querySelectorAll('.filter-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeFilter = btn.dataset.filter;
    document.querySelectorAll('.filter-btn').forEach((b) => {
      b.classList.remove('bg-navy', 'text-white');
    });
    btn.classList.add('bg-navy', 'text-white');
    renderSchedules();
  });
});

// ---- Edit modal ----
const editModal = document.getElementById('editModal');
const editForm = document.getElementById('editForm');
const modalError = document.getElementById('modalError');

function openEditModal(scheduleId) {
  const slot = allSchedules.find((s) => s._id === scheduleId);
  if (!slot) return;

  document.getElementById('editScheduleId').value = slot._id;
  document.getElementById('modalSlotMeta').textContent = `${slot.dayOfWeek} · ${slot.startTime}–${slot.endTime}`;
  document.getElementById('editCourseName').value = slot.courseName || '';
  document.getElementById('editSection').value = slot.section || '';
  document.getElementById('editCourseDuration').value = slot.courseDuration || '';
  document.getElementById('editOngoingTopic').value = slot.ongoingTopic || '';
  document.getElementById('editExpectedMonth').value = slot.expectedCompletionMonth || '';
  modalError.classList.add('hidden');

  editModal.classList.remove('hidden');
}

function closeEditModal() {
  editModal.classList.add('hidden');
}

document.getElementById('closeModalBtn').addEventListener('click', closeEditModal);
document.getElementById('cancelEditBtn').addEventListener('click', closeEditModal);
editModal.addEventListener('click', (e) => {
  if (e.target === editModal) closeEditModal();
});

editForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  modalError.classList.add('hidden');

  const id = document.getElementById('editScheduleId').value;
  const payload = {
    courseName: document.getElementById('editCourseName').value.trim(),
    section: document.getElementById('editSection').value.trim(),
    courseDuration: document.getElementById('editCourseDuration').value.trim(),
    ongoingTopic: document.getElementById('editOngoingTopic').value.trim(),
    expectedCompletionMonth: document.getElementById('editExpectedMonth').value,
  };

  const saveBtn = document.getElementById('saveEditBtn');
  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving…';

  try {
    await apiRequest(`/teacher/schedules/${id}`, { method: 'PUT', body: payload });
    closeEditModal();
    await loadSchedules();
  } catch (err) {
    modalError.textContent = err.message;
    modalError.classList.remove('hidden');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save Changes';
  }
});

loadSchedules();
