const express = require('express');
const router = express.Router();
const notificationCtrl = require('../controller/notificationController');
const auth = require('../middleware/auth');

// Bulk vaccination reminders (staff dashboard)
router.post('/send-reminders', auth, notificationCtrl.sendVaccinationReminders);

// Single user reminder (doctor per-patient)
router.post('/single-reminder', auth, notificationCtrl.sendSingleReminder);

// Get all notifications (admin/staff with SMS status)
router.get('/', auth, notificationCtrl.getAllNotifications);

// Get user notifications (parent)
router.get('/user', auth, notificationCtrl.getUserNotifications);

// Mark notification read
router.put('/:notificationId/read', auth, notificationCtrl.markAsRead);

// Mark all read
router.put('/read-all', auth, notificationCtrl.markAllAsRead);

// Delete notification
router.delete('/:notificationId', auth, notificationCtrl.deleteNotification);

// Child notifications
router.get('/child/:childId', auth, notificationCtrl.getChildNotifications);

// Upcoming vaccinations
router.get('/upcoming/:childId', auth, notificationCtrl.getUpcomingVaccinations);

// Status with SMS tracking
router.get('/status', auth, notificationCtrl.getNotificationStatus);

module.exports = router;

