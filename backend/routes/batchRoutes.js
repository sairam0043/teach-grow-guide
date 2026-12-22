const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const Razorpay = require('razorpay');
const Batch = require('../schemas/batchSchema');
const BatchPayment = require('../schemas/batchPaymentSchema');
const Attendance = require('../schemas/attendanceSchema');
const Tutor = require('../schemas/tutorSchema');
const User = require('../schemas/userSchema');
const { sendEmail } = require('../utils/emailService');
const JWT_SECRET = process.env.JWT_SECRET || 'teachgrow_jwt_secret_key';

const requireBatchUser = (roles) => (req, res, next) => {
  const authorization = req.headers.authorization || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) {
    return res.status(401).json({ message: 'Authentication is required' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (
      !decoded ||
      typeof decoded === 'string' ||
      !decoded.userId ||
      !roles.includes(decoded.role)
    ) {
      return res.status(403).json({ message: 'You are not allowed to perform this action' });
    }
    req.batchUser = decoded;
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired authentication token' });
  }
};

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const isValidWeeklySchedule = schedule => {
  if (!Array.isArray(schedule) || schedule.length < 2) return false;

  const uniqueSlots = new Set();
  return schedule.every(slot => {
    if (
      !slot ||
      !DAYS_OF_WEEK.includes(slot.dayOfWeek) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.startTime) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.endTime)
    ) {
      return false;
    }

    const key = `${slot.dayOfWeek}-${slot.startTime}`;
    if (uniqueSlots.has(key)) return false;
    uniqueSlots.add(key);
    return true;
  });
};

// Razorpay configuration
const isRazorpayConfigured = !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
let razorpayInstance = null;
if (isRazorpayConfigured) {
  try {
    razorpayInstance = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
  } catch (err) {
    console.error('[BatchRoutes] Razorpay init failed:', err.message);
  }
}

// -------------------------------------------------------------
// 1. PUBLIC: GET ALL BATCHES (with filtering)
// -------------------------------------------------------------
router.get('/', (req, res, next) => {
  if (req.query.status === 'all') {
    return requireBatchUser(['admin'])(req, res, next);
  }
  return next();
}, async (req, res) => {
  try {
    const {
      standard,
      board,
      subject,
      isAllSubjectPackage,
      status = 'published,active',
      includeDisabled,
      search,
      tutorId
    } = req.query;

    const query = {};

    // Status filter
    if (status && status !== 'all') {
      const statuses = status.split(',').map(s => s.trim());
      query.status = { $in: statuses };
      query.$and = [{
        $or: [
          { approvalStatus: 'approved' },
          { approvalStatus: { $exists: false } }
        ]
      }];
    }
    if (includeDisabled !== 'true') query.isEnabled = { $ne: false };

    if (standard) query.standard = standard;
    if (board && board !== 'all') query.board = new RegExp(`^${board}$`, 'i');
    if (subject && subject !== 'all') {
      query.$or = [
        { subject: new RegExp(subject, 'i') },
        { packageSubjects: new RegExp(subject, 'i') }
      ];
    }
    if (isAllSubjectPackage !== undefined) {
      query.isAllSubjectPackage = isAllSubjectPackage === 'true';
    }
    if (tutorId) query.tutorId = tutorId;

    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { title: searchRegex },
        { subject: searchRegex },
        { standard: searchRegex },
        { board: searchRegex },
        { tutorName: searchRegex },
        { description: searchRegex }
      ];
    }

    const batches = await Batch.find(query)
      .sort({ createdAt: -1 })
      .lean({ virtuals: true });

    res.json(batches);
  } catch (err) {
    console.error('[BatchRoutes] Error listing batches:', err);
    res.status(500).json({ message: 'Failed to fetch batches', error: err.message });
  }
});

// -------------------------------------------------------------
// 2. GET SINGLE BATCH BY ID
// -------------------------------------------------------------
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid Batch ID' });
    }

    const batch = await Batch.findById(id).lean({ virtuals: true });
    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }
    if (batch.approvalStatus && batch.approvalStatus !== 'approved') {
      return res.status(404).json({ message: 'Batch not found' });
    }

    res.json(batch);
  } catch (err) {
    console.error('[BatchRoutes] Error fetching batch:', err);
    res.status(500).json({ message: 'Failed to fetch batch', error: err.message });
  }
});

