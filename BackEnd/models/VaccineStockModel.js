const mongoose = require("mongoose");

const VaccineStockSchema = new mongoose.Schema({
  vaccineName: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  totalStock: {
    type: Number,
    required: true,
    default: 0
  },
  usedStock: {
    type: Number,
    default: 0
  },
  remainingStock: {
    type: Number,
    default: 0
  },
  expiryDate: {
    type: Date,
    default: null
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  },
  isDeleted: {
    type: Boolean,
    default: false
  }
}, { timestamps: true });

// Calculate remaining stock before saving
VaccineStockSchema.pre('save', function(next) {
  this.remainingStock = this.totalStock - this.usedStock;
  this.lastUpdated = new Date();
  next();
});

// Virtual to check if vaccine is expired
VaccineStockSchema.virtual('isExpired').get(function() {
  if (!this.expiryDate) return false;
  return new Date() > new Date(this.expiryDate);
});

// Virtual to check if vaccine is expiring soon (within 30 days)
VaccineStockSchema.virtual('isExpiringSoon').get(function() {
  if (!this.expiryDate) return false;
  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
  return new Date(this.expiryDate) <= thirtyDaysFromNow && new Date(this.expiryDate) > new Date();
});

VaccineStockSchema.set('toJSON', { virtuals: true });
VaccineStockSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model("VaccineStock", VaccineStockSchema);
