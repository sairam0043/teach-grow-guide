import { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { Calendar, BookOpen, CreditCard, User, Search, Clock, Save, History, PlayCircle, Star, Video, MapPin, Settings, Wallet, Gift, Sparkles, Copy, ArrowUpRight, ArrowDownLeft, Check, Share2, CheckCircle2, Plus, X, GraduationCap, Award, ShieldCheck, ArrowRight, BadgeCheck, MessageSquare, ArrowUpDown, UserCheck, Users } from "lucide-react";
import StudentBatchDashboard from "@/components/batches/StudentBatchDashboard";
import WhatsAppConsultationButton from "@/components/consultation/WhatsAppConsultationButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InternationalPhoneInput } from "@/components/ui/international-phone-input";
import { parsePhoneString, validatePhoneInput } from "@/constants/countryCodes";

const POPULAR_SUBJECTS = [
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "Computer Science",
  "Coding & AI",
  "English",
  "Economics",
  "Social Studies",
  "Accountancy",
  "Business Studies",
  "Malayalam",
  "Hindi",
  "French",
  "Fine Arts",
  "Music",
  "Chess"
];

const STANDARD_CLASSES = [
  "Class 1", "Class 2", "Class 3", "Class 4", "Class 5",
  "Class 6", "Class 7", "Class 8", "Class 9", "Class 10",
  "Class 11", "Class 12", "College / University"
];

const STUDENT_BOARD_OPTIONS = ["IB", "ISC", "ICSE", "CBSE", "IGCSE", "State", "Not Applicable"];
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PageLayout from "@/components/layout/PageLayout";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrency } from "@/contexts/CurrencyContext";
import { useSelector, useDispatch } from "react-redux";
import { fetchStudentStats } from "@/redux/slices/dashboardSlice";
import { updateUser } from "@/redux/slices/authSlice";
import { RootState, AppDispatch } from "@/redux/store";
import API_URL from "@/config/api";
import { Badge } from "@/components/ui/badge";
import StudentAttendanceViewer from "@/components/student/StudentAttendanceViewer";
import ChatPanel from "@/components/chat/ChatPanel";
import { toast } from "@/components/ui/sonner";
import { detectUserTimeZone, COMMON_TIMEZONES, formatBookingTime, formatSessionDateTime } from "@/utils/timezone";
import { getMeetingHref } from "@/utils/meeting";
import { formatExperience } from "@/lib/utils";
import { RescheduleDialog, DeclineRescheduleDialog } from "@/components/booking/RescheduleDialog";

const parseTimingStringToDate = (timingStr: string): Date | null => {
  try {
    const parts = timingStr.split(' at ');
    if (parts.length === 2) {
      const datePartCleaned = parts[0].replace(/(\d+)(st|nd|rd|th)/, '$1');
      const timePart = parts[1];
      const combined = `${datePartCleaned} ${timePart}`;
      const parsed = new Date(combined);
      if (!isNaN(parsed.getTime())) {
        return parsed;
      }
    }
  } catch (e) {
    console.error("Error parsing timing string:", e);
  }
  return null;
};

const isBookingPast = (timingStr: string): boolean => {
  const parsed = parseTimingStringToDate(timingStr);
  if (parsed) {
    const bufferMs = 2 * 60 * 60 * 1000; // 2 hours buffer
    return (parsed.getTime() + bufferMs) < Date.now();
  }
  return false;
};

const parseSessionStringToDate = (dateStr: string, timeStr: string): Date | null => {
  try {
    const datePartCleaned = dateStr.replace(/(\d+)(st|nd|rd|th)/, '$1');
    const combined = `${datePartCleaned} ${timeStr}`;
    const parsed = new Date(combined);
    if (!isNaN(parsed.getTime())) {
      return parsed;
    }
  } catch (e) {
    console.error("Error parsing session date/time:", e);
  }
  return null;
};

const isSessionPast = (dateStr: string, timeStr: string): boolean => {
  const parsed = parseSessionStringToDate(dateStr, timeStr);
  if (parsed) {
    const bufferMs = 2 * 60 * 60 * 1000; // 2 hours buffer
    return (parsed.getTime() + bufferMs) < Date.now();
  }
  return false;
};

const capitalizeName = (str: string): string => {
  return str
    .split(' ')
    .map(word => word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : '')
    .join(' ');
};