// -------------------------------------------------------------
// 3. ADMIN: CREATE NEW BATCH
// -------------------------------------------------------------
router.post('/', requireBatchUser(['admin', 'tutor']), async (req, res) => {
  try {
    const {
      title,
      standard,
      board,
      subject,
      isAllSubjectPackage = false,
      packageSubjects = [],
      description = '',
      tutorId = null,
      pricing,
      schedule = [],
      meetingLink = '',
      startDate,
      minStudents = 3,
      maxStudents = 5,
      isEnabled = true,
      isTutorEnabled = true,
      isMonthlyFeeEnabled = true,
      isDiscountedFeeEnabled = true,
      isMinStudentsEnabled = true,
      isMaxStudentsEnabled = true,
      status = 'published'
    } = req.body;

    const isTutorSubmission = req.batchUser.role === 'tutor';
    if (!title || !standard || !board || !subject) {
      return res.status(400).json({ message: 'Title, Standard, Board, and Subject are required.' });
    }

    if (!pricing || typeof pricing.monthlyFee !== 'number' || pricing.monthlyFee < 0) {
      return res.status(400).json({ message: 'Valid monthly subscription fee is required.' });
    }
    if (!isDiscountedFeeEnabled && Number(pricing.discountedFee) > 0) {
      return res.status(400).json({ message: 'Clear the discounted fee before disabling it.' });
    }

    if (!isValidWeeklySchedule(schedule)) {
      return res.status(400).json({
        message: 'A batch must have at least 2 unique scheduled classes per week with valid days and times.'
      });
    }

    // Look up tutor if provided
    let tutorData = {
      tutorId: null,
      tutorName: 'To be assigned',
      tutorEmail: '',
      tutorPhone: '',
      tutorPhoto: ''
    };

    if (isTutorSubmission) {
      const tutor = await Tutor.findOne({ userId: req.batchUser.userId });
      if (!tutor) {
        return res.status(403).json({ message: 'A tutor profile is required to submit a group class.' });
      }
      tutorData = {
        tutorId: tutor._id,
        tutorName: tutor.name || 'Tutor',
        tutorEmail: '',
        tutorPhone: '',
        tutorPhoto: tutor.photo || ''
      };
      if (!meetingLink && tutor.googleMeetLink) {
        req.body.meetingLink = tutor.googleMeetLink;
      }
    } else if (tutorId && mongoose.Types.ObjectId.isValid(tutorId)) {
      const tutor = await Tutor.findById(tutorId);
      if (tutor) {
        tutorData = {
          tutorId: tutor._id,
          tutorName: tutor.name || 'Tutor',
          tutorEmail: tutor.email || '',
          tutorPhone: tutor.phone || '',
          tutorPhoto: tutor.photo || ''
        };
        // Auto-assign tutor's Google Meet link if not provided
        if (!meetingLink && tutor.googleMeetLink) {
          req.body.meetingLink = tutor.googleMeetLink;
        }
      }
    }

    // Generate four weeks of sessions for each weekly schedule slot.
    const generatedSessions = [];
    const baseDate = startDate ? new Date(startDate) : new Date();
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    
    for (let dayOffset = 0; dayOffset < 28; dayOffset++) {
      const checkDate = new Date(baseDate);
      checkDate.setDate(baseDate.getDate() + dayOffset);
      const currentDayName = dayNames[checkDate.getDay()];

      const matchedSlots = schedule.filter(slot => slot.dayOfWeek === currentDayName);
      matchedSlots.forEach(matchedSlot => {
        const yyyy = checkDate.getFullYear();
        const mm = String(checkDate.getMonth() + 1).padStart(2, '0');
        const dd = String(checkDate.getDate()).padStart(2, '0');
        generatedSessions.push({
          sessionNumber: generatedSessions.length + 1,
          date: `${yyyy}-${mm}-${dd}`,
          dayOfWeek: matchedSlot.dayOfWeek,
          startTime: matchedSlot.startTime,
          endTime: matchedSlot.endTime,
          topic: `Session ${generatedSessions.length + 1} - ${subject}`,
          meetingLink: req.body.meetingLink || meetingLink || '',
          status: 'scheduled'
        });
      });
    }

    const newBatch = new Batch({
      title: title.trim(),
      standard,
      board: board.trim(),
      subject: subject.trim(),
      isAllSubjectPackage: Boolean(isAllSubjectPackage),
      packageSubjects: Array.isArray(packageSubjects) ? packageSubjects : [],
      description: description.trim(),
      ...tutorData,
      minStudents: Math.max(1, Number(minStudents) || 3),
      maxStudents: Math.min(10, Math.max(3, Number(maxStudents) || 5)),
      classesPerWeek: schedule.length,
      classDurationMinutes: 60,
      pricing: {
        monthlyFee: pricing.monthlyFee,
        discountedFee: pricing.discountedFee || null,
        currency: pricing.currency || 'INR'
      },
      schedule: schedule.map(slot => ({
        dayOfWeek: slot.dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
        timezone: slot.timezone || 'Asia/Kolkata'
      })),
      meetingLink: req.body.meetingLink || meetingLink || '',
      status: isTutorSubmission ? 'draft' : status,
      approvalStatus: isTutorSubmission ? 'pending' : 'approved',
      isEnabled: isTutorSubmission ? false : isEnabled,
      isTutorEnabled,
      isMonthlyFeeEnabled,
      isDiscountedFeeEnabled,
      isMinStudentsEnabled,
      isMaxStudentsEnabled,
      startDate: startDate ? new Date(startDate) : new Date(),
      sessions: generatedSessions,
      createdBy: req.batchUser.userId
    });

    await newBatch.save();

    res.status(201).json({
      message: isTutorSubmission
        ? 'Group class submitted for admin approval.'
        : 'Group Batch created successfully!',
      batch: newBatch
    });
  } catch (err) {
    console.error('[BatchRoutes] Error creating batch:', err);
    res.status(500).json({ message: 'Failed to create batch', error: err.message });
  }
});

