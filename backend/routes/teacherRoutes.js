const express = require('express');
const { body, validationResult } = require('express-validator');
const Schedule = require('../models/Schedule');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// Every route in this file requires a logged-in TEACHER.
router.use(verifyToken, authorizeRoles('teacher'));

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: errors.array()[0].msg, errors: errors.array() });
  }
  next();
};

// -----------------------------------------------------------------------
// GET /api/teacher/schedules
// Returns ONLY the schedules belonging to the logged-in teacher.
// Supports optional ?status=Active|No Class filter.
// -----------------------------------------------------------------------
router.get('/schedules', async (req, res, next) => {
  try {
    const filter = { teacher: req.user._id };
    if (req.query.status) filter.status = req.query.status;

    const schedules = await Schedule.find(filter).sort({ dayOfWeek: 1, startTime: 1 });
    res.status(200).json({ success: true, count: schedules.length, schedules });
  } catch (err) {
    next(err);
  }
});

// -----------------------------------------------------------------------
// PUT /api/teacher/schedules/:id
// Teachers may ADD/EDIT class details for a time slot they own.
// They may NOT change teacher, dayOfWeek, startTime, endTime (structural
// fields owned by admin), and they may NEVER delete a slot (no DELETE route
// is exposed in this router at all — that is intentional, not an oversight).
// -----------------------------------------------------------------------
router.put(
  '/schedules/:id',
  [
    body('courseName').optional({ checkFalsy: false }).isString().isLength({ max: 150 }),
    body('section').optional().isString().isLength({ max: 50 }),
    body('ongoingTopic').optional().isString().isLength({ max: 300 }),
    body('courseDuration').optional().isString().isLength({ max: 50 }),
    body('expectedCompletionMonth')
      .optional({ checkFalsy: true })
      .matches(/^\d{4}-(0[1-9]|1[0-2])$/)
      .withMessage('Expected completion month must be in YYYY-MM format'),
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const schedule = await Schedule.findById(req.params.id);

      if (!schedule) {
        return res.status(404).json({ success: false, message: 'Schedule slot not found.' });
      }

      // Ownership check: a teacher can only ever touch their own slots.
      if (schedule.teacher.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'You may only edit your own schedule slots.' });
      }

      // Whitelist the fields a teacher is allowed to touch — this is the
      // enforcement point that stops a teacher from reassigning the slot,
      // changing the time, or deleting anything via a crafted request body.
      const allowedFields = ['courseName', 'section', 'ongoingTopic', 'courseDuration', 'expectedCompletionMonth'];
      allowedFields.forEach((field) => {
        if (req.body[field] !== undefined) schedule[field] = req.body[field];
      });
      schedule.lastUpdatedBy = req.user._id;

      await schedule.save(); // triggers pre('save') status derivation
      res.status(200).json({ success: true, schedule });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
