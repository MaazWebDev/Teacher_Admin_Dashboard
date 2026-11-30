const mongoose = require('mongoose');

// A Schedule document represents ONE time slot belonging to ONE teacher.
// Admins create the slot (day/time/teacher). Teachers fill in / edit the
// class details (course name, section, topic, etc.) for that slot.
// Status is derived from whether courseName is set, but stored explicitly
// for fast filtering ("Active" vs "No Class").
const scheduleSchema = new mongoose.Schema(
  {
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'A schedule must be assigned to a teacher'],
    },
    dayOfWeek: {
      type: String,
      enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      required: [true, 'Day of week is required'],
    },
    startTime: {
      type: String, // stored as "HH:MM" 24hr format for simple comparison/sorting
      required: [true, 'Start time is required'],
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'Start time must be in HH:MM format'],
    },
    endTime: {
      type: String,
      required: [true, 'End time is required'],
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'End time must be in HH:MM format'],
    },
    status: {
      type: String,
      enum: ['Active', 'No Class'],
      default: 'No Class',
    },
    // ---- Class detail fields (editable by the assigned teacher) ----
    courseName: { type: String, trim: true, default: '', maxlength: 150 },
    section: { type: String, trim: true, default: '', maxlength: 50 },
    ongoingTopic: { type: String, trim: true, default: '', maxlength: 300 },
    courseDuration: { type: String, trim: true, default: '', maxlength: 50 }, // e.g. "3 months"
    expectedCompletionMonth: {
      type: String, // stored as "YYYY-MM" for a month picker
      trim: true,
      default: '',
      match: [/^$|^\d{4}-(0[1-9]|1[0-2])$/, 'Expected completion month must be in YYYY-MM format'],
    },
    // Audit fields
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    lastUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// Keep `status` in sync with whether a course is actually assigned.
// Runs on both .save() and findOneAndUpdate() via the pre hooks below.
function deriveStatus(doc) {
  doc.status = doc.courseName && doc.courseName.trim().length > 0 ? 'Active' : 'No Class';
}

scheduleSchema.pre('save', function preSave(next) {
  deriveStatus(this);
  next();
});

scheduleSchema.pre('findOneAndUpdate', function preUpdate(next) {
  const update = this.getUpdate();
  if (update.courseName !== undefined) {
    update.status = update.courseName && update.courseName.trim().length > 0 ? 'Active' : 'No Class';
    this.setUpdate(update);
  }
  next();
});

// Prevent the same teacher from having two overlapping-looking duplicate slots
// (same day + same start time). Not a full overlap check, but a solid guard.
scheduleSchema.index({ teacher: 1, dayOfWeek: 1, startTime: 1 }, { unique: true });

module.exports = mongoose.model('Schedule', scheduleSchema);