// -------------------------------------------------------------
// 4. ADMIN: UPDATE BATCH
// -------------------------------------------------------------
router.put('/:id', requireBatchUser(['admin']), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid Batch ID' });
    }

    const batch = await Batch.findById(id);
    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    if (req.body.schedule !== undefined && !isValidWeeklySchedule(req.body.schedule)) {
      return res.status(400).json({
        message: 'A batch must have at least 2 unique scheduled classes per week with valid days and times.'
      });
    }
    const isDiscountedFeeEnabled = req.body.isDiscountedFeeEnabled === undefined
      ? batch.isDiscountedFeeEnabled !== false
      : req.body.isDiscountedFeeEnabled !== false;
    const discountedFee = req.body.pricing?.discountedFee !== undefined
      ? req.body.pricing.discountedFee
      : batch.pricing.discountedFee;
    if (!isDiscountedFeeEnabled && Number(discountedFee) > 0) {
      return res.status(400).json({ message: 'Clear the discounted fee before disabling it.' });
    }

    const allowedUpdates = [
      'title',
      'standard',
      'board',
      'subject',
      'isAllSubjectPackage',
      'packageSubjects',
      'description',
      'minStudents',
      'maxStudents',
      'isTutorEnabled',
      'isMinStudentsEnabled',
      'isMaxStudentsEnabled',
      'pricing',
      'schedule',
      'meetingLink',
      'status',
      'isEnabled',
      'isMonthlyFeeEnabled',
      'isDiscountedFeeEnabled',
      'startDate',
      'endDate'
    ];

    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        batch[field] = req.body[field];
      }
    });
    if (req.body.schedule !== undefined) {
      batch.classesPerWeek = req.body.schedule.length;
    }

    // If tutorId changed, update tutor details
    if (req.body.tutorId !== undefined) {
      if (req.body.tutorId && mongoose.Types.ObjectId.isValid(req.body.tutorId)) {
        const tutor = await Tutor.findById(req.body.tutorId);
        if (tutor) {
          batch.tutorId = tutor._id;
          batch.tutorName = tutor.name || 'Tutor';
          batch.tutorEmail = tutor.email || '';
          batch.tutorPhone = tutor.phone || '';
          batch.tutorPhoto = tutor.photo || '';
          if (!batch.meetingLink && tutor.googleMeetLink) {
            batch.meetingLink = tutor.googleMeetLink;
          }
        }
      } else {
        batch.tutorId = null;
        batch.tutorName = 'To be assigned';
        batch.tutorEmail = '';
        batch.tutorPhone = '';
        batch.tutorPhoto = '';
      }
    }

    await batch.save();
    res.json({ message: 'Batch updated successfully', batch });
  } catch (err) {
    console.error('[BatchRoutes] Error updating batch:', err);
    res.status(500).json({ message: 'Failed to update batch', error: err.message });
  }
});

router.put('/:id/approval', requireBatchUser(['admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const { approvalStatus, approvalReason = '' } = req.body;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid Batch ID' });
    }
    if (!['approved', 'rejected'].includes(approvalStatus)) {
      return res.status(400).json({ message: 'Approval status must be approved or rejected.' });
    }

    const batch = await Batch.findById(id);
    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }
    if (batch.approvalStatus !== 'pending') {
      return res.status(409).json({ message: 'Only pending group class submissions can be reviewed.' });
    }

    batch.approvalStatus = approvalStatus;
    batch.approvalReason = approvalStatus === 'rejected' ? String(approvalReason).trim() : '';
    batch.approvedBy = req.batchUser.userId;
    batch.approvedAt = new Date();
    batch.status = approvalStatus === 'approved' ? 'published' : 'draft';
    batch.isEnabled = approvalStatus === 'approved';
    await batch.save();

    return res.json({ message: `Group class ${approvalStatus}.`, batch });
  } catch (err) {
    console.error('[BatchRoutes] Error reviewing group class:', err);
    return res.status(500).json({ message: 'Failed to review group class', error: err.message });
  }
});

// -------------------------------------------------------------
// 5. ADMIN: DELETE BATCH
// -------------------------------------------------------------
router.delete('/:id', requireBatchUser(['admin']), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid Batch ID' });
    }

    const batch = await Batch.findById(id);
    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    // If active students exist, set to cancelled rather than hard deleting
    if (batch.enrolledStudents && batch.enrolledStudents.length > 0) {
      batch.status = 'cancelled';
      await batch.save();
      return res.json({ message: 'Batch has enrolled students; status set to cancelled to protect historical records.', batch });
    }

    await Batch.findByIdAndDelete(id);
    res.json({ message: 'Batch deleted successfully' });
  } catch (err) {
    console.error('[BatchRoutes] Error deleting batch:', err);
    res.status(500).json({ message: 'Failed to delete batch', error: err.message });
  }
});

