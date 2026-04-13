const Child = require('../models/ChildModel');
const User = require('../models/UserModel');
const Notification = require('../models/NotificationModel');
const { 
  checkAndSendReminders, 
  getUpcomingDueVaccinations,
  sendSingleReminderSMS 
} = require('../utils/notificationService');

// Send vaccination reminders to all parents (bulk)
exports.sendVaccinationReminders = async (req, res) => {
  try {
    if (req.user.role !== 'admin' && req.user.role !== 'doctor' && req.user.role !== 'staff') {
      return res.status(403).json({ message: 'Access denied. Only admins, doctors and staff can send reminders.' });
    }

    const result = await checkAndSendReminders(Child, User, Notification);
    
    if (result.success) {
      res.json({ 
        message: 'Vaccination reminders processed successfully',
        sentCount: result.sentCount,
        failedCount: result.failedCount || 0
      });
    } else {
      res.status(500).json({ 
        message: 'Failed to send reminders',
        error: result.error 
      });
    }
  } catch (err) {
    console.error('Error sending reminders:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Send single SMS reminder to one parent (doctor view)
exports.sendSingleReminder = async (req, res) => {
  try {
    const { userId, childId } = req.body;
    
    if (req.user.role !== 'admin' && req.user.role !== 'doctor' && req.user.role !== 'staff') {
      return res.status(403).json({ message: 'Access denied. Only admins, doctors and staff can send reminders.' });
    }

    if (!userId || !childId) {
      return res.status(400).json({ message: 'userId and childId required' });
    }

    const result = await sendSingleReminderSMS(userId, childId, Notification, Child, User);
    
    if (result.success) {
      res.json({ 
        message: 'SMS reminder sent successfully',
        sid: result.sid 
      });
    } else {
      res.status(400).json({ 
        message: 'Failed to send SMS',
        error: result.error 
      });
    }
  } catch (err) {
    console.error('Error sending single reminder:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Get notifications for a user (parent)
exports.getUserNotifications = async (req, res) => {
  try {
    const userId = req.user.id;
    
    const notifications = await Notification.find({ 
      userId, 
      isDeleted: false 
    })
    .populate('childId', 'firstName lastName')
    .sort({ createdAt: -1 })
    .limit(50);
    
    const unreadCount = await Notification.countDocuments({ 
      userId, 
      isDeleted: false,
      isRead: false 
    });
    
    res.json({
      notifications,
      unreadCount
    });
  } catch (err) {
    console.error('Error getting notifications:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Get ALL notifications (admin/staff/doctor - with SMS status)
exports.getAllNotifications = async (req, res) => {
  try {
    if (!['admin', 'doctor', 'staff'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied. Admin/Doctor/Staff only.' });
    }
    
    const notifications = await Notification.find({ isDeleted: false })
      .populate('childId', 'firstName lastName')
      .populate('userId', 'name parentPhone')
      .sort({ createdAt: -1 })
      .limit(100);
    
    const unreadCount = await Notification.countDocuments({ 
      isDeleted: false, isRead: false 
    });
    
    // SMS stats
    const sentCount = await Notification.countDocuments({ 
      isDeleted: false, 'smsStatus.sent': true 
    });
    const pendingCount = await Notification.countDocuments({ 
      isDeleted: false, 'smsStatus.sent': false, 'smsStatus.failed': false 
    });
    const failedCount = await Notification.countDocuments({ 
      isDeleted: false, 'smsStatus.failed': true 
    });
    
    res.json({
      notifications,
      stats: { unreadCount, sentCount, pendingCount, failedCount }
    });
  } catch (err) {
    console.error('Error getting all notifications:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Mark notification as read
exports.markAsRead = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const userId = req.user.id;
    
    const notification = await Notification.findOneAndUpdate(
      { _id: notificationId, userId },
      { isRead: true },
      { new: true }
    );
    
    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    
    res.json({ message: 'Notification marked as read', notification });
  } catch (err) {
    console.error('Error marking notification as read:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Mark all notifications as read
exports.markAllAsRead = async (req, res) => {
  try {
    const userId = req.user.id;
    
    await Notification.updateMany(
      { userId, isDeleted: false, isRead: false },
      { isRead: true }
    );
    
    res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    console.error('Error marking all notifications as read:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Delete notification
exports.deleteNotification = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const userId = req.user.id;
    
    const notification = await Notification.findOneAndUpdate(
      { _id: notificationId, userId },
      { isDeleted: true },
      { new: true }
    );
    
    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    
    res.json({ message: 'Notification deleted' });
  } catch (err) {
    console.error('Error deleting notification:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Get notifications for specific child
exports.getChildNotifications = async (req, res) => {
  try {
    const { childId } = req.params;
    
    if (req.user.role === 'user') {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const notifications = await Notification.find({ 
      childId, 
      isDeleted: false 
    })
    .populate('childId', 'firstName lastName')
    .populate('userId', 'name parentPhone')
    .sort({ createdAt: -1 });
    
    res.json(notifications);
  } catch (err) {
    console.error('Error getting child notifications:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Get upcoming vaccinations for child
exports.getUpcomingVaccinations = async (req, res) => {
  try {
    const { childId } = req.params;
    
    const child = await Child.findOne({ _id: childId, isDeleted: false })
      .populate('parentId', 'name parentPhone');
    
    if (!child) {
      return res.status(404).json({ message: 'Child not found' });
    }
    
    if (req.user.role === 'user' && child.parentId._id.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const upcomingVaccinations = getUpcomingDueVaccinations(
      child.dateOfBirth,
      child.completedVaccines || [],
      2
    );
    
    res.json({
      childId: child._id,
      childName: `${child.firstName} ${child.lastName}`,
      dateOfBirth: child.dateOfBirth,
      parentPhone: child.parentId?.parentPhone,
      upcomingVaccinations,
      hasUpcoming: upcomingVaccinations.length > 0
    });
  } catch (err) {
    console.error('Error getting upcoming vaccinations:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Get notification status with SMS tracking
exports.getNotificationStatus = async (req, res) => {
  try {
    if (req.user.role !== 'admin' && req.user.role !== 'doctor' && req.user.role !== 'staff') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const children = await Child.find({ isDeleted: false });
    
    let childrenWithUpcoming = 0;
    let totalUpcoming = 0;
    
    for (const child of children) {
      const upcoming = getUpcomingDueVaccinations(
        child.dateOfBirth,
        child.completedVaccines || [],
        2
      );
      if (upcoming.length > 0) {
        childrenWithUpcoming++;
        totalUpcoming += upcoming.length;
      }
    }
    
    const totalUnread = await Notification.countDocuments({
      isDeleted: false, isRead: false
    });
    
    const sentCount = await Notification.countDocuments({ 
      isDeleted: false, 'smsStatus.sent': true 
    });
    const pendingCount = await Notification.countDocuments({ 
      isDeleted: false, 'smsStatus.sent': false, 'smsStatus.failed': false 
    });
    const failedCount = await Notification.countDocuments({ 
      isDeleted: false, 'smsStatus.failed': true 
    });
    
    res.json({
      totalChildren: children.length,
      childrenWithUpcoming,
      totalUpcomingVaccinations: totalUpcoming,
      reminderDays: 2,
      notifications: { totalUnread, sentCount, pendingCount, failedCount }
    });
  } catch (err) {
    console.error('Error getting notification status:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

