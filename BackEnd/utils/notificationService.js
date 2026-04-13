// Notification Service for sending vaccination reminders
// Uses Twilio for SMS notifications (2 days before vaccination)

const twilio = require('twilio');

// Twilio configuration (use .env vars)
let client;
const initTwilio = () => {
  if (!client) {
    client = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );
  }
  return client;
};

// Doctor name for SMS
const DOCTOR_NAME = 'Dr. Kalpesh Patil';

// Vaccination schedule data (matches frontend)
const VACCINATION_SCHEDULE = [
  { age: 'Birth', ageInMonths: 0, vaccines: ['Hepatitis B'] },
  { age: '2 Months', ageInMonths: 2, vaccines: ['DTaP', 'IPV', 'Hib', 'Hepatitis B', 'Rotavirus', 'PCV13'] },
  { age: '4 Months', ageInMonths: 4, vaccines: ['DTaP', 'IPV', 'Hib', 'Rotavirus', 'PCV13'] },
  { age: '6 Months', ageInMonths: 6, vaccines: ['DTaP', 'IPV', 'Hib', 'Hepatitis B', 'Influenza', 'PCV13', 'Rotavirus'] },
  { age: '12 Months', ageInMonths: 12, vaccines: ['MMR', 'Varicella', 'Hepatitis A'] },
  { age: '15 Months', ageInMonths: 15, vaccines: ['DTaP', 'Hib', 'PCV13'] },
  { age: '18 Months', ageInMonths: 18, vaccines: ['Hepatitis A'] },
  { age: '4-6 Years', ageInMonths: 48, vaccines: ['DTaP', 'IPV', 'MMR', 'Varicella'] }
];

/**
 * Calculate due date for vaccination
 */
const calculateVaccineDate = (dateOfBirth, ageInMonths) => {
  const dob = new Date(dateOfBirth);
  const dueDate = new Date(dob);
  dueDate.setMonth(dueDate.getMonth() + ageInMonths);
  return dueDate;
};

/**
 * Get upcoming vaccinations due within daysAhead
 */
const getUpcomingDueVaccinations = (dateOfBirth, completedVaccines = [], daysAhead = 2) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const futureDate = new Date(today);
  futureDate.setDate(futureDate.getDate() + daysAhead);
  const completedNames = completedVaccines.map(v => v.toLowerCase());
  const upcomingVaccinations = [];
  
  for (const schedule of VACCINATION_SCHEDULE) {
    const dueDate = calculateVaccineDate(dateOfBirth, schedule.ageInMonths);
    dueDate.setHours(0, 0, 0, 0);
    
    if (dueDate >= today && dueDate <= futureDate) {
      const pendingVaccines = schedule.vaccines.filter(
        v => !completedNames.includes(v.toLowerCase())
      );
      if (pendingVaccines.length > 0) {
        upcomingVaccinations.push({
          age: schedule.age,
          dueDate: dueDate.toISOString().split('T')[0],
          vaccines: pendingVaccines
        });
      }
    }
  }
  
  return upcomingVaccinations;
};

/**
 * Save notification to database (updates SMS status)
 */
const saveNotification = async (Notification, userId, childId, title, message, type, vaccines, dueDate, phone) => {
  try {
    const existingNotification = await Notification.findOne({
      userId,
      childId,
      dueDate,
      isDeleted: false,
      type: 'vaccination_reminder'
    });

    if (!existingNotification) {
      const notification = await Notification.create({
        userId,
        childId,
        title,
        message,
        type: type || 'vaccination_reminder',
        vaccines,
        dueDate,
        isRead: false
      });
      console.log(`Notification saved for user: ${userId}`);
      return notification;
    }
    return existingNotification;
  } catch (error) {
    console.error('Error saving notification:', error);
  }
};

/**
 * Send SMS reminder to single parent
 */
const sendVaccinationReminderSMS = async (phone, childName, vaccinations, doctorName = DOCTOR_NAME) => {
  try {
    if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
      console.log('Twilio not configured - SMS skipped');
      return { success: false, error: 'Twilio credentials not configured. Add to .env' };
    }

    const client = initTwilio();
    
    // Format phone for India (10-digit → +91)
    const formattedPhone = phone.match(/^\d{10}$/) ? `+91${phone}` : phone;
    
    // Create concise SMS message (160 char limit)
    const vaccinesStr = vaccinations.slice(0, 2).flatMap(v => v.vaccines).join(', ');
    const dueDate = vaccinations[0]?.dueDate;
    const message = `Reminder: ${childName} Vaccination: ${vaccinesStr} on ${dueDate} by ${doctorName}. Book appointment! BabyVax`;
    
    const smsResult = await client.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE,
      to: formattedPhone
    });

    console.log(`SMS sent to ${phone}: SID ${smsResult.sid}`);
    return { 
      success: true, 
      sid: smsResult.sid,
      message: smsResult.body 
    };
  } catch (error) {
    console.error('SMS send failed:', error.message);
    return { success: false, error: error.message };
  }
};

/**
 * Send reminders to all eligible parents (bulk)
 */
