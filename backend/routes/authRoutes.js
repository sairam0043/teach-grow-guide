const express = require('express');
const router = express.Router();

const getFrontendUrl = (req) => {
  let origin = req && (req.headers.origin || req.headers.referer);
  if (origin) {
    try {
      const urlObj = new URL(origin);
      origin = urlObj.origin;
    } catch (e) {
      origin = origin.replace(/\/$/, '');
    }
    if (typeof origin === 'string' && (origin.startsWith('http://') || origin.startsWith('https://'))) {
      return origin;
    }
  }

  if (process.env.FRONTEND_URL) {
    const urls = process.env.FRONTEND_URL.split(',')
      .map(u => u.replace(/["']/g, '').trim())
      .filter(Boolean);
    if (urls.length > 0) {
      const isProd = process.env.NODE_ENV === 'production';
      if (isProd) {
        const prodUrl = urls.find(url => !url.includes('localhost') && !url.includes('127.0.0.1'));
        if (prodUrl) return prodUrl;
      }
      return urls[0];
    }
  }
  return 'http://localhost:8080';
};

const User = require('../schemas/userSchema');
const Tutor = require('../schemas/tutorSchema');
const SignupOtp = require('../schemas/signupOtpSchema');
const bcrypt = require('bcryptjs');
const { validateAndNormalizePhone, getPhoneCandidates } = require('../utils/phoneValidator');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const { OAuth2Client } = require('google-auth-library');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const JWT_SECRET = process.env.JWT_SECRET || 'teachgrow_jwt_secret_key';
const isProduction = process.env.NODE_ENV === 'production';

const SMTP_HOST = process.env.SMTP_HOST || 'smtp-relay.sendinblue.com';
const SMTP_PORT = Number(process.env.SMTP_PORT) || 587;
const SMTP_USER = (process.env.SMTP_USER || '').trim();
const SMTP_PASS = (process.env.SMTP_PASS || '').replace(/[\s\n\r]+/g, '').trim();

const parseFromAddress = (fromStr) => {
  if (!fromStr) return { name: 'Cuvasol Support', address: 'support@cuvasol.com' };
  let clean = String(fromStr).trim();
  while ((clean.startsWith('"') && clean.endsWith('"')) || (clean.startsWith("'") && clean.endsWith("'"))) {
    clean = clean.slice(1, -1).trim();
  }
  const match = clean.match(/^(.*?)(?:<([^>]+)>)?$/);
  if (match) {
    const rawName = (match[1] || '').replace(/["']/g, '').trim();
    const rawEmail = (match[2] || (rawName.includes('@') ? rawName : '')).trim();
    if (rawEmail) {
      return {
        name: rawName && rawName !== rawEmail ? rawName : 'Cuvasol Support',
        address: rawEmail
      };
    }
  }
  return { name: 'Cuvasol Support', address: clean && clean.includes('@') ? clean : 'support@cuvasol.com' };
};

const DEFAULT_SENDER = parseFromAddress(process.env.EMAIL_FROM);

console.log('[Transporter] Initializing with:', {
  host: SMTP_HOST,
  port: SMTP_PORT,
  user: SMTP_USER,
  pass: 'SET (length: ' + SMTP_PASS.length + ')'
});

const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: SMTP_PORT,
  secure: SMTP_PORT === 465,
  auth: {
    user: SMTP_USER,
    pass: SMTP_PASS,
  },
  connectionTimeout: 15000,
  greetingTimeout: 15000,
  socketTimeout: 20000,
});

// Verify transporter on startup
transporter.verify((error, success) => {
  if (error) {
    console.error('[Transporter] Verification failed:', error.message);
  } else {
    console.log('[Transporter] Server is ready to take our messages');
  }
});

// POST /api/auth/send-signup-otp
router.post('/send-signup-otp', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Email address is required' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    // Generate random 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Save or update OTP in the SignupOtp collection
    await SignupOtp.findOneAndUpdate(
      { email },
      { otp, createdAt: new Date() },
      { upsert: true, new: true }
    );

    // Send OTP via email
    try {
      console.log(`[Auth] Attempting to send verification OTP to: ${email}`);
      
      // Development fallback console logging
      console.log(`[DEVELOPMENT] EMAIL VERIFICATION OTP FOR ${email}: ${otp}`);

      await transporter.sendMail({
        from: DEFAULT_SENDER,
        to: email,
        subject: 'Email Verification OTP - Cuvasol',
        text: `Your OTP for email verification is: ${otp}. It is valid for 15 minutes.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
            <h2 style="color: #0d9488; text-align: center;">Cuvasol Email Verification</h2>
            <p>Thank you for signing up with Cuvasol. Please use the following One-Time Password (OTP) to complete your registration:</p>
            <div style="text-align: center; margin: 30px 0;">
              <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #0d9488; background-color: #f0fdfa; padding: 10px 20px; border-radius: 6px; border: 1px solid #ccfbf1;">
                ${otp}
              </span>
            </div>
            <p>This OTP is valid for 15 minutes. If you did not request this code, please ignore this email.</p>
            <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
            <p style="font-size: 11px; color: #777; text-align: center;">Cuvasol Support Team</p>
          </div>
        `
      });
      console.log(`[Auth] Verification OTP sent successfully to ${email}`);
    } catch (mailError) {
      console.error('[Auth] Failed to send verification OTP email:', mailError.message);
      // Log development fallback for local testing in case email service fails
      console.log(`[DEVELOPMENT FALLBACK] OTP FOR ${email}: ${otp}`);
    }

    res.json({ message: 'Verification OTP sent to your email.' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// POST /api/auth/validate-referral
router.post('/validate-referral', async (req, res) => {
  try {
    const { referralCode } = req.body;
    if (!referralCode || !referralCode.trim()) {
      return res.status(400).json({ valid: false, message: 'Please provide a referral code.' });
    }

    const cleanCode = referralCode.trim().toUpperCase();

    // 1. Check Tutor referral codes (case-insensitive)
    const referringTutor = await Tutor.findOne({
      referralCode: { $regex: new RegExp(`^${cleanCode}$`, 'i') }
    }).select('name referralCode subject category');

    if (referringTutor) {
      return res.json({
        valid: true,
        type: 'tutor',
        code: referringTutor.referralCode || cleanCode,
        referrerName: referringTutor.name || 'Tutor',
        rewardAmount: 200,
        message: `Valid Tutor Referral Code (${referringTutor.name})! ₹200 wallet credits will be added to your account.`
      });
    }

    // 2. Check Student referral codes (case-insensitive)
    const referringStudent = await User.findOne({
      role: 'student',
      referralCode: { $regex: new RegExp(`^${cleanCode}$`, 'i') }
    }).select('full_name student_name referralCode');

    if (referringStudent) {
      const studentName = referringStudent.student_name || referringStudent.full_name || 'a friend';
      return res.json({
        valid: true,
        type: 'student',
        code: referringStudent.referralCode || cleanCode,
        referrerName: studentName,
        rewardAmount: 200,
        message: `Valid Student Referral Code (${studentName})! ₹200 wallet credits will be added to your account.`
      });
    }

    // 3. Fallback: Check if it's a valid ObjectId or Affiliate marketing pattern
    const mongoose = require('mongoose');
    if (mongoose.Types.ObjectId.isValid(cleanCode)) {
      const refUser = await User.findById(cleanCode);
      if (refUser) {
        return res.json({
          valid: true,
          type: refUser.role || 'user',
          code: cleanCode,
          referrerName: refUser.full_name || 'Member',
          rewardAmount: 200,
          message: `Valid Referral Code! ₹200 wallet credits will be added to your account.`
        });
      }
    }

    // Affiliate code format (alphanumeric 3-25 chars)
    if (/^[A-Z0-9_-]{3,25}$/i.test(cleanCode)) {
      return res.json({
        valid: true,
        type: 'affiliate',
        code: cleanCode,
        referrerName: 'Community Referral',
        rewardAmount: 200,
        message: `Valid Referral Code! ₹200 wallet credits will be added to your account.`
      });
    }

    return res.status(404).json({
      valid: false,
      message: 'Referral code not found. Please check and try again.'
    });
  } catch (err) {
    res.status(500).json({ valid: false, message: 'Error validating referral code', error: err.message });
  }
});

router.post('/register', async (req, res) => {
  try {
    const { email, password, full_name, phone, role, availableTimings, timezone, student_class, studentClass, student_board, studentBoard, student_state, studentState, student_or_parent, studentOrParent, student_name, studentName, interested_subject, interestedSubject, subject, subject_interests, subjectInterests, heard_about_us, heardAboutUs, referredBy, otp, ...tutorData } = req.body;

    if (!['student', 'tutor'].includes(role)) {
      return res.status(400).json({ message: 'Only student and tutor accounts can register here.' });
    }

    // Validate phone number (Supports India & International mobile numbers)
    const phoneCheck = validateAndNormalizePhone(phone);
    if (!phoneCheck.valid) {
      return res.status(400).json({ message: phoneCheck.error || 'Please enter a valid mobile number.' });
    }
    const cleanPhone = phoneCheck.normalized;

    // Check if user exists by email or phone
    const normalizedEmail = (email || '').toLowerCase().trim();
    const phoneCandidates = getPhoneCandidates(cleanPhone);
    let user = await User.findOne({
      $or: [
        { email: normalizedEmail },
        { phone: { $in: phoneCandidates } }
      ]
    });
    if (user) {
      if ((user.email || '').toLowerCase() === normalizedEmail) {
        return res.status(400).json({ message: 'User with this email already exists' });
      } else {
        return res.status(400).json({ message: 'User with this phone number already exists' });
      }
    }

    // Verify OTP for student registration
    if (role === 'student') {
      if (!otp) {
        return res.status(400).json({ message: 'Email verification OTP is required.' });
      }
      const otpRecord = await SignupOtp.findOne({ email });
      if (!otpRecord || otpRecord.otp !== otp.toString().trim()) {
        return res.status(400).json({ message: 'Invalid or expired verification OTP.' });
      }
      // OTP verified! Delete it so it cannot be reused
      await SignupOtp.deleteOne({ email });
    }

    if (role === 'tutor' && (!tutorData.verificationDocument || tutorData.verificationDocument.trim() === '')) {
      return res.status(400).json({ message: 'Resume/CV document is required for tutor registration.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    let parsedSubjectInterests = [];
    if (Array.isArray(subject_interests || subjectInterests)) {
      parsedSubjectInterests = subject_interests || subjectInterests;
    } else if (typeof (subject_interests || subjectInterests) === 'string') {
      parsedSubjectInterests = (subject_interests || subjectInterests).split(',').map(s => s.trim()).filter(Boolean);
    }

    let referredByUserId = undefined;
    let marketingRefCode = undefined;
    let usedReferralCode = undefined;
    let initialWalletBalance = 0;
    let initialWalletHistory = [];

    if (referredBy && referredBy.trim() !== "") {
      const trimmedRef = referredBy.trim().toUpperCase();
      usedReferralCode = trimmedRef;
      // First, try to find a tutor by their referralCode (case-insensitive)
      const referringTutor = await Tutor.findOne({
        referralCode: { $regex: new RegExp(`^${trimmedRef}$`, 'i') }
      });
      if (referringTutor) {
        referredByUserId = referringTutor.userId;
      } else {
        // Next, check if it matches an internal student's referralCode
        const referringStudent = await User.findOne({
          referralCode: { $regex: new RegExp(`^${trimmedRef}$`, 'i') }
        });
        if (referringStudent) {
          referredByUserId = referringStudent._id;
        } else {
          // Fallback 1: Check if it's a valid MongoDB ObjectId (for backward compatibility)
          const mongoose = require('mongoose');
          if (mongoose.Types.ObjectId.isValid(trimmedRef)) {
            referredByUserId = trimmedRef;
          } else {
            // Fallback 2: External affiliate marketing referral code (e.g. SARAH-CLEAN-26)
            marketingRefCode = trimmedRef;
          }
        }
      }

      // If user is registering as a student and used a referral code, award ₹200 instant welcome wallet credit
      if (role === 'student') {
        initialWalletBalance = 200;
        initialWalletHistory.push({
          type: 'credit',
          amount: 200,
          description: `Welcome Bonus: ₹200 credited for signing up with referral code (${trimmedRef})`,
          date: new Date()
        });
        console.log(`[Student Signup] Credited ₹200 welcome bonus to new student ${full_name || email} for referral code ${trimmedRef}`);
      }
    }

    user = new User({ 
      email, 
      password: hashedPassword, 
      full_name, 
      phone: cleanPhone, 
      student_class: student_class || studentClass,
      student_board: student_board || studentBoard,
      student_state: student_state || studentState,
      student_or_parent: student_or_parent || studentOrParent || 'Student',
      student_name: student_name || studentName,
      interested_subject: interested_subject || interestedSubject || subject || '',
      subject_interests: parsedSubjectInterests,
      heard_about_us: heard_about_us || heardAboutUs,
      role, 
      timezone: timezone || 'Asia/Kolkata',
      referredBy: referredByUserId,
      usedReferralCode: usedReferralCode,
      marketingRefCode: marketingRefCode,
      walletBalance: initialWalletBalance,
      walletHistory: initialWalletHistory
    });
    await user.save();

    // Trigger webhook notification to Marketing Portal asynchronously
    if (marketingRefCode) {
      try {
        const { notifyMarketingStudentSignup } = require('../utils/marketingWebhookHelper');
        notifyMarketingStudentSignup({
          refCode: marketingRefCode,
          studentName: user.full_name || user.student_name,
          studentEmail: user.email,
          studentPhone: user.phone
        }).catch(err => console.warn('[Marketing Webhook Dispatch Error]:', err.message));
      } catch (hookErr) {
        console.warn('[Marketing Webhook Error]:', hookErr.message);
      }
    }

    if (role === 'tutor') {
      let parsedSubjects = [];
      let parsedTimings = [];
      let parsedAvailability = [];
      let parsedSubjectRates = [];
      try {
        if (typeof tutorData.subjects === 'string') {
          parsedSubjects = JSON.parse(tutorData.subjects);
        } else if (Array.isArray(tutorData.subjects)) {
          parsedSubjects = tutorData.subjects;
        }
        if (typeof availableTimings === 'string') {
          parsedTimings = JSON.parse(availableTimings);
        } else if (Array.isArray(availableTimings)) {
          parsedTimings = availableTimings;
        }
        if (typeof tutorData.availability === 'string') {
          parsedAvailability = JSON.parse(tutorData.availability);
        } else if (Array.isArray(tutorData.availability)) {
          parsedAvailability = tutorData.availability;
        }
        if (typeof tutorData.subjectRates === 'string') {
          parsedSubjectRates = JSON.parse(tutorData.subjectRates);
        } else if (Array.isArray(tutorData.subjectRates)) {
          parsedSubjectRates = tutorData.subjectRates;
        }
      } catch (err) { }

      let parsedClassesTaught = [];
      let parsedBoardsTaught = [];
      let parsedWorkExperience = [];
      let parsedLanguages = [];
      try {
        if (typeof tutorData.classesTaught === 'string') {
          parsedClassesTaught = JSON.parse(tutorData.classesTaught);
        } else if (Array.isArray(tutorData.classesTaught)) {
          parsedClassesTaught = tutorData.classesTaught;
        }
        if (typeof tutorData.boardsTaught === 'string') {
          parsedBoardsTaught = JSON.parse(tutorData.boardsTaught);
        } else if (Array.isArray(tutorData.boardsTaught)) {
          parsedBoardsTaught = tutorData.boardsTaught;
        }
        if (typeof tutorData.workExperience === 'string') {
          parsedWorkExperience = JSON.parse(tutorData.workExperience);
        } else if (Array.isArray(tutorData.workExperience)) {
          parsedWorkExperience = tutorData.workExperience;
        }
        if (typeof tutorData.languages === 'string') {
          parsedLanguages = JSON.parse(tutorData.languages);
        } else if (Array.isArray(tutorData.languages)) {
          parsedLanguages = tutorData.languages;
        } else if (typeof tutorData.preferredLanguages === 'string') {
          parsedLanguages = JSON.parse(tutorData.preferredLanguages);
        } else if (Array.isArray(tutorData.preferredLanguages)) {
          parsedLanguages = tutorData.preferredLanguages;
        }
      } catch (err) { }

      const formatSubjectName = (subject) => String(subject || '')
        .trim()
        .replace(/\s+/g, ' ')
        .split(' ')
        .map(word => word ? word.charAt(0).toUpperCase() + word.slice(1) : '')
        .join(' ');
      parsedSubjects = parsedSubjects.map(formatSubjectName).filter(Boolean);
      parsedSubjectRates = parsedSubjectRates
        .map(sr => ({ subject: formatSubjectName(sr.subject), rate: Number(sr.rate) || 300 }))
        .filter(sr => sr.subject);
      if (parsedSubjectRates.length > 0) {
        parsedSubjects = parsedSubjectRates.map(sr => sr.subject);
      }

      if (parsedSubjectRates.length === 0 && parsedSubjects.length > 0) {
        parsedSubjectRates = parsedSubjects.map(sub => ({
          subject: sub,
          rate: Number(tutorData.hourlyRate) || 500
        }));
      }

      const tutor = new Tutor({
        userId: user._id,
        name: full_name,
        category: tutorData.category || 'Academic',
        mode: tutorData.teaching_mode || 'Online',
        city: tutorData.city,
        experience: tutorData.experience || 0,
        qualification: tutorData.qualification || '',
        bio: tutorData.bio || '',
        hourlyRate: Number(tutorData.hourlyRate) || 500,
        subjects: parsedSubjects,
        languages: parsedLanguages,
        classesTaught: parsedClassesTaught,
        boardsTaught: parsedBoardsTaught,
        workExperience: parsedWorkExperience,
        subjectRates: parsedSubjectRates,
        availableTimings: parsedTimings,
        availability: parsedAvailability,
        photo: tutorData.photo || "https://ui-avatars.com/api/?name=" + encodeURIComponent(full_name) + "&background=random",
        verificationDocument: tutorData.verificationDocument || '',
        address: tutorData.address || '',
        googleMapsUrl: await (async () => {
          const rawUrl = tutorData.google_maps_url || tutorData.googleMapsUrl || '';
          const { expandGoogleMapsUrl } = require('../utils/urlHelper');
          return await expandGoogleMapsUrl(rawUrl);
        })(),
        googleMeetLink: (() => {
          const rawMeet = (tutorData.googleMeetLink || tutorData.google_meet_link || '').trim();
          if (!rawMeet) return '';
          if (!/^https?:\/\//i.test(rawMeet)) {
            return `https://${rawMeet}`;
          }
          return rawMeet;
        })(),
        timezone: tutorData.timezone || timezone || 'Asia/Kolkata',
        hearAboutUs: tutorData.hearAboutUs || '',
        pincode: tutorData.pincode || ''
      });
      await tutor.save();
    }

    // If role is tutor, don't issue a token yet. They need approval.
    if (role === 'tutor') {
      return res.status(201).json({ 
        message: 'Tutor application submitted successfully. Please wait for admin approval.',
        user: { id: user._id.toString(), email, full_name, role } 
      });
    }

    // Send welcome email to new students
    if (role === 'student') {
      try {
        console.log(`[Auth] Attempting to send welcome email to student: ${email}`);
        await transporter.sendMail({
          from: DEFAULT_SENDER,
          to: email,
          subject: 'Welcome to Cuvasol - Your Account is Ready!',
          text: `Hello ${full_name},\n\nWelcome to Cuvasol! Your student account has been successfully created under the email address: ${email}.\n\nHere are a few things you can do next:\n- Browse qualified tutors and book a Free Demo session.\n- Register for the AI Future Skills Program assessment (₹100) to build core coding & AI skills.\n\nBest regards,\nCuvasol Support Team`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px; background-color: #ffffff;">
              <h2 style="color: #0d9488; text-align: center;">Welcome to Cuvasol!</h2>
              <p>Hello <strong>${full_name}</strong>,</p>
              <p>Your student account has been successfully created under the email: <strong>${email}</strong>.</p>
              
              <div style="background-color: #f0fdfa; padding: 15px; border-radius: 6px; border: 1px solid #ccfbf1; margin: 20px 0;">
                <h4 style="margin-top: 0; color: #0f766e;">Quick Start Checklist:</h4>
                <ul style="line-height: 1.6; margin-bottom: 0; padding-left: 20px;">
                  <li><strong>Browse Tutors:</strong> Find experienced tutors in various subjects and book a Free Demo.</li>
                  <li><strong>AI Skills Program:</strong> Register for the assessment exam (₹100) to join our special cohort-based learning program.</li>
                </ul>
              </div>

              <div style="text-align: center; margin: 25px 0;">
                <a href="${getFrontendUrl(req)}/login" 
                   style="background-color: #0d9488; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
                  Go to Dashboard
                </a>
              </div>

              <p>If you have any questions or need assistance, feel free to reply to this email or reach us at <a href="mailto:support@cuvasol.com">support@cuvasol.com</a>.</p>
              <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
              <p style="font-size: 11px; color: #777; text-align: center;">
                <strong>Cuvasol Technologies Private Limited</strong><br/>
                HD-169, We Work, 78 Old Madras Road, Bangalore 560016, Karnataka, IN
              </p>
            </div>
          `
        });
        console.log(`[Auth] Welcome email sent successfully to ${email}`);
      } catch (mailError) {
        console.error('[Auth] Failed to send welcome email:', mailError.message);
      }
    }

    // sign token for students/admins
    const token = jwt.sign({ userId: user._id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({ token, user: { id: user._id.toString(), email, full_name, phone: user.phone, student_class: user.student_class, student_board: user.student_board, student_state: user.student_state, student_name: user.student_name, student_or_parent: user.student_or_parent, interested_subject: user.interested_subject, subject_interests: user.subject_interests || [], role, timezone: user.timezone, referralCode: user.referralCode, walletBalance: user.walletBalance || 0 } });

  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Lazy generate referral code if student and missing
    if (!user.referralCode && user.role === 'student') {
      const rawName = (user.student_name || user.full_name || 'STUDENT').replace(/[^a-zA-Z]/g, '').slice(0, 5).toUpperCase() || 'STU';
      const randomNum = Math.floor(1000 + Math.random() * 9000);
      user.referralCode = `${rawName}${randomNum}`;
      await user.save();
    }

    // Note: We now allow tutors to log in even if pending or rejected 
    // so they can access their settings, see warnings, and correct/re-submit credentials!

    const token = jwt.sign({ userId: user._id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

    res.json({ token, user: { id: user._id.toString(), email: user.email, full_name: user.full_name, phone: user.phone, student_class: user.student_class, student_board: user.student_board, student_state: user.student_state, student_name: user.student_name, student_or_parent: user.student_or_parent, interested_subject: user.interested_subject, subject_interests: user.subject_interests || [], role: user.role, timezone: user.timezone, referralCode: user.referralCode, walletBalance: user.walletBalance || 0 } });

  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/google', async (req, res) => {
  try {
    const { idToken, role, action, timezone, referredBy } = req.body;

    const ticket = await client.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();
    const { sub: googleId, email, name, picture } = payload;

    let user = await User.findOne({ email });

    // If it's a login action but user doesn't exist, return error
    if (action === 'login' && !user) {
      return res.status(404).json({ message: 'No account found with this email. Please register first.' });
    }

    if (user) {
      // If user exists but doesn't have googleId, update it
      if (!user.googleId) {
        user.googleId = googleId;
        user.avatar = picture;
        await user.save();
      }
    } else {
      if (!['student', 'tutor'].includes(role || 'student')) {
        return res.status(400).json({ message: 'Only student and tutor accounts can register here.' });
      }

      // Create new user
      user = new User({
        email,
        full_name: name,
        googleId,
        avatar: picture,
        role: role || 'student', // Use provided role or default to student
        timezone: timezone || 'Asia/Kolkata',
        referredBy: req.body.referredBy ? req.body.referredBy : undefined,
        usedReferralCode: req.body.referredBy ? req.body.referredBy.trim().toUpperCase() : undefined,
        walletBalance: (role === 'student' || !role) && (req.body.referredBy || req.body.referralCode) ? 200 : 0,
        walletHistory: (role === 'student' || !role) && (req.body.referredBy || req.body.referralCode) ? [{
          type: 'credit',
          amount: 200,
          description: `Welcome Bonus: ₹200 credited for signing up with referral code (${(req.body.referredBy || req.body.referralCode).trim().toUpperCase()})`,
          date: new Date()
        }] : []
      });
      await user.save();

      // If role is tutor, create an initial tutor profile
      if (user.role === 'tutor') {
        const Tutor = require('../schemas/tutorSchema');
        const tutor = new Tutor({
          userId: user._id,
          name: user.full_name,
          category: 'Academic',
          mode: 'Online',
          experience: 0,
          hourlyRate: 500,
          photo: user.avatar || "https://ui-avatars.com/api/?name=" + encodeURIComponent(user.full_name) + "&background=random",
          timezone: timezone || 'Asia/Kolkata',
          googleMeetLink: (() => {
            const rawMeet = (req.body.googleMeetLink || req.body.google_meet_link || '').trim();
            if (!rawMeet) return '';
            if (!/^https?:\/\//i.test(rawMeet)) {
              return `https://${rawMeet}`;
            }
            return rawMeet;
          })()
        });
        await tutor.save();

        // For new tutors, don't issue a token. They need approval.
        return res.status(201).json({
          message: 'Tutor account created successfully. Please wait for admin approval before logging in.',
          user: {
            id: user._id.toString(),
            email: user.email,
            full_name: user.full_name,
            role: user.role
          }
        });
      }
    }

    // Note: We now allow tutors to log in even if pending or rejected
    // so they can access their settings, see warnings, and correct/re-submit credentials!

    const token = jwt.sign({ userId: user._id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      token,
      user: {
        id: user._id.toString(),
        email: user.email,
        full_name: user.full_name,
        phone: user.phone,
        student_class: user.student_class,
        student_board: user.student_board,
        student_state: user.student_state,
        student_name: user.student_name,
        student_or_parent: user.student_or_parent,
        interested_subject: user.interested_subject,
        subject_interests: user.subject_interests || [],
        role: user.role,
        avatar: user.avatar,
        timezone: user.timezone,
        referralCode: user.referralCode,
        walletBalance: user.walletBalance || 0
      }
    });

  } catch (error) {
    console.error('Google Auth Error:', error);
    res.status(500).json({ message: 'Google authentication failed', error: error.message });
  }
});

router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;
  console.log(`[Forgot Password] Request received for: ${email}`);

  try {
    const user = await User.findOne({ email });
    if (!user) {
      console.warn(`[Forgot Password] User not found: ${email}`);
      return res.status(404).json({ message: 'User not found' });
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Set expiry to 15 mins from now
    user.resetOtp = otp;
    user.resetOtpExpiry = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();
    console.log(`[Forgot Password] OTP generated for: ${email}`);

    // Send email (strict in production, console fallback only in local/dev)
    const smtpConfig = {
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
      from: process.env.EMAIL_FROM
    };

    console.log(`[Forgot Password] SMTP Configuration (Production: ${isProduction}):`, JSON.stringify(smtpConfig, null, 2));

    console.log(`[Forgot Password] Attempting to send email to: ${email} using ${SMTP_HOST}`);
    try {
      await transporter.sendMail({
        from: DEFAULT_SENDER,
        to: email,
        subject: 'Password Reset OTP',
        text: `Your OTP for password reset is: ${otp}. It is valid for 15 minutes.`,
        html: `<p>Your OTP for password reset is: <b>${otp}</b>.</p><p>It is valid for 15 minutes.</p>`,
      });
      console.log(`[Forgot Password] OTP email sent successfully to: ${email}`);
    } catch (mailError) {
      console.error(`[Forgot Password] Nodemailer Error for ${email}:`, mailError);
        
        // In dev, we log the OTP to the console so testing can continue
        if (!isProduction) {
          console.log(`\n======================================================`);
          console.log(`[DEVELOPMENT FALLBACK] OTP FOR ${email}: ${otp}`);
          console.log(`======================================================\n`);
          
          return res.json({ 
            message: 'OTP generated (Email delivery failed, check server console)',
            devFallback: true 
          });
        }
        
        // In production, we must throw to notify the user of the failure
        throw mailError;
      }

    res.json({ message: 'OTP sent to email successfully' });
  } catch (error) {
    console.error(`[Forgot Password] Error for ${email}:`, error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/reset-password', async (req, res) => {
  const { email, otp, newPassword } = req.body;
  console.log(`[Reset Password] Request received for: ${email}`);

  try {
    const user = await User.findOne({ email });
    if (!user) {
      console.warn(`[Reset Password] User not found: ${email}`);
      return res.status(404).json({ message: 'User not found' });
    }

    // Verify OTP
    if (!user.resetOtp || user.resetOtp !== otp) {
      console.warn(`[Reset Password] Invalid OTP attempt for: ${email}`);
      return res.status(400).json({ message: 'Invalid OTP' });
    }

    if (user.resetOtpExpiry < new Date()) {
      console.warn(`[Reset Password] Expired OTP attempt for: ${email}`);
      return res.status(400).json({ message: 'OTP has expired' });
    }

    // Hash new password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    // Update user
    user.password = hashedPassword;
    user.resetOtp = undefined;
    user.resetOtpExpiry = undefined;
    await user.save();

    console.log(`[Reset Password] Password reset successfully for: ${email}`);
    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error(`[Reset Password] Error for ${email}:`, error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.put('/profile/:id', async (req, res) => {
  try {
    const { full_name, email, phone, timezone, student_class, studentClass, student_board, studentBoard, student_state, studentState, student_or_parent, studentOrParent, student_name, studentName, interested_subject, interestedSubject, subject, subject_interests, subjectInterests, heard_about_us, heardAboutUs, avatar, photo } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (full_name) user.full_name = full_name;
    if (email && email.trim() !== '' && email.trim().toLowerCase() !== (user.email || '').toLowerCase()) {
      const emailLower = email.trim().toLowerCase();
      const existing = await User.findOne({ email: emailLower, _id: { $ne: user._id } });
      if (existing) {
        return res.status(400).json({ message: 'Another user with this email address already exists' });
      }
      user.email = emailLower;
    }
    if (phone !== undefined && phone !== null && phone.toString().trim() !== '') {
      const phoneCheck = validateAndNormalizePhone(phone);
      if (!phoneCheck.valid) {
        return res.status(400).json({ message: phoneCheck.error || 'Please enter a valid mobile number.' });
      }
      user.phone = phoneCheck.normalized;
    } else if (phone !== undefined) {
      user.phone = phone;
    }
    if (timezone !== undefined) user.timezone = timezone;
    if (avatar !== undefined || photo !== undefined) user.avatar = avatar || photo;
    if (student_class !== undefined || studentClass !== undefined) {
      user.student_class = student_class || studentClass;
    }
    if (student_board !== undefined || studentBoard !== undefined) {
      user.student_board = student_board || studentBoard;
    }
    if (student_state !== undefined || studentState !== undefined) {
      user.student_state = student_state || studentState;
    }
    if (student_or_parent !== undefined || studentOrParent !== undefined) {
      user.student_or_parent = student_or_parent || studentOrParent;
    }
    if (student_name !== undefined || studentName !== undefined) {
      user.student_name = student_name || studentName;
    }
    if (heard_about_us !== undefined || heardAboutUs !== undefined) {
      user.heard_about_us = heard_about_us || heardAboutUs;
    }

    if (interested_subject !== undefined || interestedSubject !== undefined || subject !== undefined) {
      user.interested_subject = interested_subject || interestedSubject || subject;
    }

    if (subject_interests !== undefined || subjectInterests !== undefined) {
      const rawSub = subject_interests !== undefined ? subject_interests : subjectInterests;
      if (Array.isArray(rawSub)) {
        user.subject_interests = rawSub;
      } else if (typeof rawSub === 'string') {
        user.subject_interests = rawSub.split(',').map(s => s.trim()).filter(Boolean);
      }
    }

    await user.save();

    // Also update tutor profile if they are a tutor
    if (user.role === 'tutor') {
      const updateData = { name: full_name };
      if (timezone !== undefined) updateData.timezone = timezone;
      if (avatar !== undefined || photo !== undefined) updateData.photo = avatar || photo;
      await Tutor.findOneAndUpdate({ userId: user._id }, updateData);
    }

    res.json({ message: 'Profile updated successfully', user: { id: user._id.toString(), email: user.email, full_name: user.full_name, phone: user.phone, student_class: user.student_class, student_board: user.student_board, student_state: user.student_state, student_name: user.student_name, student_or_parent: user.student_or_parent, interested_subject: user.interested_subject, subject_interests: user.subject_interests || [], role: user.role, timezone: user.timezone } });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/contact', async (req, res) => {
  const { name, email, subject, message } = req.body;
  console.log(`[Contact Form] Submission received from ${name} (${email})`);

  if (!name || !email || !subject || !message) {
    return res.status(400).json({ message: 'All fields are required' });
  }

  try {
    const smtpConfigured = Boolean(
      process.env.SMTP_HOST &&
      process.env.SMTP_PORT &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
    );

    if (!smtpConfigured) {
      console.warn(`[Contact Form] SMTP is NOT fully configured. Logging to console.`);
      if (isProduction) {
        console.error(`[Contact Form] SMTP not configured in production. Failed to send message from ${email}`);
        return res.status(500).json({
          message: 'Email service is not configured on server. Please contact support.'
        });
      }

      console.log(`\n======================================================`);
      console.log(`[DEVELOPMENT] SUPPORT INQUIRY FOR support@cuvasol.com`);
      console.log(`From: ${name} (${email})`);
      console.log(`Subject: ${subject}`);
      console.log(`Message: ${message}`);
      console.log(`======================================================\n`);
    } else {
      console.log(`[Contact Form] Attempting to send contact form email to support@cuvasol.com`);
      await transporter.sendMail({
        from: DEFAULT_SENDER,
        to: 'support@cuvasol.com',
        replyTo: email,
        subject: `[Contact Form] ${subject}`,
        text: `New contact form submission:\n\nName: ${name}\nEmail: ${email}\nSubject: ${subject}\nMessage:\n${message}`,
        html: `<h3>New Support Inquiry</h3>
               <p><strong>Name:</strong> ${name}</p>
               <p><strong>Email:</strong> ${email}</p>
               <p><strong>Subject:</strong> ${subject}</p>
               <p><strong>Message:</strong></p>
               <p style="white-space: pre-wrap; background-color: #f3f4f6; padding: 15px; border-radius: 6px; border: 1px solid #e5e7eb;">${message}</p>`,
      });
      console.log(`[Contact Form] Email sent successfully to support@cuvasol.com`);
    }

    res.json({ success: true, message: 'Your message has been sent successfully!' });
  } catch (error) {
    console.error(`[Contact Form] Error processing submission:`, error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.get('/google-calendar/url', async (req, res) => {
  try {
    const { tutorId } = req.query;
    if (!tutorId) {
      return res.status(400).json({ message: 'tutorId query parameter is required' });
    }
    
    const { getOAuth2Client } = require('../utils/googleMeetService');
    const oauth2Client = getOAuth2Client();
    
    const scopes = [
      'https://www.googleapis.com/auth/calendar.events'
    ];
    
    const url = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: scopes,
      state: tutorId
    });
    
    res.json({ url });
  } catch (error) {
    console.error('[Google OAuth URL] Error generating url:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/google-calendar/save-tokens', async (req, res) => {
  try {
    const { code, tutorId } = req.body;
    if (!code || !tutorId) {
      return res.status(400).json({ message: 'code and tutorId are required' });
    }
    
    const tutor = await Tutor.findById(tutorId);
    if (!tutor) {
      return res.status(404).json({ message: 'Tutor not found' });
    }
    
    const { getOAuth2Client } = require('../utils/googleMeetService');
    const oauth2Client = getOAuth2Client();
    
    const { tokens } = await oauth2Client.getToken(code);
    
    tutor.googleTokens = {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token || (tutor.googleTokens && tutor.googleTokens.refreshToken),
      expiryDate: tokens.expiry_date
    };
    
    await tutor.save();
    res.json({ success: true, message: 'Google Calendar successfully connected!' });
  } catch (error) {
    console.error('[Google OAuth Save Tokens] Error:', error);
    res.status(500).json({ message: 'Failed to authenticate with Google', error: error.message });
  }
});

router.get('/google-calendar/status', async (req, res) => {
  try {
    const { tutorId } = req.query;
    if (!tutorId) {
      return res.status(400).json({ message: 'tutorId is required' });
    }
    const tutor = await Tutor.findById(tutorId);
    if (!tutor) {
      return res.status(404).json({ message: 'Tutor not found' });
    }
    const connected = !!(tutor.googleTokens && tutor.googleTokens.refreshToken);
    res.json({ connected });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/google-calendar/disconnect', async (req, res) => {
  try {
    const { tutorId } = req.body;
    if (!tutorId) {
      return res.status(400).json({ message: 'tutorId is required' });
    }
    const tutor = await Tutor.findById(tutorId);
    if (!tutor) {
      return res.status(404).json({ message: 'Tutor not found' });
    }
    tutor.googleTokens = undefined;
    await tutor.save();
    res.json({ success: true, message: 'Disconnected Google Calendar' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