const StudentDashboard = () => {
  const { user } = useAuth();
  const initialName = String(user?.user_metadata?.full_name || user?.full_name || "Student");

  const dispatch = useDispatch<AppDispatch>();
  const { studentStats, loading: statsLoading } = useSelector((state: RootState) => state.dashboard);

  const [bookings, setBookings] = useState<any[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);

  // Tab & Chat State redirects
  const [activeTab, setActiveTab] = useState(() => {
    const saved = sessionStorage.getItem("student_dashboard_tab");
    if (saved) {
      sessionStorage.removeItem("student_dashboard_tab");
      return saved;
    }
    return "upcoming";
  });

  const navigateToTab = (tab: string) => {
    setActiveTab(tab);
    setTimeout(() => {
      const trigger = document.querySelector(`[data-tab="${tab}"]`) as HTMLElement;
      if (trigger) {
        const tabsList = trigger.closest('[role="tablist"]') as HTMLElement;
        if (tabsList) {
          const listRect = tabsList.getBoundingClientRect();
          const trigRect = trigger.getBoundingClientRect();
          const targetLeft = Math.max(
            0,
            tabsList.scrollLeft + (trigRect.left - listRect.left) - (listRect.width / 2) + (trigRect.width / 2)
          );
          tabsList.scrollTo({ left: targetLeft, behavior: "smooth" });
        }
      }
      const tabsElement = document.getElementById("student-tabs-container");
      if (tabsElement) {
        tabsElement.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 60);
  };

  const [activeChatUserId, setActiveChatUserId] = useState<string | undefined>(() => {
    const saved = sessionStorage.getItem("active_chat_user_id");
    if (saved) {
      sessionStorage.removeItem("active_chat_user_id");
      return saved;
    }
    return undefined;
  });

  // Profile Form States
  const [profileName, setProfileName] = useState(initialName);
  const [profilePhone, setProfilePhone] = useState(user?.phone || "");
  const [profileStudentClass, setProfileStudentClass] = useState(
    user?.student_class || user?.user_metadata?.student_class || ""
  );
  const [profileStudentBoard, setProfileStudentBoard] = useState(
    user?.student_board || user?.user_metadata?.student_board || ""
  );
  const [profileStudentState, setProfileStudentState] = useState(
    user?.student_state || user?.user_metadata?.student_state || ""
  );
  const [profileInterestedSubject, setProfileInterestedSubject] = useState(
    user?.interested_subject || user?.user_metadata?.interested_subject || ""
  );
  const [profileSubjectInterests, setProfileSubjectInterests] = useState<string[]>(() => {
    const metaInt = user?.subject_interests || user?.user_metadata?.subject_interests;
    if (Array.isArray(metaInt)) return metaInt;
    if (typeof metaInt === 'string') return metaInt.split(',').map((s: string) => s.trim()).filter(Boolean);
    return [];
  });
  const [customSubjectInput, setCustomSubjectInput] = useState("");
  const [profileStudentName, setProfileStudentName] = useState(
    user?.student_name || user?.user_metadata?.student_name || ""
  );
  const [studentTimezone, setStudentTimezone] = useState(
    user?.user_metadata?.timezone || user?.timezone || detectUserTimeZone()
  );
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  // Recommended Tutors States
  const [allTutors, setAllTutors] = useState<any[]>([]);
  const [loadingTutors, setLoadingTutors] = useState<boolean>(true);
  const [recommendationSortBy, setRecommendationSortBy] = useState<"match" | "price-asc" | "price-desc">("match");

  useEffect(() => {
    if (user) {
      setProfileName(String(user.user_metadata?.full_name || user.full_name || "Student"));
      setProfilePhone(user.phone || "");
      setProfileStudentClass(user.student_class || user.user_metadata?.student_class || "");
      setProfileStudentBoard(user.student_board || user.user_metadata?.student_board || "");
      setProfileStudentState(user.student_state || user.user_metadata?.student_state || "");
      setProfileInterestedSubject(user.interested_subject || user.user_metadata?.interested_subject || "");
      const metaInt = user.subject_interests || user.user_metadata?.subject_interests;
      if (Array.isArray(metaInt)) {
        setProfileSubjectInterests(metaInt);
      } else if (typeof metaInt === 'string') {
        setProfileSubjectInterests(metaInt.split(',').map((s: string) => s.trim()).filter(Boolean));
      }
      setProfileStudentName(user.student_name || user.user_metadata?.student_name || "");
      if (user.timezone) {
        setStudentTimezone(user.timezone);
      } else if (user.user_metadata?.timezone) {
        setStudentTimezone(user.user_metadata.timezone);
      }
    }
  }, [user]);

  useEffect(() => {
    axios.get(`${API_URL}/tutors?status=approved`)
      .then(res => setAllTutors(res.data || []))
      .catch(err => console.error("Error fetching tutors for recommendations:", err))
      .finally(() => setLoadingTutors(false));
  }, []);

  // MANDATORY REQUIREMENT: ONLY VERIFIED TUTORS (isVerified === true)
  const verifiedTutors = (Array.isArray(allTutors) ? allTutors : []).filter(t => t && t.isVerified === true);

  // Helper to determine tutor effective hourly price for sorting & display
  const getTutorPrice = (tutor: any): number => {
    const rates = (Array.isArray(tutor?.subjectRates) ? tutor.subjectRates : [])
      .map((sr: any) => Number(sr?.rate))
      .filter((r: number) => !isNaN(r) && r > 0);
    if (rates.length > 0) {
      return Math.min(...rates);
    }
    const hr = Number(tutor?.hourlyRate);
    if (!isNaN(hr) && hr > 0) {
      return hr;
    }
    return 300;
  };

  const getTutorPriceDisplay = (tutor: any) => {
    const rates = (Array.isArray(tutor?.subjectRates) ? tutor.subjectRates : [])
      .map((sr: any) => Number(sr?.rate))
      .filter((r: number) => !isNaN(r) && r > 0);
    if (rates.length > 1) {
      const min = Math.min(...rates);
      const max = Math.max(...rates);
      if (min !== max) {
        return `₹${min} - ₹${max}`;
      }
      return `₹${min}`;
    }
    return `₹${getTutorPrice(tutor)}`;
  };

  // Distinct recommended subjects for the student
  const studentRecommendedSubjects = Array.from(new Set([
    ...(Array.isArray(profileSubjectInterests) ? profileSubjectInterests : []),
    profileInterestedSubject
  ].filter(Boolean).map(s => String(s || '').trim())));

  const stdSubjects = studentRecommendedSubjects.map(s => s.toLowerCase());

  // Recommendation Scoring Logic: ONLY display VERIFIED tutors teaching the RECOMMENDED subjects
  const recommendedTutors = verifiedTutors
    .filter(tutor => {
      // If student has recommended subjects specified, strictly filter to verified tutors who teach them
      if (stdSubjects.length === 0) return true;

      const tutorSubjects = (Array.isArray(tutor?.subjects) ? tutor.subjects : [])
        .map((s: any) => String(s || '').toLowerCase().trim())
        .filter(Boolean);
      const tutorRates = (Array.isArray(tutor?.subjectRates) ? tutor.subjectRates : [])
        .map((sr: any) => String(sr?.subject || '').toLowerCase().trim())
        .filter(Boolean);
      const allTutorSubjects = Array.from(new Set([...tutorSubjects, ...tutorRates]));

      return stdSubjects.some(stSub =>
        allTutorSubjects.some(tSub => tSub.includes(stSub) || stSub.includes(tSub))
      );
    })
    .map(tutor => {
      try {
        let score = 0;
        const matchReasons: string[] = [];

        const stdClass = String(profileStudentClass || "").toLowerCase().trim();

        // 1. Match Subject Interests
        const tutorSubjects = (Array.isArray(tutor?.subjects) ? tutor.subjects : [])
          .map((s: any) => String(s || '').toLowerCase().trim())
          .filter(Boolean);
        const tutorRates = (Array.isArray(tutor?.subjectRates) ? tutor.subjectRates : [])
          .map((sr: any) => String(sr?.subject || '').toLowerCase().trim())
          .filter(Boolean);
        const allTutorSubjects = Array.from(new Set([...tutorSubjects, ...tutorRates]));

        stdSubjects.forEach(stSub => {
          const isMatch = allTutorSubjects.some(tSub => tSub.includes(stSub) || stSub.includes(tSub));
          if (isMatch) {
            score += 4;
            const formattedSubject = stSub.charAt(0).toUpperCase() + stSub.slice(1);
            if (!matchReasons.includes(`Subject: ${formattedSubject}`)) {
              matchReasons.push(`Subject: ${formattedSubject}`);
            }
          }
        });

        // 2. Match Class / Grade
        const tutorClasses = (Array.isArray(tutor?.classesTaught) ? tutor.classesTaught : [])
          .map((c: any) => String(c || '').toLowerCase().trim())
          .filter(Boolean);
        if (stdClass) {
          const classNumMatch = stdClass.match(/\d+/)?.[0];
          const isClassMatch = tutorClasses.some((tc: string) => {
            if (tc === stdClass) return true;
            if (classNumMatch && (tc.includes(`class ${classNumMatch}`) || tc.includes(`grade ${classNumMatch}`) || tc === classNumMatch)) return true;
            return false;
          });

          if (isClassMatch) {
            score += 4;
            matchReasons.push(`Class: ${profileStudentClass}`);
          }
        }

        if (tutor?.featured) score += 1;
        if (typeof tutor?.rating === 'number' && tutor.rating >= 4.5) score += 1;

        return {
          tutor,
          score,
          matchReasons
        };
      } catch (e) {
        console.error("Error scoring recommended tutor:", e);
        return {
          tutor,
          score: 0,
          matchReasons: []
        };
      }
    }).sort((a, b) => {
      if (recommendationSortBy === "price-asc") {
        const diff = getTutorPrice(a.tutor) - getTutorPrice(b.tutor);
        if (diff !== 0) return diff;
        return b.score - a.score;
      }
      if (recommendationSortBy === "price-desc") {
        const diff = getTutorPrice(b.tutor) - getTutorPrice(a.tutor);
        if (diff !== 0) return diff;
        return b.score - a.score;
      }
      // Default: Sort by recommendation match score (highest score first)
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      // Secondary tie-breaker: Lowest price first
      return getTutorPrice(a.tutor) - getTutorPrice(b.tutor);
    });

  const timezonesList = studentTimezone && !COMMON_TIMEZONES.includes(studentTimezone)
    ? [studentTimezone, ...COMMON_TIMEZONES]
    : COMMON_TIMEZONES;

  // Rating States
  const [ratingBookingId, setRatingBookingId] = useState<string | null>(null);
  const [ratingTutorId, setRatingTutorId] = useState<string | null>(null);
  const [ratingValue, setRatingValue] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [isSubmittingRating, setIsSubmittingRating] = useState(false);
  const [isRatingDialogOpen, setIsRatingDialogOpen] = useState(false);
  const [expandedBookingId, setExpandedBookingId] = useState<string | null>(null);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);

  // Cancellation Reason states
  const [cancellingBookingId, setCancellingBookingId] = useState<string | null>(null);
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [cancelReasonType, setCancelReasonType] = useState<string>("");
  const [customCancelReason, setCustomCancelReason] = useState<string>("");
  const [isSubmittingCancellation, setIsSubmittingCancellation] = useState(false);

  // Reschedule states
  const [reschedulingBooking, setReschedulingBooking] = useState<any | null>(null);
  const [isRescheduleDialogOpen, setIsRescheduleDialogOpen] = useState(false);
  const [decliningBooking, setDecliningBooking] = useState<any | null>(null);
  const [isDeclineDialogOpen, setIsDeclineDialogOpen] = useState(false);

  const CANCELLATION_REASONS = [
    "Schedule Conflict / Time clash",
    "Found another tutor",
    "Personal emergency / Health reasons",
    "No longer need tutoring for this subject",
    "Other"
  ];

  const handleCancelSubmit = async () => {
    if (!cancellingBookingId) return;
    if (!cancelReasonType) {
      toast.error("Please select a reason for cancellation");
      return;
    }
    const finalReason = cancelReasonType === "Other" ? customCancelReason : cancelReasonType;
    if (cancelReasonType === "Other" && !customCancelReason.trim()) {
      toast.error("Please specify your reason");
      return;
    }

    setIsSubmittingCancellation(true);
    try {
      await axios.put(`${API_URL}/tutors/booking/${cancellingBookingId}/status`, {
        status: 'cancelled',
        cancellationReason: finalReason,
        cancelledBy: 'Student'
      });
      toast.success("Booking cancelled successfully.");
      setBookings(prev => prev.map(b => b._id === cancellingBookingId ? { ...b, status: 'cancelled', cancellationReason: finalReason, cancelledBy: 'Student' } : b));
      setIsCancelDialogOpen(false);
      setCancellingBookingId(null);
      setCancelReasonType("");
      setCustomCancelReason("");
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to cancel booking");
    } finally {
      setIsSubmittingCancellation(false);
    }
  };

  const handleApproveReschedule = async (bookingId: string) => {
    try {
      const res = await axios.post(`${API_URL}/tutors/booking/${bookingId}/reschedule-confirm`, {
        action: 'approve',
        confirmedBy: 'Student'
      });
      toast.success("Date and time confirmed! Booking details saved successfully.");
      setBookings(prev => prev.map(b => b._id === bookingId ? res.data.booking : b));
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to accept reschedule request");
    }
  };

  useEffect(() => {
    if (!user?.id) return;

    const fetchUnreadCount = async () => {
      if (document.hidden) return; // skip polling when browser tab is inactive/backgrounded
      try {
        const res = await axios.get(`${API_URL}/messages/inbox/${user.id}`, {
          headers: { 'x-skip-network-alert': 'true' }
        });
        const total = res.data.reduce((acc: number, c: any) => acc + (c.unreadCount || 0), 0);
        setUnreadMessagesCount(total);
      } catch (err) {
        console.error("Error fetching unread count", err);
      }
    };

    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 25000); // Check every 25 seconds
    return () => clearInterval(interval);
  }, [user?.id]);

  useEffect(() => {
    if (activeTab === "messages") {
      setUnreadMessagesCount(0);
    }
  }, [activeTab]);

  useEffect(() => {
    if (user?.id) {
      dispatch(fetchStudentStats(user.id));
      axios.get(`${API_URL}/dashboard/student/${user.id}/bookings`)
        .then(res => setBookings(Array.isArray(res.data) ? res.data : []))
        .catch(err => {
          console.error(err);
          setBookings([]);
        })
        .finally(() => setLoadingBookings(false));
    }
  }, [dispatch, user?.id]);

  const handleBookingAction = async (bookingId: string, status: string) => {
    try {
      await axios.put(`${API_URL}/tutors/booking/${bookingId}/status`, { status });
      toast.success(`Booking ${status} successfully.`);
      setBookings(prev => prev.map(b => b._id === bookingId ? { ...b, status } : b));
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to update booking");
    }
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    let cleanPhone = profilePhone.trim();
    if (cleanPhone) {
      const parsed = parsePhoneString(cleanPhone);
      const phoneCheck = validatePhoneInput(parsed.dialCode, parsed.nationalNumber);
      if (!phoneCheck.isValid) {
        toast.error(phoneCheck.error || "Please enter a valid mobile number.");
        return;
      }
      cleanPhone = phoneCheck.fullPhone;
    }

    if (profileStudentBoard === "State" && !profileStudentState.trim()) {
      toast.error("Please enter your state.");
      return;
    }

    setIsUpdatingProfile(true);
    try {
      const response = await axios.put(`${API_URL}/auth/profile/${user.id}`, {
        full_name: profileName,
        phone: cleanPhone,
        student_class: profileStudentClass,
        student_board: profileStudentBoard,
        student_state: profileStudentBoard === "State" ? profileStudentState.trim() : "",
        student_name: user?.student_or_parent === "Parent" ? profileStudentName : undefined,
        interested_subject: profileInterestedSubject,
        subject_interests: profileSubjectInterests,
        timezone: studentTimezone
      });
      if (response.data && response.data.user) {
        dispatch(updateUser({
          full_name: response.data.user.full_name,
          phone: response.data.user.phone,
          student_class: response.data.user.student_class,
          student_board: response.data.user.student_board,
          student_state: response.data.user.student_state,
          student_name: response.data.user.student_name,
          interested_subject: response.data.user.interested_subject,
          subject_interests: response.data.user.subject_interests,
          timezone: response.data.user.timezone
        }));
      }
      toast.success("Profile updated successfully!");
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to update profile");
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const submitRating = async () => {
    if (!ratingBookingId || !ratingTutorId || ratingValue === 0) {
      toast.error("Please select a star rating");
      return;
    }
    setIsSubmittingRating(true);
    try {
      await axios.post(`${API_URL}/tutors/${ratingTutorId}/rate`, {
        bookingId: ratingBookingId,
        rating: ratingValue,
        reviewText,
        studentName: profileName
      });
      toast.success("Rating submitted successfully!");
      setBookings(prev => prev.map(b => b._id === ratingBookingId ? { ...b, isRated: true } : b));
      setIsRatingDialogOpen(false);
      setRatingValue(0);
      setReviewText("");
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to submit rating");
    } finally {
      setIsSubmittingRating(false);
    }
  };

  const enrolledClasses = (Array.isArray(bookings) ? bookings : []).filter(b => b && b.status === 'enrolled');
  const paymentHistory = (Array.isArray(bookings) ? bookings : []).filter(b => b && b.status === 'enrolled' && b.amountPaid);

  return (
    <PageLayout>
      <div className="container py-10 max-w-7xl">
        <div className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
          <div>
            <h1 className="text-4xl font-extrabold text-foreground tracking-tight">Welcome, {profileName}!</h1>
            <p className="text-lg text-muted-foreground mt-1">Manage your learning journey, classes, and payments.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 md:ml-auto md:justify-end">
            <Button
              variant="outline"
              onClick={() => navigateToTab("profile")}
              className="border-primary/30 bg-primary/5 text-primary hover:bg-primary/10"
            >
              <Settings className="mr-2 h-4 w-4" />
              Profile Settings
            </Button>
            <Button asChild size="lg" className="shadow-md rounded-full px-8">
              <Link to="/tutors"><Search className="mr-2 h-4 w-4" /> Find a New Tutor</Link>
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 mb-10">
          {[
            { icon: Calendar, label: "Upcoming Classes", value: studentStats?.upcomingClasses || 0, color: "text-blue-600", bg: "bg-blue-100 dark:bg-blue-900/30", tab: "upcoming" },
            { icon: Clock, label: "Demo Bookings", value: studentStats?.demoBookings ?? studentStats?.completedSessions ?? 0, color: "text-indigo-600", bg: "bg-indigo-100 dark:bg-indigo-900/30", tab: "demos" },
            { icon: BookOpen, label: "Enrolled Courses", value: studentStats?.enrolledCourses || 0, color: "text-green-600", bg: "bg-green-100 dark:bg-green-900/30", tab: "upcoming" },
            { icon: Wallet, label: "Student Wallet", value: `₹${studentStats?.walletBalance || 0}`, color: "text-amber-500", bg: "bg-amber-100 dark:bg-amber-900/30", tab: "wallet" },
            { icon: CreditCard, label: "Total Spent", value: `₹${paymentHistory.reduce((acc, curr) => acc + (curr.amountPaid || 0), 0)}`, color: "text-emerald-600", bg: "bg-emerald-100 dark:bg-emerald-900/30", tab: "payments" },
          ].map((stat, idx) => (
            <Card
              key={stat.label}
              onClick={() => navigateToTab(stat.tab)}
              className="border-none shadow-md hover:shadow-xl transition-all duration-300 cursor-pointer hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary hover:bg-secondary/10"
            >
              <CardContent className="flex items-center gap-4 p-5">
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl shrink-0 ${stat.bg}`}>
                  <stat.icon className={`h-6 w-6 ${stat.color}`} />
                </div>
                <div>
                  {statsLoading ? (
                    <Skeleton className="h-7 w-14 mb-1" />
                  ) : (
                    <p className="text-2xl font-bold text-foreground tracking-tight">
                      {String(stat.value)}
                    </p>
                  )}
                  <p className="text-xs font-medium text-muted-foreground">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="mb-8 border-green-200 bg-green-50/60 shadow-sm dark:border-green-900 dark:bg-green-950/20">
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-lg">Free Student Consultation</CardTitle>
              <CardDescription className="mt-1">
                Need help choosing a tutor or planning your learning? Chat with our team on WhatsApp.
              </CardDescription>
            </div>
            <WhatsAppConsultationButton className="shrink-0 border-green-600 text-green-700 hover:bg-green-100 dark:text-green-300 dark:hover:bg-green-900/40" />
          </CardContent>
        </Card>

        <div id="student-tabs-container" className="scroll-mt-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
          <TabsList className="bg-secondary/50 p-1 rounded-xl shadow-sm border mb-4 w-full overflow-x-auto whitespace-nowrap justify-start h-auto">
            <TabsTrigger value="upcoming" className="rounded-lg px-6 py-2.5 shrink-0">My Classes</TabsTrigger>
            <TabsTrigger value="batches" className="rounded-lg px-6 py-2.5 shrink-0 flex items-center gap-1.5 font-bold text-purple-700 dark:text-purple-300">
              <Users className="h-4 w-4 text-purple-600" />
              Group Batches
            </TabsTrigger>
            <TabsTrigger value="attendance" className="rounded-lg px-6 py-2.5 shrink-0 flex items-center gap-1.5">
              <UserCheck className="h-4 w-4 text-emerald-600" />
              Attendance
            </TabsTrigger>
            <TabsTrigger value="recommendations" className="rounded-lg px-6 py-2.5 shrink-0 flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400">
              <Sparkles className="h-4 w-4 fill-amber-400 text-amber-500 animate-pulse" />
              Recommended Tutors
              {verifiedTutors.length > 0 && (
                <Badge className="ml-1 bg-emerald-500 text-white text-[10px] px-1.5 py-0.5 border-none">Verified</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="demos" className="rounded-lg px-6 py-2.5 shrink-0">Demo Tracker</TabsTrigger>
            <TabsTrigger value="wallet" className="rounded-lg px-6 py-2.5 shrink-0 flex items-center gap-2">
              <Wallet className="h-4 w-4 text-amber-500" />
              Wallet & Referrals
              {(studentStats?.walletBalance || 0) > 0 && (
                <span className="bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold text-[11px] px-2 py-0.5 rounded-full border border-amber-500/20">
                  ₹{studentStats?.walletBalance}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="payments" className="rounded-lg px-6 py-2.5 shrink-0">Payment Ledger</TabsTrigger>
            <TabsTrigger value="messages" className="rounded-lg px-6 py-2.5 shrink-0 flex items-center gap-1.5">
              Messages
              {unreadMessagesCount > 0 && (
                <span className="h-5 w-5 bg-rose-500 text-white font-extrabold text-[10px] flex items-center justify-center rounded-full shrink-0 animate-pulse">
                  {unreadMessagesCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="profile" className="rounded-lg px-6 py-2.5 shrink-0 flex items-center gap-1.5">
              <Settings className="h-4 w-4" />
              Settings
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming">
            <Card className="shadow-md border-border/50">
              <CardHeader className="bg-secondary/20 border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2"><PlayCircle className="h-5 w-5 text-primary" /> Active Enrolled Classes</CardTitle>
                <CardDescription>Your current ongoing classes with tutors.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                {loadingBookings ? (
                  <div className="space-y-4 py-4">
                    <Skeleton className="h-20 w-full rounded-xl" />
                    <Skeleton className="h-20 w-full rounded-xl" />
                  </div>
                ) : enrolledClasses.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed mt-4">
                    <Calendar className="mx-auto mb-4 h-16 w-16 opacity-30 text-primary" />
                    <h3 className="text-lg font-semibold text-foreground mb-2">No Active Classes</h3>
                    <p className="max-w-sm mx-auto">You aren't enrolled in any paid classes right now. Find a tutor and book a demo to get started!</p>
                    <Button asChild className="mt-6 rounded-full px-8"><Link to="/tutors">Browse Tutors</Link></Button>
                  </div>
                ) : (
                  <div className="grid gap-6 mt-4 grid-cols-1">
                    {enrolledClasses.map((cls: any) => {
                      const isPack = cls.sessions && cls.sessions.length > 0;
                      const totalSessions = isPack ? cls.sessions.length : 0;
                      const completedSessions = isPack ? cls.sessions.filter((s: any) => s.status === 'completed').length : 0;
                      const percentComplete = totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0;
                      const isExpanded = expandedBookingId === cls._id;

                      if (isPack) {
                        return (
                          <div key={cls._id} className="flex flex-col bg-card hover:border-primary/30 transition-all duration-300 p-6 rounded-2xl border shadow-sm space-y-4">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                              <div>
                                <h4 className="font-extrabold text-xl text-foreground flex items-center gap-2">
                                  {cls.subject}
                                  <Badge className="bg-indigo-100 text-indigo-700 hover:bg-indigo-200 border-none px-3 py-1 text-xs">Monthly Package</Badge>
                                </h4>
                                <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1.5"><User className="h-3.5 w-3.5 text-primary" /> Tutor: <span className="font-semibold text-foreground">{cls.tutorName}</span></p>
                              </div>

                              {cls.tutorAddress && (cls.tutorMode?.toLowerCase() === "offline" || cls.tutorMode?.toLowerCase() === "both") && (
                                <div className="p-3.5 border rounded-xl bg-secondary/5 space-y-3">
                                  <div className="flex items-start gap-2">
                                    <MapPin className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                                    <div>
                                      <p className="text-xs font-bold text-foreground">Classroom Location</p>
                                      <p className="text-xs text-muted-foreground mt-0.5">{cls.tutorAddress}</p>
                                    </div>
                                  </div>

                                  <div className="relative w-full h-32 overflow-hidden rounded-lg border bg-secondary/20 shadow-inner">
                                    <iframe
                                      title="Classroom Map Preview"
                                      width="100%"
                                      height="100%"
                                      style={{ border: 0 }}
                                      loading="lazy"
                                      src={`https://maps.google.com/maps?q=${encodeURIComponent(cls.tutorAddress + ", " + (cls.tutorCity || ""))}&t=&z=14&ie=UTF8&iwloc=&output=embed`}
                                    />
                                  </div>

                                  {cls.tutorGoogleMapsUrl && (
                                    <a
                                      href={cls.tutorGoogleMapsUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-xs font-semibold text-rose-500 hover:underline inline-flex items-center gap-1"
                                    >
                                      <MapPin className="h-3 w-3" /> View large map
                                    </a>
                                  )}
                                </div>
                              )}
                              <div className="text-left sm:text-right w-full sm:w-auto">
                                <span className="text-xs font-bold text-muted-foreground block uppercase tracking-wider">Plan Type</span>
                                <span className="font-extrabold text-indigo-500 text-sm sm:text-base">{cls.planType}</span>
                              </div>
                            </div>

                            {/* Progress Indicator */}
                            <div className="space-y-2 bg-secondary/10 p-4 rounded-xl border border-border/40">
                              <div className="flex justify-between items-center text-xs font-semibold">
                                <span className="text-muted-foreground">Course Completion Progress</span>
                                <span className="text-foreground">{completedSessions} of {totalSessions} Classes Completed ({percentComplete}%)</span>
                              </div>
                              <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                                <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${percentComplete}%` }} />
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-2 justify-between items-center pt-2">
                              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5"><Clock className="h-4 w-4 text-primary" /> {formatBookingTime(cls, studentTimezone)}</span>

                              <div className="flex gap-2 w-full sm:w-auto justify-end mt-2 sm:mt-0">
                                {!cls.isRated && completedSessions === totalSessions && (
                                  <Button size="sm" variant="secondary" className="text-yellow-600 bg-yellow-50 hover:bg-yellow-100" onClick={() => {
                                    setRatingBookingId(cls._id);
                                    setRatingTutorId(cls.tutorId);
                                    setIsRatingDialogOpen(true);
                                  }}>
                                    <Star className="h-4 w-4 mr-1" fill="currentColor" /> Rate Course
                                  </Button>
                                )}
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setExpandedBookingId(isExpanded ? null : cls._id)}
                                  className="font-semibold"
                                >
                                  {isExpanded ? "Hide Course Schedule ▲" : "View Course Schedule ▼"}
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setActiveTab("attendance")}
                                  className="font-semibold text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100"
                                >
                                  <UserCheck className="h-3.5 w-3.5 mr-1" /> View Attendance
                                </Button>
                                <Button variant="outline" size="sm" asChild>
                                  <Link to={`/tutors/${cls.tutorId}`}>View Tutor Profile</Link>
                                </Button>
                              </div>
                            </div>

                            {/* Expandable Sessions Timeline */}
                            {isExpanded && (
                              <div className="border border-border/60 rounded-xl overflow-hidden mt-4 animate-in slide-in-from-top duration-300">
                                <div className="bg-secondary/40 border-b p-3">
                                  <h5 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5"><Calendar className="h-4 w-4 text-primary" /> Monthly Class Calendar Schedule</h5>
                                </div>
                                <div className="divide-y divide-border/40">
                                  {cls.sessions.map((session: any, sIdx: number) => {
                                    const formattedSession = session.utcDate
                                      ? formatSessionDateTime(session.utcDate, studentTimezone)
                                      : { date: session.date, time: session.time };

                                    return (
                                      <div key={sIdx} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-card hover:bg-secondary/5 transition-colors gap-3">
                                        <div className="flex items-center gap-3">
                                          <div className="h-8 w-8 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center">
                                            #{sIdx + 1}
                                          </div>
                                          <div>
                                            <p className="font-bold text-sm text-foreground">{formattedSession.date}</p>
                                            <p className="text-xs text-muted-foreground font-medium flex items-center gap-1 mt-0.5"><Clock className="h-3 w-3" /> Time: {formattedSession.time}</p>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                                          <Badge variant="outline" className={`px-2.5 py-0.5 border-none text-[10px] uppercase font-bold tracking-wider ${session.status === 'completed' ? 'bg-green-100 text-green-700' :
                                              session.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                                                'bg-blue-100 text-blue-700'
                                            }`}>
                                            {session.status}
                                          </Badge>

                                          {session.status === 'scheduled' && !isSessionPast(formattedSession.date, formattedSession.time) && (
                                            <Button
                                              size="sm"
                                              className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm flex items-center gap-1 font-semibold text-xs"
                                              asChild
                                            >
                                              <a
                                                href={getMeetingHref(session.meetingLink, `${cls._id}-session-${sIdx + 1}`, profileName, user?.email || '', cls.subject, cls.tutorGoogleMeetLink)}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                              >
                                                <Video className="h-3.5 w-3.5" /> Join Session
                                              </a>
                                            </Button>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      }

                      // Standard Booking Card
                      return (
                        <div key={cls._id} className="flex flex-col bg-card hover:bg-secondary/10 transition-colors p-5 rounded-xl border shadow-sm">
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <h4 className="font-bold text-lg text-foreground">{cls.subject}</h4>
                              <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1"><User className="h-3 w-3" /> Tutor: {cls.tutorName}</p>
                            </div>
                            <Badge className="bg-indigo-100 text-indigo-700 hover:bg-indigo-200 border-none px-3 py-1">{cls.planType}</Badge>
                          </div>

                          {cls.tutorAddress && (cls.tutorMode?.toLowerCase() === "offline" || cls.tutorMode?.toLowerCase() === "both") && (
                            <div className="mb-4 p-3.5 border rounded-xl bg-secondary/5 space-y-3">
                              <div className="flex items-start gap-2">
                                <MapPin className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                                <div>
                                  <p className="text-xs font-bold text-foreground">Classroom Location</p>
                                  <p className="text-xs text-muted-foreground mt-0.5">{cls.tutorAddress}</p>
                                </div>
                              </div>

                              <div className="relative w-full h-32 overflow-hidden rounded-lg border bg-secondary/20 shadow-inner">
                                <iframe
                                  title="Classroom Map Preview"
                                  width="100%"
                                  height="100%"
                                  style={{ border: 0 }}
                                  loading="lazy"
                                  src={`https://maps.google.com/maps?q=${encodeURIComponent(cls.tutorAddress + ", " + (cls.tutorCity || ""))}&t=&z=14&ie=UTF8&iwloc=&output=embed`}
                                />
                              </div>

                              {cls.tutorGoogleMapsUrl && (
                                <a
                                  href={cls.tutorGoogleMapsUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs font-semibold text-rose-500 hover:underline inline-flex items-center gap-1"
                                >
                                  <MapPin className="h-3 w-3" /> View large map
                                </a>
                              )}
                            </div>
                          )}

                          {cls.rescheduleRequest && cls.rescheduleRequest.status === 'pending' && (
                            cls.rescheduleRequest.requestedBy === 'Tutor' ? (
                              <div className="mb-4 p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                                    <Clock className="h-4 w-4 text-amber-600 animate-pulse" /> Tutor Selected New Date & Time
                                  </span>
                                  <Badge variant="outline" className="bg-amber-100 text-amber-800 border-amber-300 text-[10px] font-bold">
                                    STUDENT / PARENT OK REQUIRED
                                  </Badge>
                                </div>
                                <div className="p-3 bg-card rounded-lg border border-amber-200 dark:border-amber-800/60 space-y-1">
                                  <p className="text-xs text-muted-foreground">Tutor selected this new date and time for your class:</p>
                                  <p className="text-sm font-extrabold text-primary">
                                    📅 {cls.rescheduleRequest.requestedTiming}
                                  </p>
                                  {cls.rescheduleRequest.reason && (
                                    <p className="text-[11px] text-muted-foreground italic pt-0.5">Note: &ldquo;{cls.rescheduleRequest.reason}&rdquo;</p>
                                  )}
                                </div>
                                <p className="text-xs text-foreground font-medium">
                                  Click <strong>OK</strong> from student/parents to confirm and save these details to your schedule.
                                </p>
                                <div className="flex items-center gap-2 pt-1">
                                  <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-8 px-3 shadow-xs" onClick={() => handleApproveReschedule(cls._id)}>
                                    <Check className="h-3.5 w-3.5 mr-1" /> OK - Confirm & Save Details
                                  </Button>
                                  <Button size="sm" variant="outline" className="text-rose-600 border-rose-200 hover:bg-rose-50 text-xs h-8" onClick={() => {
                                    setDecliningBooking(cls);
                                    setIsDeclineDialogOpen(true);
                                  }}>
                                    Decline
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div className="mb-4 p-2.5 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 rounded-lg text-xs text-blue-800 dark:text-blue-200 flex items-center justify-between">
                                <span className="flex items-center gap-1.5">
                                  <Clock className="h-3.5 w-3.5 text-blue-600" />
                                  Reschedule requested to <strong>{cls.rescheduleRequest.requestedTiming}</strong>
                                </span>
                                <Badge variant="outline" className="text-[10px] bg-blue-100 text-blue-700 border-blue-200 font-semibold">
                                  Awaiting Tutor Approval
                                </Badge>
                              </div>
                            )
                          )}

                          <div className="mt-auto pt-4 border-t flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                            <span className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                              <Clock className="h-4 w-4" /> {formatBookingTime(cls, studentTimezone)}
                              {(cls.utcTiming ? new Date(cls.utcTiming).getTime() + 2 * 3600 * 1000 < Date.now() : isBookingPast(cls.timing)) && (
                                <Badge className="bg-green-100 text-green-700 hover:bg-green-200 border-none ml-2">Past Class</Badge>
                              )}
                            </span>
                            <div className="flex flex-wrap gap-2">
                              {!cls.isRated && (
                                <Button size="sm" variant="secondary" className="text-yellow-600 bg-yellow-50 hover:bg-yellow-100" onClick={() => {
                                  setRatingBookingId(cls._id);
                                  setRatingTutorId(cls.tutorId);
                                  setIsRatingDialogOpen(true);
                                }}>
                                  <Star className="h-4 w-4 mr-1" fill="currentColor" /> Rate
                                </Button>
                              )}
                              {!(cls.utcTiming ? new Date(cls.utcTiming).getTime() + 2 * 3600 * 1000 < Date.now() : isBookingPast(cls.timing)) && (
                                <>
                                  {(!cls.rescheduleRequest || cls.rescheduleRequest.status !== 'pending') && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="text-primary border-primary/30 hover:bg-primary/5 font-semibold text-xs"
                                      onClick={() => {
                                        setReschedulingBooking(cls);
                                        setIsRescheduleDialogOpen(true);
                                      }}
                                    >
                                      <Clock className="h-3.5 w-3.5 mr-1" /> Reschedule
                                    </Button>
                                  )}
                                  <Button
                                    size="sm"
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-md flex items-center gap-1 animate-pulse"
                                    asChild
                                  >
                                    <a
                                      href={getMeetingHref(cls.meetingLink, cls._id, profileName, user?.email || '', cls.subject, cls.tutorGoogleMeetLink)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      <Video className="h-4 w-4" /> Join Class
                                    </a>
                                  </Button>
                                </>
                              )}
                              <Button variant="outline" size="sm" asChild>
                                <Link to={`/tutors/${cls.tutorId}`}>View Tutor</Link>
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="batches">
            <StudentBatchDashboard
              studentId={user?.id || ""}
              studentName={profileName || user?.full_name || "Student"}
              studentEmail={user?.email || ""}
              studentPhone={profilePhone || user?.phone || ""}
            />
          </TabsContent>

          <TabsContent value="attendance">
            <StudentAttendanceViewer
              studentId={user?.id || ""}
              studentName={profileName || user?.full_name || "Student"}
              studentTimezone={studentTimezone}
            />
          </TabsContent>

          {/* Recommended Tutors Tab Content */}
          <TabsContent value="recommendations" className="space-y-6 animate-in fade-in duration-300">
            <div className="bg-card border rounded-2xl p-6 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b">
                <div>
                  <h2 className="text-2xl font-extrabold text-foreground flex items-center gap-2">
                    <Sparkles className="h-6 w-6 text-amber-500 fill-amber-400" />
                    Recommended Tutors for You
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    Exclusively displaying verified tutors specialized in your recommended subjects:{" "}
                    {stdSubjects.length > 0 ? (
                      <span className="font-bold text-primary">
                        {studentRecommendedSubjects.join(", ")}
                      </span>
                    ) : (
                      <span className="italic text-muted-foreground">All Subjects (Add your subjects in Profile to filter)</span>
                    )}
                    {profileStudentClass ? <span className="font-semibold text-foreground"> • Grade/Class: {profileStudentClass}</span> : null}.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                  {/* Price & Recommendation Sorting */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1 shrink-0">
                      <ArrowUpDown className="h-3.5 w-3.5 text-primary" /> Sort:
                    </span>
                    <Select
                      value={recommendationSortBy}
                      onValueChange={(val: "match" | "price-asc" | "price-desc") => setRecommendationSortBy(val)}
                    >
                      <SelectTrigger className="w-[190px] h-9 text-xs font-medium rounded-xl bg-background border-border/80 shadow-sm hover:border-primary/50 transition-colors">
                        <SelectValue placeholder="Sort tutors" />
                      </SelectTrigger>
                      <SelectContent align="end" className="rounded-xl shadow-lg border-border">
                        <SelectItem value="match" className="text-xs font-medium cursor-pointer">
                          ✨ Best Match (Default)
                        </SelectItem>
                        <SelectItem value="price-asc" className="text-xs font-medium cursor-pointer">
                          📈 Price: Low to High
                        </SelectItem>
                        <SelectItem value="price-desc" className="text-xs font-medium cursor-pointer">
                          📉 Price: High to Low
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <Badge variant="outline" className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 font-bold px-3 py-1.5 flex items-center gap-1.5 shrink-0">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    Verified Tutors Only
                  </Badge>
                </div>
              </div>

              {recommendationSortBy !== "match" && (
                <div className="flex items-center justify-between bg-primary/5 border border-primary/20 rounded-xl px-4 py-2 text-xs">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <ArrowUpDown className="h-3.5 w-3.5 text-primary" />
                    <span>
                      Sorting tutors by: <strong className="text-foreground">{recommendationSortBy === "price-asc" ? "Price: Low to High" : "Price: High to Low"}</strong>
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setRecommendationSortBy("match")}
                    className="h-6 px-2 text-xs text-primary hover:text-primary hover:bg-primary/10 rounded-md font-semibold"
                  >
                    Reset to Best Match <X className="h-3 w-3 ml-1" />
                  </Button>
                </div>
              )}

              {loadingTutors ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <Skeleton className="h-72 w-full rounded-2xl" />
                  <Skeleton className="h-72 w-full rounded-2xl" />
                  <Skeleton className="h-72 w-full rounded-2xl" />
                </div>
              ) : recommendedTutors.length === 0 ? (
                <div className="py-16 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed">
                  <ShieldCheck className="mx-auto mb-4 h-16 w-16 opacity-40 text-primary" />
                  <h3 className="text-lg font-semibold text-foreground mb-2">
                    {stdSubjects.length > 0 ? "No Verified Tutors Found for Recommended Subjects" : "No Verified Tutors Available"}
                  </h3>
                  <p className="max-w-md mx-auto text-sm">
                    {stdSubjects.length > 0
                      ? `We couldn't find verified tutors currently teaching ${studentRecommendedSubjects.join(", ")}. You can update your subject preferences in Profile Settings or browse all tutors.`
                      : "Our admin team is currently reviewing tutor applications. Check back soon for newly verified tutors!"}
                  </p>
                  <Button asChild className="mt-4 rounded-full px-6">
                    <Link to="/tutors">Browse All Tutors</Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {profileSubjectInterests.length === 0 && !profileStudentClass && (
                    <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-950 dark:text-amber-200 flex items-center justify-between text-xs sm:text-sm">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
                        <span>Add your <strong>Class/Grade</strong> and <strong>Subject Interests</strong> in Profile Settings to see top personalized matches!</span>
                      </div>
                      <Button size="sm" onClick={() => setActiveTab("profile")} className="bg-amber-500 hover:bg-amber-600 text-white text-xs shrink-0 rounded-full px-4 ml-2">
                        Go to Settings
                      </Button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {recommendedTutors.map(({ tutor, score, matchReasons }) => {
                      const tutorUserId = tutor.userId?._id || tutor.userId?.id || tutor.userId;
                      const hasMatches = matchReasons.length > 0;

                      return (
                        <Card key={tutor._id || tutor.id} className="group border-border/60 hover:border-primary/50 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col justify-between overflow-hidden bg-card">
                          <CardHeader className="p-5 pb-3 bg-secondary/10 border-b border-border/40 relative">
                            <div className="flex items-start gap-4">
                              <div className="relative shrink-0">
                                <img
                                  src={tutor.photo || `https://ui-avatars.com/api/?name=${encodeURIComponent(tutor.name)}&background=random`}
                                  alt={tutor.name}
                                  className="h-16 w-16 rounded-2xl object-cover border-2 border-primary/30 shadow-sm"
                                  onError={(e) => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(tutor.name)}&background=random`;
                                  }}
                                />
                                <Badge className="absolute -bottom-2 -right-1 bg-emerald-600 text-white text-[9px] px-1 py-0 border-none shadow-sm flex items-center gap-0.5">
                                  <CheckCircle2 className="h-2.5 w-2.5" /> Verified
                                </Badge>
                              </div>

                              <div className="flex-grow min-w-0">
                                <div className="flex items-center justify-between gap-1">
                                  <h3 className="font-bold text-lg text-foreground truncate capitalize">{tutor.name}</h3>
                                </div>
                                <p className="text-xs text-muted-foreground font-medium mt-0.5">{formatExperience(tutor.experience)}</p>

                                <div className="flex items-center gap-2 mt-1.5">
                                  {tutor.rating > 0 && (
                                    <div className="flex items-center gap-1 text-xs bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold px-2 py-0.5 rounded-full border border-amber-500/20">
                                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                      <span>{tutor.rating}</span>
                                      {tutor.reviewCount > 0 && <span className="text-muted-foreground font-normal">({tutor.reviewCount})</span>}
                                    </div>
                                  )}
                                  <Badge variant="outline" className="text-[10px] font-semibold text-primary border-primary/30">
                                    {tutor.category || 'Academic'}
                                  </Badge>
                                </div>
                              </div>
                            </div>

                            {/* Match Badges */}
                            {hasMatches && (
                              <div className="mt-3 flex flex-wrap gap-1">
                                {matchReasons.map(reason => (
                                  <span key={reason} className="inline-flex items-center gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                    <Sparkles className="h-2.5 w-2.5 text-emerald-500" /> {reason}
                                  </span>
                                ))}
                              </div>
                            )}
                          </CardHeader>

                          <CardContent className="p-5 flex-grow space-y-3">
                            {/* Subjects Taught */}
                            <div>
                              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block mb-1.5">Subjects Taught</span>
                              <div className="flex flex-wrap gap-1.5">
                                {(tutor.subjects || []).slice(0, 4).map((sub: string) => (
                                  <Badge key={sub} variant="secondary" className="text-xs font-medium bg-secondary/80">
                                    {sub}
                                  </Badge>
                                ))}
                                {(tutor.subjects || []).length > 4 && (
                                  <Badge variant="outline" className="text-xs text-muted-foreground">
                                    +{(tutor.subjects || []).length - 4} more
                                  </Badge>
                                )}
                              </div>
                            </div>

                            {/* Classes Taught */}
                            {tutor.classesTaught && tutor.classesTaught.length > 0 && (
                              <div className="text-xs text-muted-foreground flex items-center gap-1.5 pt-1">
                                <GraduationCap className="h-3.5 w-3.5 text-primary shrink-0" />
                                <span className="truncate">Classes: <strong className="text-foreground">{tutor.classesTaught.join(", ")}</strong></span>
                              </div>
                            )}

                            {/* City & Mode */}
                            <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-border/30">
                              <span className="flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5 text-rose-500" />
                                {tutor.city || "Online"}
                              </span>
                              <span className="font-medium text-foreground">
                                Mode: {tutor.mode?.toLowerCase() === "both" ? "Online & Offline" : (tutor.mode || "Online")}
                              </span>
                            </div>

                            {/* Pricing */}
                            <div className="pt-2 flex items-baseline justify-between">
                              <div>
                                <span className="text-2xl font-extrabold text-foreground tracking-tight">
                                  {getTutorPriceDisplay(tutor)}
                                </span>
                                <span className="text-xs text-muted-foreground font-normal"> / hour</span>
                              </div>
                            </div>
                          </CardContent>

                          <div className="p-4 bg-secondary/20 border-t border-border/40 grid grid-cols-2 gap-2">
                            <Button
                              asChild
                              size="sm"
                              className="w-full shadow-sm rounded-xl font-bold text-xs bg-primary hover:bg-primary/90"
                            >
                              <Link
                                to={`/tutors/${tutor._id || tutor.id}`}
                                state={{ returnTo: "/dashboard/student", returnTab: "recommendations" }}
                                onClick={() => sessionStorage.setItem("student_dashboard_tab", "recommendations")}
                              >
                                Book Demo
                              </Link>
                            </Button>

                            {tutorUserId ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  if (typeof tutorUserId === 'string') {
                                    sessionStorage.setItem("active_chat_user_id", tutorUserId);
                                    setActiveChatUserId(tutorUserId);
                                  }
                                  setActiveTab("messages");
                                }}
                                className="w-full rounded-xl text-xs font-semibold border-border hover:bg-secondary/60 flex items-center justify-center gap-1"
                              >
                                <MessageSquare className="h-3.5 w-3.5 text-blue-500" /> Message
                              </Button>
                            ) : (
                              <Button
                                asChild
                                size="sm"
                                variant="outline"
                                className="w-full rounded-xl text-xs font-semibold border-border"
                              >
                                <Link
                                  to={`/tutors/${tutor._id || tutor.id}`}
                                  state={{ returnTo: "/dashboard/student", returnTab: "recommendations" }}
                                  onClick={() => sessionStorage.setItem("student_dashboard_tab", "recommendations")}
                                >
                                  View Profile
                                </Link>
                              </Button>
                            )}
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="demos">
            <Card className="shadow-md border-border/50">
              <CardHeader className="bg-secondary/20 border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2"><Clock className="h-5 w-5 text-indigo-500" /> Demo Bookings Tracker</CardTitle>
                <CardDescription>Track the status of your free demo sessions.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                {loadingBookings ? (
                  <div className="space-y-4 py-4">
                    <Skeleton className="h-20 w-full rounded-xl" />
                  </div>
                ) : bookings.filter(b => b.status !== 'enrolled').length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed mt-4">
                    <Clock className="mx-auto mb-4 h-16 w-16 opacity-30 text-indigo-500" />
                    <h3 className="text-lg font-semibold text-foreground mb-2">No Demos Booked</h3>
                    <p>You haven't booked any demo sessions yet.</p>
                  </div>
                ) : (
                  <div className="space-y-4 mt-4">
                    {bookings.filter(b => b.status !== 'enrolled').map((booking: any) => (
                      <div key={booking._id} className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-card p-5 rounded-xl border shadow-sm hover:shadow-md transition-shadow">
                        <div className="mb-4 sm:mb-0">
                          <p className="font-bold text-lg text-foreground flex items-center gap-2">
                            <User className="h-5 w-5 text-primary" /> {booking.tutorName}
                          </p>
                          {booking.subject && <p className="text-sm font-medium text-primary mt-1 px-2 py-0.5 bg-primary/10 rounded-md inline-block">{booking.subject}</p>}
                          {booking.topicToLearn && (
                            <div className="mt-2.5 p-2.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/50 text-xs max-w-lg">
                              <span className="font-bold text-indigo-900 dark:text-indigo-300 flex items-center gap-1.5 mb-0.5">
                                <BookOpen className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                Requested Topics to Learn:
                              </span>
                              <p className="text-foreground/90 font-medium pl-5 whitespace-pre-wrap leading-relaxed">
                                {booking.topicToLearn}
                              </p>
                            </div>
                          )}
                          <p className="text-sm text-muted-foreground mt-2 flex items-center gap-2">
                            <Calendar className="h-4 w-4" /> {formatBookingTime(booking, studentTimezone)}
                            {['confirmed', 'pending'].includes(booking.status) && (booking.utcTiming ? new Date(booking.utcTiming).getTime() + 2 * 3600 * 1000 < Date.now() : isBookingPast(booking.timing)) && (
                              <Badge className="bg-green-100 text-green-700 hover:bg-green-200 border-none ml-2">Past Demo</Badge>
                            )}
                          </p>

                          {booking.tutorAddress && (booking.tutorMode?.toLowerCase() === "offline" || booking.tutorMode?.toLowerCase() === "both") && (
                            <div className="mt-3 p-3 border rounded-xl bg-secondary/5 space-y-2 w-full max-w-md">
                              <div className="flex items-center gap-1.5">
                                <MapPin className="h-3.5 w-3.5 text-rose-500" />
                                <span className="text-xs font-semibold text-foreground">Location: {booking.tutorAddress}</span>
                              </div>
                              <div className="relative w-full h-32 overflow-hidden rounded-lg border bg-secondary/20 shadow-inner">
                                <iframe
                                  title="Demo Map Preview"
                                  width="100%"
                                  height="100%"
                                  style={{ border: 0 }}
                                  loading="lazy"
                                  src={`https://maps.google.com/maps?q=${encodeURIComponent(booking.tutorAddress + ", " + (booking.tutorCity || ""))}&t=&z=14&ie=UTF8&iwloc=&output=embed`}
                                />
                              </div>
                              {booking.tutorGoogleMapsUrl && (
                                <a
                                  href={booking.tutorGoogleMapsUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[11px] font-semibold text-rose-500 hover:underline inline-flex items-center gap-1"
                                >
                                  <MapPin className="h-3 w-3" /> View large map
                                </a>
                              )}
                            </div>
                          )}
                          {booking.rescheduleRequest && booking.rescheduleRequest.status === 'pending' && (
                            booking.rescheduleRequest.requestedBy === 'Tutor' ? (
                              <div className="w-full mt-3 p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                                    <Clock className="h-4 w-4 text-amber-600 animate-pulse" /> Tutor Selected New Date & Time
                                  </span>
                                  <Badge variant="outline" className="bg-amber-100 text-amber-800 border-amber-300 text-[10px] font-bold">
                                    STUDENT / PARENT OK REQUIRED
                                  </Badge>
                                </div>
                                <div className="p-3 bg-card rounded-lg border border-amber-200 dark:border-amber-800/60 space-y-1">
                                  <p className="text-xs text-muted-foreground">Tutor selected this new date and time for your demo class:</p>
                                  <p className="text-sm font-extrabold text-primary">
                                    📅 {booking.rescheduleRequest.requestedTiming}
                                  </p>
                                  {booking.rescheduleRequest.reason && (
                                    <p className="text-[11px] text-muted-foreground italic pt-0.5">Note: &ldquo;{booking.rescheduleRequest.reason}&rdquo;</p>
                                  )}
                                </div>
                                <p className="text-xs text-foreground font-medium">
                                  Click <strong>OK</strong> from student/parents to confirm and save these details to your schedule.
                                </p>
                                <div className="flex items-center gap-2 pt-1">
                                  <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-8 px-3 shadow-xs" onClick={() => handleApproveReschedule(booking._id)}>
                                    <Check className="h-3.5 w-3.5 mr-1" /> OK - Confirm & Save Details
                                  </Button>
                                  <Button size="sm" variant="outline" className="text-rose-600 border-rose-200 hover:bg-rose-50 text-xs h-8" onClick={() => {
                                    setDecliningBooking(booking);
                                    setIsDeclineDialogOpen(true);
                                  }}>
                                    Decline
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div className="w-full mt-3 p-2.5 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 rounded-lg text-xs text-blue-800 dark:text-blue-200 flex items-center justify-between">
                                <span className="flex items-center gap-1.5">
                                  <Clock className="h-3.5 w-3.5 text-blue-600" />
                                  Reschedule requested to <strong>{booking.rescheduleRequest.requestedTiming}</strong>
                                </span>
                                <Badge variant="outline" className="text-[10px] bg-blue-100 text-blue-700 border-blue-200 font-semibold">
                                  Awaiting Tutor Approval
                                </Badge>
                              </div>
                            )
                          )}
                        </div>
                        <div className="flex flex-col items-start sm:items-end gap-3 w-full sm:w-auto">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground font-medium">STATUS:</span>
                            <Badge variant="outline" className={`px-3 py-1 border-none ${booking.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                                booking.status === 'completed' ? 'bg-blue-100 text-blue-700' :
                                  booking.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                                    'bg-red-100 text-red-700'
                              }`}>
                              {booking.status.toUpperCase()}
                            </Badge>
                          </div>

                          <div className="flex flex-wrap gap-2 w-full sm:w-auto mt-2 sm:mt-0">
                            {(booking.status === 'confirmed' || booking.status === 'pending') && (
                              <>
                                {booking.status === 'confirmed' && !(booking.utcTiming ? new Date(booking.utcTiming).getTime() + 2 * 3600 * 1000 < Date.now() : isBookingPast(booking.timing)) && (
                                  <Button
                                    size="sm"
                                    className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white shadow-md flex items-center gap-1 animate-pulse"
                                    asChild
                                  >
                                    <a
                                      href={getMeetingHref(booking.meetingLink, booking._id, profileName, user?.email || '', booking.subject, booking.tutorGoogleMeetLink)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      <Video className="h-4 w-4" /> Join Demo Room
                                    </a>
                                  </Button>
                                )}
                                {!(booking.utcTiming ? new Date(booking.utcTiming).getTime() + 2 * 3600 * 1000 < Date.now() : isBookingPast(booking.timing)) && (
                                  <>
                                    {(!booking.rescheduleRequest || booking.rescheduleRequest.status !== 'pending') && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="w-full sm:w-auto text-primary border-primary/30 hover:bg-primary/5 font-semibold text-xs"
                                        onClick={() => {
                                          setReschedulingBooking(booking);
                                          setIsRescheduleDialogOpen(true);
                                        }}
                                      >
                                        <Clock className="h-3.5 w-3.5 mr-1" /> Reschedule
                                      </Button>
                                    )}
                                    <Button size="sm" variant="outline" className="w-full sm:w-auto text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200" onClick={() => {
                                      setCancellingBookingId(booking._id);
                                      setIsCancelDialogOpen(true);
                                    }}>Cancel Demo</Button>
                                  </>
                                )}
                              </>
                            )}
                            {booking.status === 'completed' && (
                              <>
                                {!booking.isRated && (
                                  <Button size="sm" variant="secondary" className="w-full sm:w-auto text-yellow-600 bg-yellow-50 hover:bg-yellow-100" onClick={() => {
                                    setRatingBookingId(booking._id);
                                    setRatingTutorId(booking.tutorId);
                                    setIsRatingDialogOpen(true);
                                  }}>
                                    <Star className="h-4 w-4 mr-1" fill="currentColor" /> Rate
                                  </Button>
                                )}
                                <Button asChild size="sm" className="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md">
                                  <Link to={`/tutors/${booking.tutorId}`}>Enroll & Pay</Link>
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="payments">
            <Card className="shadow-md border-border/50">
              <CardHeader className="bg-secondary/20 border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2"><History className="h-5 w-5 text-emerald-500" /> Payment Ledger</CardTitle>
                <CardDescription>A record of all your enrolled class payments.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                {loadingBookings ? (
                  <div className="py-4"><Skeleton className="h-32 w-full rounded-xl" /></div>
                ) : paymentHistory.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed mt-4">
                    <CreditCard className="mx-auto mb-4 h-16 w-16 opacity-30 text-emerald-500" />
                    <h3 className="text-lg font-semibold text-foreground mb-2">No Payments Found</h3>
                    <p>Your payment history is currently empty.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto mt-4 rounded-xl border">
                    <table className="w-full text-sm text-left">
                      <thead className="text-xs text-muted-foreground bg-secondary/50 uppercase border-b">
                        <tr>
                          <th className="px-6 py-4 font-medium">Date</th>
                          <th className="px-6 py-4 font-medium">Tutor / Subject</th>
                          <th className="px-6 py-4 font-medium">Plan Type</th>
                          <th className="px-6 py-4 font-medium text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paymentHistory.map((payment: any) => (
                          <tr key={payment._id} className="bg-card border-b last:border-0 hover:bg-secondary/20 transition-colors">
                            <td className="px-6 py-4 whitespace-nowrap font-medium text-foreground">
                              {new Date(payment.createdAt).toLocaleDateString()}
                            </td>
                            <td className="px-6 py-4">
                              <div className="font-semibold text-foreground">{payment.tutorName}</div>
                              <div className="text-muted-foreground text-xs">{payment.subject}</div>
                            </td>
                            <td className="px-6 py-4">
                              <Badge variant="secondary" className="bg-primary/10 text-primary">{payment.planType}</Badge>
                            </td>
                            <td className="px-6 py-4 text-right font-bold text-emerald-600">
                              ₹{payment.amountPaid}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Student Wallet & Referrals Tab */}
          <TabsContent value="wallet">
            {(() => {
              const studentRefCode = studentStats?.referralCode || user?.referralCode || "";
              const studentShareLink = `${window.location.origin}/register/student?ref=${studentRefCode}`;
              const walletBal = studentStats?.walletBalance || 0;
              const refStats = studentStats?.referralStats || { invitedCount: 0, completedCount: 0, earnings: 0 };
              const walletHistory = studentStats?.walletHistory || [];

              return (
                <div className="space-y-6">
                  {/* Hero Header Card */}
                  <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-emerald-600 p-6 md:p-8 text-white shadow-lg">
                    <div className="absolute -right-10 -bottom-10 h-40 w-40 rounded-full bg-white/10 blur-xl" />
                    <div className="absolute -left-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-xl" />
                    <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                      <div className="space-y-2 max-w-2xl">
                        <span className="inline-flex items-center gap-1.5 bg-white/20 px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-sm">
                          <Sparkles className="h-3.5 w-3.5 animate-pulse" /> Student Rewards & Wallet
                        </span>
                        <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight">Give ₹200, Earn ₹500 Class Credits!</h2>
                        <p className="text-white/95 text-sm md:text-base leading-relaxed">
                          Invite friends to learn on Cuvasol. When your friend signs up with your referral code, <strong>they get ₹200 credited to their wallet</strong> immediately for booking classes. When they complete their first regular class, <strong>you get ₹500 added to your Student Wallet</strong>!
                        </p>
                      </div>
                      <div className="shrink-0 flex items-center justify-center bg-white/20 backdrop-blur-md rounded-2xl p-4 border border-white/10 shadow-inner">
                        <Wallet className="h-14 w-14 text-white drop-shadow-md animate-bounce" />
                      </div>
                    </div>
                  </div>

                  {/* Wallet Balance & Referral Details */}
                  <div className="grid gap-6 md:grid-cols-2">
                    {/* Available Wallet Card */}
                    <Card className="border-none shadow-md bg-card/75 backdrop-blur-md flex flex-col justify-between">
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-lg flex items-center gap-2">
                            <Wallet className="h-5 w-5 text-amber-500" />
                            Your Student Wallet
                          </CardTitle>
                          <Badge className="bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border-none font-semibold text-xs">
                            Active & Ready to Use
                          </Badge>
                        </div>
                        <CardDescription>
                          Use your wallet balance at checkout for instant discounts or free classes.
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-emerald-500/10 border border-amber-500/20 text-center">
                          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                            Available Class Credits
                          </span>
                          <span className="text-4xl font-extrabold text-foreground tracking-tight">
                            ₹{walletBal}
                          </span>
                          <p className="text-xs text-muted-foreground mt-2">
                            Applied automatically or on-demand when booking 1-on-1, Group, or Monthly pack classes.
                          </p>
                        </div>

                        <Button asChild className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-semibold rounded-xl h-11 shadow-sm">
                          <Link to="/tutors">
                            <Search className="mr-2 h-4 w-4" /> Book a Class with Wallet Balance
                          </Link>
                        </Button>
                      </CardContent>
                    </Card>

                    {/* Share Referral Link Card */}
                    <Card className="border-none shadow-md bg-card/75 backdrop-blur-md">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg flex items-center gap-2">
                          <Gift className="h-5 w-5 text-emerald-500" />
                          Your Referral Link & Code
                        </CardTitle>
                        <CardDescription>
                          Friends get ₹200 instantly on signup; you earn ₹500 on class completion.
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/30 border">
                          <span className="text-sm font-semibold text-muted-foreground">Your Referral Code:</span>
                          <span className="text-sm font-mono font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 px-3 py-1 rounded-lg tracking-wider border border-amber-500/20">
                            {studentRefCode || "Generating..."}
                          </span>
                        </div>

                        <div className="flex gap-2 items-center bg-secondary/30 p-2 rounded-xl border">
                          <input
                            type="text"
                            readOnly
                            value={studentShareLink}
                            className="bg-transparent border-none outline-none text-xs flex-1 px-2 font-mono text-muted-foreground select-all"
                          />
                          <Button
                            size="sm"
                            disabled={!studentRefCode}
                            onClick={() => {
                              navigator.clipboard.writeText(studentShareLink);
                              toast.success("Referral link copied to clipboard!");
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5 shrink-0 rounded-lg h-9"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy</span>
                          </Button>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 pt-1">
                          <a
                            href={studentRefCode ? `https://api.whatsapp.com/send?text=${encodeURIComponent(
                              `Hey! I'm learning with top tutors on Cuvasol. Register using my invite code: ${studentRefCode} to get ₹200 credited to your wallet instantly to book classes! Direct link: ${studentShareLink}`
                            )}` : "#"}
                            onClick={(e) => !studentRefCode && e.preventDefault()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#25D366] hover:bg-[#128C7E] text-white font-bold rounded-xl text-sm transition-all shadow-sm cursor-pointer ${!studentRefCode && 'opacity-50 cursor-not-allowed'}`}
                          >
                            <Share2 className="h-4 w-4" />
                            Share on WhatsApp
                          </a>
                          <a
                            href={studentRefCode ? `mailto:?subject=${encodeURIComponent(
                              "Join me on Cuvasol Tutor — Get ₹200 Free Wallet Credits!"
                            )}&body=${encodeURIComponent(
                              `Hi there,\n\nI invite you to learn with expert tutors on Cuvasol! Use my referral code: ${studentRefCode} or direct link:\n${studentShareLink}\n\nYou'll get ₹200 in your student wallet instantly to book your classes!\n\nHappy learning!`
                            )}` : "#"}
                            onClick={(e) => !studentRefCode && e.preventDefault()}
                            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-secondary hover:bg-secondary/80 text-foreground font-semibold rounded-xl text-sm transition-all border shadow-sm cursor-pointer ${!studentRefCode && 'opacity-50 cursor-not-allowed'}`}
                          >
                            ✉ Email Invite
                          </a>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Referral Stats Tracker (3 metric boxes) */}
                  <Card className="border-none shadow-md bg-card/75 backdrop-blur-md">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Sparkles className="h-5 w-5 text-amber-500" />
                        Referral Rewards Tracker
                      </CardTitle>
                      <CardDescription>
                        Track friends who signed up with your link and completed classes.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-3 gap-3">
                        <div className="bg-secondary/20 p-4 rounded-xl border border-border/40 text-center">
                          <span className="block text-2xl font-black text-foreground">
                            {refStats.invitedCount}
                          </span>
                          <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mt-1">Friends Invited</span>
                        </div>
                        <div className="bg-secondary/20 p-4 rounded-xl border border-border/40 text-center">
                          <span className="block text-2xl font-black text-emerald-600 dark:text-emerald-400">
                            {refStats.completedCount}
                          </span>
                          <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mt-1">Successful Referrals</span>
                        </div>
                        <div className="bg-amber-500/10 p-4 rounded-xl border border-amber-500/20 text-center">
                          <span className="block text-2xl font-black text-amber-600 dark:text-amber-400">
                            ₹{refStats.earnings}
                          </span>
                          <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider block mt-1">Total Credits Earned</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Wallet Activity Ledger */}
                  <Card className="shadow-md border-border/50">
                    <CardHeader className="bg-secondary/20 border-b pb-4">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <History className="h-5 w-5 text-indigo-500" />
                        Wallet Transaction Ledger
                      </CardTitle>
                      <CardDescription>
                        Complete record of your referral credits and class booking debits.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-6">
                      {walletHistory.length === 0 ? (
                        <div className="py-12 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed">
                          <Wallet className="mx-auto mb-3 h-12 w-12 opacity-30 text-amber-500" />
                          <h4 className="text-base font-semibold text-foreground mb-1">No Wallet Transactions Yet</h4>
                          <p className="text-xs max-w-sm mx-auto">
                            Share your referral code to earn ₹500 credits as soon as your friends complete their first regular class!
                          </p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-xl border">
                          <table className="w-full text-sm text-left">
                            <thead className="text-xs text-muted-foreground bg-secondary/50 uppercase border-b">
                              <tr>
                                <th className="px-6 py-4 font-medium">Date</th>
                                <th className="px-6 py-4 font-medium">Type</th>
                                <th className="px-6 py-4 font-medium">Description</th>
                                <th className="px-6 py-4 font-medium text-right">Amount</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                              {walletHistory.map((txn: any, idx: number) => {
                                const isCredit = txn.type === 'credit';
                                return (
                                  <tr key={idx} className="hover:bg-secondary/20 transition-colors">
                                    <td className="px-6 py-4 text-xs text-muted-foreground whitespace-nowrap">
                                      {new Date(txn.date).toLocaleDateString("en-US", {
                                        month: "short",
                                        day: "numeric",
                                        year: "numeric"
                                      })}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                      <Badge className={`border-none font-semibold text-[11px] ${isCredit
                                          ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                                          : 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400'
                                        }`}>
                                        {isCredit ? (
                                          <span className="flex items-center gap-1"><ArrowDownLeft className="h-3 w-3" /> Credit</span>
                                        ) : (
                                          <span className="flex items-center gap-1"><ArrowUpRight className="h-3 w-3" /> Debit</span>
                                        )}
                                      </Badge>
                                    </td>
                                    <td className="px-6 py-4 text-xs font-medium text-foreground">
                                      {txn.description}
                                    </td>
                                    <td className={`px-6 py-4 text-xs font-bold text-right whitespace-nowrap ${isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                                      }`}>
                                      {isCredit ? `+₹${txn.amount}` : `-₹${txn.amount}`}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Program Rules Card */}
                  <Card className="border-none shadow-md bg-card/75 backdrop-blur-md overflow-hidden relative">
                    <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-amber-500" />
                    <CardHeader className="pb-3 pl-8">
                      <CardTitle className="text-lg flex items-center gap-2 text-foreground">
                        📋 How the Student Referral & Wallet Program Works
                      </CardTitle>
                      <CardDescription>
                        Learn how to maximize your class savings through referrals.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pl-8 space-y-3">
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="p-4 rounded-xl bg-secondary/15 border border-border/30 space-y-1.5">
                          <div className="h-6 w-6 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold text-xs">
                            1
                          </div>
                          <h4 className="text-sm font-bold text-foreground">Share Your Code</h4>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            Send your referral link or unique code to classmates, friends, or family.
                          </p>
                        </div>

                        <div className="p-4 rounded-xl bg-secondary/15 border border-border/30 space-y-1.5">
                          <div className="h-6 w-6 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xs">
                            2
                          </div>
                          <h4 className="text-sm font-bold text-foreground">Friend Completes a Class</h4>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            When your friend registers and completes their first regular class, you get <strong className="text-emerald-600 dark:text-emerald-400">₹500 in your wallet</strong>.
                          </p>
                        </div>

                        <div className="p-4 rounded-xl bg-secondary/15 border border-border/30 space-y-1.5">
                          <div className="h-6 w-6 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs">
                            3
                          </div>
                          <h4 className="text-sm font-bold text-foreground">Book Free Classes</h4>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            Use your wallet credits at checkout for instant discounts or 100% free classes across any subject!
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              );
            })()}
          </TabsContent>
          <TabsContent value="messages">
            <ChatPanel initialActiveUserId={activeChatUserId} />
          </TabsContent>

          <TabsContent value="profile">
            <Card className="shadow-md border-border/50 max-w-2xl">
              <CardHeader className="bg-secondary/20 border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2"><User className="h-5 w-5 text-blue-500" /> Profile Settings</CardTitle>
                <CardDescription>Update your personal information.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <form onSubmit={handleProfileUpdate} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="name" className="text-sm font-semibold">
                      {user?.student_or_parent === "Parent" ? "Parent's Full Name" : "Full Name"}
                    </Label>
                    <Input id="name" value={profileName} onChange={(e) => setProfileName(capitalizeName(e.target.value.replace(/[^a-zA-Z\s'-]/g, '')))} className="bg-secondary/20 border-border/50" />
                  </div>
                  {user?.student_or_parent === "Parent" && (
                    <div className="space-y-2">
                      <Label htmlFor="studentName" className="text-sm font-semibold">Student's Full Name</Label>
                      <Input
                        id="studentName"
                        value={profileStudentName}
                        onChange={(e) => setProfileStudentName(capitalizeName(e.target.value.replace(/[^a-zA-Z\s'-]/g, '')))}
                        className="bg-secondary/20 border-border/50"
                        required
                      />
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-sm font-semibold">Email Address <span className="text-xs font-normal text-muted-foreground">(Cannot be changed)</span></Label>
                    <Input id="email" value={String(user?.email || "")} disabled className="bg-secondary/50 opacity-70" />
                  </div>
                  <InternationalPhoneInput
                    id="phone"
                    label="Phone Number"
                    required={false}
                    value={profilePhone}
                    onChange={(fullPhone) => setProfilePhone(fullPhone)}
                  />
                  {/* Class / Grade Selection */}
                  <div className="space-y-2">
                    <Label htmlFor="studentClass" className="text-sm font-semibold flex items-center justify-between">
                      <span>Class / Grade</span>
                      <span className="text-xs font-normal text-muted-foreground">Used for tutor matching</span>
                    </Label>
                    <Select value={profileStudentClass} onValueChange={setProfileStudentClass}>
                      <SelectTrigger id="studentClass" className="bg-secondary/20 border-border/50">
                        <SelectValue placeholder="Select your class or grade" />
                      </SelectTrigger>
                      <SelectContent>
                        {STANDARD_CLASSES.map((cls) => (
                          <SelectItem key={cls} value={cls}>{cls}</SelectItem>
                        ))}
                        {!STANDARD_CLASSES.includes(profileStudentClass) && profileStudentClass && (
                          <SelectItem value={profileStudentClass}>{profileStudentClass}</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="studentBoard" className="text-sm font-semibold">Board</Label>
                    <Select
                      value={profileStudentBoard}
                      onValueChange={(value) => {
                        setProfileStudentBoard(value);
                        if (value !== "State") setProfileStudentState("");
                      }}
                    >
                      <SelectTrigger id="studentBoard" className="bg-secondary/20 border-border/50">
                        <SelectValue placeholder="Select your board" />
                      </SelectTrigger>
                      <SelectContent>
                        {STUDENT_BOARD_OPTIONS.map((board) => (
                          <SelectItem key={board} value={board}>{board}</SelectItem>
                        ))}
                        {!STUDENT_BOARD_OPTIONS.includes(profileStudentBoard) && profileStudentBoard && (
                          <SelectItem value={profileStudentBoard}>{profileStudentBoard}</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  {profileStudentBoard === "State" && (
                    <div className="space-y-2">
                      <Label htmlFor="studentState" className="text-sm font-semibold">Which State?</Label>
                      <Input
                        id="studentState"
                        value={profileStudentState}
                        onChange={(e) => setProfileStudentState(e.target.value)}
                        maxLength={100}
                        placeholder="Enter your state"
                        required
                      />
                    </div>
                  )}

                  {/* Subject Interests Section */}
                  <div className="space-y-3 pt-2 border-t border-border/40">
                    <Label className="text-sm font-semibold flex items-center justify-between">
                      <span>Subject Interests</span>
                      <span className="text-xs font-normal text-muted-foreground">Subjects you want to study</span>
                    </Label>

                    {/* Selected subject tags */}
                    <div className="flex flex-wrap gap-2 p-3 bg-secondary/15 rounded-xl border border-border/40 min-h-[48px] items-center">
                      {profileSubjectInterests.length === 0 ? (
                        <span className="text-xs text-muted-foreground italic">No subjects selected yet. Pick from popular subjects below or type your own.</span>
                      ) : (
                        profileSubjectInterests.map((sub) => (
                          <Badge key={sub} className="bg-primary/15 text-primary hover:bg-primary/25 border border-primary/30 px-3 py-1 text-xs rounded-full flex items-center gap-1.5">
                            {sub}
                            <button
                              type="button"
                              onClick={() => setProfileSubjectInterests(prev => prev.filter(s => s !== sub))}
                              className="hover:text-destructive text-primary/70 transition-colors ml-0.5 cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))
                      )}
                    </div>

                    {/* Popular Subject Quick Select */}
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-muted-foreground">Popular Subjects (Click to select/deselect):</p>
                      <div className="flex flex-wrap gap-1.5 max-h-[140px] overflow-y-auto p-1">
                        {POPULAR_SUBJECTS.map((sub) => {
                          const isSelected = profileSubjectInterests.includes(sub);
                          return (
                            <button
                              key={sub}
                              type="button"
                              onClick={() => {
                                if (isSelected) {
                                  setProfileSubjectInterests(prev => prev.filter(s => s !== sub));
                                } else {
                                  setProfileSubjectInterests(prev => [...prev, sub]);
                                }
                              }}
                              className={`text-xs px-2.5 py-1 rounded-full border transition-all cursor-pointer ${isSelected
                                  ? "bg-primary text-primary-foreground border-primary shadow-sm font-semibold"
                                  : "bg-background hover:bg-secondary text-muted-foreground border-border/60"
                                }`}
                            >
                              {isSelected ? "✓ " : "+ "}{sub}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Custom subject interest input */}
                    <div className="flex gap-2 pt-1">
                      <Input
                        placeholder="Add custom subject (e.g. Robotics, SAT Math)..."
                        value={customSubjectInput}
                        onChange={(e) => setCustomSubjectInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (customSubjectInput.trim() && !profileSubjectInterests.includes(customSubjectInput.trim())) {
                              setProfileSubjectInterests(prev => [...prev, customSubjectInput.trim()]);
                              setCustomSubjectInput("");
                            }
                          }
                        }}
                        className="bg-secondary/20 border-border/50 text-xs"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (customSubjectInput.trim() && !profileSubjectInterests.includes(customSubjectInput.trim())) {
                            setProfileSubjectInterests(prev => [...prev, customSubjectInput.trim()]);
                            setCustomSubjectInput("");
                          }
                        }}
                        className="shrink-0 text-xs"
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" /> Add
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-border/40">
                    <Label htmlFor="timezone" className="text-sm font-semibold">Time Zone</Label>
                    <Select value={studentTimezone} onValueChange={setStudentTimezone}>
                      <SelectTrigger id="timezone" className="bg-secondary/20 border-border/50">
                        <SelectValue placeholder="Select timezone" />
                      </SelectTrigger>
                      <SelectContent className="max-h-[300px]">
                        {timezonesList.map((tz) => (
                          <SelectItem key={tz} value={tz}>
                            {tz}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button type="submit" disabled={isUpdatingProfile} className="w-full sm:w-auto shadow-md rounded-full px-8">
                    {isUpdatingProfile ? "Saving..." : <><Save className="mr-2 h-4 w-4" /> Save Profile & Recommendations</>}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
        </div>
      </div>

      {/* Rating Dialog */}
      <Dialog open={isRatingDialogOpen} onOpenChange={setIsRatingDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rate Your Tutor</DialogTitle>
            <DialogDescription>
              How was your class? Please leave a rating and optional review.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center justify-center space-y-4 py-4">
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingValue(star)}
                  className={`p-1 transition-all ${ratingValue >= star ? 'text-yellow-500 scale-110' : 'text-muted-foreground/30 hover:text-yellow-200'}`}
                >
                  <Star className="h-8 w-8" fill={ratingValue >= star ? "currentColor" : "none"} />
                </button>
              ))}
            </div>
            <div className="w-full">
              <Label htmlFor="review" className="text-xs text-muted-foreground mb-2 block">Written Review (Optional)</Label>
              <Textarea
                id="review"
                placeholder="Share your experience..."
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                className="resize-none bg-secondary/10"
                rows={3}
              />
            </div>
            <Button onClick={submitRating} disabled={isSubmittingRating} className="w-full bg-yellow-500 hover:bg-yellow-600 text-white font-semibold">
              {isSubmittingRating ? "Submitting..." : "Submit Rating"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Cancellation Reason Dialog */}
      <Dialog open={isCancelDialogOpen} onOpenChange={setIsCancelDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Demo Session</DialogTitle>
            <DialogDescription>
              Please let us and the tutor know why you are cancelling this demo class.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Select Reason</Label>
              <Select value={cancelReasonType} onValueChange={setCancelReasonType}>
                <SelectTrigger className="w-full bg-secondary/10">
                  <SelectValue placeholder="Select a reason..." />
                </SelectTrigger>
                <SelectContent>
                  {CANCELLATION_REASONS.map(r => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {cancelReasonType === "Other" && (
              <div className="w-full space-y-2 animate-in fade-in duration-200">
                <Label htmlFor="customCancelReason" className="text-xs text-muted-foreground">Specify Reason</Label>
                <Textarea
                  id="customCancelReason"
                  placeholder="Tell the tutor why you are cancelling..."
                  value={customCancelReason}
                  onChange={(e) => setCustomCancelReason(e.target.value)}
                  className="resize-none bg-secondary/10"
                  rows={3}
                />
              </div>
            )}

            <div className="flex gap-3 justify-end mt-4">
              <Button variant="outline" onClick={() => {
                setIsCancelDialogOpen(false);
                setCancellingBookingId(null);
                setCancelReasonType("");
                setCustomCancelReason("");
              }}>
                Cancel
              </Button>
              <Button onClick={handleCancelSubmit} disabled={isSubmittingCancellation} className="bg-destructive hover:bg-destructive/90 text-white font-semibold">
                {isSubmittingCancellation ? "Submitting..." : "Confirm Cancellation"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reschedule Dialog */}
      <RescheduleDialog
        isOpen={isRescheduleDialogOpen}
        onOpenChange={setIsRescheduleDialogOpen}
        booking={reschedulingBooking}
        userRole="Student"
        userTimezone={studentTimezone}
        onSuccess={(updatedBooking) => {
          setBookings(prev => prev.map(b => b._id === updatedBooking._id ? updatedBooking : b));
        }}
      />

      {/* Decline Reschedule Dialog */}
      <DeclineRescheduleDialog
        isOpen={isDeclineDialogOpen}
        onOpenChange={setIsDeclineDialogOpen}
        booking={decliningBooking}
        userRole="Student"
        onSuccess={(updatedBooking) => {
          setBookings(prev => prev.map(b => b._id === updatedBooking._id ? updatedBooking : b));
        }}
      />
    </PageLayout>
  );
};

export default StudentDashboard;