// -------------------------------------------------------------
// 6. ADMIN: ASSIGN TUTOR TO BATCH
// -------------------------------------------------------------
router.post('/:id/assign-tutor', async (req, res) => {
  try {
    const { id } = req.params;
    const { tutorId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid Batch ID' });
    }

    const batch = await Batch.findById(id);
    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    if (!tutorId) {
      batch.tutorId = null;
      batch.tutorName = 'To be assigned';
      batch.tutorEmail = '';
      batch.tutorPhone = '';
      batch.tutorPhoto = '';
      await batch.save();
      return res.json({ message: 'Tutor unassigned from batch', batch });
    }

    const tutor = await Tutor.findById(tutorId);
    if (!tutor) {
      return res.status(404).json({ message: 'Tutor not found' });
    }

    batch.tutorId = tutor._id;
    batch.tutorName = tutor.name || 'Tutor';
    batch.tutorEmail = tutor.email || '';
    batch.tutorPhone = tutor.phone || '';
    batch.tutorPhoto = tutor.photo || '';
    if (!batch.meetingLink && tutor.googleMeetLink) {
      batch.meetingLink = tutor.googleMeetLink;
    }

    await batch.save();

    // Send email notification to tutor
    if (tutor.email) {
      try {
        await sendEmail({
          to: tutor.email,
          subject: `New Group Batch Assigned: ${batch.title}`,
          html: `
            <h2>Hello ${tutor.name},</h2>
            <p>You have been assigned as the tutor for the group batch: <strong>${batch.title}</strong>.</p>
            <p><strong>Standard:</strong> ${batch.standard} (${batch.board})</p>
            <p><strong>Subject:</strong> ${batch.subject}</p>
            <p><strong>Schedule:</strong> ${batch.classesPerWeek} classes per week (60 minutes each):</p>
            <ul>
              ${batch.schedule.map(s => `<li>${s.dayOfWeek}: ${s.startTime} - ${s.endTime}</li>`).join('')}
            </ul>
            <p>Log in to your Tutor Dashboard to view your batch roster, study materials, and mark attendance.</p>
          `
        });
      } catch (mailErr) {
        console.warn('[BatchRoutes] Failed to send tutor assignment email:', mailErr.message);
      }
    }

    res.json({ message: `Tutor ${tutor.name} assigned to batch successfully`, batch });
  } catch (err) {
    console.error('[BatchRoutes] Error assigning tutor:', err);
    res.status(500).json({ message: 'Failed to assign tutor', error: err.message });
  }
});

