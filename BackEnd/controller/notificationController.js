const Child = require('../models/ChildModel');
const User = require('../models/UserModel');
const Notification = require('../models/NotificationModel');
const { 
  checkAndSendReminders, 
  getUpcomingDueVaccinations 
} = require('../utils/notificationService');

// Send vaccination reminders to all parents
exports.sendVaccinationReminders = async (req, res) => {
  try {
    // Check if user is admin or doctor
    console.log('User from token:', req.user);
    
    if (req.user.role !== 'admin' && req.user.role !== 'doctor' && req.user.role !== 'staff') {
      return res.status(403).json({ message: 'Access denied. Only admins, doctors and staff can send reminders.' });
    }

    const result = await checkAndSendReminders(Child, User, Notification);
    
    if (result.success) {
      res.json({ 
        message: 'Vaccination reminders processed successfully',
        reminderCount: result.reminderCount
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

// Delete a notification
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

// Get notifications for a specific child (for admin/doctor view)
exports.getChildNotifications = async (req, res) => {
  try {
    const { childId } = req.params;
    
    // Check if user has access
    if (req.user.role === 'user') {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const notifications = await Notification.find({ 
      childId, 
      isDeleted: false 
    })
    .populate('childId', 'firstName lastName')
    .populate('userId', 'name email')
    .sort({ createdAt: -1 });
    
    res.json(notifications);
  } catch (err) {
    console.error('Error getting child notifications:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Get upcoming vaccinations for a specific child
exports.getUpcomingVaccinations = async (req, res) => {
  try {
    const { childId } = req.params;
    
    const child = await Child.findOne({ _id: childId, isDeleted: false })
      .populate('parentId', 'name email');
    
    if (!child) {
      return res.status(404).json({ message: 'Child not found' });
    }
    
    // Check if user has access
    if (req.user.role === 'user' && child.parentId._id.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    // Get vaccinations due in next 2 days
    const upcomingVaccinations = getUpcomingDueVaccinations(
      child.dateOfBirth,
      child.completedVaccines || [],
      2
    );
    
    res.json({
      childId: child._id,
      childName: `${child.firstName} ${child.lastName}`,
      dateOfBirth: child.dateOfBirth,
      upcomingVaccinations,
      hasUpcoming: upcomingVaccinations.length > 0
    });
  } catch (err) {
    console.error('Error getting upcoming vaccinations:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Get notification status (for admin dashboard)
exports.getNotificationStatus = async (req, res) => {
  try {
    if (req.user.role !== 'admin' && req.user.role !== 'doctor' && req.user.role !== 'staff') {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Get count of children with upcoming vaccinations
    const children = await Child.find({ isDeleted: false })
      .populate('parentId', 'name email');
    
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
    
    // Get total unread notifications
    const totalUnread = await Notification.countDocuments({
      isDeleted: false,
      isRead: false
    });
    
    res.json({
      totalChildren: children.length,
      childrenWithUpcoming,
      totalUpcomingVaccinations: totalUpcoming,
      reminderDays: 2,
      totalUnreadNotifications: totalUnread
    });
  } catch (err) {
    console.error('Error getting notification status:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
