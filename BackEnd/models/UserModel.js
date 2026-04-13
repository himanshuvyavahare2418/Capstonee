const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, "Please provide a valid email"]
    },

    password: {
      type: String,
      required: true
    },

    // User role for admin management
    role: {
      type: String,
      enum: ['user', 'doctor', 'nurse', 'staff', 'admin'],
      default: 'user'
    },

    // Child-specific fields
    dateOfBirth: {
      type: Date,
      required: true
    },

    gender: {
      type: String,
      enum: ['male', 'female', 'other'],
      required: true
    },

    // For vaccination tracking - completed vaccines
    completedVaccines: [{
      type: String
    }],

    // Parent contact info (optional - for emergency)
    parentPhone: {
      type: String,
      required: [true, 'Mobile number is required for SMS reminders'],
      match: [/^[\+]?[1-9][\d]{0,15}$/, 'Phone number must be 10 digits (India format: 9xxxxxxxxx or +91xxxxxxxxxx)']
    },

    address: {
      type: String
    },

    // Profile image for patient
    profileImage: {
      type: String,
      default: ''
    },

    isDeleted: {
      type: Boolean,
      default: false
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", UserSchema);
