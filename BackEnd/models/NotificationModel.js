const mongoose = require("mongoose");

const NotificationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  childId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Child",
    required: true
  },
  title: {
    type: String,
    required: true
  },
  message: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['vaccination_reminder', 'appointment_reminder', 'general'],
    default: 'vaccination_reminder'
  },
  vaccines: [{
    type: String
  }],
  dueDate: {
    type: Date
  },
  isRead: {
    type: Boolean,
    default: false
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  // SMS tracking fields
  smsStatus: {
    sent: {
      type: Boolean,
      default: false
    },
    failed: {
      type: Boolean,
      default: false
    },
    smsSid: {
      type: String
    },
    retryCount: {
      type: Number,
      default: 0
    }
  },
  sentAt: {
    type: Date
  }
}, { timestamps: true });

module.exports = mongoose.model("Notification", NotificationSchema);

