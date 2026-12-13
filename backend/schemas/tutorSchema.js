const mongoose = require('mongoose');

const slotSchema = new mongoose.Schema({
  date: { type: String, required: true },
  time: { type: String, required: true },
  available: { type: Boolean, default: true }
});

const tutorSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  name: { type: String, required: true },
  photo: { type: String },
  verificationDocument: { type: String },
  category: { type: String, required: true },
  mode: { type: String, required: true },
  qualification: { type: String },
  rating: { type: Number, default: 0 },
  reviewCount: { type: Number, default: 0 },
  experience: { type: Number, default: 0 },
  city: { type: String },
  pincode: { type: String, default: "" },
  address: { type: String, default: "" },
  googleMapsUrl: { type: String, default: "" },
  googleMeetLink: { type: String, default: "" },
  bio: { type: String },
  subjects: [{ type: String }],
  languages: [{ type: String }],
  classesTaught: [{ type: String }],
  boardsTaught: [{ type: String }],
  hourlyRate: { type: Number, required: true, default: 300 },
  subjectRates: [{
    subject: { type: String, required: true },
    rate: { type: Number, required: true, default: 300 }
  }],
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  isVerified: { type: Boolean, default: false },
  rejectionReason: { type: String, default: "" },
  hearAboutUs: { type: String, default: "" },
  featured: { type: Boolean, default: false },
  timezone: { type: String, default: 'Asia/Kolkata' },
  availableTimings: [{ type: String }],
  availability: [{
    day: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true }
  }],
  demoSlots: [slotSchema],
  reviews: [{
    studentName: { type: String },
    rating: { type: Number },
    reviewText: { type: String },
    date: { type: Date, default: Date.now }
  }],
  pricingHistory: [{
    subject: { type: String, required: true },
    rate: { type: Number, required: true },
    effectiveFrom: { type: Date, required: true, default: Date.now },
    effectiveTo: { type: Date }
  }],
  workExperience: [{
    role: { type: String, required: true },
    company: { type: String, required: true },
    duration: { type: String, required: true },
    description: { type: String }
  }],
  referralCode: { type: String, unique: true, sparse: true },
  googleTokens: {
    accessToken: { type: String },
    refreshToken: { type: String },
    expiryDate: { type: Number }
  },
  paymentDetails: {
    accountHolderName: { type: String, default: "" },
    bankName: { type: String, default: "" },
    accountNumber: { type: String, default: "" },
    ifscCode: { type: String, default: "" },
    accountType: { type: String, enum: ['Savings Account', 'Current Account', ''], default: 'Savings Account' },
    upiId: { type: String, default: "" },
    isConfirmed: { type: Boolean, default: false },
    updatedAt: { type: Date }
  },
  payoutHistory: [{
    amount: { type: Number, required: true },
    periodMonth: { type: String },
    paymentMode: { type: String, default: 'Bank Transfer (NEFT/IMPS)' },
    transactionReference: { type: String },
    disbursedAt: { type: Date, default: Date.now },
    disbursedBy: { type: String },
    notes: { type: String },
    receiptSent: { type: Boolean, default: false }
  }],

  /**
   * Bank and tax details used by the automated payout ledger.
   *
   * Deliberately separate from 'paymentDetails' above, which the HR dashboard
   * reads and writes today. That one is left exactly as it is; this one adds
   * what automated transfers need and paymentDetails has no room for: a tax
   * identity, encrypted storage, and a verification state machine.
   */
  payoutProfile: {
    // Identity as printed on the PAN card, not as displayed on the site.
    legalName: { type: String, default: '' },
    pan: { type: String, default: '', uppercase: true, trim: true },
    dateOfBirth: { type: Date },
    gstin: { type: String, default: '', uppercase: true, trim: true },

    // Bank. The account number is never stored in the clear; accountLast4
    // lets screens identify an account without decrypting anything.
    accountHolderName: { type: String, default: '' },
    accountNumberEnc: { type: String, default: '', select: false },
    accountLast4: { type: String, default: '' },
    ifsc: { type: String, default: '', uppercase: true, trim: true },
    accountType: { type: String, enum: ['savings', 'current', ''], default: 'savings' },
    vpa: { type: String, default: '', lowercase: true, trim: true },

    // Uploaded proofs, as Upload document ids.
    bankProofId: { type: mongoose.Schema.Types.ObjectId },
    panProofId: { type: mongoose.Schema.Types.ObjectId },

    // Handles from whichever payment provider is chosen. Unused until then.
    providerContactId: { type: String, default: '' },
    providerFundAccountId: { type: String, default: '' },

    // Razorpay Route. Populated when the tutor is onboarded as a linked
    // account; until then payments are not split and nothing is held.
    routeAccountId: { type: String, default: '' },
    routeStakeholderId: { type: String, default: '' },
    routeProductConfigId: { type: String, default: '' },
    routeStatus: {
      type: String,
      enum: ['not_onboarded', 'requested', 'under_review', 'activated', 'needs_clarification', 'suspended', 'failed'],
      default: 'not_onboarded'
    },
    routeOnboardedAt: { type: Date },
    routeLastError: { type: String, default: '' },

    // Route requires four KYC documents; PAN and bank proof are declared
    // above, these are the other two.
    addressProofId: { type: mongoose.Schema.Types.ObjectId },
    photoIdProofId: { type: mongoose.Schema.Types.ObjectId },

    status: {
      type: String,
      enum: ['not_submitted', 'pending_verification', 'verification_failed',
             'pending_approval', 'verified', 'rejected'],
      default: 'not_submitted'
    },

    // Result of the penny-drop check: the name the bank holds for the account.
    // Compared against accountHolderName by a person, not automatically,
    // because real-world name matching is fuzzy.
    verifiedNameAtBank: { type: String, default: '' },
    verificationAttemptedAt: { type: Date },
    verificationFailureReason: { type: String, default: '' },

    approvedBy: { type: String, default: '' },
    approvedAt: { type: Date },
    rejectionReason: { type: String, default: '' },

    // Consent. The rate is stored with the timestamp so it is provable which
    // terms were accepted, not merely that some terms were.
    termsAcceptedAt: { type: Date },
    termsAcceptedRate: { type: Number },
    termsVersion: { type: String, default: '' },

    submittedAt: { type: Date },
    updatedAt: { type: Date }
  },
  introVideo: {
    url: { type: String, default: "" },
    embedUrl: { type: String, default: "" },
    title: { type: String, default: "" },
    provider: { type: String, enum: ['youtube', 'vimeo', 'drive', 'direct', 'upload', ''], default: '' },
    thumbnail: { type: String, default: "" },
    isEnabled: { type: Boolean, default: true },
    updatedAt: { type: Date, default: Date.now }
  },
  mediaGallery: {
    videos: [{
      url: { type: String, required: true },
      embedUrl: { type: String, default: "" },
      title: { type: String, default: "" },
      provider: { type: String, default: "youtube" },
      thumbnail: { type: String, default: "" },
      createdAt: { type: Date, default: Date.now }
    }],
    images: [{
      url: { type: String, required: true },
      caption: { type: String, default: "" },
      createdAt: { type: Date, default: Date.now }
    }],
    isEnabled: { type: Boolean, default: true }
  },
  hasVideoFeature: { type: Boolean, default: false }
}, { timestamps: true });
 
