const express = require('express');
const { body, validationResult } = require('express-validator');
const Schedule = require('../models/Schedule');
const User = require('../models/User');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// Every route in this file requires a logged-in ADMIN.
router.use(verifyToken, authorizeRoles('admin'));

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: errors.array()[0].msg, errors: errors.array() });
  }
  next();
};

// -----------------------------------------------------------------------
// GET /api/admin/teachers
// Lists all teacher accounts — used to populate filter dropdowns and the
// "assign to teacher" select when creating a new schedule slot.
// -----------------------------------------------------------------------
router.get('/teachers', async (req, res, next) => {
  try {
    const teachers = await User.find({ role: 'teacher' }).select('name email department').sort({ name: 1 });
    res.status(200).json({ success: true, teachers });
  } catch (err) {
    next(err);
  }
});

// -----------------------------------------------------------------------
// GET /api/admin/schedules
// Master view across ALL teachers. Supports filtering by:
//   ?teacher=<teacherId>   ?teacherName=<partial text>
//   ?course=<partial text> ?status=Active|No Class  ?day=<Monday..>
// -----------------------------------------------------------------------
router.get('/schedules', async (req, res, next) => {
  try {
    const { teacher, teacherName, course, status, day } = req.query;
    const filter = {};

    if (teacher) filter.teacher = teacher;
    if (status) filter.status = status;
    if (day) filter.dayOfWeek = day;
    if (course) filter.courseName = { $regex: course, $options: 'i' };

    // Filtering by teacher NAME requires resolving matching user ids first,
    // since `teacher` on Schedule is a reference, not a plain string.
    if (teacherName) {
      const matchingTeachers = await User.find({
        role: 'teacher',
        name: { $regex: teacherName, $options: 'i' },
      }).select('_id');
      filter.teacher = { $in: matchingTeachers.map((t) => t._id) };
    }

    const schedules = await Schedule.find(filter)
      .populate('teacher', 'name email department')
      .sort({ dayOfWeek: 1, startTime: 1 });

    res.status(200).json({ success: true, count: schedules.length, schedules });
  } catch (err) {
    next(err);
  }
});

// -----------------------------------------------------------------------
// POST /api/admin/schedules
// Creates a brand-new time slot for a teacher (structural fields only —
// class details can be left blank and filled in later by the teacher).
// -----------------------------------------------------------------------
router.post(
  '/schedules',
  [
    body('teacher').isMongoId().withMessage('A valid teacher id is required'),
    body('dayOfWeek')
      .isIn(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
      .withMessage('Invalid day of week'),
    body('startTime').matches(/^([01]\d|2[0-3]):([0-5]\d)$/).withMessage('startTime must be HH:MM'),
    body('endTime').matches(/^([01]\d|2[0-3]):([0-5]\d)$/).withMessage('endTime must be HH:MM'),
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const teacherExists = await User.findOne({ _id: req.body.teacher, role: 'teacher' });
      if (!teacherExists) {
        return res.status(404).json({ success: false, message: 'Teacher not found.' });
      }

      const schedule = await Schedule.create({
        teacher: req.body.teacher,
        dayOfWeek: req.body.dayOfWeek,
        startTime: req.body.startTime,
        endTime: req.body.endTime,
        courseName: req.body.courseName || '',
        section: req.body.section || '',
        ongoingTopic: req.body.ongoingTopic || '',
        courseDuration: req.body.courseDuration || '',
        expectedCompletionMonth: req.body.expectedCompletionMonth || '',
        createdBy: req.user._id,
        lastUpdatedBy: req.user._id,
      });

      const populated = await schedule.populate('teacher', 'name email department');
      res.status(201).json({ success: true, schedule: populated });
    } catch (err) {
      next(err);
    }
  }
);

// -----------------------------------------------------------------------
// PUT /api/admin/schedules/:id
// Admins can update ANY field on ANY schedule, including reassigning the
// teacher or changing the time slot — unlike the restricted teacher route.
// -----------------------------------------------------------------------
router.put(
  '/schedules/:id',
  [
    body('dayOfWeek')
      .optional()
      .isIn(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']),
    body('startTime').optional().matches(/^([01]\d|2[0-3]):([0-5]\d)$/),
    body('endTime').optional().matches(/^([01]\d|2[0-3]):([0-5]\d)$/),
    body('teacher').optional().isMongoId(),
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const schedule = await Schedule.findById(req.params.id);
      if (!schedule) {
        return res.status(404).json({ success: false, message: 'Schedule slot not found.' });
      }

      const editableFields = [
        'teacher', 'dayOfWeek', 'startTime', 'endTime',
        'courseName', 'section', 'ongoingTopic', 'courseDuration', 'expectedCompletionMonth',
      ];
      editableFields.forEach((field) => {
        if (req.body[field] !== undefined) schedule[field] = req.body[field];
      });
      schedule.lastUpdatedBy = req.user._id;

      await schedule.save();
      const populated = await schedule.populate('teacher', 'name email department');
      res.status(200).json({ success: true, schedule: populated });
    } catch (err) {
      next(err);
    }
  }
);

// -----------------------------------------------------------------------
// DELETE /api/admin/schedules/:id
// Admin-only hard delete. Teachers have no access to this route at all.
// -----------------------------------------------------------------------
router.delete('/schedules/:id', async (req, res, next) => {
  try {
    const schedule = await Schedule.findByIdAndDelete(req.params.id);
    if (!schedule) {
      return res.status(404).json({ success: false, message: 'Schedule slot not found.' });
    }
    res.status(200).json({ success: true, message: 'Schedule slot deleted.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