const checkAndSendReminders = async (Child, User, Notification) => {
  try {
    const children = await Child.find({ isDeleted: false })
      .populate('parentId', 'name parentPhone');
    
    let sentCount = 0, failedCount = 0;
    
    for (const child of children) {
      const upcomingVaccinations = getUpcomingDueVaccinations(
        child.dateOfBirth,
        child.completedVaccines || [],
        2
      );
      
      if (upcomingVaccinations.length > 0 && child.parentId?.parentPhone) {
        const phone = child.parentId.parentPhone;
        const childFullName = `${child.firstName} ${child.lastName}`;
        const vaccines = upcomingVaccinations.flatMap(v => v.vaccines);
        const dueDate = upcomingVaccinations[0]?.dueDate;
        
        // Save/update notification
        const notification = await saveNotification(
          Notification,
          child.parentId._id,
          child._id,
          'Vaccination Reminder',
          `Vaccination reminder for ${childFullName}`,
          'vaccination_reminder',
          vaccines,
          dueDate,
          phone
        );
        
        // Send SMS
        const smsResult = await sendVaccinationReminderSMS(
          phone,
          childFullName,
          upcomingVaccinations
        );
        
        // Update notification SMS status
        await Notification.findByIdAndUpdate(notification._id, {
          $set: {
            'smsStatus.sent': smsResult.success,
            'smsStatus.failed': !smsResult.success,
            'smsStatus.smsSid': smsResult.sid || null,
            'smsStatus.retryCount': smsResult.success ? 0 : (notification.smsStatus.retryCount || 0) + 1,
            sentAt: smsResult.success ? new Date() : null
          }
        });
        
        if (smsResult.success) {
          sentCount++;
        } else {
          failedCount++;
        }
      }
    }
    
    console.log(`Bulk SMS: ${sentCount} sent, ${failedCount} failed`);
    return { success: true, sentCount, failedCount };
  } catch (error) {
    console.error('Error checking reminders:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Send single reminder (for doctor view)
 */
const sendSingleReminderSMS = async (userId, childId, Notification, Child, User) => {
  try {
    const child = await Child.findById(childId).populate('parentId', 'name parentPhone');
    if (!child || !child.parentId?.parentPhone) {
      return { success: false, error: 'Child or phone not found' };
    }
    
    const upcomingVaccinations = getUpcomingDueVaccinations(
      child.dateOfBirth,
      child.completedVaccines || [],
      2
    );
    
    if (upcomingVaccinations.length === 0) {
      return { success: false, error: 'No upcoming vaccinations' };
    }
    
    const notification = await saveNotification(
      Notification,
      userId,
      childId,
      'Manual Vaccination Reminder',
      'Manual reminder sent by doctor',
      'vaccination_reminder',
      upcomingVaccinations.flatMap(v => v.vaccines),
      upcomingVaccinations[0].dueDate,
      child.parentId.parentPhone
    );
    
    const smsResult = await sendVaccinationReminderSMS(
      child.parentId.parentPhone,
      `${child.firstName} ${child.lastName}`,
      upcomingVaccinations
    );
    
    // Update status
    await Notification.findByIdAndUpdate(notification._id, {
      $set: {
        'smsStatus.sent': smsResult.success,
        'smsStatus.failed': !smsResult.success,
        'smsStatus.smsSid': smsResult.sid || null,
        'smsStatus.retryCount': smsResult.success ? 0 : (notification.smsStatus.retryCount || 0) + 1,
        sentAt: smsResult.success ? new Date() : null
      }
    });
    
    return { success: true, sid: smsResult.sid };
  } catch (error) {
    console.error('Single SMS error:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Automatic startup check (creates notifications)
 */
const checkAutomaticNotifications = async (Child, User, Notification) => {
  try {
    console.log('Running automatic notification check...');
    
    const children = await Child.find({ isDeleted: false })
      .populate('parentId', 'parentPhone');
    
    let notificationCount = 0;
    
    for (const child of children) {
      const upcomingVaccinations = getUpcomingDueVaccinations(
        child.dateOfBirth,
        child.completedVaccines || [],
        2
      );
      
      if (upcomingVaccinations.length > 0 && child.parentId?._id) {
        await saveNotification(
          Notification,
          child.parentId._id,
          child._id,
          'Vaccination Reminder',
          `Your child ${child.firstName} ${child.lastName} has upcoming vaccinations`,
          'vaccination_reminder',
          upcomingVaccinations.flatMap(v => v.vaccines),
          upcomingVaccinations[0]?.dueDate,
          child.parentId.parentPhone
        );
        notificationCount++;
      }
    }
    
    console.log(`Created ${notificationCount} notifications`);
    return { success: true, notificationCount };
  } catch (error) {
    console.error('Error automatic check:', error);
    return { success: false, error: error.message };
  }
};

module.exports = {
  sendVaccinationReminderSMS,
  checkAndSendReminders,
  getUpcomingDueVaccinations,
  checkAutomaticNotifications,
  sendSingleReminderSMS
};