tutorSchema.pre('save', function() {
  if (!this.referralCode) {
    const cleanName = (this.name || 'TUTOR').replace(/[^a-zA-Z]/g, '').slice(0, 5).toUpperCase();
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    this.referralCode = `${cleanName}${randomNum}`;
  }
  if (this.isNew) {
    if (!this.pricingHistory || this.pricingHistory.length === 0) {
      this.pricingHistory = [];
      const ratesToInitialize = this.subjectRates && this.subjectRates.length > 0
        ? this.subjectRates
        : (this.subjects || []).map(sub => ({ subject: sub, rate: this.hourlyRate || 300 }));
        
      ratesToInitialize.forEach(sr => {
        this.pricingHistory.push({
          subject: sr.subject,
          rate: sr.rate,
          effectiveFrom: new Date()
        });
      });
    }
  } else if (this.isModified('subjectRates')) {
    if (!this.pricingHistory) this.pricingHistory = [];
    
    this.subjectRates.forEach(sr => {
      const activePeriods = this.pricingHistory.filter(h => h.subject === sr.subject && !h.effectiveTo);
      if (activePeriods.length === 0) {
        this.pricingHistory.push({
          subject: sr.subject,
          rate: sr.rate,
          effectiveFrom: new Date()
        });
      } else {
        const lastActive = activePeriods[activePeriods.length - 1];
        if (lastActive.rate !== sr.rate) {
          lastActive.effectiveTo = new Date();
          this.pricingHistory.push({
            subject: sr.subject,
            rate: sr.rate,
            effectiveFrom: new Date()
          });
        }
      }
    });
    
    const currentSubjects = this.subjectRates.map(sr => sr.subject);
    this.pricingHistory.forEach(h => {
      if (!h.effectiveTo && !currentSubjects.includes(h.subject)) {
        h.effectiveTo = new Date();
      }
    });
  }
});

const Tutor = mongoose.model('Tutor', tutorSchema);

module.exports = Tutor;
