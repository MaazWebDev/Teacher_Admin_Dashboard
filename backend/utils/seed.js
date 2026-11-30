/**
 * One-time seed script: creates an initial admin account and a sample
 * teacher + schedule slots so you can log in and explore the dashboard
 * immediately. Run with:  npm run seed
 *
 * Safe to re-run: it skips creation if the admin email already exists.
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Schedule = require('../models/Schedule');

const run = async () => {
  await connectDB();

  const adminEmail = 'admin@fccomputercollegiate.edu';
  const existingAdmin = await User.findOne({ email: adminEmail });

  let admin = existingAdmin;
  if (!existingAdmin) {
    admin = await User.create({
      name: 'System Administrator',
      email: adminEmail,
      password: 'Admin@123', // CHANGE after first login
      role: 'admin',
    });
    console.log(`Created admin: ${adminEmail} / password: Admin@123`);
  } else {
    console.log('Admin already exists, skipping.');
  }

  const teacherEmail = 'sarah.khan@fccomputercollegiate.edu';
  let teacher = await User.findOne({ email: teacherEmail });
  if (!teacher) {
    teacher = await User.create({
      name: 'Sarah Khan',
      email: teacherEmail,
      password: 'Teacher@123', // CHANGE after first login
      role: 'teacher',
      department: 'Computer Science',
    });
    console.log(`Created teacher: ${teacherEmail} / password: Teacher@123`);

    await Schedule.create([
      {
        teacher: teacher._id,
        dayOfWeek: 'Monday',
        startTime: '09:00',
        endTime: '10:30',
        courseName: 'Web Development Fundamentals',
        section: 'BSCS-3A',
        ongoingTopic: 'Introduction to Flexbox',
        courseDuration: '4 months',
        expectedCompletionMonth: '2026-12',
        createdBy: admin._id,
        lastUpdatedBy: admin._id,
      },
      {
        teacher: teacher._id,
        dayOfWeek: 'Wednesday',
        startTime: '11:00',
        endTime: '12:30',
        createdBy: admin._id, // left blank on purpose -> shows as "No Class"
      },
    ]);
    console.log('Created sample schedule slots for Sarah Khan.');
  } else {
    console.log('Sample teacher already exists, skipping.');
  }

  await mongoose.connection.close();
  console.log('Seeding complete.');
  process.exit(0);
};

run().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
