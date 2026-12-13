const mongoose = require('mongoose');

const batchPaymentSchema = new mongoose.Schema({
  batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch', required: true },
  batchTitle: { type: String, required: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  studentName: { type: String, required: true },
  studentEmail: { type: String, required: true },
  studentPhone: { type: String, default: '' },
  amountPaid: { type: Number, required: true },
  currency: { type: String, default: 'INR' },
  paymentType: {
    type: String,
    enum: ['initial_subscription', 'monthly_renewal', 'refund'],
    default: 'initial_subscription'
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'refunded'],
    default: 'pending'
  },
  razorpayOrderId: { type: String, required: true },
  razorpayPaymentId: { type: String, default: '' },
  razorpaySignature: { type: String, default: '' },
  periodStartDate: { type: Date, default: Date.now },
  periodEndDate: { type: Date, required: true },
  refundDetails: {
    refundId: { type: String, default: '' },
    amount: { type: Number, default: 0 },
    reason: { type: String, default: '' },
    refundedAt: { type: Date },
    refundedBy: { type: String, default: 'Admin' }
  },
  failureReason: { type: String, default: '' }
}, {
  timestamps: true
});

const BatchPayment = mongoose.model('BatchPayment', batchPaymentSchema);

module.exports = BatchPayment;

