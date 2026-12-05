import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import PageLayout from "@/components/layout/PageLayout";
import { Eye, EyeOff, Check, ArrowLeft, ArrowRight, Gift, Sparkles, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { GoogleLogin } from "@react-oauth/google";

import { toast } from "@/components/ui/sonner";
import { useAuth } from "@/contexts/AuthContext";
import { detectUserTimeZone } from "@/utils/timezone";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import axios from "axios";
import API_URL from "@/config/api";
import { InternationalPhoneInput } from "@/components/ui/international-phone-input";
import { parsePhoneString, validatePhoneInput } from "@/constants/countryCodes";
import { STUDENT_BOARD_OPTIONS } from "@/constants/studentBoards";

const CLASS_OPTIONS = [
  "Class 1",
  "Class 2",
  "Class 3",
  "Class 4",
  "Class 5",
  "Class 6",
  "Class 7",
  "Class 8",
  "Class 9",
  "Class 10",
  "Class 11",
  "Class 12",
  "College / University",
  "Other"
];

const HEARD_ABOUT_US_OPTIONS = [
  "Google Search",
  "Social Media (Instagram, Facebook, LinkedIn)",
  "Friend / Family Referral",
  "Advertisement / Flyer",
  "School / College",
  "Other"
];

const capitalizeName = (str: string): string => {
  return str
    .split(' ')
    .map(word => word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : '')
    .join(' ');
};

const RegisterStudent = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { signUp, googleSignIn, user, role } = useAuth();

  const [referralCode, setReferralCode] = useState("");
  const [isReferralFromLink, setIsReferralFromLink] = useState(false);
  const [validatingRef, setValidatingRef] = useState(false);
  const [refStatus, setRefStatus] = useState<{
    valid: boolean | null;
    message?: string;
    referrerName?: string;
  }>({ valid: null });

  useEffect(() => {
    window.scrollTo(0, 0);
    const params = new URLSearchParams(location.search);
    const ref = params.get("ref");
    if (ref) {
      sessionStorage.setItem("student_referral_code", ref.toUpperCase());
      setReferralCode(ref.toUpperCase());
      setIsReferralFromLink(true);
    } else {
      const savedRef = sessionStorage.getItem("student_referral_code");
      if (savedRef) {
        setReferralCode(savedRef);
        setIsReferralFromLink(true);
      }
    }
  }, [location.search]);

  useEffect(() => {
    if (!referralCode || !referralCode.trim()) {
      setRefStatus({ valid: null });
      return;
    }

    const timer = setTimeout(async () => {
      setValidatingRef(true);
      try {
        const res = await axios.post(`${API_URL}/auth/validate-referral`, { referralCode: referralCode.trim() });
        if (res.data && res.data.valid) {
          setRefStatus({
            valid: true,
            message: res.data.message || "Valid referral code! ₹200 wallet credits will be added to your account.",
            referrerName: res.data.referrerName
          });
        } else {
          setRefStatus({ valid: false, message: "Invalid or unrecognized referral code." });
        }
      } catch (err: any) {
        setRefStatus({ valid: false, message: err.response?.data?.message || "Invalid referral code." });
      } finally {
        setValidatingRef(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [referralCode]);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [studentOrParent, setStudentOrParent] = useState("Student");
  const [studentName, setStudentName] = useState("");
  const [studentClass, setStudentClass] = useState("");
  const [customClass, setCustomClass] = useState("");
  const [studentBoard, setStudentBoard] = useState("");
  const [studentState, setStudentState] = useState("");
  const [studentOtherBoard, setStudentOtherBoard] = useState("");
  const [interestedSubject, setInterestedSubject] = useState("");
  const [heardAboutUs, setHeardAboutUs] = useState("");
  const [customHeardAboutUs, setCustomHeardAboutUs] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showFormMobile, setShowFormMobile] = useState(false);

  // OTP Verification States
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otp, setOtp] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);

  useEffect(() => {
    let timer: any;
    if (resendCountdown > 0) {
      timer = setTimeout(() => setResendCountdown(resendCountdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [resendCountdown]);

  const queryParams = new URLSearchParams(location.search);
  const redirectUrl = queryParams.get("redirect");

  useEffect(() => {
    if (user) {
      if (role === "student") {
        const pending = sessionStorage.getItem("pending_booking");
        if (pending) {
          try {
            const { tutorId } = JSON.parse(pending);
            if (tutorId) {
              navigate(`/tutors/${tutorId}`);
              return;
            }
          } catch (e) {
            console.error("Error parsing pending booking:", e);
          }
        }
        if (redirectUrl && !redirectUrl.includes("login")) {
          navigate(redirectUrl);
          return;
        }
        navigate("/dashboard/student");
      } else if (role === "tutor") {
        navigate("/dashboard/tutor");
      } else if (role === "admin") {
        navigate("/dashboard/admin");
      }
    }
  }, [user, role, navigate, redirectUrl]);

  const handleSendOtp = async () => {
    setSendingOtp(true);
    try {
      const response = await axios.post(`${API_URL}/auth/send-signup-otp`, { email });
      toast.success(response.data.message || "Verification OTP sent to your email.");
      setShowOtpModal(true);
      setResendCountdown(60);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to send verification OTP");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsedPhone = parsePhoneString(phone);
    const phoneCheck = validatePhoneInput(parsedPhone.dialCode, parsedPhone.nationalNumber);
    if (!phoneCheck.isValid) {
      toast.error(phoneCheck.error || "Please enter a valid mobile number.");
      return;
    }

    const finalClass = studentClass === "Other" ? customClass.trim() : studentClass;
    if (!finalClass) {
      toast.error("Please select or specify your class / grade.");
      return;
    }

    if (!studentBoard) {
      toast.error("Please select your school board.");
      return;
    }

    if (studentBoard === "State" && !studentState.trim()) {
      toast.error("Please enter your state.");
      return;
    }

    if (studentBoard === "Other" && !studentOtherBoard.trim()) {
      toast.error("Please specify your school board.");
      return;
    }

    if (!interestedSubject.trim()) {
      toast.error("Please enter the subject(s) you are interested in.");
      return;
    }

    const finalHeardAboutUs = heardAboutUs === "Other" ? customHeardAboutUs.trim() : heardAboutUs;
    if (!finalHeardAboutUs) {
      toast.error("Please specify where you heard about us.");
      return;
    }

    if (password !== confirmPassword) {
      toast.error("Password and confirm password must match.");
      return;
    }

    if (!agreeTerms) {
      toast.error("You must accept the Terms & Conditions to register.");
      return;
    }

    if (studentOrParent === "Parent" && !studentName.trim()) {
      toast.error("Please enter the student's full name.");
      return;
    }

    // Trigger OTP instead of direct sign up
    await handleSendOtp();
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp || otp.trim().length !== 6) {
      toast.error("Please enter a valid 6-digit OTP.");
      return;
    }

    setRegistering(true);
    const finalClass = studentClass === "Other" ? customClass.trim() : studentClass;
    const finalHeardAboutUs = heardAboutUs === "Other" ? customHeardAboutUs.trim() : heardAboutUs;
    const finalBoard = studentBoard === "Other" ? studentOtherBoard.trim() : studentBoard;

    const parsedPhone = parsePhoneString(phone);
    const phoneCheck = validatePhoneInput(parsedPhone.dialCode, parsedPhone.nationalNumber);
    const finalPhone = phoneCheck.fullPhone || phone;

    const { error } = await signUp(email, password, {
      full_name: name,
      phone: finalPhone,
      student_class: finalClass,
      student_board: finalBoard,
      student_state: studentBoard === "State" ? studentState.trim() : "",
      student_or_parent: studentOrParent,
      student_name: studentOrParent === "Parent" ? studentName.trim() : "",
      interested_subject: interestedSubject.trim(),
      heard_about_us: finalHeardAboutUs,
      role: "student",
      timezone: detectUserTimeZone(),
      referredBy: referralCode.trim(),
      otp: otp.trim()
    });

    if (error) {
      toast.error(error.message);
      setRegistering(false);
      return;
    }

    toast.success("Account created successfully!");
    setRegistering(false);
    const pending = sessionStorage.getItem("pending_booking");
    if (pending) {
      try {
        const { tutorId } = JSON.parse(pending);
        if (tutorId) {
          navigate(`/tutors/${tutorId}`);
          return;
        }
      } catch (e) {
        console.error("Error parsing pending booking:", e);
      }
    }
    navigate(redirectUrl && !redirectUrl.includes("login") ? redirectUrl : "/dashboard/student");
  };
  return (
    <PageLayout>
      <div className="w-full min-h-[calc(100vh-64px)] flex items-center justify-center p-0 sm:p-4 md:p-8 relative bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-[size:24px_24px] bg-background">

        {/* Centered card containing both value proposition and registration form */}
        <div className="w-full max-w-5xl bg-transparent sm:bg-card/95 backdrop-blur-none sm:backdrop-blur-sm rounded-none sm:rounded-2xl border-none sm:border border-border/60 shadow-none sm:shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch relative z-10 my-4">

          {/* Left Column: Dark Blue Value Proposition */}
          <div className={`relative bg-slate-950 text-white p-8 xl:p-12 flex-col overflow-hidden lg:flex lg:col-span-5 ${showFormMobile ? 'hidden' : 'flex min-h-[calc(100vh-120px)] sm:min-h-[600px] lg:min-h-0'
            }`}>
            {/* Grid overlay lines */}
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none animate-pulse duration-1000" />

            {/* Theme-colored gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-primary/30 via-primary/5 to-transparent pointer-events-none" />

            <div className="absolute top-0 right-0 w-[300px] h-[300px] bg-primary/20 rounded-full blur-[80px] pointer-events-none -mr-30 -mt-30" />
            <div className="absolute bottom-0 left-0 w-[200px] h-[200px] bg-primary/10 rounded-full blur-[60px] pointer-events-none -ml-15 -mb-15" />

            {/* Top Logo & Portal Info */}
            <div className="relative z-10 flex items-center gap-2.5 mb-6">
              <img src="/logo.png" alt="Logo" className="h-9 w-auto" />
              <div>
                <span className="font-bold text-base tracking-tight block leading-none text-white">Cuvasol</span>
                <span className="text-[10px] uppercase tracking-wider text-white/80 font-bold mt-1 block">Student Portal</span>
              </div>
            </div>

            {/* Middle Value Props */}
            <div className="relative z-10 max-w-sm flex-grow flex flex-col justify-start">
              <div className="mb-4">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-white/90 text-[10px] font-semibold uppercase tracking-wider border border-white/5">
                  <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                  Student Portal
                </span>
              </div>

              {/* Promotional Offer Card */}
              <div className="mb-4 p-5 rounded-xl bg-gradient-to-br from-primary/25 via-primary/10 to-transparent border border-primary/35 shadow-lg backdrop-blur-md relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/10 to-teal-500/10 opacity-50" />
                <span className="relative z-10 text-[9px] font-extrabold tracking-wider text-primary bg-white px-2 py-0.5 rounded uppercase inline-block mb-1.5">
                  Special Offer
                </span>
                <h3 className="relative z-10 text-base font-extrabold text-white leading-snug">
                  30% OFF on Monthly Tutor Plans
                </h3>
                <p className="relative z-10 text-[13px] text-white/90 mt-1 font-semibold">
                  Plans starting from ₹1,500/month
                </p>
              </div>

              {/* Referral Welcome Bonus Badge */}
              <div className="mb-6 p-4 rounded-xl bg-gradient-to-br from-amber-500/20 via-emerald-500/15 to-transparent border border-amber-500/30 shadow-md backdrop-blur-md relative overflow-hidden">
                <div className="flex items-center gap-2 mb-1.5">
                  <Gift className="h-4 w-4 text-amber-400" />
                  <span className="text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                    Referral Welcome Bonus
                  </span>
                </div>
                <h4 className="text-sm font-bold text-white">
                  Get ₹200 Instant Wallet Credits
                </h4>
                <p className="text-xs text-white/85 mt-1 leading-snug">
                  Sign up with any tutor or friend referral code to get ₹200 credited to your wallet to book classes!
                </p>
              </div>

              <h2 className="text-2xl font-bold tracking-tight text-white mb-8">
                Your Questions, Answered.
              </h2>

              <div className="space-y-[38px]">
                {[
                  {
                    q: "Why should I register?",
                    a: "Connect with 200+ hand-picked tutors specializing in your exact subjects."
                  },
                  {
                    q: "What benefits will I receive?",
                    a: "Access to a personal dashboard, direct chat with tutors, and easy progress tracking."
                  },
                  {
                    q: "Is it free?",
                    a: "Yes! Creating an account and booking your initial demo class is 100% free."
                  },
                  {
                    q: "What happens after I register?",
                    a: "Browse tutor profiles, request a demo slot, and start your first session."
                  },
                  {
                    q: "Can I try before subscribing?",
                    a: "Yes — book a FREE demo class"
                  }
                ].map((item, idx) => (
                  <div key={idx} className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300" style={{ animationDelay: `${idx * 50}ms` }}>
                    <div className="flex items-start gap-2.5">
                      <div className="flex-shrink-0 h-5 w-5 rounded-full bg-white/10 border border-white/20 flex items-center justify-center mt-0.5">
                        <Check className="h-3 w-3 text-white" />
                      </div>
                      <h3 className="text-base font-bold text-white tracking-wide leading-snug font-sans antialiased">
                        {item.q}
                      </h3>
                    </div>
                    <p className="text-sm text-white/85 pl-7 leading-relaxed font-normal antialiased">
                      {item.a}
                    </p>
                  </div>
                ))}
              </div>

              {/* Mobile-only Continue Button */}
              <div className="lg:hidden mt-8 pt-2">
                <Button
                  onClick={() => setShowFormMobile(true)}
                  className="w-full bg-primary hover:bg-primary/90 text-white font-semibold py-6 rounded-xl text-sm shadow-lg flex items-center justify-center gap-2 group transition-all duration-200"
                >
                  Continue to Sign Up
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Button>

                <div className="mt-4 text-center text-xs text-white/60">
                  Already have an account?{" "}
                  <Link
                    to={redirectUrl ? `/login?redirect=${encodeURIComponent(redirectUrl)}` : "/login"}
                    className="text-primary hover:underline font-bold"
                  >
                    Log in
                  </Link>
                </div>
              </div>
            </div>

            {/* Bottom Footer */}
            <div className="relative z-10 text-[11px] text-white/60 font-medium pt-4 mt-8 border-t border-white/5">
              © 2026 Cuvasol - Live classes powered by Cuvasol Live
            </div>
          </div>

          {/* Right Column: Registration Form */}
          <div className={`col-span-1 lg:col-span-7 flex-col justify-center px-4 py-6 sm:p-8 lg:p-10 bg-transparent ${showFormMobile ? 'flex' : 'hidden lg:flex'
            }`}>
            <div className="mx-auto w-full max-w-md animate-in fade-in duration-350">
              <div className="text-center pb-4">
                <div className="mx-auto mb-2 flex h-12 w-auto items-center justify-center">
                  <img src="/logo.png" alt="Logo" className="h-12 w-auto" />
                </div>
                <h2 className="text-xl font-bold">Student Registration</h2>
                <p className="text-xs text-muted-foreground mt-1">Create your free student account and start learning</p>

                {/* Mobile-only Back to Benefits Button */}
                <button
                  type="button"
                  onClick={() => setShowFormMobile(false)}
                  className="lg:hidden mt-3 inline-flex items-center gap-1.5 text-xs text-primary font-bold hover:underline"
                >
                  <ArrowLeft className="h-3 w-3" />
                  View Benefits & Questions
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name</Label>
                  <Input id="name" required maxLength={100} value={name} onChange={(e) => setName(capitalizeName(e.target.value.replace(/[^a-zA-Z\s'-]/g, '')))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" required maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <InternationalPhoneInput
                  id="phone"
                  label="Mobile Number"
                  required
                  value={phone}
                  onChange={(fullPhone) => setPhone(fullPhone)}
                />
                <div className="space-y-2">
                  <Label htmlFor="studentOrParent">Are you a Student or Parent?</Label>
                  <Select
                    value={studentOrParent}
                    onValueChange={(val) => {
                      setStudentOrParent(val);
                      if (val === "Student") {
                        setStudentName("");
                      }
                    }}
                    required
                  >
                    <SelectTrigger id="studentOrParent">
                      <SelectValue placeholder="Select Option" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Student">Student</SelectItem>
                      <SelectItem value="Parent">Parent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {studentOrParent === "Parent" && (
                  <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                    <Label htmlFor="studentName">Student's Full Name</Label>
                    <Input
                      id="studentName"
                      required
                      maxLength={100}
                      value={studentName}
                      onChange={(e) => setStudentName(capitalizeName(e.target.value.replace(/[^a-zA-Z\s'-]/g, '')))}
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="studentClass">Class / Grade</Label>
                  <Select value={studentClass} onValueChange={setStudentClass} required>
                    <SelectTrigger id="studentClass">
                      <SelectValue placeholder="Select Class / Grade" />
                    </SelectTrigger>
                    <SelectContent className="max-h-[260px]">
                      {CLASS_OPTIONS.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {studentClass === "Other" && (
                  <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                    <Label htmlFor="customClass">Specify Class / Grade</Label>
                    <Input
                      id="customClass"
                      required
                      placeholder="e.g. Masters, Diploma, Grade 5"
                      value={customClass}
                      onChange={(e) => setCustomClass(e.target.value)}
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="studentBoard">Board</Label>
                  <Select
                    value={studentBoard}
                    onValueChange={(value) => {
                      setStudentBoard(value);
                      if (value !== "State") setStudentState("");
                      if (value !== "Other") setStudentOtherBoard("");
                    }}
                    required
                  >
                    <SelectTrigger id="studentBoard">
                      <SelectValue placeholder="Select Board" />
                    </SelectTrigger>
                    <SelectContent>
                      {STUDENT_BOARD_OPTIONS.map((board) => (
                        <SelectItem key={board} value={board}>{board}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {studentBoard === "Other" && (
                  <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                    <Label htmlFor="studentOtherBoard">Specify your board</Label>
                    <Input
                      id="studentOtherBoard"
                      required
                      maxLength={100}
                      placeholder="Enter your school board"
                      value={studentOtherBoard}
                      onChange={(e) => setStudentOtherBoard(e.target.value)}
                    />
                  </div>
                )}
                {studentBoard === "State" && (
                  <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                    <Label htmlFor="studentState">Which State?</Label>
                    <Input
                      id="studentState"
                      required
                      maxLength={100}
                      placeholder="Enter your state"
                      value={studentState}
                      onChange={(e) => setStudentState(e.target.value)}
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="interestedSubject">Interested Subject(s)</Label>
                  <Input
                    id="interestedSubject"
                    required
                    maxLength={120}
                    placeholder="e.g. Mathematics, Physics, English, Coding"
                    value={interestedSubject}
                    onChange={(e) => setInterestedSubject(e.target.value)}
                  />
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] text-muted-foreground mr-0.5">Quick select:</span>
                    {["Mathematics", "Physics", "Chemistry", "English", "Coding", "Biology"].map((sub) => (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => {
                          if (!interestedSubject.trim()) {
                            setInterestedSubject(sub);
                          } else {
                            const current = interestedSubject.split(',').map(s => s.trim().toLowerCase());
                            if (!current.includes(sub.toLowerCase())) {
                              setInterestedSubject(`${interestedSubject}, ${sub}`);
                            }
                          }
                        }}
                        className="text-[11px] px-2 py-0.5 rounded-md bg-secondary/80 hover:bg-primary/10 hover:text-primary transition-colors border border-border/50 text-muted-foreground hover:border-primary/30 cursor-pointer"
                      >
                        + {sub}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="heardAboutUs">Where did you hear about us?</Label>
                  <Select value={heardAboutUs} onValueChange={setHeardAboutUs} required>
                    <SelectTrigger id="heardAboutUs">
                      <SelectValue placeholder="Select Option" />
                    </SelectTrigger>
                    <SelectContent className="max-h-[260px]">
                      {HEARD_ABOUT_US_OPTIONS.map((opt) => (
                        <SelectItem key={opt} value={opt}>
                          {opt}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {heardAboutUs === "Other" && (
                  <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                    <Label htmlFor="customHeardAboutUs">Specify Where You Heard About Us</Label>
                    <Input
                      id="customHeardAboutUs"
                      required
                      placeholder="e.g. Local Event, Online Forum, Blog Post"
                      value={customHeardAboutUs}
                      onChange={(e) => setCustomHeardAboutUs(e.target.value)}
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="referralCode" className="flex items-center gap-1.5 font-semibold">
                      <Gift className="h-3.5 w-3.5 text-amber-500" />
                      Referral Code <span className="text-xs font-normal text-muted-foreground">(Optional)</span>
                    </Label>
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                      🎁 Get ₹200 Wallet Credit
                    </span>
                  </div>
                  <div className="relative">
                    <Input 
                      id="referralCode" 
                      placeholder="e.g. TUTOR1234 or FRIEND5678" 
                      value={referralCode} 
                      onChange={(e) => setReferralCode(e.target.value.toUpperCase())} 
                      readOnly={isReferralFromLink}
                      className={`font-semibold tracking-wider pr-9 ${
                        isReferralFromLink 
                          ? "bg-muted text-muted-foreground select-none cursor-not-allowed" 
                          : refStatus.valid === true 
                            ? "border-emerald-500 focus-visible:ring-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20" 
                            : refStatus.valid === false 
                              ? "border-amber-500 focus-visible:ring-amber-500" 
                              : ""
                      }`}
                    />
                    <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                      {validatingRef && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                      {!validatingRef && refStatus.valid === true && <CheckCircle className="h-4 w-4 text-emerald-600" />}
                      {!validatingRef && refStatus.valid === false && <AlertCircle className="h-4 w-4 text-amber-500" />}
                    </div>
                  </div>

                  {refStatus.valid === true && (
                    <div className="flex items-start gap-1.5 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-300 text-xs animate-in fade-in duration-200">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-600 animate-pulse" />
                      <div>
                        <p className="font-bold">₹200 Welcome Wallet Credit Applied!</p>
                        <p className="text-[11px] text-emerald-600/90 dark:text-emerald-400 mt-0.5">
                          {refStatus.referrerName ? `Referred by ${refStatus.referrerName}. ` : ""}
                          ₹200 will be added directly to your student wallet to use for booking classes.
                        </p>
                      </div>
                    </div>
                  )}

                  {refStatus.valid === false && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-1">
                      ⚠️ {refStatus.message || "Referral code not recognized. You can still register without one."}
                    </p>
                  )}

                  {isReferralFromLink && refStatus.valid !== true && (
                    <p className="text-[10px] text-emerald-600 font-semibold mt-1">
                      ✓ Referral code applied automatically from link.
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirm Password</Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                      aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 pt-2 pb-1">
                  <Checkbox
                    id="agreeTerms"
                    checked={agreeTerms}
                    onCheckedChange={(checked) => setAgreeTerms(checked === true)}
                  />
                  <Label htmlFor="agreeTerms" className="text-xs text-muted-foreground leading-snug cursor-pointer">
                    I have read and agree to the{" "}
                    <Link to="/terms" target="_blank" className="text-primary font-semibold underline hover:text-primary/80">
                      Terms & Conditions
                    </Link>{" "}
                    and Privacy Policy. <span className="text-destructive">*</span>
                  </Label>
                </div>
                <Button type="submit" className="w-full" disabled={sendingOtp}>
                  {sendingOtp ? "Sending OTP..." : "Sign Up"}
                </Button>
              </form>

              <div className="mt-6 text-center text-sm text-muted-foreground">
                Already have an account? <Link to={redirectUrl ? `/login?redirect=${encodeURIComponent(redirectUrl)}` : "/login"} className="text-primary hover:underline font-semibold">Log in</Link>
                <br />
                <span className="inline-block mt-2">
                  Want to teach? <Link to="/register/tutor" className="text-primary hover:underline font-semibold">Register as Tutor</Link>
                </span>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* OTP Verification Modal */}
      <Dialog open={showOtpModal} onOpenChange={setShowOtpModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-foreground">
              Confirm Email Address
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground mt-2">
              We've sent a 6-digit verification code to <span className="font-semibold text-foreground">{email}</span>. Please enter it below to complete your registration.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleOtpSubmit} className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="signup-otp" className="text-sm font-semibold">
                Verification OTP Code
              </Label>
              <Input
                id="signup-otp"
                type="text"
                maxLength={6}
                placeholder="123456"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                className="text-center font-bold tracking-widest text-lg h-11"
                required
              />
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground mt-1">
              <span>OTP is valid for 15 minutes.</span>
              {resendCountdown > 0 ? (
                <span>Resend in {resendCountdown}s</span>
              ) : (
                <button
                  type="button"
                  onClick={handleSendOtp}
                  className="text-primary font-semibold hover:underline bg-transparent border-none cursor-pointer"
                >
                  Resend OTP
                </button>
              )}
            </div>

            <DialogFooter className="mt-4 pt-2 gap-2 sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setShowOtpModal(false)} disabled={registering}>
                Cancel
              </Button>
              <Button type="submit" disabled={registering} className="font-semibold bg-primary text-primary-foreground">
                {registering ? "Verifying..." : "Confirm & Register"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageLayout>
  );
};

export default RegisterStudent;