// -------------------------------------------------------------
// 7. PAYMENTS: CREATE SUBSCRIPTION ORDER (RAZORPAY / SANDBOX)
// -------------------------------------------------------------
router.post('/:id/create-order', async (req, res) => {
  try {
    const { id } = req.params;
    const { studentId, studentName, studentEmail, studentPhone, isRenewal = false } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid Batch ID' });
    }

    const batch = await Batch.findById(id);
    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    // Check if student already enrolled and active
    const activeEnrollment = batch.enrolledStudents.find(
      s => s.studentId && s.studentId.toString() === studentId && s.subscriptionStatus === 'active'
    );

    if (activeEnrollment && !isRenewal) {
      return res.status(400).json({
        message: 'You are already actively enrolled in this batch! Go to your Student Dashboard to access classes.',
        alreadyEnrolled: true
      });
    }

    // Check Capacity: If already 5 enrolled, offer waitlist instead
    const activeCount = batch.enrolledStudents.filter(s => s.subscriptionStatus === 'active').length;
    if (activeCount >= batch.maxStudents && !isRenewal) {
      return res.status(400).json({
        message: batch.isMaxStudentsEnabled === false
          ? 'This batch is currently full. Would you like to join the waitlist?'
          : `This batch is currently full (${batch.maxStudents}/${batch.maxStudents} seats occupied). Would you like to join the waitlist?`,
        isFull: true,
        canJoinWaitlist: true
      });
    }

    // Monthly Fee in INR
    const monthlyFee = batch.isDiscountedFeeEnabled !== false && batch.pricing.discountedFee
      ? batch.pricing.discountedFee
      : batch.pricing.monthlyFee;
    const currency = batch.pricing.currency || 'INR';

    let orderData;

    // Use Razorpay if keys configured, otherwise Mock Sandbox
    if (isRazorpayConfigured && razorpayInstance) {
      const options = {
        amount: Math.round(monthlyFee * 100), // in paise
        currency: currency,
        receipt: `batch_${id.slice(-6)}_${Date.now().toString().slice(-6)}`,
        notes: {
          batchId: id,
          batchTitle: batch.title,
          studentId: studentId || '',
          studentEmail: studentEmail || '',
          isRenewal: String(isRenewal)
        }
      };

      const rzpOrder = await razorpayInstance.orders.create(options);
      orderData = {
        orderId: rzpOrder.id,
        amount: monthlyFee,
        currency: currency,
        keyId: process.env.RAZORPAY_KEY_ID,
        isSandbox: false
      };
    } else {
      // Mock Sandbox Order
      const mockOrderId = `order_mock_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      orderData = {
        orderId: mockOrderId,
        amount: monthlyFee,
        currency: currency,
        keyId: 'rzp_test_mock_sandbox_key',
        isSandbox: true
      };
    }

    // Record pending BatchPayment
    const periodStart = new Date();
    const periodEnd = new Date(periodStart);
    periodEnd.setDate(periodEnd.getDate() + 30); // 30-day monthly subscription

    const batchPayment = new BatchPayment({
      batchId: batch._id,
      batchTitle: batch.title,
      studentId,
      studentName: studentName || 'Student',
      studentEmail: studentEmail || '',
      studentPhone: studentPhone || '',
      amountPaid: monthlyFee,
      currency,
      paymentType: isRenewal ? 'monthly_renewal' : 'initial_subscription',
      status: 'pending',
      razorpayOrderId: orderData.orderId,
      periodStartDate: periodStart,
      periodEndDate: periodEnd
    });

    await batchPayment.save();

    res.json({
      success: true,
      order: orderData,
      batch: {
        id: batch._id,
        title: batch.title,
        standard: batch.standard,
        board: batch.board,
        subject: batch.subject,
        schedule: batch.schedule,
        tutorName: batch.tutorName,
        monthlyFee
      }
    });
  } catch (err) {
    console.error('[BatchRoutes] Error creating batch payment order:', err);
    res.status(500).json({ message: 'Failed to create payment order', error: err.message });
  }
});

// -------------------------------------------------------------
// 8. PAYMENTS: VERIFY PAYMENT AND ENROLL / RENEW
// -------------------------------------------------------------
router.post('/:id/verify-payment', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      studentId,
      studentName,
      studentEmail,
      studentPhone,
      isRenewal = false
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid Batch ID' });
    }

    const batch = await Batch.findById(id);
    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    const isSandboxPayment = razorpay_order_id && razorpay_order_id.startsWith('order_mock_');

    // Signature verification for live/test Razorpay
    if (!isSandboxPayment && isRazorpayConfigured) {
      const generatedSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      if (generatedSignature !== razorpay_signature) {
        return res.status(400).json({ message: 'Payment verification failed: Signature mismatch' });
      }
    }

    const monthlyFee = batch.isDiscountedFeeEnabled !== false && batch.pricing.discountedFee
      ? batch.pricing.discountedFee
      : batch.pricing.monthlyFee;
    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setDate(periodEnd.getDate() + 30);

    // Update BatchPayment record
    const paymentRecord = await BatchPayment.findOne({ razorpayOrderId: razorpay_order_id });
    if (paymentRecord) {
      paymentRecord.status = 'completed';
      paymentRecord.razorpayPaymentId = razorpay_payment_id || `pay_mock_${Date.now()}`;
      paymentRecord.razorpaySignature = razorpay_signature || 'mock_sig';
      paymentRecord.periodStartDate = now;
      paymentRecord.periodEndDate = periodEnd;
      await paymentRecord.save();
    }

    // Check if student was on waitlist; if so, mark promoted
    const waitlistIndex = batch.waitlist.findIndex(w => w.studentId.toString() === studentId);
    if (waitlistIndex !== -1) {
      batch.waitlist[waitlistIndex].status = 'promoted';
    }

    // If this is a renewal, extend subscription
    const existingStudentIndex = batch.enrolledStudents.findIndex(
      s => s.studentId && s.studentId.toString() === studentId
    );

    if (existingStudentIndex !== -1) {
      const existing = batch.enrolledStudents[existingStudentIndex];
      const currentEnd = existing.subscriptionEndDate && new Date(existing.subscriptionEndDate) > now
        ? new Date(existing.subscriptionEndDate)
        : now;
      const newEnd = new Date(currentEnd);
      newEnd.setDate(newEnd.getDate() + 30);

      existing.subscriptionStatus = 'active';
      existing.subscriptionEndDate = newEnd;
      existing.amountPaid = (existing.amountPaid || 0) + monthlyFee;
      existing.lastPaymentId = razorpay_payment_id;
      existing.lastOrderId = razorpay_order_id;
    } else {
      // New enrollment
      batch.enrolledStudents.push({
        studentId,
        studentName: studentName || 'Student',
        studentEmail: studentEmail || '',
        studentPhone: studentPhone || '',
        enrolledAt: now,
        subscriptionStatus: 'active',
        subscriptionStartDate: now,
        subscriptionEndDate: periodEnd,
        amountPaid: monthlyFee,
        currency: batch.pricing.currency || 'INR',
        lastPaymentId: razorpay_payment_id,
        lastOrderId: razorpay_order_id,
        autoRenew: true
      });
    }

    // If quorum reached (min 3 students) and batch is published, mark as active
    const activeCount = batch.enrolledStudents.filter(s => s.subscriptionStatus === 'active').length;
    if (activeCount >= batch.minStudents && batch.status === 'published') {
      batch.status = 'active';
    }

    await batch.save();

    // Send confirmation email
    if (studentEmail) {
      try {
        await sendEmail({
          to: studentEmail,
          subject: `Enrolled: ${batch.title} - Group Batch Classes`,
          html: `
            <h2>Welcome to ${batch.title}!</h2>
            <p>Dear ${studentName},</p>
            <p>Your monthly subscription for <strong>${batch.title}</strong> has been successfully confirmed.</p>
            <p><strong>Grade & Board:</strong> ${batch.standard} (${batch.board})</p>
            <p><strong>Subject:</strong> ${batch.subject}</p>
            <p><strong>Assigned Tutor:</strong> ${batch.tutorName}</p>
            <p><strong>Schedule (2 Classes per week, 60 minutes each):</strong></p>
            <ul>
              ${batch.schedule.map(s => `<li>${s.dayOfWeek} at ${s.startTime} - ${s.endTime}</li>`).join('')}
            </ul>
            ${batch.meetingLink ? `<p><a href="${batch.meetingLink}" style="padding: 10px 16px; background-color: #2563eb; color: #fff; text-decoration: none; border-radius: 6px; font-weight: bold;">Join Classroom Link</a></p>` : ''}
            <p><strong>Monthly Subscription Valid Until:</strong> ${periodEnd.toLocaleDateString()}</p>
            <p>You can manage your schedule, attendance, and study materials inside your Student Dashboard.</p>
          `
        });
      } catch (mailErr) {
        console.warn('[BatchRoutes] Error sending confirmation email:', mailErr.message);
      }
    }

    res.json({
      success: true,
      message: 'Subscription confirmed! You are now officially enrolled in this group batch.',
      batch
    });
  } catch (err) {
    console.error('[BatchRoutes] Error verifying batch payment:', err);
    res.status(500).json({ message: 'Payment verification failed', error: err.message });
  }
});

// -------------------------------------------------------------
// 9. WAITLIST: JOIN WAITLIST (WHEN BATCH IS FULL OR FORMING)
// -------------------------------------------------------------
router.post('/:id/join-waitlist', async (req, res) => {
  try {
    const { id } = req.params;
    const { studentId, studentName, studentEmail, studentPhone, notes = '' } = req.body;

    if (!studentId || !studentName || !studentEmail) {
      return res.status(400).json({ message: 'Student ID, Name, and Email are required to join the waitlist.' });
    }

    const batch = await Batch.findById(id);
    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    // Check if already in waitlist
    const existingIndex = batch.waitlist.findIndex(w => w.studentId.toString() === studentId && w.status === 'waiting');
    if (existingIndex !== -1) {
      return res.status(400).json({ message: 'You are already on the waitlist for this batch.' });
    }

    batch.waitlist.push({
      studentId,
      studentName,
      studentEmail,
      studentPhone,
      status: 'waiting',
      notes
    });

    await batch.save();

    res.json({
      success: true,
      message: `You have successfully joined the waitlist for ${batch.title}. You will be notified as soon as a seat becomes available!`,
      waitlistPosition: batch.waitlist.filter(w => w.status === 'waiting').length
    });
  } catch (err) {
    console.error('[BatchRoutes] Error joining waitlist:', err);
    res.status(500).json({ message: 'Failed to join waitlist', error: err.message });
  }
});

// -------------------------------------------------------------
// 10. WAITLIST: PROMOTE OR REMOVE (ADMIN ONLY)
// -------------------------------------------------------------
router.post('/:id/waitlist/:action', async (req, res) => {
  try {
    const { id, action } = req.params;
    const { studentId } = req.body;

    const batch = await Batch.findById(id);
    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    const entry = batch.waitlist.find(w => w.studentId.toString() === studentId);
    if (!entry) {
      return res.status(404).json({ message: 'Waitlist entry not found' });
    }

    if (action === 'promote') {
      entry.status = 'promoted';
      await batch.save();
      return res.json({ message: `Student ${entry.studentName} marked as promoted.`, batch });
    } else if (action === 'remove') {
      batch.waitlist = batch.waitlist.filter(w => w.studentId.toString() !== studentId);
      await batch.save();
      return res.json({ message: `Student removed from waitlist.`, batch });
    }

    res.status(400).json({ message: 'Invalid waitlist action' });
  } catch (err) {
    console.error('[BatchRoutes] Error managing waitlist:', err);
    res.status(500).json({ message: 'Failed to update waitlist', error: err.message });
  }
});

// -------------------------------------------------------------
// 11. SUBSCRIPTIONS: CANCEL SUBSCRIPTION
// -------------------------------------------------------------
router.post('/:id/cancel-subscription', async (req, res) => {
  try {
    const { id } = req.params;
    const { studentId } = req.body;

    const batch = await Batch.findById(id);
    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    const studentEnrollment = batch.enrolledStudents.find(
      s => s.studentId && s.studentId.toString() === studentId
    );

    if (!studentEnrollment) {
      return res.status(404).json({ message: 'Enrolled student record not found' });
    }

    studentEnrollment.subscriptionStatus = 'cancelled';
    studentEnrollment.autoRenew = false;
    await batch.save();

    res.json({ message: 'Subscription successfully cancelled. Access will remain active until the end of your billing cycle.', batch });
  } catch (err) {
    console.error('[BatchRoutes] Error cancelling subscription:', err);
    res.status(500).json({ message: 'Failed to cancel subscription', error: err.message });
  }
});

// -------------------------------------------------------------
// 12. PAYMENTS: REFUND BATCH PAYMENT (ADMIN ONLY)
// -------------------------------------------------------------
router.post('/:id/refund', async (req, res) => {
  try {
    const { id } = req.params;
    const { studentId, paymentId, reason = 'Administrative cancellation / refund', amount } = req.body;

    const batch = await Batch.findById(id);
    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    let payment;
    if (paymentId) {
      payment = await BatchPayment.findById(paymentId);
    } else if (studentId) {
      payment = await BatchPayment.findOne({ batchId: id, studentId, status: 'completed' }).sort({ createdAt: -1 });
    }

    if (!payment) {
      return res.status(404).json({ message: 'Completed payment record not found for refund.' });
    }

    const refundAmount = amount || payment.amountPaid;

    // If Razorpay live payment, trigger Razorpay refund API
    if (payment.razorpayPaymentId && !payment.razorpayPaymentId.startsWith('pay_mock_') && isRazorpayConfigured && razorpayInstance) {
      try {
        await razorpayInstance.payments.refund(payment.razorpayPaymentId, {
          amount: Math.round(refundAmount * 100),
          notes: { reason, batchId: id }
        });
      } catch (rzpErr) {
        console.error('[BatchRoutes] Razorpay API refund error:', rzpErr.message);
      }
    }

    payment.status = 'refunded';
    payment.refundDetails = {
      refundId: `rfnd_${Date.now()}`,
      amount: refundAmount,
      reason,
      refundedAt: new Date(),
      refundedBy: 'Admin'
    };
    await payment.save();

    // Update enrollment status
    const enrollment = batch.enrolledStudents.find(s => s.studentId.toString() === payment.studentId.toString());
    if (enrollment) {
      enrollment.subscriptionStatus = 'cancelled';
      await batch.save();
    }

    res.json({ message: `Refund of ₹${refundAmount} processed successfully.`, payment, batch });
  } catch (err) {
    console.error('[BatchRoutes] Error processing refund:', err);
    res.status(500).json({ message: 'Failed to process refund', error: err.message });
  }
});

// -------------------------------------------------------------
// 13. STUDY MATERIALS: ADD MATERIAL (ADMIN OR TUTOR)
// -------------------------------------------------------------
router.post('/:id/study-materials', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description = '', fileUrl, fileType = 'pdf', fileSize = '', uploadedBy = 'Tutor', uploadedById = null } = req.body;

    if (!title || !fileUrl) {
      return res.status(400).json({ message: 'Title and File URL are required' });
    }

    const batch = await Batch.findById(id);
    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    batch.studyMaterials.push({
      title: title.trim(),
      description: description.trim(),
      fileUrl: fileUrl.trim(),
      fileType,
      fileSize,
      uploadedBy,
      uploadedById,
      uploadedAt: new Date()
    });

    await batch.save();

    res.status(201).json({ message: 'Study material uploaded successfully', studyMaterials: batch.studyMaterials });
  } catch (err) {
    console.error('[BatchRoutes] Error adding study material:', err);
    res.status(500).json({ message: 'Failed to add study material', error: err.message });
  }
});

// -------------------------------------------------------------
// 14. STUDY MATERIALS: DELETE MATERIAL (ADMIN OR TUTOR)
// -------------------------------------------------------------
router.delete('/:id/study-materials/:materialId', async (req, res) => {
  try {
    const { id, materialId } = req.params;
    const batch = await Batch.findById(id);
    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    batch.studyMaterials = batch.studyMaterials.filter(m => m._id.toString() !== materialId);
    await batch.save();

    res.json({ message: 'Study material deleted', studyMaterials: batch.studyMaterials });
  } catch (err) {
    console.error('[BatchRoutes] Error deleting study material:', err);
    res.status(500).json({ message: 'Failed to delete study material', error: err.message });
  }
});

// -------------------------------------------------------------
// 15. ATTENDANCE: MARK BATCH ATTENDANCE (TUTOR OR ADMIN)
// -------------------------------------------------------------
router.post('/:id/attendance', async (req, res) => {
  try {
    const { id } = req.params;
    const { classDate, classTime = '', topicCovered = '', remarks = '', studentRecords = [] } = req.body;

    if (!classDate || !Array.isArray(studentRecords) || studentRecords.length === 0) {
      return res.status(400).json({ message: 'Class date and student records array are required' });
    }

    const batch = await Batch.findById(id);
    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    const tutorId = batch.tutorId || new mongoose.Types.ObjectId();
    const tutorName = batch.tutorName || 'Tutor';

    const savedRecords = [];

    for (const record of studentRecords) {
      const { studentId, studentName, studentEmail = '', status = 'Present', studentRemarks = '' } = record;

      // Upsert attendance record for this student on this date for this batch
      const updated = await Attendance.findOneAndUpdate(
        {
          batchId: batch._id,
          studentId: studentId.toString(),
          classDate: classDate.trim()
        },
        {
          batchId: batch._id,
          classType: 'group_batch',
          tutorId,
          tutorName,
          studentId: studentId.toString(),
          studentName: studentName || 'Student',
          studentEmail,
          subject: batch.subject,
          classDate: classDate.trim(),
          classTime: classTime || (batch.schedule[0] ? batch.schedule[0].startTime : ''),
          status,
          topicCovered: topicCovered.trim(),
          remarks: studentRemarks || remarks.trim(),
          durationMinutes: 60
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      savedRecords.push(updated);
    }

    res.json({
      message: `Attendance marked successfully for ${savedRecords.length} students on ${classDate}`,
      records: savedRecords
    });
  } catch (err) {
    console.error('[BatchRoutes] Error marking batch attendance:', err);
    res.status(500).json({ message: 'Failed to mark attendance', error: err.message });
  }
});

// -------------------------------------------------------------
// 16. ATTENDANCE: GET BATCH ATTENDANCE HISTORY
// -------------------------------------------------------------
router.get('/:id/attendance', async (req, res) => {
  try {
    const { id } = req.params;
    const { studentId } = req.query;

    const query = { batchId: id, classType: 'group_batch' };
    if (studentId) query.studentId = studentId;

    const records = await Attendance.find(query).sort({ classDate: -1, createdAt: -1 }).lean();
    res.json(records);
  } catch (err) {
    console.error('[BatchRoutes] Error fetching batch attendance:', err);
    res.status(500).json({ message: 'Failed to fetch attendance', error: err.message });
  }
});

// -------------------------------------------------------------
// 17. STUDENT: GET ENROLLED & WAITLISTED BATCHES FOR A STUDENT
// -------------------------------------------------------------
router.get('/student/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;

    const enrolledBatches = await Batch.find({
      'enrolledStudents.studentId': studentId
    }).lean({ virtuals: true });

    const waitlistedBatches = await Batch.find({
      'waitlist.studentId': studentId
    }).lean({ virtuals: true });

    // Fetch student's attendance stats for each batch
    const batchAttendance = await Attendance.find({
      studentId,
      classType: 'group_batch'
    }).lean();

    const formattedBatches = enrolledBatches.map(batch => {
      const studentEnrollment = batch.enrolledStudents.find(
        s => s.studentId && s.studentId.toString() === studentId
      );
      const attendanceForBatch = batchAttendance.filter(
        a => a.batchId && a.batchId.toString() === batch._id.toString()
      );
      const totalConducted = attendanceForBatch.length;
      const presentCount = attendanceForBatch.filter(a => a.status === 'Present').length;
      const rate = totalConducted > 0 ? Math.round((presentCount / totalConducted) * 100) : 100;

      return {
        ...batch,
        studentEnrollment,
        attendanceStats: {
          totalClasses: totalConducted,
          presentCount,
          absentCount: attendanceForBatch.filter(a => a.status === 'Absent').length,
          rate
        },
        attendanceRecords: attendanceForBatch
      };
    });

    res.json({
      enrolled: formattedBatches,
      waitlisted: waitlistedBatches
    });
  } catch (err) {
    console.error('[BatchRoutes] Error fetching student batches:', err);
    res.status(500).json({ message: 'Failed to fetch student batches', error: err.message });
  }
});

// -------------------------------------------------------------
// 18. TUTOR: GET ASSIGNED BATCHES FOR A TUTOR
// -------------------------------------------------------------
router.get('/tutor/:tutorId', requireBatchUser(['admin', 'tutor']), async (req, res) => {
  try {
    const { tutorId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(tutorId)) {
      return res.status(400).json({ message: 'Invalid Tutor ID' });
    }
    if (req.batchUser.role === 'tutor') {
      const tutor = await Tutor.findOne({ _id: tutorId, userId: req.batchUser.userId }).select('_id');
      if (!tutor) {
        return res.status(403).json({ message: 'You can only view your own group classes.' });
      }
    }

    // Find batches where tutorId matches
    const batches = await Batch.find({ tutorId })
      .sort({ createdAt: -1 })
      .lean({ virtuals: true });

    res.json(batches);
  } catch (err) {
    console.error('[BatchRoutes] Error fetching tutor batches:', err);
    res.status(500).json({ message: 'Failed to fetch tutor batches', error: err.message });
  }
});

// -------------------------------------------------------------
// 19. ADMIN: ALL BATCH PAYMENTS / SUBSCRIPTIONS REPORT
// -------------------------------------------------------------
router.get('/admin/payments', async (req, res) => {
  try {
    const payments = await BatchPayment.find()
      .populate('batchId', 'title standard board subject')
      .sort({ createdAt: -1 })
      .lean();

    res.json(payments);
  } catch (err) {
    console.error('[BatchRoutes] Error fetching batch payments:', err);
    res.status(500).json({ message: 'Failed to fetch batch payments', error: err.message });
  }
});

module.exports = router;

