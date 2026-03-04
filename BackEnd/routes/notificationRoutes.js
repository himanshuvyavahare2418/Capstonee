const express = require('express');
const router = express.Router();
const notificationCtrl = require('../controller/notificationController');
const auth = require('../middleware/auth');

// Route to manually trigger vaccination reminders
// POST /api/notifications/send-reminders
router.post('/send-reminders', auth, notificationCtrl.sendVaccinationReminders);

// Route to get notifications for the logged-in user (parent)
// GET /api/notifications/user
router.get('/user', auth, notificationCtrl.getUserNotifications);

// Route to mark a notification as read
// PUT /api/notifications/:notificationId/read
router.put('/:notificationId/read', auth, notificationCtrl.markAsRead);

// Route to mark all notifications as read
// PUT /api/notifications/read-all
router.put('/read-all', auth, notificationCtrl.markAllAsRead);

// Route to delete a notification
// DELETE /api/notifications/:notificationId
router.delete('/:notificationId', auth, notificationCtrl.deleteNotification);

// Route to get notifications for a specific child (admin/doctor view)
// GET /api/notifications/child/:childId
router.get('/child/:childId', auth, notificationCtrl.getChildNotifications);

// Route to get upcoming vaccinations for a child
// GET /api/notifications/upcoming/:childId
router.get('/upcoming/:childId', auth, notificationCtrl.getUpcomingVaccinations);

// Route to get notifications status
// GET /api/notifications/status
router.get('/status', auth, notificationCtrl.getNotificationStatus);

module.exports = router;
