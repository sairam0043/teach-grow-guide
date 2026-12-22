const mongoose = require('mongoose');

const scheduleSlotSchema = new mongoose.Schema({
  dayOfWeek: {
    type: String,
    required: true,
    enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  },
  startTime: { type: String, required: true }, // e.g. "18:00"
  endTime: { type: String, required: true },   // e.g. "19:00" (60 mins)
  timezone: { type: String, default: 'Asia/Kolkata' }
}, { _id: false });

const studyMaterialSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '', trim: true },
  fileUrl: { type: String, required: true, trim: true },
  fileType: { type: String, default: 'pdf' }, // pdf, document, notes, assignment, link
  fileSize: { type: String, default: '' },
  uploadedBy: { type: String, default: 'Tutor' },
  uploadedById: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  uploadedAt: { type: Date, default: Date.now }
}, { _id: true });

const enrolledStudentSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  studentName: { type: String, required: true, trim: true },
  studentEmail: { type: String, required: true, trim: true },
  studentPhone: { type: String, default: '', trim: true },
  enrolledAt: { type: Date, default: Date.now },
  subscriptionStatus: {
    type: String,
    enum: ['active', 'cancelled', 'expired', 'past_due'],
    default: 'active'
  },
  subscriptionStartDate: { type: Date, default: Date.now },
  subscriptionEndDate: { type: Date, required: true }, // 30-day renewal cycle
  amountPaid: { type: Number, default: 0 },
  currency: { type: String, default: 'INR' },
  lastPaymentId: { type: String, default: '' },
  lastOrderId: { type: String, default: '' },
  autoRenew: { type: Boolean, default: true }
}, { _id: true });

const waitlistEntrySchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  studentName: { type: String, required: true, trim: true },
  studentEmail: { type: String, required: true, trim: true },
  studentPhone: { type: String, default: '', trim: true },
  joinedAt: { type: Date, default: Date.now },
  status: { type: String, enum: ['waiting', 'promoted', 'declined', 'cancelled'], default: 'waiting' },
  notes: { type: String, default: '', trim: true }
}, { _id: true });

const batchSessionSchema = new mongoose.Schema({
  sessionNumber: { type: Number, required: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  dayOfWeek: { type: String, required: true },
  startTime: { type: String, required: true },
  endTime: { type: String, required: true },
  topic: { type: String, default: '', trim: true },
  meetingLink: { type: String, default: '' },
  status: { type: String, enum: ['scheduled', 'completed', 'cancelled'], default: 'scheduled' }
}, { _id: true });

const batchSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  standard: {
    type: String,
    required: true,
    enum: ['Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12']
  },
  board: {
    type: String,
    required: true,
    trim: true,
    default: 'CBSE'
  },
  subject: { type: String, required: true, trim: true },
  isAllSubjectPackage: { type: Boolean, default: false },
  packageSubjects: [{ type: String, trim: true }],
  description: { type: String, default: '', trim: true },
  
  // Assigned Tutor
  tutorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tutor', default: null },
  tutorName: { type: String, default: 'To be assigned', trim: true },
  tutorEmail: { type: String, default: '', trim: true },
  tutorPhone: { type: String, default: '', trim: true },
  tutorPhoto: { type: String, default: '' },
  isTutorEnabled: { type: Boolean, default: true },

  // Capacity Constraints (3 min, 5 max)
  minStudents: { type: Number, default: 3, min: 1 },
  maxStudents: { type: Number, default: 5, max: 10 },
  isMinStudentsEnabled: { type: Boolean, default: true },
  isMaxStudentsEnabled: { type: Boolean, default: true },

  // Pricing (Monthly Subscription, Admin Controlled)
  pricing: {
    monthlyFee: { type: Number, required: true, min: 0 },
    discountedFee: { type: Number, default: null },
    currency: { type: String, default: 'INR' }
  },

  // Schedule: 2 or more weekly classes, 60 minutes each
  classesPerWeek: { type: Number, default: 2 },
  classDurationMinutes: { type: Number, default: 60 },
  schedule: [scheduleSlotSchema],

  // Google Meet & Classroom
  meetingLink: { type: String, default: '', trim: true },

  // Lifecycle & Status
  status: {
    type: String,
    enum: ['draft', 'published', 'active', 'completed', 'cancelled'],
    default: 'published'
  },
  approvalStatus: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'approved'
  },
  approvalReason: { type: String, default: '' },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvedAt: { type: Date },
  isEnabled: { type: Boolean, default: true },
  isMonthlyFeeEnabled: { type: Boolean, default: true },
  isDiscountedFeeEnabled: { type: Boolean, default: true },
  startDate: { type: Date, default: Date.now },
  endDate: { type: Date },

  // Students & Waitlist
  enrolledStudents: [enrolledStudentSchema],
  waitlist: [waitlistEntrySchema],

  // Study Materials & Generated Timetable Sessions
  studyMaterials: [studyMaterialSchema],
  sessions: [batchSessionSchema],

  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for enrolled count and waitlist count
batchSchema.virtual('enrolledCount').get(function() {
  if (!this.enrolledStudents) return 0;
  return this.enrolledStudents.filter(s => s.subscriptionStatus === 'active').length;
});

batchSchema.virtual('waitlistCount').get(function() {
  if (!this.waitlist) return 0;
  return this.waitlist.filter(w => w.status === 'waiting').length;
});

batchSchema.virtual('seatsAvailable').get(function() {
  const activeEnrolled = (this.enrolledStudents || []).filter(s => s.subscriptionStatus === 'active').length;
  return Math.max(0, (this.maxStudents || 5) - activeEnrolled);
});

batchSchema.virtual('isFull').get(function() {
  const activeEnrolled = (this.enrolledStudents || []).filter(s => s.subscriptionStatus === 'active').length;
  return activeEnrolled >= (this.maxStudents || 5);
});

batchSchema.virtual('hasQuorum').get(function() {
  const activeEnrolled = (this.enrolledStudents || []).filter(s => s.subscriptionStatus === 'active').length;
  return activeEnrolled >= (this.minStudents || 3);
});

const Batch = mongoose.model('Batch', batchSchema);

module.exports = Batch;

