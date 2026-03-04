// Notification Service for sending vaccination reminders
// Uses nodemailer for sending emails

const nodemailer = require('nodemailer');

// Create transporter for sending emails
// For production, use environment variables for credentials
const createTransporter = () => {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER || 'your-email@gmail.com',
      pass: process.env.EMAIL_PASS || 'your-app-password'
    }
  });
};

// Vaccination schedule data (should match frontend)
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
 * Calculate the due date for a vaccination based on child's date of birth
 */
const calculateVaccineDate = (dateOfBirth, ageInMonths) => {
  const dob = new Date(dateOfBirth);
  const dueDate = new Date(dob);
  dueDate.setMonth(dueDate.getMonth() + ageInMonths);
  return dueDate;
};

/**
 * Get upcoming vaccinations that are due within specified days
 * @param {string} dateOfBirth - Child's date of birth
 * @param {Array} completedVaccines - Array of completed vaccine names
 * @param {number} daysAhead - Number of days to look ahead
 * @returns {Array} - Upcoming vaccinations due soon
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
    
    // Check if due date is within the next 'daysAhead' days
    if (dueDate >= today && dueDate <= futureDate) {
      // Find vaccines that haven't been completed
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
 * Save notification to database
 */
const saveNotification = async (Notification, userId, childId, title, message, type, vaccines, dueDate) => {
  try {
    // Check if notification already exists for this child and due date
    const existingNotification = await Notification.findOne({
      userId,
      childId,
      dueDate,
      isDeleted: false,
      type: 'vaccination_reminder'
    });

    if (!existingNotification) {
      await Notification.create({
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
    }
  } catch (error) {
    console.error('Error saving notification:', error);
  }
};

/**
 * Send vaccination reminder email to parent
 */
const sendVaccinationReminderEmail = async (parentEmail, parentName, childName, vaccinations) => {
  try {
    const transporter = createTransporter();
    
    const vaccineList = vaccinations.map(v => `• ${v.vaccines.join(', ')} (Due at ${v.age})`).join('\n');
    
    const mailOptions = {
      from: process.env.EMAIL_USER || 'your-email@gmail.com',
      to: parentEmail,
      subject: '💉 Vaccination Reminder - Your Child\'s Vaccine is Due Soon!',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; border-radius: 10px;">
            <h2 style="color: white; margin: 0;">💉 Vaccination Reminder</h2>
          </div>
          
          <div style="padding: 20px; background: #f9f9f9; border-radius: 10px; margin-top: 20px;">
            <p>Dear <strong>${parentName}</strong>,</p>
            
            <p>This is a friendly reminder that your child <strong>${childName}</strong> has upcoming vaccinations due in the next 2 days:</p>
            
            <div style="background: white; padding: 15px; border-radius: 8px; margin: 15px 0;">
              ${vaccinations.map(v => `
                <div style="margin-bottom: 10px;">
                  <strong>Age: ${v.age}</strong> (Due: ${v.dueDate})
                  <ul style="margin: 5px 0; padding-left: 20px;">
                    ${v.vaccines.map(vac => `<li>${vac}</li>`).join('')}
                  </ul>
                </div>
              `).join('')}
            </div>
            
            <p>Please schedule an appointment at your earliest convenience.</p>
            
            <div style="text-align: center; margin-top: 20px;">
              <a href="#" style="background: #20B2AA; color: white; padding: 12px 30px; text-decoration: none; border-radius: 25px; display: inline-block;">
                Book Appointment
              </a>
            </div>
            
            <p style="margin-top: 20px; font-size: 12px; color: #666;">
              This is an automated reminder from BabyVax - Child Vaccination Management System
            </p>
          </div>
        </div>
      `
    };
    
    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent: ', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Error sending email:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Check and send reminders for all children
 * This function should be called by a cron job
 */
const checkAndSendReminders = async (Child, User, Notification) => {
  try {
    // Get all children with their parent info
    const children = await Child.find({ isDeleted: false })
      .populate('parentId', 'name email');
    
    let reminderCount = 0;
    
    for (const child of children) {
      const upcomingVaccinations = getUpcomingDueVaccinations(
        child.dateOfBirth,
        child.completedVaccines || [],
        2 // Check for vaccinations due in next 2 days
      );
      
      if (upcomingVaccinations.length > 0 && child.parentId?.email) {
        // Prepare notification data
        const vaccines = upcomingVaccinations.flatMap(v => v.vaccines);
        const dueDate = upcomingVaccinations[0]?.dueDate;
        
        // Save notification to database
        await saveNotification(
          Notification,
          child.parentId._id,
          child._id,
          'Vaccination Reminder',
          `Your child ${child.firstName} ${child.lastName} has upcoming vaccinations due in the next 2 days: ${vaccines.join(', ')}`,
          'vaccination_reminder',
          vaccines,
          dueDate
        );
        
        // Try to send email (optional - notifications are saved regardless)
        const result = await sendVaccinationReminderEmail(
          child.parentId.email,
          child.parentId.name,
          `${child.firstName} ${child.lastName}`,
          upcomingVaccinations
        );
        
        if (result.success || !result.error) {
          reminderCount++;
          console.log(`Reminder sent for child: ${child.firstName} ${child.lastName}`);
        }
      }
    }
    
    return { success: true, reminderCount };
  } catch (error) {
    console.error('Error checking reminders:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Check for automatic notifications (should be called on app startup)
 * This checks all children and creates notifications for any vaccinations due within 2 days
 */
const checkAutomaticNotifications = async (Child, User, Notification) => {
  try {
    console.log('Running automatic notification check...');
    
    // Get all children with their parent info
    const children = await Child.find({ isDeleted: false })
      .populate('parentId', 'name email');
    
    let notificationCount = 0;
    
    for (const child of children) {
      const upcomingVaccinations = getUpcomingDueVaccinations(
        child.dateOfBirth,
        child.completedVaccines || [],
        2 // Check for vaccinations due in next 2 days
      );
      
      if (upcomingVaccinations.length > 0 && child.parentId?._id) {
        // Prepare notification data
        const vaccines = upcomingVaccinations.flatMap(v => v.vaccines);
        const dueDate = upcomingVaccinations[0]?.dueDate;
        
        // Save notification to database
        await saveNotification(
          Notification,
          child.parentId._id,
          child._id,
          'Vaccination Reminder',
          `Your child ${child.firstName} ${child.lastName} has upcoming vaccinations due in the next 2 days: ${vaccines.join(', ')}`,
          'vaccination_reminder',
          vaccines,
          dueDate
        );
        
        notificationCount++;
        console.log(`Automatic notification created for child: ${child.firstName} ${child.lastName}`);
      }
    }
    
    console.log(`Automatic notification check complete. Created ${notificationCount} notifications.`);
    return { success: true, notificationCount };
  } catch (error) {
    console.error('Error in automatic notification check:', error);
    return { success: false, error: error.message };
  }
};

module.exports = {
  sendVaccinationReminderEmail,
  checkAndSendReminders,
  getUpcomingDueVaccinations,
  checkAutomaticNotifications
};

