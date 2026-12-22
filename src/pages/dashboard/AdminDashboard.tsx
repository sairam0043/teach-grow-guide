import { useCallback, useEffect, useState, useRef, Fragment, useMemo } from "react";
import { Link } from "react-router-dom";
import { Users, BookOpen, CreditCard, CheckCircle, XCircle, Clock, Shield, Star, DollarSign, Activity, Trash2, ChevronDown, ChevronUp, Calendar, History, Percent, Sparkles, MapPin, Video, MessageSquare, Globe, Search, FileText, GraduationCap, Award, Mail, Phone, Tag, Check, Landmark, ArrowUpRight, Trophy, Copy, SlidersHorizontal, Download, TrendingUp, UserCheck, Eye, Gift, Camera, Upload, Image, Loader2, ExternalLink, Languages, PlusCircle, Pencil, Bell } from "lucide-react";
import { PREFERRED_LANGUAGE_OPTIONS } from "@/constants/languages";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import PageLayout from "@/components/layout/PageLayout";
import { toast } from "@/components/ui/sonner";
import { useSelector, useDispatch } from "react-redux";
import { fetchAdminStats } from "@/redux/slices/dashboardSlice";
import { RootState, AppDispatch } from "@/redux/store";
import axios from "axios";
import API_URL from "@/config/api";
import { resolveAssetUrl } from "@/lib/assetUrl";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { InternationalPhoneInput } from "@/components/ui/international-phone-input";
import { parsePhoneString, validatePhoneInput } from "@/constants/countryCodes";
import { STUDENT_BOARD_OPTIONS } from "@/constants/studentBoards";
import ChatPanel from "@/components/chat/ChatPanel";
import AdminConversationViewer from "@/components/chat/AdminConversationViewer";
import CustomServiceRequestsViewer from "@/components/admin/CustomServiceRequestsViewer";
import AdminAvailabilityManager from "@/components/admin/AdminAvailabilityManager";
import AdminBatchManager from "@/components/admin/AdminBatchManager";
import { format, parse } from "date-fns";
import { getTimeZoneAbbreviation, COMMON_TIMEZONES } from "@/utils/timezone";
import { getMeetingHref } from "@/utils/meeting";
import { RescheduleDialog } from "@/components/booking/RescheduleDialog";
import { getSpellingSuggestion } from "@/utils/spellingSuggestion";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const CLASS_TAUGHT_OPTIONS = [
  "Class 1 - 5 (Primary)",
  "Class 6 - 8 (Middle School)",
  "Class 9 - 10 (High School)",
  "Class 11 - 12 (Senior Secondary)",
  "College / University",
  "Competitive Exams"
];

const BOARD_TAUGHT_OPTIONS = [
  "CBSE",
  "ICSE / ISC",
  "State Board",
  "IB (International Baccalaureate)",
  "IGCSE / Cambridge",
  "Other"
];

const ALL_SUBJECTS = [
  "Mathematics", 
  "Physics", 
  "Chemistry", 
  "Biology", 
  "Coding / Computer Science", 
  "English", 
  "History", 
  "Geography", 
  "Economics & Finance", 
  "Foreign Languages", 
  "Malayalam",
  "Music (Vocal/Instruments)", 
  "Dance", 
  "Fine Arts & Drawing", 
  "Chess", 
  "Yoga & Meditation", 
  "Public Speaking & Debate", 
  "Creative Writing", 
  "Photography & Video", 
  "Other"
];

const formatSubjectName = (sub: string): string => {
  return sub
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map(word => word ? word.charAt(0).toUpperCase() + word.slice(1) : "")
    .join(" ");
};

const STUDENT_CLASS_OPTIONS = [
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

const STUDENT_HEARD_ABOUT_US_OPTIONS = [
  "Google Search",
  "Social Media (Instagram, Facebook, LinkedIn)",
  "Friend / Family Referral",
  "Advertisement / Flyer",
  "School / College",
  "Other"
];

type StudentAdminNote = {
  _id?: string;
  text: string;
  createdAt?: string;
};

type AdminNotification = {
  key: string;
  title: string;
  description: string;
  occurredAt: string;
  tab: "students" | "bookings" | "custom-services";
};

type StudentNotificationSource = {
  _id?: string;
  id?: string;
  createdAt?: string;
  full_name?: string;
  email?: string;
};

type BookingNotificationSource = {
  _id?: string;
  id?: string;
  createdAt?: string;
  updatedAt?: string;
  studentId?: string;
  studentName?: string;
  subject?: string;
  planType?: string;
  tutorName?: string;
  timing?: string;
};

type ServiceRequestNotificationSource = {
  _id?: string;
  id?: string;
  createdAt?: string;
  name?: string;
  category?: string;
};

const ADMIN_NOTIFICATION_SEEN_KEY = "admin_dashboard_seen_notifications";

const buildAdminNotifications = (
  students: StudentNotificationSource[],
  bookings: BookingNotificationSource[],
  serviceRequests: ServiceRequestNotificationSource[],
): AdminNotification[] => {
  const notifications: AdminNotification[] = [];

  students.forEach((student) => {
    const id = student._id || student.id;
    const occurredAt = student.createdAt ? new Date(student.createdAt) : null;
    if (!id || !occurredAt || Number.isNaN(occurredAt.getTime())) return;

    notifications.push({
      key: `student:${id}:${occurredAt.toISOString()}`,
      title: "New student registration",
      description: `${student.full_name || student.email || "A student"} registered for an account.`,
      occurredAt: occurredAt.toISOString(),
      tab: "students",
    });
  });

  bookings.forEach((booking) => {
    if (booking.subject === "Verification Demo Class" || booking.studentId === "admin") return;

    const id = booking._id || booking.id;
    const createdAt = booking.createdAt ? new Date(booking.createdAt) : null;
    const updatedAt = booking.updatedAt ? new Date(booking.updatedAt) : createdAt;
    if (!id || !updatedAt || Number.isNaN(updatedAt.getTime())) return;

    const isDemo = !booking.planType || String(booking.planType).toLowerCase().includes("demo");
    const bookingType = isDemo ? "demo booking" : "class slot booking";
    const isUpdated = Boolean(createdAt && updatedAt.getTime() > createdAt.getTime());
    const occurredAt = updatedAt.toISOString();
    const detail = `${booking.studentName || "A student"} booked ${booking.subject || "a class"}${booking.tutorName ? ` with ${booking.tutorName}` : ""}${booking.timing ? ` for ${booking.timing}` : ""}.`;

    notifications.push({
      key: `booking:${id}:${occurredAt}`,
      title: `${isUpdated ? "Updated" : "New"} ${bookingType}`,
      description: detail,
      occurredAt,
      tab: "bookings",
    });
  });

  serviceRequests.forEach((request) => {
    const id = request._id || request.id;
    const occurredAt = request.createdAt ? new Date(request.createdAt) : null;
    if (!id || !occurredAt || Number.isNaN(occurredAt.getTime())) return;

    notifications.push({
      key: `service:${id}:${occurredAt.toISOString()}`,
      title: "New custom service request",
      description: `${request.name || "A user"} submitted a ${String(request.category || "custom service").toLowerCase()} request.`,
      occurredAt: occurredAt.toISOString(),
      tab: "custom-services",
    });
  });

  return notifications
    .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())
    .slice(0, 50);
};

const formatNotificationDate = (date: string) => {
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime()) ? "Time unavailable" : format(parsedDate, "MMM d, yyyy 'at' h:mm a");
};

const AdminDashboard = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useAuth();
  const { adminStats, loading: statsLoading } = useSelector((state: RootState) => state.dashboard);
  const { token } = useSelector((state: RootState) => state.auth);
  const [tutors, setTutors] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [adminStudentName, setAdminStudentName] = useState("");
  const [adminStudentEmail, setAdminStudentEmail] = useState("");
  const [adminStudentPhone, setAdminStudentPhone] = useState("");
  const [adminStudentPassword, setAdminStudentPassword] = useState("");
  const [adminStudentClass, setAdminStudentClass] = useState("");
  const [adminStudentBoard, setAdminStudentBoard] = useState("");
  const [adminStudentOtherBoard, setAdminStudentOtherBoard] = useState("");
  const [adminStudentSubject, setAdminStudentSubject] = useState("");
  const [isRegisteringAdminStudent, setIsRegisteringAdminStudent] = useState(false);
  const [activeAdminStudentAction, setActiveAdminStudentAction] = useState<"register" | "book" | null>(null);
  const [adminBookingStudentId, setAdminBookingStudentId] = useState("");
  const [adminBookingTutorId, setAdminBookingTutorId] = useState("");
  const [adminBookingSubject, setAdminBookingSubject] = useState("");
  const [adminBookingTopic, setAdminBookingTopic] = useState("");
  const [adminBookingDate, setAdminBookingDate] = useState("");
  const [isCreatingAdminBooking, setIsCreatingAdminBooking] = useState(false);
  const [approvedTutorSearch, setApprovedTutorSearch] = useState("");
  const [pendingTutorSearch, setPendingTutorSearch] = useState("");
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [loadingPayouts, setLoadingPayouts] = useState(false);
  const [expandedTutorId, setExpandedTutorId] = useState<string | null>(null);
  const [selectedPayoutSubject, setSelectedPayoutSubject] = useState<Record<string, string>>({});
  const [coursePayments, setCoursePayments] = useState<any[]>([]);
  const [loadingCoursePayments, setLoadingCoursePayments] = useState(false);
  const [selectedTutorForDetail, setSelectedTutorForDetail] = useState<any | null>(null);
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false);
  const [selectedStudentForDetail, setSelectedStudentForDetail] = useState<any | null>(null);
  const [isStudentDetailDialogOpen, setIsStudentDetailDialogOpen] = useState(false);
  const [isEditingStudentProfile, setIsEditingStudentProfile] = useState(false);
  const [editStudentName, setEditStudentName] = useState("");
  const [editStudentEmail, setEditStudentEmail] = useState("");
  const [editStudentPhone, setEditStudentPhone] = useState("");
  const [editStudentClass, setEditStudentClass] = useState("");
  const [editStudentBoard, setEditStudentBoard] = useState("");
  const [editStudentOtherBoard, setEditStudentOtherBoard] = useState("");
  const [editStudentState, setEditStudentState] = useState("");
  const [editStudentOrParent, setEditStudentOrParent] = useState("Student");
  const [editStudentChildName, setEditStudentChildName] = useState("");
  const [editStudentInterestedSubject, setEditStudentInterestedSubject] = useState("");
  const [editStudentTimezone, setEditStudentTimezone] = useState("Asia/Kolkata");
  const [editStudentHeardAboutUs, setEditStudentHeardAboutUs] = useState("");
  const [isSavingStudentProfile, setIsSavingStudentProfile] = useState(false);
  const [studentAdminNote, setStudentAdminNote] = useState("");
  const [isSavingStudentAdminNote, setIsSavingStudentAdminNote] = useState(false);
  const [selectedAssessmentPayment, setSelectedAssessmentPayment] = useState<any | null>(null);
  const [isAnswersDialogOpen, setIsAnswersDialogOpen] = useState(false);
  const [editedScores, setEditedScores] = useState<Record<string, number>>({});
  const [isSavingScores, setIsSavingScores] = useState(false);

  // Edit Profile States
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editPhoto, setEditPhoto] = useState("");
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const directPhotoInputRef = useRef<HTMLInputElement>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editTimezone, setEditTimezone] = useState("Asia/Kolkata");
  const [editCategory, setEditCategory] = useState("Academic");
  const [editCity, setEditCity] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editGoogleMapsUrl, setEditGoogleMapsUrl] = useState("");
  const [editGoogleMeetLink, setEditGoogleMeetLink] = useState("");
  const [editMode, setEditMode] = useState("Online");
  const [editQualification, setEditQualification] = useState("");
  const [editExperience, setEditExperience] = useState<number | string>(0);
  const [editBio, setEditBio] = useState("");
  const [editSubjectRates, setEditSubjectRates] = useState<{ subject: string; rate: number }[]>([]);
  const [editClassesTaught, setEditClassesTaught] = useState<string[]>([]);
  const [editBoardsTaught, setEditBoardsTaught] = useState<string[]>([]);
  const [editLanguages, setEditLanguages] = useState<string[]>([]);
  const [editOtherLanguageText, setEditOtherLanguageText] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Rejection Dialog States
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState(false);
  const [rejectTutorId, setRejectTutorId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);

  // New States for Admin booking details and support messages
  const [activeTab, setActiveTab] = useState(() => {
    const saved = sessionStorage.getItem("admin_dashboard_tab");
    if (saved) {
      sessionStorage.removeItem("admin_dashboard_tab");
      return saved;
    }
    return "approvals";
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
      const tabsElement = document.getElementById("admin-tabs-container");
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

  const [activeChatUser, setActiveChatUser] = useState<any | null>(() => {
    const saved = sessionStorage.getItem("active_chat_user");
    if (saved) {
      try {
        sessionStorage.removeItem("active_chat_user");
        return JSON.parse(saved);
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [notificationFetchError, setNotificationFetchError] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [seenNotificationKeys, setSeenNotificationKeys] = useState<string[] | null>(() => {
    try {
      const saved = localStorage.getItem(ADMIN_NOTIFICATION_SEEN_KEY);
      if (!saved) return null;
      const parsed: unknown = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed.filter((key): key is string => typeof key === "string") : null;
    } catch (error) {
      console.error("Failed to load saved admin notifications:", error);
      return null;
    }
  });
  const seenNotificationKeysRef = useRef(seenNotificationKeys);
  const notificationsOpenRef = useRef(false);
  const [selectedBookingForDetail, setSelectedBookingForDetail] = useState<any | null>(null);
  const [isBookingDetailDialogOpen, setIsBookingDetailDialogOpen] = useState(false);
  const [verificationDemoTiming, setVerificationDemoTiming] = useState("");
  const [isBookingDemo, setIsBookingDemo] = useState(false);
  const [reschedulingBooking, setReschedulingBooking] = useState<any | null>(null);
  const [isRescheduleDialogOpen, setIsRescheduleDialogOpen] = useState(false);
  const [isSendingProfileEmails, setIsSendingProfileEmails] = useState(false);
  const [isSendingReferralEmails, setIsSendingReferralEmails] = useState(false);
  const [bookingToComplete, setBookingToComplete] = useState<{
    id: string;
    tutorName: string;
    timing?: string;
    subject?: string;
    existingComment?: string;
  } | null>(null);
  const [adminCompletionComment, setAdminCompletionComment] = useState("");
  const [isCompletingBooking, setIsCompletingBooking] = useState(false);

  // Referrals Leaderboard State
  const [referralsLeaderboard, setReferralsLeaderboard] = useState<any[]>([]);
  const [referralsStats, setReferralsStats] = useState<any>(null);
  const [loadingReferrals, setLoadingReferrals] = useState(false);
  const [referralSearch, setReferralSearch] = useState("");
  const [referralRoleFilter, setReferralRoleFilter] = useState<"all" | "tutor" | "student">("all");
  const [referralSortBy, setReferralSortBy] = useState<"successful" | "invited" | "earnings">("successful");
  const [referralOnlyActive, setReferralOnlyActive] = useState(false);
  const [selectedReferrerForDetail, setSelectedReferrerForDetail] = useState<any | null>(null);
  const [isReferrerDetailDialogOpen, setIsReferrerDetailDialogOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const saveSeenNotificationKeys = useCallback((keys: string[]) => {
    const updatedKeys = Array.from(new Set([...(seenNotificationKeysRef.current || []), ...keys])).slice(-500);
    seenNotificationKeysRef.current = updatedKeys;
    setSeenNotificationKeys(updatedKeys);
    try {
      localStorage.setItem(ADMIN_NOTIFICATION_SEEN_KEY, JSON.stringify(updatedKeys));
    } catch (error) {
      console.error("Failed to save admin notification state:", error);
    }
  }, []);

  const handleNotificationsOpenChange = (open: boolean) => {
    notificationsOpenRef.current = open;
    setIsNotificationsOpen(open);
    if (open && seenNotificationKeysRef.current !== null) {
      saveSeenNotificationKeys(notifications.map((notification) => notification.key));
    }
  };

  const handleNotificationClick = (notification: AdminNotification) => {
    setActiveTab(notification.tab);
    setIsNotificationsOpen(false);
    notificationsOpenRef.current = false;
    saveSeenNotificationKeys(notifications.map((item) => item.key));
  };

  const unreadNotificationsCount = notifications.filter(
    (notification) => !seenNotificationKeys?.includes(notification.key)
  ).length;

  useEffect(() => {
    let isMounted = true;

    const fetchNotifications = async () => {
      if (document.hidden) return;

      try {
        const [studentsResponse, bookingsResponse, serviceRequestsResponse] = await Promise.all([
          axios.get(`${API_URL}/dashboard/admin/students`, { headers: { "x-skip-network-alert": "true" } }),
          axios.get(`${API_URL}/dashboard/admin/bookings`, { headers: { "x-skip-network-alert": "true" } }),
          axios.get(`${API_URL}/custom-service`, { headers: { "x-skip-network-alert": "true" } }),
        ]);

        if (!Array.isArray(studentsResponse.data) || !Array.isArray(bookingsResponse.data)) {
          throw new Error("Admin notification data was returned in an unexpected format.");
        }

        const serviceRequests = Array.isArray(serviceRequestsResponse.data?.requests)
          ? serviceRequestsResponse.data.requests
          : Array.isArray(serviceRequestsResponse.data)
            ? serviceRequestsResponse.data
            : null;
        if (!serviceRequests) {
          throw new Error("Custom service notifications were returned in an unexpected format.");
        }

        if (!isMounted) return;
        const nextNotifications = buildAdminNotifications(
          studentsResponse.data,
          bookingsResponse.data,
          serviceRequests,
        );
        setNotifications(nextNotifications);
        setNotificationFetchError(false);

        if (seenNotificationKeysRef.current === null || notificationsOpenRef.current) {
          saveSeenNotificationKeys(nextNotifications.map((notification) => notification.key));
        }
      } catch (error) {
        console.error("Failed to refresh admin notifications:", error);
        if (isMounted) setNotificationFetchError(true);
      }
    };

    void fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [saveSeenNotificationKeys]);

  const fetchReferralsLeaderboard = async () => {
    try {
      setLoadingReferrals(true);
      const res = await axios.get(`${API_URL}/dashboard/admin/referrals-leaderboard`);
      setReferralsLeaderboard(res.data.leaderboard || []);
      setReferralsStats(res.data.stats || null);
    } catch (err) {
      console.error("Failed to load referrals leaderboard:", err);
    } finally {
      setLoadingReferrals(false);
    }
  };

  const handleCopyReferralCode = (code: string) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast.success(`Referral code "${code}" copied!`);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const filteredAndSortedReferrals = referralsLeaderboard
    .filter((r) => {
      if (referralRoleFilter !== "all" && r.role !== referralRoleFilter) {
        return false;
      }
      if (referralOnlyActive && (r.invitedCount || 0) === 0) {
        return false;
      }
      if (referralSearch.trim() !== "") {
        const query = referralSearch.toLowerCase().trim();
        const matchesName = (r.name || "").toLowerCase().includes(query);
        const matchesEmail = (r.email || "").toLowerCase().includes(query);
        const matchesPhone = (r.phone || "").toLowerCase().includes(query);
        const matchesCode = (r.referralCode || "").toLowerCase().includes(query);
        const matchesCity = (r.city || "").toLowerCase().includes(query);
        return matchesName || matchesEmail || matchesPhone || matchesCode || matchesCity;
      }
      return true;
    })
    .sort((a, b) => {
      if (referralSortBy === "successful") {
        if (b.completedCount !== a.completedCount) return b.completedCount - a.completedCount;
        if (b.invitedCount !== a.invitedCount) return b.invitedCount - a.invitedCount;
        return (b.totalEarnings || 0) - (a.totalEarnings || 0);
      } else if (referralSortBy === "invited") {
        if (b.invitedCount !== a.invitedCount) return b.invitedCount - a.invitedCount;
        if (b.completedCount !== a.completedCount) return b.completedCount - a.completedCount;
        return (b.totalEarnings || 0) - (a.totalEarnings || 0);
      } else if (referralSortBy === "earnings") {
        if ((b.totalEarnings || 0) !== (a.totalEarnings || 0)) return (b.totalEarnings || 0) - (a.totalEarnings || 0);
        if (b.completedCount !== a.completedCount) return b.completedCount - a.completedCount;
        return b.invitedCount - a.invitedCount;
      }
      return 0;
    });

  const handleDownloadReferralsCSV = () => {
    if (filteredAndSortedReferrals.length === 0) {
      toast.error("No referral leaderboard data available to export");
      return;
    }

    const headers = [
      "Rank",
      "Name",
      "Role",
      "Email",
      "Phone",
      "Referral Code",
      "Total Invites (Sign-ups)",
      "Successful Referrals (Completed Regular Class)",
      "Conversion Rate (%)",
      "Total Rewards Earned (INR)"
    ];

    const rows = filteredAndSortedReferrals.map((r, index) => {
      const rank = index + 1;
      const name = `"${(r.name || "").replace(/"/g, '""')}"`;
      const role = r.role ? r.role.toUpperCase() : "STUDENT";
      const email = `"${(r.email || "").replace(/"/g, '""')}"`;
      const phone = `"\t${(r.phone || "").replace(/"/g, '""')}"`;
      const code = `"${(r.referralCode || "").replace(/"/g, '""')}"`;
      const invited = r.invitedCount ?? 0;
      const completed = r.completedCount ?? 0;
      const conversion = `${r.conversionRate ?? 0}%`;
      const earnings = r.totalEarnings ?? 0;

      return [rank, name, role, email, phone, code, invited, completed, conversion, earnings].join(",");
    });

    const csvContent = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `referrals_leaderboard_${referralRoleFilter}_${new Date().toISOString().slice(0, 10)}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Referrals leaderboard exported successfully!");
  };

  const handleSendReferralEmails = async () => {
    if (!window.confirm("Send Referral Program introduction emails to ALL registered tutors?")) {
      return;
    }

    try {
      setIsSendingReferralEmails(true);
      toast.loading("Sending referral program emails to all tutors...");
      const res = await axios.post(`${API_URL}/dashboard/admin/send-referral-emails`, {});
      toast.dismiss();
      toast.success(`Referral email process completed! Sent: ${res.data.successCount}, Failed: ${res.data.failCount}`);
    } catch (err: any) {
      toast.dismiss();
      toast.error(err.response?.data?.error || "Failed to send referral emails");
    } finally {
      setIsSendingReferralEmails(false);
    }
  };

  const handleSendProfileEmails = async () => {
    if (!window.confirm("Send Board, Class & Profile completion reminder emails to all members with incomplete profiles?")) {
      return;
    }
    try {
      setIsSendingProfileEmails(true);
      toast.loading("Sending profile reminder emails to all members with incomplete profiles...");
      const res = await axios.post(`${API_URL}/dashboard/admin/send-profile-emails`, { onlyIncomplete: true });
      toast.dismiss();
      toast.success(`Profile emails dispatched! Sent: ${res.data.successCount}, Skipped: ${res.data.results?.filter((r: any) => r.status === 'skipped').length || 0}`);
    } catch (err: any) {
      toast.dismiss();
      toast.error(err.response?.data?.error || "Failed to send profile reminder emails");
    } finally {
      setIsSendingProfileEmails(false);
    }
  };

  const handleDownloadTutorsCSV = () => {
    if (tutors.length === 0) {
      toast.error("No tutor data available to download");
      return;
    }

    const headers = ["Name", "Phone Number", "Referral Code"];
    const rows = tutors.map(t => {
      const name = t.name || t.userId?.full_name || "";
      const phone = t.phone || t.userId?.phone || "";
      const code = t.referralCode || "";

      const escapedName = `"${name.replace(/"/g, '""')}"`;
      const escapedPhone = `"\t${phone.replace(/"/g, '""')}"`;
      const escapedCode = `"${code.replace(/"/g, '""')}"`;

      return [escapedName, escapedPhone, escapedCode].join(",");
    });

    const csvContent = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `tutors_referral_codes_${new Date().toISOString().slice(0, 10)}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Tutors CSV downloaded successfully!");
  };

  const handleViewStudentDetail = (student: any) => {
    setSelectedStudentForDetail(student);
    setIsEditingStudentProfile(false);
    setEditStudentName(student.full_name || "");
    setEditStudentEmail(student.email || "");
    setEditStudentPhone(student.phone || "");
    setEditStudentClass(student.student_class || student.studentClass || "");
    const currentBoard = student.student_board || student.studentBoard || "";
    setEditStudentBoard(STUDENT_BOARD_OPTIONS.includes(currentBoard) ? currentBoard : currentBoard ? "Other" : "");
    setEditStudentOtherBoard(STUDENT_BOARD_OPTIONS.includes(currentBoard) ? "" : currentBoard);
    setEditStudentState(student.student_state || student.studentState || "");
    setEditStudentOrParent(student.student_or_parent || "Student");
    setEditStudentChildName(student.student_name || "");
    setEditStudentInterestedSubject(student.interested_subject || student.interestedSubject || student.subject || "");
    setEditStudentTimezone(student.timezone || "Asia/Kolkata");
    setEditStudentHeardAboutUs(student.heard_about_us || student.heardAboutUs || "");
    setStudentAdminNote("");
    setIsStudentDetailDialogOpen(true);
  };

  const handleAddStudentAdminNote = async () => {
    if (!selectedStudentForDetail) return;
    const studentId = selectedStudentForDetail._id || selectedStudentForDetail.id;
    const text = studentAdminNote.trim();
    if (!studentId || !text) return;

    setIsSavingStudentAdminNote(true);
    try {
      const res = await axios.post(`${API_URL}/dashboard/admin/students/${studentId}/notes`, { text });
      const updatedNotes: StudentAdminNote[] = [...(selectedStudentForDetail.adminNotes || []), res.data.note];
      setStudents(prev => prev.map(student =>
        (student._id || student.id) === studentId ? { ...student, adminNotes: updatedNotes } : student
      ));
      setSelectedStudentForDetail(prev =>
        prev && (prev._id || prev.id) === studentId ? { ...prev, adminNotes: updatedNotes } : prev
      );
      setStudentAdminNote("");
      toast.success("Student note saved.");
    } catch (err: any) {
      console.error("Error saving student note:", err);
      toast.error(err.response?.data?.message || err.message || "Failed to save student note");
    } finally {
      setIsSavingStudentAdminNote(false);
    }
  };

  const handleSaveStudentDetail = async () => {
    if (!selectedStudentForDetail) return;
    const studentId = selectedStudentForDetail._id || selectedStudentForDetail.id;
    if (!studentId) return;

    if (!editStudentName.trim()) {
      toast.error("Full name is required");
      return;
    }

    if (!editStudentEmail.trim()) {
      toast.error("Email address is required");
      return;
    }

    if (editStudentBoard === "State" && !editStudentState.trim()) {
      toast.error("Please enter the student's state");
      return;
    }

    if (editStudentBoard === "Other" && !editStudentOtherBoard.trim()) {
      toast.error("Please specify the student's school board");
      return;
    }

    let cleanPhone = editStudentPhone.trim();
    if (cleanPhone) {
      const parsed = parsePhoneString(cleanPhone);
      const phoneCheck = validatePhoneInput(parsed.dialCode, parsed.nationalNumber);
      if (!phoneCheck.isValid) {
        toast.error(phoneCheck.error || "Please enter a valid mobile number.");
        return;
      }
      cleanPhone = phoneCheck.fullPhone;
    }

    setIsSavingStudentProfile(true);
    try {
      const payload = {
        full_name: editStudentName.trim(),
        email: editStudentEmail.trim().toLowerCase(),
        phone: cleanPhone,
        student_class: editStudentClass,
        student_board: editStudentBoard === "Other" ? editStudentOtherBoard.trim() : editStudentBoard,
        student_state: editStudentBoard === "State" ? editStudentState.trim() : "",
        student_or_parent: editStudentOrParent,
        student_name: editStudentOrParent === "Parent" ? editStudentChildName.trim() : "",
        interested_subject: editStudentInterestedSubject.trim(),
        timezone: editStudentTimezone,
        heard_about_us: editStudentHeardAboutUs
      };

      const res = await axios.put(`${API_URL}/dashboard/admin/students/${studentId}`, payload);
      const updatedStudent = res.data.student || { ...selectedStudentForDetail, ...payload };

      toast.success("Student profile updated successfully!");

      // Update list state
      setStudents(prev => prev.map(s => ((s._id && s._id === studentId) || s.id === studentId) ? { ...s, ...updatedStudent } : s));

      // Update selected student detail state
      setSelectedStudentForDetail((prev: any) => prev ? { ...prev, ...updatedStudent } : null);

      setIsEditingStudentProfile(false);
    } catch (err: any) {
      console.error("Error updating student profile:", err);
      toast.error(err.response?.data?.message || err.message || "Failed to update student profile");
    } finally {
      setIsSavingStudentProfile(false);
    }
  };

  const handleViewTutorDetail = (tutor: any) => {
    setSelectedTutorForDetail(tutor);
    setIsEditingProfile(false);
    setEditPhoto(tutor.photo || tutor.avatar || tutor.userId?.avatar || "");
    setEditName(tutor.name || "");
    setEditPhone(tutor.phone || "");
    setEditTimezone(tutor.timezone || "Asia/Kolkata");
    setEditCategory(tutor.category || "Academic");
    setEditCity(tutor.city || "");
    setEditAddress(tutor.address || "");
    setEditGoogleMapsUrl(tutor.googleMapsUrl || "");
    setEditGoogleMeetLink(tutor.googleMeetLink || "");
    setEditMode(tutor.mode || "Online");
    setEditQualification(tutor.qualification || "");
    setEditExperience(tutor.experience ?? 0);
    setEditBio(tutor.bio || "");
    
    const legacyRates = tutor.subjectRates && tutor.subjectRates.length > 0
      ? tutor.subjectRates
      : (tutor.subjects || []).map((sub: string) => ({ subject: sub, rate: tutor.hourlyRate || 300 }));
    setEditSubjectRates(legacyRates);
    
    setEditClassesTaught(tutor.classesTaught || []);
    setEditBoardsTaught(tutor.boardsTaught || []);
    setEditLanguages(tutor.languages || []);
    setEditOtherLanguageText("");
    
    setIsDetailDialogOpen(true);
  };

  const handleUploadTutorPhoto = async (e: React.ChangeEvent<HTMLInputElement>, isDirectSave: boolean = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Photo file size must be less than 5MB");
      return;
    }

    const formData = new FormData();
    formData.append("photo", file);

    try {
      setIsUploadingPhoto(true);
      toast.loading("Uploading tutor profile picture...");
      const uploadRes = await axios.post(`${API_URL}/upload/photo`, formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      toast.dismiss();
      const newPhotoUrl = uploadRes.data.url;
      setEditPhoto(newPhotoUrl);

      if (isDirectSave && selectedTutorForDetail) {
        // Immediately save to backend when changed from view mode
        await axios.put(`${API_URL}/tutors/${selectedTutorForDetail.id}/profile`, {
          photo: newPhotoUrl
        });
        const userId = selectedTutorForDetail.userId?._id || selectedTutorForDetail.userId;
        if (userId) {
          await axios.put(`${API_URL}/auth/profile/${userId}`, {
            avatar: newPhotoUrl,
            photo: newPhotoUrl
          });
        }

        setTutors(prev => prev.map(t => t.id === selectedTutorForDetail.id ? { 
          ...t, 
          photo: newPhotoUrl, 
          avatar: newPhotoUrl,
          userId: t.userId ? (typeof t.userId === 'object' ? { ...t.userId, avatar: newPhotoUrl } : t.userId) : t.userId
        } : t));
        setSelectedTutorForDetail(prev => prev ? { 
          ...prev, 
          photo: newPhotoUrl, 
          avatar: newPhotoUrl,
          userId: prev.userId ? (typeof prev.userId === 'object' ? { ...prev.userId, avatar: newPhotoUrl } : prev.userId) : prev.userId
        } : null);
        toast.success("Tutor profile picture updated successfully!");
      } else {
        toast.success("Profile photo uploaded! Click 'Save Changes' to apply.");
      }
    } catch (err: any) {
      toast.dismiss();
      console.error("Photo upload failed:", err);
      toast.error(err.response?.data?.message || "Failed to upload profile picture");
    } finally {
      setIsUploadingPhoto(false);
      if (e.target) e.target.value = "";
    }
  };

  const handleMessageTutor = (tutor: any) => {
    if (!tutor) return;
    const tutorUserId = tutor?.userId?._id 
      ? tutor.userId._id.toString() 
      : (typeof tutor?.userId === "string" 
          ? tutor.userId 
          : (tutor?.userId?.id || (tutor?.userId ? tutor.userId.toString() : null)));

    if (!tutorUserId) {
      toast.error(`User account not found for tutor ${tutor.name || ""}.`);
      return;
    }

    const chatUserData = {
      id: tutorUserId,
      full_name: tutor.name || tutor.userId?.full_name || "Tutor",
      email: tutor.email || tutor.userId?.email || "",
      role: "tutor",
      avatar: tutor.photo || tutor.avatar || tutor.userId?.avatar || "",
      tutorProfileId: tutor.id || tutor._id?.toString() || null
    };

    sessionStorage.setItem("active_chat_user_id", tutorUserId);
    sessionStorage.setItem("active_chat_user", JSON.stringify(chatUserData));
    setActiveChatUserId(tutorUserId);
    setActiveChatUser(chatUserData);
    setActiveTab("messages");
    setIsDetailDialogOpen(false);
    toast.success(`Opening conversation with tutor ${tutor.name || "Tutor"}`);
  };

  const handleSaveTutorProfile = async () => {
    if (!selectedTutorForDetail) return;
    
    if (!editName.trim()) {
      toast.error("Name is required");
      return;
    }
    
    try {
      setIsSavingProfile(true);
      
      const userId = selectedTutorForDetail.userId?._id || selectedTutorForDetail.userId;
      if (!userId) {
        toast.error("User ID associated with tutor not found.");
        setIsSavingProfile(false);
        return;
      }
      
      // Update User collection
      await axios.put(`${API_URL}/auth/profile/${userId}`, {
        full_name: editName.trim(),
        phone: editPhone.trim(),
        timezone: editTimezone,
        avatar: editPhoto
      });
      
      // Update Tutor collection
      const payload = {
        photo: editPhoto,
        bio: editBio,
        qualification: editQualification,
        experience: Number(editExperience),
        address: editAddress,
        googleMapsUrl: editGoogleMapsUrl,
        googleMeetLink: editGoogleMeetLink,
        mode: editMode,
        category: editCategory,
        subjectRates: editSubjectRates.map(sr => ({ ...sr, subject: formatSubjectName(sr.subject) })),
        classesTaught: editClassesTaught,
        boardsTaught: editBoardsTaught,
        languages: editLanguages,
        timezone: editTimezone,
        city: editCity
      };
      
      const res = await axios.put(`${API_URL}/tutors/${selectedTutorForDetail.id}/profile`, payload);
      
      toast.success("Tutor profile updated successfully!");
      
      // Update local state in the list
      setTutors(prev => prev.map(t => t.id === selectedTutorForDetail.id ? { 
        ...t, 
        ...res.data, 
        name: editName.trim(), 
        phone: editPhone.trim(), 
        photo: editPhoto,
        avatar: editPhoto,
        email: selectedTutorForDetail.email 
      } : t));
      
      // Update selected tutor detail in modal
      setSelectedTutorForDetail({ 
        ...selectedTutorForDetail, 
        ...res.data, 
        name: editName.trim(), 
        phone: editPhone.trim(),
        photo: editPhoto,
        avatar: editPhoto
      });
      
      setIsEditingProfile(false);
    } catch (error: any) {
      console.error("Error saving tutor profile:", error);
      toast.error(error.response?.data?.message || "Failed to update tutor profile");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleViewBookingDetail = (booking: any) => {
    setSelectedBookingForDetail(booking);
    setIsBookingDetailDialogOpen(true);
  };

  const formatDemoTiming = (val: string) => {
    if (!val) return "";
    const d = new Date(val);
    const dateStr = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const timeStr = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    return `${dateStr} at ${timeStr}`;
  };

  const handleBookVerificationDemo = async () => {
    if (!selectedTutorForDetail) return;
    if (!verificationDemoTiming) {
      toast.error("Please select a date and time for the demo class.");
      return;
    }
    
    const d = new Date(verificationDemoTiming);
    if (d < new Date()) {
      toast.error("You cannot book a demo class in the past.");
      return;
    }

    try {
      setIsBookingDemo(true);
      const timingStr = formatDemoTiming(verificationDemoTiming);
      await axios.post(`${API_URL}/tutors/${selectedTutorForDetail.id}/book-verification-demo`, {
        timing: timingStr,
        utcTiming: d.toISOString()
      });
      toast.success("Verification demo class booked successfully! A request has been sent to the tutor.");
      setVerificationDemoTiming("");
      fetchTutors();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to book verification demo class");
    } finally {
      setIsBookingDemo(false);
    }
  };

  const handleViewAnswers = (payment: any) => {
    setSelectedAssessmentPayment(payment);
    setEditedScores(payment.assessmentQuestionScores || {});
    setIsAnswersDialogOpen(true);
  };

  const handleSaveScores = async () => {
    if (!selectedAssessmentPayment) return;
    try {
      setIsSavingScores(true);
      const res = await axios.post(`${API_URL}/payments/assessment/${selectedAssessmentPayment._id}/update-score`, {
        questionScores: editedScores
      });
      toast.success("Assessment scores updated successfully!");
      setCoursePayments(prev => prev.map(p => p._id === selectedAssessmentPayment._id ? { ...p, assessmentScore: res.data.score, assessmentQuestionScores: res.data.questionScores } : p));
      setSelectedAssessmentPayment(prev => prev ? { ...prev, assessmentScore: res.data.score, assessmentQuestionScores: res.data.questionScores } : null);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to update scores");
    } finally {
      setIsSavingScores(false);
    }
  };

  const fetchPayouts = async () => {
    try {
      setLoadingPayouts(true);
      const res = await axios.get(`${API_URL}/dashboard/admin/payouts`);
      setPayouts(res.data);
    } catch (err) {
      toast.error("Failed to load payout calculations");
    } finally {
      setLoadingPayouts(false);
    }
  };

  const fetchCoursePayments = async () => {
    try {
      setLoadingCoursePayments(true);
      const res = await axios.get(`${API_URL}/dashboard/admin/course-payments`);
      setCoursePayments(res.data);
    } catch (err) {
      toast.error("Failed to load platform course payments");
    } finally {
      setLoadingCoursePayments(false);
    }
  };

  const handleAdminStudentRegistration = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) {
      toast.error("Your admin session has expired. Please sign in again.");
      return;
    }
    if (adminStudentPassword.length < 8) {
      toast.error("Password must be at least 8 characters long.");
      return;
    }
    if (adminStudentBoard === "Other" && !adminStudentOtherBoard.trim()) {
      toast.error("Please specify the student's school board.");
      return;
    }

    setIsRegisteringAdminStudent(true);
    try {
      const response = await axios.post(
        `${API_URL}/dashboard/admin/students`,
        {
          full_name: adminStudentName,
          email: adminStudentEmail,
          phone: adminStudentPhone,
          password: adminStudentPassword,
          student_class: adminStudentClass,
          student_board: adminStudentBoard === "Other" ? adminStudentOtherBoard.trim() : adminStudentBoard,
          interested_subject: adminStudentSubject,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const student = response.data.student;
      setStudents((currentStudents) => [student, ...currentStudents]);
      setAdminBookingStudentId(student._id || student.id);
      setAdminStudentName("");
      setAdminStudentEmail("");
      setAdminStudentPhone("");
      setAdminStudentPassword("");
      setAdminStudentClass("");
      setAdminStudentBoard("");
      setAdminStudentOtherBoard("");
      setAdminStudentSubject("");
      setActiveAdminStudentAction("book");
      toast.success("Student account registered. You can now book them with a tutor.");
    } catch (error) {
      const message = axios.isAxiosError(error) && typeof error.response?.data?.message === "string"
        ? error.response.data.message
        : "Failed to register student.";
      toast.error(message);
    } finally {
      setIsRegisteringAdminStudent(false);
    }
  };

  const handleAdminStudentBooking = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) {
      toast.error("Your admin session has expired. Please sign in again.");
      return;
    }
    const scheduledAt = new Date(adminBookingDate);
    if (!adminBookingStudentId || !adminBookingTutorId || !adminBookingSubject.trim() || !adminBookingDate || Number.isNaN(scheduledAt.getTime())) {
      toast.error("Select a student and tutor, and enter a subject and valid booking time.");
      return;
    }
    if (scheduledAt <= new Date()) {
      toast.error("Booking time must be in the future.");
      return;
    }

    setIsCreatingAdminBooking(true);
    try {
      const response = await axios.post(
        `${API_URL}/dashboard/admin/bookings`,
        {
          studentId: adminBookingStudentId,
          tutorId: adminBookingTutorId,
          subject: adminBookingSubject.trim(),
          topicToLearn: adminBookingTopic.trim(),
          timing: format(scheduledAt, "MMMM do, yyyy 'at' h:mm a"),
          utcTiming: scheduledAt.toISOString(),
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setBookings((currentBookings) => [response.data.booking, ...currentBookings]);
      setAdminBookingSubject("");
      setAdminBookingTopic("");
      setAdminBookingDate("");
      toast.success("Student booked with tutor successfully.");
    } catch (error) {
      const message = axios.isAxiosError(error) && typeof error.response?.data?.message === "string"
        ? error.response.data.message
        : "Failed to book student with tutor.";
      toast.error(message);
    } finally {
      setIsCreatingAdminBooking(false);
    }
  };

  const fetchTutors = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_URL}/tutors`);
      setTutors(res.data);
      const studentRes = await axios.get(`${API_URL}/dashboard/admin/students`);
      setStudents(studentRes.data);
      const bookingsRes = await axios.get(`${API_URL}/dashboard/admin/bookings`);
      setBookings(bookingsRes.data);
      dispatch(fetchAdminStats());
      
      // Fetch payouts, course payments, and referrals leaderboard in the background
      fetchPayouts();
      fetchCoursePayments();
      fetchReferralsLeaderboard();
    } catch (err) {
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTutors();
    dispatch(fetchAdminStats());
    fetchReferralsLeaderboard();
  }, [dispatch]);

  // Poll for unread support messages
  useEffect(() => {
    if (!user?.id) return;
    
    const fetchUnreadCount = async () => {
      if (document.hidden) return;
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
    const interval = setInterval(fetchUnreadCount, 25000);
    return () => clearInterval(interval);
  }, [user?.id]);

  useEffect(() => {
    if (activeTab === "messages") {
      setUnreadMessagesCount(0);
    }
  }, [activeTab]);

  const pendingTutors = tutors.filter((t) => t.status === "pending");
  const approvedTutors = tutors.filter((t) => t.status === "approved");

  const matchesTutorSearch = (tutor: any, search: string) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase().trim();

    const name = String(tutor.name || tutor.full_name || "").toLowerCase();
    const email = String(tutor.email || tutor.userId?.email || "").toLowerCase();
    const phone = String(tutor.phone || tutor.userId?.phone || "").toLowerCase();
    const city = String(tutor.city || "").toLowerCase();
    const pincode = String(tutor.pincode || "").toLowerCase();
    const category = String(tutor.category || "").toLowerCase();
    const qualification = String(tutor.qualification || "").toLowerCase();
    const bio = String(tutor.bio || "").toLowerCase();
    const hearAboutUs = String(tutor.hearAboutUs || "").toLowerCase();
    const address = String(tutor.address || "").toLowerCase();
    const mode = String(tutor.mode || "").toLowerCase();
    const experience = String(tutor.experience || "").toLowerCase();
    const status = String(tutor.status || "").toLowerCase();

    const subjects = Array.isArray(tutor.subjects) ? tutor.subjects.join(" ").toLowerCase() : "";
    const classesTaught = Array.isArray(tutor.classesTaught) ? tutor.classesTaught.join(" ").toLowerCase() : "";
    const boardsTaught = Array.isArray(tutor.boardsTaught) ? tutor.boardsTaught.join(" ").toLowerCase() : "";

    return (
      name.includes(q) ||
      email.includes(q) ||
      phone.includes(q) ||
      city.includes(q) ||
      pincode.includes(q) ||
      category.includes(q) ||
      qualification.includes(q) ||
      bio.includes(q) ||
      hearAboutUs.includes(q) ||
      address.includes(q) ||
      mode.includes(q) ||
      experience.includes(q) ||
      status.includes(q) ||
      subjects.includes(q) ||
      classesTaught.includes(q) ||
      boardsTaught.includes(q)
    );
  };

  const filteredPendingTutors = pendingTutors.filter((t) => matchesTutorSearch(t, pendingTutorSearch));
  const adminCandidateDictionary = useMemo(() => {
    const subjects = Array.from(new Set(tutors.flatMap((t: any) => t.subjects || []).filter(Boolean))) as string[];
    const cities = Array.from(new Set(tutors.map((t: any) => t.city).filter(Boolean))) as string[];
    const names = tutors.map((t: any) => t.name || t.full_name).filter(Boolean) as string[];
    return { subjects, cities, names };
  }, [tutors]);

  const approvedTutorSearchSuggestion = useMemo(() => {
    if (!approvedTutorSearch || approvedTutorSearch.trim().length < 3) return null;
    return getSpellingSuggestion(approvedTutorSearch, adminCandidateDictionary);
  }, [approvedTutorSearch, adminCandidateDictionary]);

  const pendingTutorSearchSuggestion = useMemo(() => {
    if (!pendingTutorSearch || pendingTutorSearch.trim().length < 3) return null;
    return getSpellingSuggestion(pendingTutorSearch, adminCandidateDictionary);
  }, [pendingTutorSearch, adminCandidateDictionary]);

  const filteredApprovedTutors = approvedTutors.filter((t) => matchesTutorSearch(t, approvedTutorSearch));

  const enrolledBookings = bookings.filter((b) => (b.status === "enrolled" || b.status === "completed") && (b.amountPaid || 0) > 0);
  const studentBookings = bookings.filter((b) => b.subject !== "Verification Demo Class");
  const verificationDemos = bookings.filter((b) => b.subject === "Verification Demo Class");

  const totalPlatformRevenue = enrolledBookings.reduce((acc, curr) => acc + (curr.amountPaid || 0), 0);

  const downloadTutorsCSV = () => {
    if (!approvedTutors || approvedTutors.length === 0) {
      toast.error("No tutors available to download.");
      return;
    }

    const headers = [
      "Name",
      "Email",
      "Phone",
      "Category",
      "City",
      "Pincode",
      "Referral Source",
      "Subjects",
      "Boards",
      "Classes",
      "Status",
      "Verified",
      "Featured",
      "Joined Date",
    ];

    const escapeCSV = (value: any) => {
      if (value === null || value === undefined) {
        return "";
      }
      const text = Array.isArray(value) ? value.join(", ") : String(value);
      return `"${text.replace(/"/g, '""')}"`;
    };

    const rows = approvedTutors.map((tutor) => [
      tutor.name,
      tutor.email,
      tutor.phone,
      tutor.category,
      tutor.city,
      tutor.pincode,
      tutor.hearAboutUs,
      tutor.subjects,
      tutor.boardsTaught,
      tutor.classesTaught,
      tutor.status,
      tutor.isVerified ? "Yes" : "No",
      tutor.isFeatured ? "Yes" : "No",
      tutor.createdAt ? new Date(tutor.createdAt).toLocaleDateString() : "",
    ]);

    const csvContent = [
      headers.map(escapeCSV).join(","),
      ...rows.map((row) => row.map(escapeCSV).join(",")),
    ].join("\r\n");

    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `approved_tutors_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Tutors CSV downloaded successfully!");
  };

  const downloadStudentsCSV = () => {
    if (!students || students.length === 0) {
      toast.error("No students available to download.");
      return;
    }

    const headers = [
      "Student ID",
      "Full Name",
      "Email",
      "Contact",
      "Board",
      "Joined Date",
    ];

    const escapeCSV = (value: any) => {
      if (value === null || value === undefined) {
        return "";
      }
      const text = String(value);
      return `"${text.replace(/"/g, '""')}"`;
    };

    const rows = students.map((student) => [
      student._id || student.id,
      student.full_name,
      student.email,
      student.phone,
      (() => {
        const board = student.student_board || student.studentBoard;
        const state = student.student_state || student.studentState;
        return board === "State" && state ? `${board} (${state})` : board;
      })(),
      student.createdAt ? new Date(student.createdAt).toLocaleDateString() : "",
    ]);

    const csvContent = [
      headers.map(escapeCSV).join(","),
      ...rows.map((row) => row.map(escapeCSV).join(",")),
    ].join("\r\n");

    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `registered_students_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Students CSV downloaded successfully!");
  };

  const handleApproval = async (tutorId: string, status: "approved" | "rejected") => {
    if (status === "rejected") {
      setRejectTutorId(tutorId);
      setRejectionReason("");
      setIsRejectDialogOpen(true);
      return;
    }

    try {
      await axios.put(`${API_URL}/tutors/${tutorId}/admin`, { status });
      toast.success(`Tutor ${status} successfully!`);
      fetchTutors();
    } catch (err) {
      toast.error("Failed to update status");
    }
  };

  const submitRejection = async () => {
    if (!rejectTutorId || !rejectionReason.trim()) {
      toast.error("Please enter a reason for rejection.");
      return;
    }
    try {
      setIsRejecting(true);
      await axios.put(`${API_URL}/tutors/${rejectTutorId}/admin`, {
        status: "rejected",
        rejectionReason: rejectionReason.trim(),
      });
      toast.success("Tutor application rejected with reason.");
      setIsRejectDialogOpen(false);
      setRejectTutorId(null);
      setRejectionReason("");
      fetchTutors();
    } catch (err) {
      toast.error("Failed to reject tutor application");
    } finally {
      setIsRejecting(false);
    }
  };

  const toggleFeatured = async (tutor: any) => {
    try {
      await axios.put(`${API_URL}/tutors/${tutor.id}/admin`, { featured: !tutor.featured });
      toast.success(tutor.featured ? "Removed from featured" : "Added to featured");
      fetchTutors();
    } catch (err) {
      toast.error("Failed to update featured status");
    }
  };

  const toggleVerified = async (tutor: any) => {
    try {
      await axios.put(`${API_URL}/tutors/${tutor.id}/admin`, { isVerified: !tutor.isVerified });
      toast.success(tutor.isVerified ? "Removed verified badge" : "Granted verified badge");
      fetchTutors();
    } catch (err) {
      toast.error("Failed to update verification status");
    }
  };

  const handleDeleteTutor = async (tutorId: string, name: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete tutor "${name}" and their associated user login account? This action cannot be undone.`)) {
      return;
    }
    try {
      await axios.delete(`${API_URL}/tutors/${tutorId}/admin`);
      toast.success(`Tutor "${name}" deleted successfully.`);
      fetchTutors();
    } catch (err) {
      toast.error("Failed to delete tutor account");
    }
  };

  const handleDeleteStudent = async (studentId: string, name: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete student "${name}" and their associated booking/payment history? This action cannot be undone.`)) {
      return;
    }
    try {
      await axios.delete(`${API_URL}/dashboard/admin/students/${studentId}`);
      toast.success(`Student "${name}" deleted successfully.`);
      fetchTutors();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to delete student account");
    }
  };

  const handleUpdateBookingStatus = async (bookingId: string, status: string, cancellationReason?: string, adminComment?: string) => {
    try {
      await axios.put(`${API_URL}/tutors/booking/${bookingId}/status`, { 
        status,
        cancellationReason: cancellationReason || (status === 'cancelled' ? 'Cancelled by Admin' : undefined),
        cancelledBy: status === 'cancelled' || status === 'rejected' ? 'Admin' : undefined,
        adminComment
      });
      toast.success(`Booking status updated to ${status} successfully.`);
      fetchTutors();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to update booking status");
    }
  };

  const handleShortlist = async (coursePaymentId: string) => {
    try {
      toast.loading("Shortlisting student and sending email invitation...");
      const res = await axios.post(`${API_URL}/payments/shortlist-student`, { coursePaymentId });
      toast.dismiss();
      toast.success(res.data.message || "Student shortlisted successfully!");
      fetchCoursePayments();
    } catch (err: any) {
      toast.dismiss();
      toast.error(err.response?.data?.message || "Failed to shortlist student");
    }
  };

  const geoStats = adminStats?.geoStats || { North: 0, South: 0, East: 0, West: 0, Unspecified: 0 };
  const topCitiesData = adminStats?.topCities || [];

  const pieData = [
    { name: "North India", value: geoStats.North || 0, color: "#6366f1" },
    { name: "South India", value: geoStats.South || 0, color: "#10b981" },
    { name: "East India", value: geoStats.East || 0, color: "#f59e0b" },
    { name: "West India", value: geoStats.West || 0, color: "#0ea5e9" },
    { name: "Unspecified/Other", value: geoStats.Unspecified || 0, color: "#94a3b8" }
  ].filter(d => d.value > 0);

  return (
    <PageLayout>
      <div className="container py-6 sm:py-10 max-w-7xl min-w-0 w-full overflow-x-hidden">
        <div className="mb-8 sm:mb-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-primary to-indigo-600 bg-clip-text text-transparent">Admin Dashboard</h1>
            <p className="text-xs sm:text-base text-muted-foreground mt-1.5">Manage platform operations, verify tutor credentials, and track ledger analytics.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full md:w-auto">
            <Popover open={isNotificationsOpen} onOpenChange={handleNotificationsOpenChange}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="relative h-9 w-9 shrink-0"
                  aria-label={unreadNotificationsCount > 0 ? `Notifications, ${unreadNotificationsCount} unread` : "Notifications"}
                >
                  <Bell className="h-4 w-4" />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                      {unreadNotificationsCount > 99 ? "99+" : unreadNotificationsCount}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-[calc(100vw-2rem)] max-w-sm p-0">
                <div className="border-b px-4 py-3">
                  <h2 className="font-semibold text-foreground">Notifications</h2>
                  <p className="text-xs text-muted-foreground">New registrations, bookings, and service requests</p>
                </div>
                {notificationFetchError && (
                  <p role="status" className="border-b px-4 py-2 text-xs text-destructive">
                    Could not refresh notifications. We will retry automatically.
                  </p>
                )}
                <div className="max-h-[60vh] overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                      No notifications yet.
                    </p>
                  ) : (
                    notifications.map((notification) => {
                      const isUnread = seenNotificationKeys !== null && !seenNotificationKeys.includes(notification.key);
                      return (
                        <button
                          key={notification.key}
                          type="button"
                          onClick={() => handleNotificationClick(notification)}
                          className={`flex w-full gap-3 border-b px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-secondary/60 ${isUnread ? "bg-primary/5" : ""}`}
                        >
                          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${isUnread ? "bg-primary" : "bg-transparent"}`} />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium text-foreground">{notification.title}</span>
                            <span className="mt-0.5 block text-xs text-muted-foreground">{notification.description}</span>
                            <time
                              className="mt-1 block text-[11px] text-muted-foreground"
                              dateTime={notification.occurredAt}
                            >
                              {formatNotificationDate(notification.occurredAt)}
                            </time>
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </PopoverContent>
            </Popover>
            <Button 
              asChild
              className="h-9 sm:h-10 text-xs sm:text-sm gap-1.5 sm:gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-semibold transition-all duration-300 rounded-lg shadow-sm"
            >
              <Link to="/dashboard/hr">
                <Landmark className="h-4 w-4" />
                HR Payouts Portal
                <ArrowUpRight className="h-3.5 w-3.5 opacity-80" />
              </Link>
            </Button>
            <Button 
              onClick={handleSendProfileEmails} 
              disabled={isSendingProfileEmails} 
              variant="default" 
              className="h-9 sm:h-10 text-xs sm:text-sm gap-1.5 sm:gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition-all duration-300 rounded-lg shadow-sm"
            >
              <Mail className={`h-4 w-4 ${isSendingProfileEmails ? 'animate-bounce' : ''}`} />
              Send Board & Class Reminder Emails
            </Button>
            <Button 
              onClick={handleSendReferralEmails} 
              disabled={isSendingReferralEmails} 
              variant="default" 
              className="h-9 sm:h-10 text-xs sm:text-sm gap-1.5 sm:gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all duration-300 rounded-lg shadow-sm"
            >
              <Sparkles className={`h-4 w-4 ${isSendingReferralEmails ? 'animate-bounce' : ''}`} />
              Send Referral Program Emails
            </Button>
            <Button 
              onClick={handleDownloadTutorsCSV} 
              disabled={loading || tutors.length === 0}
              variant="outline" 
              className="h-9 sm:h-10 text-xs sm:text-sm gap-1.5 sm:gap-2 border-indigo-200/60 hover:bg-indigo-50 hover:text-indigo-700 dark:border-indigo-900/40 dark:hover:bg-indigo-950/20 transition-all duration-300 rounded-lg shadow-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <Activity className="h-4 w-4 animate-spin text-indigo-500" />
              ) : (
                <FileText className="h-4 w-4 text-indigo-500" />
              )}
              {loading ? "Loading Tutors..." : "Download Tutors CSV"}
            </Button>
            <Button 
              onClick={fetchTutors} 
              disabled={loading} 
              variant="outline" 
              className="h-9 sm:h-10 text-xs sm:text-sm gap-1.5 sm:gap-2 border-primary/20 hover:bg-primary/5 hover:text-primary transition-all duration-300 rounded-lg shadow-sm"
            >
              <Activity className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh Platform Data
            </Button>
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5 mb-10">
          {[
            { icon: Clock, label: "Pending Approvals", value: adminStats?.pendingApprovals || pendingTutors.length, color: "text-amber-500", bg: "bg-amber-50 dark:bg-amber-950/20 border border-amber-200/40 dark:border-amber-900/20", tab: "approvals" },
            { icon: Users, label: "Active Tutors", value: adminStats?.activeTutors || approvedTutors.length, color: "text-sky-500", bg: "bg-sky-50 dark:bg-sky-950/20 border border-sky-200/40 dark:border-sky-900/20", tab: "tutors" },
            { icon: GraduationCap, label: "Total Students", value: adminStats?.totalStudents !== undefined ? adminStats.totalStudents : students.length, color: "text-indigo-500", bg: "bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-200/40 dark:border-indigo-900/20", tab: "students" },
            { icon: BookOpen, label: "Total Bookings", value: adminStats?.totalBookings || bookings.length, color: "text-violet-500", bg: "bg-violet-50 dark:bg-violet-950/20 border border-violet-200/40 dark:border-violet-900/20", tab: "bookings" },
            { icon: DollarSign, label: "Total Revenue", value: `₹${totalPlatformRevenue}`, color: "text-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200/40 dark:border-emerald-900/20", tab: "payments" },
          ].map((stat) => (
            <Card
              key={stat.label}
              onClick={() => navigateToTab(stat.tab)}
              className="border border-border/50 shadow-md hover:shadow-xl hover:-translate-y-1 active:scale-[0.98] transition-all duration-300 bg-card/60 backdrop-blur-md cursor-pointer hover:border-primary/40 hover:bg-card/90 group"
            >
              <CardContent className="flex items-center gap-5 p-6">
                <div className={`flex h-14 w-14 items-center justify-center rounded-2xl ${stat.bg} group-hover:scale-110 transition-transform duration-300 shadow-sm`}>
                  <stat.icon className={`h-7 w-7 ${stat.color}`} />
                </div>
                <div>
                  {statsLoading ? (
                    <Skeleton className="h-8 w-16 mb-1" />
                  ) : (
                    <p className="text-3xl font-extrabold text-foreground tracking-tight group-hover:text-primary transition-colors">
                      {String(stat.value)}
                    </p>
                  )}
                  <p className="text-sm font-medium text-muted-foreground mt-0.5">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div id="admin-tabs-container" className="scroll-mt-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
          <TabsList className="bg-secondary/40 p-1 rounded-xl shadow-sm border mb-4 h-auto justify-start w-full overflow-x-auto whitespace-nowrap">
            <TabsTrigger value="approvals" className="rounded-lg px-6 py-2.5 shrink-0 data-[state=active]:bg-card data-[state=active]:shadow-sm">
              Tutor Approvals 
              {pendingTutors.length > 0 && (
                <Badge variant="destructive" className="ml-2 rounded-full px-2 py-0.5 text-[10px] bg-rose-500 text-white font-extrabold border-none">
                  {pendingTutors.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="verification-demos" className="rounded-lg px-6 py-2.5 shrink-0 data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1.5">
              Verification Demos
              {verificationDemos.filter(b => b.status === 'pending').length > 0 && (
                <Badge variant="destructive" className="ml-1.5 rounded-full px-2 py-0.5 text-[10px] bg-amber-500 text-white font-extrabold border-none">
                  {verificationDemos.filter(b => b.status === 'pending').length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="admin-availability" className="rounded-lg px-6 py-2.5 shrink-0 data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-blue-500" />
              Admin Availability & Meet Link
            </TabsTrigger>
            <TabsTrigger value="batches" className="rounded-lg px-6 py-2.5 shrink-0 data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1.5 font-bold text-purple-700 dark:text-purple-300">
              <Users className="h-4 w-4 text-purple-600" />
              Group Batches
            </TabsTrigger>
            <TabsTrigger value="tutors" className="rounded-lg px-6 py-2.5 shrink-0 data-[state=active]:bg-card data-[state=active]:shadow-sm">All Tutors</TabsTrigger>
            <TabsTrigger value="students" className="rounded-lg px-6 py-2.5 shrink-0 data-[state=active]:bg-card data-[state=active]:shadow-sm">Students</TabsTrigger>
            <TabsTrigger value="bookings" className="rounded-lg px-6 py-2.5 shrink-0 data-[state=active]:bg-card data-[state=active]:shadow-sm">Bookings</TabsTrigger>
            <TabsTrigger value="payments" className="rounded-lg px-6 py-2.5 shrink-0 data-[state=active]:bg-card data-[state=active]:shadow-sm">Payments</TabsTrigger>
            <TabsTrigger value="platform-courses" className="rounded-lg px-6 py-2.5 shrink-0 data-[state=active]:bg-card data-[state=active]:shadow-sm">Platform Courses</TabsTrigger>
            <TabsTrigger value="payouts" className="rounded-lg px-6 py-2.5 shrink-0 data-[state=active]:bg-card data-[state=active]:shadow-sm">Tutor Payouts</TabsTrigger>
            <TabsTrigger value="referrals" className="rounded-lg px-6 py-2.5 shrink-0 data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1.5">
              <Trophy className="h-4 w-4 text-amber-500" />
              Referrals Leaderboard
              {referralsStats?.totalCompleted > 0 && (
                <Badge className="ml-1 rounded-full px-2 py-0.5 text-[10px] bg-emerald-500 text-white font-extrabold border-none">
                  {referralsStats.totalCompleted}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="geo-analytics" className="rounded-lg px-6 py-2.5 shrink-0 data-[state=active]:bg-card data-[state=active]:shadow-sm">Geo Analytics</TabsTrigger>
            <TabsTrigger value="conversations" className="rounded-lg px-6 py-2.5 shrink-0 data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1.5">
              <Shield className="h-4 w-4 text-indigo-500" />
              Student & Tutor Conversations
            </TabsTrigger>
            <TabsTrigger value="messages" className="rounded-lg px-6 py-2.5 shrink-0 data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1.5">
              Messages
              {unreadMessagesCount > 0 && (
                <Badge variant="destructive" className="ml-1 rounded-full px-2 py-0.5 text-[10px] bg-rose-500 text-white font-extrabold border-none">
                  {unreadMessagesCount}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="custom-services" className="rounded-lg px-6 py-2.5 shrink-0 data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-blue-500" />
              Chatbot Service Requests
            </TabsTrigger>
          </TabsList>

          <TabsContent value="approvals">
            <Card className="shadow-lg border border-border/50 bg-card/60 backdrop-blur-md overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2 font-bold text-foreground">
                  <Shield className="h-5 w-5 text-amber-500" /> Pending Tutor Approvals
                </CardTitle>
                <CardDescription>Review credentials and approve applications of newly registered tutors.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="mb-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                  <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search pending applications by name, email, city, subject..."
                      value={pendingTutorSearch}
                      onChange={(e) => setPendingTutorSearch(e.target.value)}
                      className="pl-9 pr-8 rounded-xl bg-secondary/20 border-border/60 focus:bg-background transition-all"
                    />
                    {pendingTutorSearch && (
                      <button
                        onClick={() => setPendingTutorSearch("")}
                        className="absolute right-2.5 top-2.5 text-xs text-muted-foreground hover:text-foreground p-0.5 rounded-full hover:bg-secondary"
                        title="Clear search"
                      >
                        ✕
                      </button>
                    )}
                    {pendingTutorSearchSuggestion && (
                      <div className="mt-2 text-xs flex items-center gap-1.5 text-muted-foreground animate-in fade-in">
                        <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                        <span>Are you searching for </span>
                        <button
                          type="button"
                          onClick={() => setPendingTutorSearch(pendingTutorSearchSuggestion.correctedText)}
                          className="font-bold underline text-blue-600 dark:text-blue-400 hover:text-blue-700"
                        >
                          {pendingTutorSearchSuggestion.suggestedWord}
                        </button>
                        <span>?</span>
                      </div>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground font-medium self-end sm:self-center">
                    Showing <strong className="text-foreground">{filteredPendingTutors.length}</strong> of {pendingTutors.length} pending
                  </div>
                </div>

                {loading ? (
                  <div className="space-y-4 py-4">
                    <Skeleton className="h-12 w-full rounded-lg" />
                    <Skeleton className="h-12 w-full rounded-lg" />
                    <Skeleton className="h-12 w-full rounded-lg" />
                  </div>
                ) : pendingTutors.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/5 rounded-2xl border border-dashed border-border/70 mt-4 max-w-lg mx-auto">
                    <CheckCircle className="mx-auto mb-4 h-16 w-16 opacity-30 text-emerald-500" />
                    <h3 className="text-lg font-bold text-foreground mb-1">You're All Caught Up</h3>
                    <p className="text-sm">There are no pending tutor approvals at this time.</p>
                  </div>
                ) : filteredPendingTutors.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/5 rounded-2xl border border-dashed border-border/70 mt-4 max-w-lg mx-auto">
                    <Search className="mx-auto mb-4 h-12 w-12 opacity-30 text-muted-foreground" />
                    <h3 className="text-lg font-bold text-foreground mb-1">No Matching Applications</h3>
                    <p className="text-sm text-muted-foreground mb-2">No pending applications matched "{pendingTutorSearch}".</p>
                    {pendingTutorSearchSuggestion && (
                      <p className="text-sm text-blue-600 dark:text-blue-400 font-medium mb-3 flex items-center justify-center gap-1.5">
                        <Sparkles className="h-4 w-4 text-amber-500" />
                        Are you searching for{" "}
                        <button
                          type="button"
                          onClick={() => setPendingTutorSearch(pendingTutorSearchSuggestion.correctedText)}
                          className="font-bold underline hover:text-blue-700"
                        >
                          {pendingTutorSearchSuggestion.suggestedWord}
                        </button>
                        ?
                      </p>
                    )}
                    <Button variant="outline" size="sm" onClick={() => setPendingTutorSearch("")} className="rounded-lg">
                      Clear Search Filter
                    </Button>
                  </div>
                ) : (
                  <div className="rounded-xl border shadow-sm overflow-x-auto bg-card mt-4">
                    <Table className="min-w-[900px]">
                      <TableHeader className="bg-secondary/30 uppercase text-[10px] tracking-wider text-muted-foreground font-bold border-b border-border/40">
                        <TableRow>
                          <TableHead className="font-bold h-12 whitespace-nowrap">Tutor Profile</TableHead>
                          <TableHead className="font-bold h-12 whitespace-nowrap">Email</TableHead>
                          <TableHead className="font-bold h-12 whitespace-nowrap">Category</TableHead>
                          <TableHead className="font-bold h-12 whitespace-nowrap">City</TableHead>
                          <TableHead className="font-bold h-12 whitespace-nowrap">Referral Source</TableHead>
                          <TableHead className="font-bold h-12 whitespace-nowrap">Subjects</TableHead>
                          <TableHead className="font-bold h-12 whitespace-nowrap">Experience</TableHead>
                          <TableHead className="font-bold h-12 whitespace-nowrap">Resume / CV</TableHead>
                          <TableHead className="font-bold h-12 whitespace-nowrap">Applied</TableHead>
                          <TableHead className="font-bold h-12 text-right px-6 whitespace-nowrap">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredPendingTutors.map((tutor) => (
                          <TableRow key={tutor.id} className="hover:bg-secondary/10 transition-colors border-b border-border/40">
                            <TableCell className="py-3 cursor-pointer hover:bg-secondary/20 transition-all rounded-l-lg" onClick={() => handleViewTutorDetail(tutor)} title="Click to view full tutor details">
                              <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-full border border-primary/10 shadow-sm overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                                  {tutor.photo || tutor.avatar ? (
                                    <img 
                                      src={resolveAssetUrl(tutor.photo || tutor.avatar)} 
                                      alt={tutor.name} 
                                      className="h-full w-full object-cover" 
                                      onError={(e: any) => {
                                        e.target.onerror = null;
                                        e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(tutor.name || "T")}&background=random`;
                                      }}
                                    />
                                  ) : (
                                    <span className="font-bold text-sm text-primary uppercase">
                                      {(tutor.name || "T").charAt(0)}
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-col">
                                  <span className="font-semibold text-foreground leading-tight text-sm capitalize">{tutor.name || "–"}</span>
                                  <span className="text-[11px] text-muted-foreground mt-0.5">{tutor.city || "Remote"}{tutor.pincode ? ` (${tutor.pincode})` : ""}</span>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="font-medium text-foreground text-sm">{tutor.email || "–"}</TableCell>
                            <TableCell><Badge variant="outline" className="bg-primary/5 text-primary border-primary/20 text-xs font-semibold">{tutor.category}</Badge></TableCell>
                            <TableCell className="font-semibold text-foreground text-sm capitalize">
                              {tutor.city || "Remote"}
                              {tutor.pincode && <span className="text-xs text-muted-foreground block font-normal">{tutor.pincode}</span>}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground max-w-[150px] truncate" title={tutor.hearAboutUs || "–"}>{tutor.hearAboutUs || "–"}</TableCell>
                            <TableCell className="max-w-[180px] text-sm">
                              <div className="font-semibold text-foreground truncate" title={tutor.subjects?.join(", ")}>{tutor.subjects?.join(", ") || "–"}</div>
                              {tutor.boardsTaught && tutor.boardsTaught.length > 0 && (
                                <div className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium truncate mt-0.5" title={`Boards: ${tutor.boardsTaught.join(", ")}`}>
                                  📋 {tutor.boardsTaught.join(", ")}
                                </div>
                              )}
                              {tutor.classesTaught && tutor.classesTaught.length > 0 && (
                                <div className="text-[11px] text-primary font-medium truncate mt-0.5" title={`Classes: ${tutor.classesTaught.join(", ")}`}>
                                  🎓 {tutor.classesTaught.join(", ")}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="text-sm font-medium">{tutor.experience} yrs</TableCell>
                            <TableCell>
                              {tutor.verificationDocument ? (
                                <a 
                                  href={resolveAssetUrl(tutor.verificationDocument)} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  className="text-xs font-bold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/30 dark:text-indigo-400 dark:hover:bg-indigo-950/50 py-1.5 px-3 rounded-lg border border-indigo-100 dark:border-indigo-900/20 inline-flex items-center gap-1 transition-all"
                                >
                                  📄 View Resume/CV
                                </a>
                              ) : (
                                <span className="text-xs text-muted-foreground italic">No document</span>
                              )}
                            </TableCell>
                            <TableCell className="text-sm font-medium text-muted-foreground whitespace-nowrap">
                              {tutor.createdAt ? new Date(tutor.createdAt).toLocaleDateString() : "–"}
                            </TableCell>
                            <TableCell className="text-right px-6 py-3">
                              <div className="flex justify-end gap-2.5">
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  className="border-indigo-200 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 rounded-lg h-9 px-3 transition-all duration-200 font-semibold text-xs gap-1" 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMessageTutor(tutor);
                                  }}
                                  title={`Send a direct message to ${tutor.name || 'tutor'}`}
                                >
                                  <MessageSquare className="h-3.5 w-3.5" /> Message
                                </Button>
                                <Button 
                                  size="sm" 
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm hover:shadow-emerald-500/20 transition-all duration-300 hover:-translate-y-0.5 rounded-lg h-9 px-3" 
                                  onClick={() => handleApproval(tutor.id, "approved")}
                                >
                                  <CheckCircle className="mr-1.5 h-4 w-4" /> Approve
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/20 rounded-lg h-9 px-3 transition-all duration-200" 
                                  onClick={() => handleApproval(tutor.id, "rejected")}
                                >
                                  <XCircle className="mr-1.5 h-4 w-4" /> Reject
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  className="text-red-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/20 rounded-lg h-9 px-3 transition-all duration-200" 
                                  onClick={() => handleDeleteTutor(tutor.id, tutor.name)}
                                >
                                  <Trash2 className="mr-1.5 h-4 w-4" /> Delete
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="tutors">
            <Card className="shadow-lg border border-border/50 bg-card/60 backdrop-blur-md overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-blue-500/10 via-blue-500/5 to-transparent border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2 font-bold text-foreground">
                  <Users className="h-5 w-5 text-blue-500" /> All Approved Tutors
                </CardTitle>
                <CardDescription>Manage active tutors and customize their homepage featured status.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="mb-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                  <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search tutors by name, email, phone, city, subject, board, class..."
                      value={approvedTutorSearch}
                      onChange={(e) => setApprovedTutorSearch(e.target.value)}
                      className="pl-9 pr-8 rounded-xl bg-secondary/20 border-border/60 focus:bg-background transition-all"
                    />
                    {approvedTutorSearch && (
                      <button
                        onClick={() => setApprovedTutorSearch("")}
                        className="absolute right-2.5 top-2.5 text-xs text-muted-foreground hover:text-foreground p-0.5 rounded-full hover:bg-secondary"
                        title="Clear search"
                      >
                        ✕
                      </button>
                    )}
                    {approvedTutorSearchSuggestion && (
                      <div className="mt-2 text-xs flex items-center gap-1.5 text-muted-foreground animate-in fade-in">
                        <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                        <span>Are you searching for </span>
                        <button
                          type="button"
                          onClick={() => setApprovedTutorSearch(approvedTutorSearchSuggestion.correctedText)}
                          className="font-bold underline text-blue-600 dark:text-blue-400 hover:text-blue-700"
                        >
                          {approvedTutorSearchSuggestion.suggestedWord}
                        </button>
                        <span>?</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3 self-end sm:self-center">
                    <div className="text-xs text-muted-foreground font-medium">
                      Showing <strong className="text-foreground">{filteredApprovedTutors.length}</strong> of {approvedTutors.length} tutors
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={downloadTutorsCSV}
                      disabled={approvedTutors.length === 0}
                      className="rounded-xl text-xs font-semibold border-border hover:bg-secondary flex items-center gap-1.5"
                    >
                      <Download className="h-3.5 w-3.5 text-blue-600" />
                      Export CSV
                    </Button>
                  </div>
                </div>

                {loading ? (
                  <div className="space-y-4 py-4">
                    <Skeleton className="h-12 w-full rounded-lg" />
                    <Skeleton className="h-12 w-full rounded-lg" />
                    <Skeleton className="h-12 w-full rounded-lg" />
                  </div>
                ) : approvedTutors.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/5 rounded-2xl border border-dashed border-border/70 mt-4 max-w-lg mx-auto">
                    <Users className="mx-auto mb-4 h-16 w-16 opacity-30 text-blue-500" />
                    <h3 className="text-lg font-bold text-foreground mb-1">No Active Tutors Found</h3>
                    <p className="text-sm">Tutor profiles will appear here once approved.</p>
                  </div>
                ) : filteredApprovedTutors.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/5 rounded-2xl border border-dashed border-border/70 mt-4 max-w-lg mx-auto">
                    <Search className="mx-auto mb-4 h-12 w-12 opacity-30 text-muted-foreground" />
                    <h3 className="text-lg font-bold text-foreground mb-1">No Matching Tutors Found</h3>
                    <p className="text-sm text-muted-foreground mb-2">No tutors matched "{approvedTutorSearch}".</p>
                    {approvedTutorSearchSuggestion && (
                      <p className="text-sm text-blue-600 dark:text-blue-400 font-medium mb-3 flex items-center justify-center gap-1.5">
                        <Sparkles className="h-4 w-4 text-amber-500" />
                        Are you searching for{" "}
                        <button
                          type="button"
                          onClick={() => setApprovedTutorSearch(approvedTutorSearchSuggestion.correctedText)}
                          className="font-bold underline hover:text-blue-700"
                        >
                          {approvedTutorSearchSuggestion.suggestedWord}
                        </button>
                        ?
                      </p>
                    )}
                    <Button variant="outline" size="sm" onClick={() => setApprovedTutorSearch("")} className="rounded-lg">
                      Clear Search Filter
                    </Button>
                  </div>
                ) : (
                  <div className="rounded-xl border shadow-sm overflow-x-auto bg-card mt-4">
                    <Table className="min-w-[1000px]">
                      <TableHeader className="bg-secondary/30 uppercase text-[10px] tracking-wider text-muted-foreground font-bold border-b border-border/40">
                        <TableRow>
                          <TableHead className="font-bold h-12 whitespace-nowrap">Tutor Profile</TableHead>
                          <TableHead className="font-bold h-12 whitespace-nowrap">Category</TableHead>
                          <TableHead className="font-bold h-12 whitespace-nowrap">City</TableHead>
                          <TableHead className="font-bold h-12 whitespace-nowrap">Referral Source</TableHead>
                          <TableHead className="font-bold h-12 whitespace-nowrap">Referrals (Completed/Invited)</TableHead>
                          <TableHead className="font-bold h-12 whitespace-nowrap">Subjects/Boards/Classes</TableHead>
                          <TableHead className="font-bold h-12 whitespace-nowrap">Status</TableHead>
                          <TableHead className="font-bold h-12 whitespace-nowrap">Resume / CV</TableHead>
                          <TableHead className="font-bold h-12 text-center whitespace-nowrap">Verified</TableHead>
                          <TableHead className="font-bold h-12 text-center whitespace-nowrap">Featured</TableHead>
                          <TableHead className="font-bold h-12 whitespace-nowrap">Joined</TableHead>
                          <TableHead className="font-bold h-12 text-right px-6 whitespace-nowrap">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredApprovedTutors.map((tutor) => (
                          <TableRow key={tutor.id} className="hover:bg-secondary/10 transition-colors border-b border-border/40">
                            <TableCell className="py-3 cursor-pointer hover:bg-secondary/20 transition-all rounded-l-lg" onClick={() => handleViewTutorDetail(tutor)} title="Click to view full tutor details">
                              <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-full border border-primary/10 shadow-sm overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                                  {tutor.photo || tutor.avatar ? (
                                    <img 
                                      src={resolveAssetUrl(tutor.photo || tutor.avatar)} 
                                      alt={tutor.name} 
                                      className="h-full w-full object-cover" 
                                      onError={(e: any) => {
                                        e.target.onerror = null;
                                        e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(tutor.name || "T")}&background=random`;
                                      }}
                                    />
                                  ) : (
                                    <span className="font-bold text-sm text-primary uppercase">
                                      {(tutor.name || "T").charAt(0)}
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-col">
                                  <span className="font-semibold text-foreground leading-tight text-sm capitalize">{tutor.name || "–"}</span>
                                  <span className="text-[11px] text-muted-foreground mt-0.5">{tutor.city || "Remote"}{tutor.pincode ? ` (${tutor.pincode})` : ""}</span>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell><Badge variant="outline" className="bg-primary/5 text-primary border-primary/20 text-xs font-semibold">{tutor.category}</Badge></TableCell>
                            <TableCell className="font-semibold text-foreground text-sm capitalize">
                              {tutor.city || "Remote"}
                              {tutor.pincode && <span className="text-xs text-muted-foreground block font-normal">{tutor.pincode}</span>}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground max-w-[150px] truncate" title={tutor.hearAboutUs || "–"}>{tutor.hearAboutUs || "–"}</TableCell>
                            <TableCell className="text-sm text-foreground">
                              <div className="flex flex-col">
                                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                  {tutor.referralsCompleted ?? 0} <span className="text-[10px] text-muted-foreground font-normal">/ {tutor.referralsInvited ?? 0}</span>
                                </span>
                                {(tutor.referralsEarnings ?? 0) > 0 && (
                                  <span className="text-[10px] text-emerald-600 dark:text-emerald-500 font-semibold">
                                    ₹{tutor.referralsEarnings} earned
                                  </span>
                                )}
                              </div>
                            </TableCell>
                             <TableCell className="max-w-[180px] text-sm">
                               <div className="font-semibold text-foreground truncate" title={tutor.subjects?.join(", ")}>{tutor.subjects?.join(", ") || "–"}</div>
                               {tutor.boardsTaught && tutor.boardsTaught.length > 0 && (
                                 <div className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium truncate mt-0.5" title={`Boards: ${tutor.boardsTaught.join(", ")}`}>
                                   📋 {tutor.boardsTaught.join(", ")}
                                 </div>
                               )}
                               {tutor.classesTaught && tutor.classesTaught.length > 0 && (
                                 <div className="text-[11px] text-primary font-medium truncate mt-0.5" title={`Classes: ${tutor.classesTaught.join(", ")}`}>
                                   🎓 {tutor.classesTaught.join(", ")}
                                 </div>
                               )}
                             </TableCell>
                            <TableCell>
                              <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/30 text-xs font-semibold">Active</Badge>
                            </TableCell>
                            <TableCell>
                              {tutor.verificationDocument ? (
                                <a 
                                  href={resolveAssetUrl(tutor.verificationDocument)} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  className="text-xs font-bold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/30 dark:text-indigo-400 dark:hover:bg-indigo-950/50 py-1.5 px-3 rounded-lg border border-indigo-100 dark:border-indigo-900/20 inline-flex items-center gap-1 transition-all"
                                >
                                  📄 View Resume/CV
                                </a>
                              ) : (
                                <span className="text-xs text-muted-foreground italic">No document</span>
                              )}
                            </TableCell>
                            <TableCell className="text-center">
                              {tutor.isVerified ? (
                                <Badge className="bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200/30 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer" onClick={() => toggleVerified(tutor)}>
                                  <CheckCircle className="h-3.5 w-3.5 fill-blue-500 text-white" /> Verified
                                </Badge>
                              ) : (
                                <span className="text-xs text-muted-foreground italic cursor-pointer hover:underline" onClick={() => toggleVerified(tutor)}>Not Verified</span>
                              )}
                            </TableCell>
                            <TableCell className="text-center">
                              {tutor.featured ? (
                                <Star className="h-5 w-5 fill-amber-400 text-amber-500 mx-auto drop-shadow-sm filter animate-wiggle" />
                              ) : (
                                <Star className="h-5 w-5 text-muted-foreground opacity-30 mx-auto" />
                              )}
                            </TableCell>
                            <TableCell className="text-sm font-medium text-muted-foreground whitespace-nowrap">
                              {tutor.createdAt ? new Date(tutor.createdAt).toLocaleDateString() : "–"}
                            </TableCell>
                            <TableCell className="text-right px-6 py-3">
                              <div className="flex justify-end gap-2.5">
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  className="border-indigo-200 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 rounded-lg h-9 px-3 transition-all duration-200 font-semibold text-xs gap-1" 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMessageTutor(tutor);
                                  }}
                                  title={`Send a direct message to ${tutor.name || 'tutor'}`}
                                >
                                  <MessageSquare className="h-3.5 w-3.5" /> Message
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant={tutor.isVerified ? "outline" : "default"} 
                                  className={`rounded-lg h-9 px-3 transition-all duration-300 hover:-translate-y-0.5 ${
                                    tutor.isVerified 
                                      ? "border-blue-500/50 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/20" 
                                      : "bg-blue-600 hover:bg-blue-700 text-white shadow-sm hover:shadow-blue-500/20"
                                  }`} 
                                  onClick={() => toggleVerified(tutor)}
                                >
                                  {tutor.isVerified ? "Remove Badge" : "Give Verified"}
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant={tutor.featured ? "outline" : "default"} 
                                  className={`rounded-lg h-9 px-3 transition-all duration-300 hover:-translate-y-0.5 ${
                                    tutor.featured 
                                      ? "border-amber-500/50 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/20" 
                                      : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm hover:shadow-indigo-500/20"
                                  }`} 
                                  onClick={() => toggleFeatured(tutor)}
                                >
                                  {tutor.featured ? "Remove Featured" : "Make Featured"}
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/20 rounded-lg h-9 px-3 transition-all duration-200" 
                                  onClick={() => handleApproval(tutor.id, "rejected")}
                                >
                                  <XCircle className="mr-1.5 h-4 w-4" /> Disapprove
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  className="text-red-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/20 rounded-lg h-9 px-3 transition-all duration-200" 
                                  onClick={() => handleDeleteTutor(tutor.id, tutor.name)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="students">
            <div className="mb-6 space-y-4">
              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant={activeAdminStudentAction === "register" ? "default" : "outline"}
                  aria-expanded={activeAdminStudentAction === "register"}
                  onClick={() => setActiveAdminStudentAction((active) => active === "register" ? null : "register")}
                >
                  <PlusCircle className="mr-2 h-4 w-4" />
                  Register Student
                </Button>
                <Button
                  type="button"
                  variant={activeAdminStudentAction === "book" ? "default" : "outline"}
                  aria-expanded={activeAdminStudentAction === "book"}
                  onClick={() => setActiveAdminStudentAction((active) => active === "book" ? null : "book")}
                >
                  <BookOpen className="mr-2 h-4 w-4" />
                  Book Student with Tutor
                </Button>
              </div>
              {activeAdminStudentAction === "register" && <Card className="max-w-3xl shadow-md border-border/50">
                <CardHeader className="bg-indigo-50/60 dark:bg-indigo-950/20 border-b pb-4">
                  <CardTitle className="text-xl flex items-center gap-2"><PlusCircle className="h-5 w-5 text-indigo-500" /> Register Student</CardTitle>
                  <CardDescription>Create a student account from the admin dashboard.</CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <form onSubmit={handleAdminStudentRegistration} className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="admin-student-name">Student / parent name</Label>
                      <Input id="admin-student-name" value={adminStudentName} onChange={(event) => setAdminStudentName(event.target.value)} required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="admin-student-email">Email</Label>
                      <Input id="admin-student-email" type="email" value={adminStudentEmail} onChange={(event) => setAdminStudentEmail(event.target.value)} required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="admin-student-phone">Phone (optional)</Label>
                      <Input id="admin-student-phone" type="tel" value={adminStudentPhone} onChange={(event) => setAdminStudentPhone(event.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="admin-student-password">Initial password</Label>
                      <Input id="admin-student-password" type="password" minLength={8} value={adminStudentPassword} onChange={(event) => setAdminStudentPassword(event.target.value)} required />
                    </div>
                    <div className="space-y-2">
                      <Label>Class / grade</Label>
                      <Select value={adminStudentClass} onValueChange={setAdminStudentClass}>
                        <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                        <SelectContent>
                          {STUDENT_CLASS_OPTIONS.map((studentClass) => <SelectItem key={studentClass} value={studentClass}>{studentClass}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>School board</Label>
                      <Select
                        value={adminStudentBoard}
                        onValueChange={(value) => {
                          setAdminStudentBoard(value);
                          if (value !== "Other") setAdminStudentOtherBoard("");
                        }}
                      >
                        <SelectTrigger><SelectValue placeholder="Select board" /></SelectTrigger>
                        <SelectContent>
                          {STUDENT_BOARD_OPTIONS.map((board) => <SelectItem key={board} value={board}>{board}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    {adminStudentBoard === "Other" && (
                      <div className="space-y-2">
                        <Label htmlFor="admin-student-other-board">Specify school board</Label>
                        <Input
                          id="admin-student-other-board"
                          value={adminStudentOtherBoard}
                          onChange={(event) => setAdminStudentOtherBoard(event.target.value)}
                          maxLength={100}
                          required
                        />
                      </div>
                    )}
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="admin-student-subject">Interested subject (optional)</Label>
                      <Input id="admin-student-subject" value={adminStudentSubject} onChange={(event) => setAdminStudentSubject(event.target.value)} />
                    </div>
                    <Button type="submit" className="sm:col-span-2" disabled={isRegisteringAdminStudent}>
                      {isRegisteringAdminStudent ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlusCircle className="mr-2 h-4 w-4" />}
                      {isRegisteringAdminStudent ? "Registering..." : "Register Student"}
                    </Button>
                  </form>
                </CardContent>
              </Card>}

              {activeAdminStudentAction === "book" && <Card className="max-w-3xl shadow-md border-border/50">
                <CardHeader className="bg-violet-50/60 dark:bg-violet-950/20 border-b pb-4">
                  <CardTitle className="text-xl flex items-center gap-2"><BookOpen className="h-5 w-5 text-violet-500" /> Book Student with Tutor</CardTitle>
                  <CardDescription>Choose an existing student or register one above, then assign an approved tutor.</CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <form onSubmit={handleAdminStudentBooking} className="grid gap-4">
                    <div className="space-y-2">
                      <Label>Student</Label>
                      <Select value={adminBookingStudentId} onValueChange={setAdminBookingStudentId}>
                        <SelectTrigger><SelectValue placeholder="Select an existing student" /></SelectTrigger>
                        <SelectContent>
                          {students.map((student) => {
                            const id = student._id || student.id;
                            return id ? <SelectItem key={id} value={String(id)}>{student.full_name || student.email} ({student.email})</SelectItem> : null;
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Tutor</Label>
                      <Select value={adminBookingTutorId} onValueChange={setAdminBookingTutorId}>
                        <SelectTrigger><SelectValue placeholder="Select an approved tutor" /></SelectTrigger>
                        <SelectContent>
                          {tutors.filter((tutor) => tutor.status === "approved").map((tutor) => (
                            <SelectItem key={tutor.id || tutor._id} value={String(tutor.id || tutor._id)}>
                              {tutor.name || tutor.userId?.full_name} — {(tutor.subjects || []).join(", ") || "No subjects listed"}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="admin-booking-subject">Subject</Label>
                        <Input id="admin-booking-subject" value={adminBookingSubject} onChange={(event) => setAdminBookingSubject(event.target.value)} required />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="admin-booking-date">Date and time</Label>
                        <Input id="admin-booking-date" type="datetime-local" min={format(new Date(), "yyyy-MM-dd'T'HH:mm")} value={adminBookingDate} onChange={(event) => setAdminBookingDate(event.target.value)} required />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="admin-booking-topic">Topic / notes (optional)</Label>
                      <Textarea id="admin-booking-topic" value={adminBookingTopic} onChange={(event) => setAdminBookingTopic(event.target.value)} rows={3} />
                    </div>
                    <Button type="submit" disabled={isCreatingAdminBooking || students.length === 0 || !tutors.some((tutor) => tutor.status === "approved")}>
                      {isCreatingAdminBooking ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BookOpen className="mr-2 h-4 w-4" />}
                      {isCreatingAdminBooking ? "Booking..." : "Book Student"}
                    </Button>
                    {students.length === 0 && <p className="text-sm text-muted-foreground">Register a student to enable booking.</p>}
                  </form>
                </CardContent>
              </Card>}
            </div>

            <Card className="shadow-md border-border/50">
              <CardHeader className="bg-secondary/20 border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2"><Users className="h-5 w-5 text-indigo-500" /> Registered Students</CardTitle>
                <CardDescription>View all students on the platform.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="mb-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                  <div className="relative max-w-sm flex-1">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search students by name..."
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      className="pl-9 rounded-lg"
                      disabled={loading}
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={downloadStudentsCSV}
                    disabled={students.length === 0}
                    className="rounded-xl text-xs font-semibold border-border hover:bg-secondary flex items-center gap-1.5 self-end sm:self-center"
                  >
                    <Download className="h-3.5 w-3.5 text-indigo-600" />
                    Export CSV
                  </Button>
                </div>
                {(() => {
                  const filteredStudents = [...students]
                    .sort((a, b) => {
                      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                      return timeB - timeA;
                    })
                    .filter(student => {
                      const query = studentSearch.toLowerCase().trim();
                      if (!query) return true;
                      const name = (student.full_name || "").toLowerCase();
                      const email = (student.email || "").toLowerCase();
                      const phone = (student.phone || "").toLowerCase();
                      const board = (student.student_board || student.studentBoard || "").toLowerCase();
                      const state = (student.student_state || student.studentState || "").toLowerCase();
                      const refCode = (student.usedReferralCode || student.referralInfo?.usedReferralCode || student.marketingRefCode || "").toLowerCase();
                      const referrerName = (student.referrerName || student.referralInfo?.referrer?.name || "").toLowerCase();
                      const referrerCode = (student.referrerCode || student.referralInfo?.referrer?.referralCode || "").toLowerCase();
                      return name.includes(query) || email.includes(query) || phone.includes(query) || board.includes(query) || state.includes(query) || refCode.includes(query) || referrerName.includes(query) || referrerCode.includes(query);
                    });

                  if (loading) {
                    return (
                      <div className="space-y-4 py-4">
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                      </div>
                    );
                  }

                  if (students.length === 0) {
                    return (
                      <div className="py-16 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed mt-4">
                        <Users className="mx-auto mb-4 h-16 w-16 opacity-30 text-indigo-500" />
                        <h3 className="text-lg font-semibold text-foreground mb-2">No Students Found</h3>
                        <p>No students have registered yet.</p>
                      </div>
                    );
                  }

                  if (filteredStudents.length === 0) {
                    return (
                      <div className="py-16 text-center text-muted-foreground bg-secondary/5 rounded-2xl border border-dashed mt-4">
                        <Search className="mx-auto mb-4 h-12 w-12 opacity-30 text-muted-foreground" />
                        <h3 className="text-lg font-semibold text-foreground mb-2">No Match Found</h3>
                        <p>No students match the search "{studentSearch}".</p>
                      </div>
                    );
                  }

                  return (
                    <div className="rounded-xl border shadow-sm overflow-x-auto mt-4">
                      <Table className="min-w-[850px]">
                        <TableHeader className="bg-secondary/50 uppercase text-xs">
                          <TableRow>
                            <TableHead className="font-medium h-12">Student ID</TableHead>
                            <TableHead className="font-medium h-12">Full Name</TableHead>
                            <TableHead className="font-medium h-12">Email</TableHead>
                            <TableHead className="font-medium h-12">Contact</TableHead>
                            <TableHead className="font-medium h-12">Board</TableHead>
                            <TableHead className="font-medium h-12">Interested Subject</TableHead>
                            <TableHead className="font-medium h-12">Source</TableHead>
                            <TableHead className="font-medium h-12">Referral Code & Referrer</TableHead>
                            <TableHead className="font-medium h-12 text-right">Joined</TableHead>
                            <TableHead className="font-medium h-12 text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredStudents.map((student) => (
                            <TableRow key={student._id || student.id} className="hover:bg-secondary/10 transition-colors">
                              <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">{String(student._id || student.id).slice(-8)}</TableCell>
                              <TableCell 
                                className="font-semibold text-foreground cursor-pointer hover:underline hover:text-primary transition-all whitespace-nowrap" 
                                onClick={() => handleViewStudentDetail(student)} 
                                title="Click to view student details"
                              >
                                {student.full_name || "–"}
                              </TableCell>
                              <TableCell>{student.email || "–"}</TableCell>
                              <TableCell>{student.phone || "–"}</TableCell>
                              <TableCell className="text-muted-foreground text-xs">
                                {(() => {
                                  const board = student.student_board || student.studentBoard;
                                  const state = student.student_state || student.studentState;
                                  return board === "State" && state ? `${board} (${state})` : board || "–";
                                })()}
                              </TableCell>
                              <TableCell className="text-muted-foreground text-xs">
                                {student.interested_subject || student.interestedSubject || student.subject || "–"}
                              </TableCell>
                              <TableCell className="text-muted-foreground text-xs whitespace-nowrap">{student.heard_about_us || student.heardAboutUs || "–"}</TableCell>
                              <TableCell className="whitespace-nowrap">
                                {(() => {
                                  const usedCode = student.usedReferralCode || student.referralInfo?.usedReferralCode || student.marketingRefCode;
                                  const referrer = student.referralInfo?.referrer;
                                  const referrerName = student.referrerName || referrer?.name;
                                  const referrerRole = student.referrerRole || referrer?.role;
                                  
                                  if (usedCode || referrerName) {
                                    return (
                                      <div className="space-y-1">
                                        <Badge variant="outline" className="bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 text-[11px] font-mono font-bold flex items-center gap-1 w-fit">
                                          <Gift className="h-3 w-3 text-purple-600 dark:text-purple-400" />
                                          {usedCode || referrer?.referralCode || "Referred"}
                                        </Badge>
                                        {referrerName && (
                                          <span className="text-[11px] text-muted-foreground block truncate max-w-[150px]" title={`Referred by ${referrerName}${referrerRole ? ` (${referrerRole})` : ''}`}>
                                            by <strong className="text-foreground/90 font-medium">{referrerName}</strong> {referrerRole && <span className="text-[10px] text-muted-foreground capitalize">({referrerRole})</span>}
                                          </span>
                                        )}
                                      </div>
                                    );
                                  }
                                  return <span className="text-muted-foreground text-xs">Direct</span>;
                                })()}
                              </TableCell>
                              <TableCell className="text-right whitespace-nowrap">{new Date(student.createdAt).toLocaleDateString()}</TableCell>
                              <TableCell className="text-right whitespace-nowrap">
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  className="text-red-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/20 rounded-lg h-9 px-3 transition-all duration-200" 
                                  onClick={() => handleDeleteStudent(student._id || student.id, student.full_name || "Student")}
                                  title="Delete student account"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="verification-demos">
            <Card className="shadow-lg border border-border/50 bg-card/60 backdrop-blur-md overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-blue-500/10 via-blue-500/5 to-transparent border-b pb-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-xl flex items-center gap-2 font-bold text-foreground">
                      <Video className="h-5 w-5 text-blue-500" /> Tutor Verification Demos
                    </CardTitle>
                    <CardDescription>Monitor and join scheduled mock classes for tutor profile verification.</CardDescription>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveTab("admin-availability")}
                    className="bg-blue-50/60 hover:bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900 text-xs font-semibold gap-1.5 shadow-xs shrink-0 self-start sm:self-center"
                  >
                    <Calendar className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" /> Manage Admin Availability & Meet Link
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-6">
                {loading ? (
                  <div className="space-y-4 py-4">
                    <Skeleton className="h-12 w-full rounded-lg" />
                    <Skeleton className="h-12 w-full rounded-lg" />
                    <Skeleton className="h-12 w-full rounded-lg" />
                  </div>
                ) : verificationDemos.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/5 rounded-2xl border border-dashed border-border/70 mt-4 max-w-lg mx-auto">
                    <Video className="mx-auto mb-4 h-16 w-16 opacity-30 text-blue-500" />
                    <h3 className="text-lg font-bold text-foreground mb-1">No Verification Demos Requested</h3>
                    <p className="text-sm">Requested demo classes for verification will appear here.</p>
                  </div>
                ) : (
                  <div className="rounded-xl border shadow-sm overflow-hidden bg-card mt-4">
                    <Table>
                      <TableHeader className="bg-secondary/30 uppercase text-[10px] tracking-wider text-muted-foreground font-bold border-b border-border/40">
                        <TableRow>
                          <TableHead className="font-bold h-12">Tutor Name</TableHead>
                          <TableHead className="font-bold h-12">Booking ID</TableHead>
                          <TableHead className="font-bold h-12">Timing</TableHead>
                          <TableHead className="font-bold h-12 text-center">Status</TableHead>
                          <TableHead className="font-bold h-12 text-center">Video Room</TableHead>
                          <TableHead className="font-bold h-12 text-right px-6">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {verificationDemos.map((demo) => (
                          <TableRow key={demo._id} className="hover:bg-secondary/10 transition-colors border-b border-border/40">
                            <TableCell className="py-3 font-semibold text-foreground">
                              {demo.tutorName || "Unknown Tutor"}
                            </TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              {String(demo._id).slice(-8)}
                            </TableCell>
                            <TableCell className="text-sm font-medium">
                              {demo.timing}
                            </TableCell>
                            <TableCell className="text-center">
                              <div>
                                <Badge variant="outline" className={`px-2.5 py-1 border-none font-bold text-xs ${
                                  demo.status === 'confirmed' ? 'bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-300' :
                                  demo.status === 'completed' ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300' :
                                  demo.status === 'pending' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300' :
                                  demo.status === 'rejected' ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300' :
                                  'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                                }`}>
                                  {demo.status === 'cancelled' ? `CANCELLED${demo.cancelledBy ? ` (${demo.cancelledBy.toUpperCase()})` : ''}` :
                                   demo.status === 'rejected' ? `DECLINED (TUTOR)` :
                                   demo.status.toUpperCase()}
                                </Badge>
                                {demo.cancellationReason && (
                                  <p className="text-[11px] text-muted-foreground mt-1 max-w-[200px] truncate mx-auto italic" title={`Reason: ${demo.cancellationReason}`}>
                                    "{demo.cancellationReason}"
                                  </p>
                                )}
                                {demo.status === 'completed' && demo.adminComment && (
                                  <p className="text-[11px] text-blue-600 dark:text-blue-400 mt-1 max-w-[220px] truncate mx-auto italic flex items-center justify-center gap-1" title={`Admin Note: ${demo.adminComment}`}>
                                    <MessageSquare className="h-3 w-3 shrink-0" />
                                    <span>"{demo.adminComment}"</span>
                                  </p>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-center">
                              {demo.status === 'confirmed' ? (
                                <Button
                                  size="sm"
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-sm flex items-center gap-1 mx-auto"
                                  asChild
                                >
                                  <a
                                    href={getMeetingHref(demo.meetingLink, demo._id, "Admin Moderator", "", "Verification Demo Class")}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <Video className="h-4 w-4" /> Join Room
                                  </a>
                                </Button>
                              ) : (
                                <span className="text-xs text-muted-foreground italic">Unavailable</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right px-6 py-3">
                              <div className="flex justify-end gap-2">
                                {['pending', 'confirmed'].includes(demo.status) && (
                                  <Button
                                    size="sm"
                                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-9 px-3 rounded-lg text-xs flex items-center gap-1 shadow-xs"
                                    onClick={() => {
                                      setBookingToComplete({
                                        id: demo._id,
                                        tutorName: demo.tutorName || "Unknown Tutor",
                                        timing: demo.timing,
                                        subject: demo.subject,
                                        existingComment: demo.adminComment || ""
                                      });
                                      setAdminCompletionComment(demo.adminComment || "");
                                    }}
                                  >
                                    <CheckCircle className="h-3.5 w-3.5" /> Completed
                                  </Button>
                                )}
                                {['pending', 'confirmed', 'rejected'].includes(demo.status) && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="text-primary border-primary/30 hover:bg-primary/5 font-bold h-9 px-3 rounded-lg text-xs"
                                    onClick={() => {
                                      setReschedulingBooking(demo);
                                      setIsRescheduleDialogOpen(true);
                                    }}
                                  >
                                    <Clock className="h-3.5 w-3.5 mr-1" /> Reschedule
                                  </Button>
                                )}
                                {['pending', 'confirmed'].includes(demo.status) && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 font-bold h-9 px-3 rounded-lg"
                                    onClick={() => {
                                      if (window.confirm("Are you sure you want to cancel this verification demo booking?")) {
                                        handleUpdateBookingStatus(demo._id, 'cancelled');
                                      }
                                    }}
                                  >
                                    Cancel
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-9 font-semibold text-xs rounded-lg"
                                  onClick={() => handleViewBookingDetail(demo)}
                                >
                                  View Details
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="admin-availability">
            <AdminAvailabilityManager
              onRefreshBookings={fetchTutors}
              verificationDemos={verificationDemos}
              onCompleteBooking={(demo) => {
                setBookingToComplete({
                  id: demo._id,
                  tutorName: demo.tutorName || "Unknown Tutor",
                  timing: demo.timing,
                  subject: demo.subject,
                  existingComment: demo.adminComment || ""
                });
                setAdminCompletionComment(demo.adminComment || "");
              }}
            />
          </TabsContent>

          <TabsContent value="batches">
            <AdminBatchManager />
          </TabsContent>

          <TabsContent value="bookings">
            <Card className="shadow-md border-border/50">
              <CardHeader className="bg-secondary/20 border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2"><BookOpen className="h-5 w-5 text-purple-500" /> All Platform Bookings</CardTitle>
                <CardDescription>Track both demos and enrolled classes across all users.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                {loading ? (
                  <div className="space-y-4 py-4">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : studentBookings.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed mt-4">
                    <BookOpen className="mx-auto mb-4 h-16 w-16 opacity-30 text-purple-500" />
                    <h3 className="text-lg font-semibold text-foreground mb-2">No Bookings Yet</h3>
                    <p>There are no active bookings on the platform.</p>
                  </div>
                ) : (
                  <div className="rounded-xl border shadow-sm overflow-x-auto mt-4">
                    <Table>
                      <TableHeader className="bg-secondary/50 uppercase text-xs">
                        <TableRow>
                          <TableHead className="font-medium h-12">Booking ID</TableHead>
                          <TableHead className="font-medium h-12">Tutor Name</TableHead>
                          <TableHead className="font-medium h-12">Student Name</TableHead>
                          <TableHead className="font-medium h-12">Timing</TableHead>
                          <TableHead className="font-medium h-12">Status</TableHead>
                          <TableHead className="font-medium h-12">Created At</TableHead>
                          <TableHead className="font-medium h-12 text-right px-6">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {studentBookings.map((booking) => (
                          <TableRow 
                            key={booking._id} 
                            className="hover:bg-secondary/10 transition-colors cursor-pointer"
                            onClick={() => handleViewBookingDetail(booking)}
                          >
                            <TableCell className="font-mono text-xs text-muted-foreground">{String(booking._id).slice(-8)}</TableCell>
                            <TableCell className="font-semibold text-foreground">{booking.tutorName || "Unknown"}</TableCell>
                            <TableCell>{booking.studentName || "Anonymous"}</TableCell>
                            <TableCell className="text-sm">{booking.timing}</TableCell>
                            <TableCell>
                              <div className="space-y-1">
                                <Badge variant="outline" className={`border-none font-semibold ${
                                  booking.status === 'enrolled' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300' :
                                  booking.status === 'confirmed' ? 'bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-300' :
                                  booking.status === 'completed' ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300' :
                                  booking.status === 'pending' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300' :
                                  booking.status === 'rejected' ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300' :
                                  'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                                }`}>
                                  {booking.status === 'cancelled' ? `Cancelled (${booking.cancelledBy || 'Student'})` :
                                   booking.status === 'rejected' ? `Declined (${booking.cancelledBy || 'Tutor'})` :
                                   booking.status.toUpperCase()}
                                </Badge>
                                {booking.cancellationReason && (
                                  <p 
                                    className="text-[11px] text-muted-foreground truncate max-w-[220px] italic flex items-center gap-1 cursor-help"
                                    title={`Reason: ${booking.cancellationReason}`}
                                  >
                                    <span className="font-medium text-foreground/70">Reason:</span> "{booking.cancellationReason}"
                                  </p>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">{new Date(booking.createdAt).toLocaleDateString()}</TableCell>
                            <TableCell className="text-right px-6" onClick={(e) => e.stopPropagation()}>
                              <div className="flex justify-end gap-1.5">
                                {['pending', 'confirmed', 'enrolled', 'rejected'].includes(booking.status) && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-8 font-semibold text-xs rounded-lg text-primary border-primary/30 hover:bg-primary/5"
                                    onClick={() => {
                                      setReschedulingBooking(booking);
                                      setIsRescheduleDialogOpen(true);
                                    }}
                                  >
                                    <Clock className="h-3.5 w-3.5 mr-1" /> Reschedule
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 font-semibold text-xs rounded-lg"
                                  onClick={() => handleViewBookingDetail(booking)}
                                >
                                  View Details
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="payments">
            <Card className="shadow-md border-border/50">
              <CardHeader className="bg-secondary/20 border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2"><Activity className="h-5 w-5 text-emerald-500" /> Platform Payments</CardTitle>
                <CardDescription>Monitor successful transactions and platform revenue.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                {loading ? (
                  <div className="space-y-4 py-4">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : enrolledBookings.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed mt-4">
                    <CreditCard className="mx-auto mb-4 h-16 w-16 opacity-30 text-emerald-500" />
                    <h3 className="text-lg font-semibold text-foreground mb-2">No Payments Recorded</h3>
                    <p>There are no successful course enrollments yet.</p>
                  </div>
                ) : (
                  <div className="rounded-xl border shadow-sm overflow-x-auto mt-4">
                    <Table>
                      <TableHeader className="bg-secondary/50 uppercase text-xs">
                        <TableRow>
                          <TableHead className="font-medium h-12">Date</TableHead>
                          <TableHead className="font-medium h-12">Student</TableHead>
                          <TableHead className="font-medium h-12">Tutor</TableHead>
                          <TableHead className="font-medium h-12">Course Subject</TableHead>
                          <TableHead className="font-medium h-12">Plan</TableHead>
                          <TableHead className="font-medium h-12 text-right">Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {enrolledBookings.map((payment) => (
                          <TableRow key={payment._id} className="hover:bg-secondary/10 transition-colors">
                            <TableCell>{new Date(payment.createdAt).toLocaleDateString()}</TableCell>
                            <TableCell className="font-semibold text-foreground">{payment.studentName}</TableCell>
                            <TableCell>{payment.tutorName}</TableCell>
                            <TableCell>{payment.subject}</TableCell>
                            <TableCell><Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20">{payment.planType}</Badge></TableCell>
                            <TableCell className="text-right font-bold text-emerald-600 text-lg">₹{payment.amountPaid}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="platform-courses">
            <Card className="shadow-lg border border-border/50 bg-card/60 backdrop-blur-md overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-teal-500/10 via-teal-500/5 to-transparent border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2 font-bold text-foreground">
                  <Sparkles className="h-5 w-5 text-teal-600" /> Platform Direct Courses Ledger
                </CardTitle>
                <CardDescription>Monitor direct course payments and assessment registrations separate from tutor payouts.</CardDescription>
              </CardHeader>
              <CardContent className="p-6 space-y-6">
                
                {/* Course stats block */}
                {(() => {
                  const completedPayments = coursePayments.filter(p => p.status === 'completed');
                  const totalCourseCollected = completedPayments.reduce((acc, curr) => acc + (curr.amountPaid || 0), 0);
                  const assessmentsCount = completedPayments.filter(p => p.purchaseType === 'assessment').length;
                  const fullCourseCount = completedPayments.filter(p => p.purchaseType === 'full_course').length;

                  return (
                    <div className="grid gap-4 sm:grid-cols-3 bg-teal-500/5 p-4 rounded-xl border border-teal-500/10 mb-2">
                      <div className="text-center p-2">
                        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">Total Course Revenue</span>
                        <span className="text-2xl font-extrabold text-teal-600 mt-1 block">₹{totalCourseCollected}</span>
                      </div>
                      <div className="text-center p-2 border-x border-border/40">
                        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">Assessments Registered</span>
                        <span className="text-2xl font-extrabold text-foreground mt-1 block">{assessmentsCount}</span>
                      </div>
                      <div className="text-center p-2">
                        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">Full Course Enrollments</span>
                        <span className="text-2xl font-extrabold text-indigo-600 mt-1 block">{fullCourseCount}</span>
                      </div>
                    </div>
                  );
                })()}

                {loadingCoursePayments ? (
                  <div className="space-y-4 py-4">
                    <Skeleton className="h-10 w-full rounded-lg" />
                    <Skeleton className="h-10 w-full rounded-lg" />
                  </div>
                ) : coursePayments.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/5 rounded-2xl border border-dashed border-border/70 mt-4 max-w-lg mx-auto">
                    <CreditCard className="mx-auto mb-4 h-16 w-16 opacity-30 text-teal-600" />
                    <h3 className="text-lg font-bold text-foreground mb-1">No Course Purchases Yet</h3>
                    <p className="text-sm">Direct platform course transactions will appear here once student checkouts are recorded.</p>
                  </div>
                ) : (
                  <div className="rounded-xl border shadow-sm overflow-hidden bg-card mt-4">
                    <Table>
                      <TableHeader className="bg-secondary/30 uppercase text-[10px] tracking-wider text-muted-foreground font-bold border-b border-border/40">
                        <TableRow>
                          <TableHead className="font-bold h-12">Date</TableHead>
                          <TableHead className="font-bold h-12">Student Name</TableHead>
                          <TableHead className="font-bold h-12">Email</TableHead>
                          <TableHead className="font-bold h-12">Purchase Type</TableHead>
                          <TableHead className="font-bold h-12">Payment Status</TableHead>
                          <TableHead className="font-bold h-12">Assessment Status</TableHead>
                          <TableHead className="font-bold h-12 text-right">Amount</TableHead>
                          <TableHead className="font-bold h-12 text-right px-6">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {coursePayments.map((payment) => (
                          <TableRow key={payment._id} className="hover:bg-secondary/10 transition-colors border-b border-border/40">
                            <TableCell className="text-sm">{new Date(payment.createdAt).toLocaleDateString()}</TableCell>
                            <TableCell className="font-semibold text-foreground text-sm">{payment.studentName}</TableCell>
                            <TableCell className="text-sm">{payment.studentEmail}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className={`font-bold ${
                                payment.purchaseType === 'full_course' 
                                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700' 
                                  : 'bg-teal-50 border-teal-200 text-teal-700'
                              }`}>
                                {payment.purchaseType === 'full_course' ? 'Full Course' : 'Assessment'}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge className={`font-bold border-none ${
                                payment.status === 'completed' 
                                  ? 'bg-emerald-100 text-emerald-700' 
                                  : payment.status === 'failed'
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-secondary text-secondary-foreground'
                              }`}>
                                {payment.status.toUpperCase().replace('_', ' ')}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {payment.purchaseType === 'assessment' && payment.status === 'completed' ? (
                                payment.assessmentAttempted ? (
                                  <Badge 
                                    className="bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer text-[10px]"
                                    onClick={() => handleViewAnswers(payment)}
                                    title="Click to view answers"
                                  >
                                    Attempted ({payment.assessmentScore}/100)
                                  </Badge>
                                ) : (
                                  (() => {
                                    const completedTime = new Date(payment.updatedAt).getTime();
                                    const isExpired = Date.now() - completedTime > 24 * 60 * 60 * 1000;
                                    return isExpired ? (
                                      <Badge variant="outline" className="bg-rose-50 border-rose-200 text-rose-700 text-[10px]">
                                        Expired
                                      </Badge>
                                    ) : (
                                      <Badge variant="outline" className="bg-amber-50 border-amber-200 text-amber-700 text-[10px] animate-pulse">
                                        Pending (Active)
                                      </Badge>
                                    );
                                  })()
                                )
                              ) : (
                                <span className="text-muted-foreground text-xs">–</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right font-extrabold text-foreground text-sm">₹{payment.amountPaid}</TableCell>
                            <TableCell className="text-right px-6">
                              {payment.purchaseType === 'assessment' && payment.status === 'completed' && (
                                payment.shortlisted ? (
                                  <Badge className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold border-none text-xs px-2.5 py-1">
                                    Shortlisted
                                  </Badge>
                                ) : (
                                  <Button
                                    size="sm"
                                    onClick={() => handleShortlist(payment._id)}
                                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs h-8 rounded-lg"
                                  >
                                    Shortlist Student
                                  </Button>
                                )
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="payouts">
            <Card className="shadow-lg border border-border/50 bg-card/60 backdrop-blur-md overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-emerald-500/10 via-emerald-500/5 to-transparent border-b pb-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <CardTitle className="text-xl flex items-center gap-2 font-bold text-foreground">
                      <CreditCard className="h-5 w-5 text-emerald-500" /> Tutor Payouts & Ledger Audit
                    </CardTitle>
                    <CardDescription>Track tutor hourly rate changes, completed sessions, and calculated payouts (gross vs net payouts minus 10% platform commission).</CardDescription>
                  </div>
                  <Button asChild className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-9 gap-2 shrink-0 rounded-lg shadow-sm">
                    <Link to="/dashboard/hr">
                      <Landmark className="h-4 w-4" /> Open Dedicated HR Payouts Portal
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-6">
                {loadingPayouts ? (
                  <div className="space-y-4 py-4">
                    <Skeleton className="h-12 w-full rounded-lg" />
                    <Skeleton className="h-12 w-full rounded-lg" />
                    <Skeleton className="h-12 w-full rounded-lg" />
                  </div>
                ) : payouts.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/5 rounded-2xl border border-dashed border-border/70 mt-4 max-w-lg mx-auto">
                    <CreditCard className="mx-auto mb-4 h-16 w-16 opacity-30 text-emerald-500" />
                    <h3 className="text-lg font-bold text-foreground mb-1">No Payout Data</h3>
                    <p className="text-sm">There are no tutor sessions recorded for payout calculations yet.</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Overall Summary Row */}
                    <div className="grid gap-4 sm:grid-cols-3 bg-secondary/10 p-4 rounded-xl border border-border/40 mb-4">
                      <div className="text-center p-2">
                        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">Total Collected (Gross)</span>
                        <span className="text-2xl font-extrabold text-foreground mt-1 block">₹{payouts.reduce((acc, curr) => acc + curr.totalCollected, 0)}</span>
                      </div>
                      <div className="text-center p-2 border-x border-border/40">
                        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">Platform Commission (10%)</span>
                        <span className="text-2xl font-extrabold text-emerald-600 mt-1 block">₹{payouts.reduce((acc, curr) => acc + curr.totalCommission, 0)}</span>
                      </div>
                      <div className="text-center p-2">
                        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">Total Tutor Payouts (90%)</span>
                        <span className="text-2xl font-extrabold text-indigo-500 mt-1 block">₹{payouts.reduce((acc, curr) => acc + curr.totalPayout, 0)}</span>
                      </div>
                    </div>

                    <div className="rounded-xl border shadow-sm overflow-hidden bg-card mt-4">
                      <Table>
                        <TableHeader className="bg-secondary/30 uppercase text-[10px] tracking-wider text-muted-foreground font-bold border-b border-border/40">
                          <TableRow>
                            <TableHead className="w-12"></TableHead>
                            <TableHead className="font-bold h-12">Tutor Profile</TableHead>
                            <TableHead className="font-bold h-12">Contact Info</TableHead>
                            <TableHead className="font-bold h-12 text-center">Completed Sessions</TableHead>
                            <TableHead className="font-bold h-12 text-right">Gross Collected</TableHead>
                            <TableHead className="font-bold h-12 text-right">Commission (10%)</TableHead>
                            <TableHead className="font-bold h-12 text-right">Net Payout (90%)</TableHead>
                            <TableHead className="font-bold h-12 text-right px-6">Action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {payouts.map((tutorPayout) => {
                            const isExpanded = expandedTutorId === tutorPayout.tutorId;
                            return (
                              <Fragment key={tutorPayout.tutorId}>
                                <TableRow className="hover:bg-secondary/5 transition-colors border-b border-border/40">
                                  <TableCell className="text-center">
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-8 w-8 p-0"
                                      onClick={() => setExpandedTutorId(isExpanded ? null : tutorPayout.tutorId)}
                                    >
                                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                    </Button>
                                  </TableCell>
                                  <TableCell className="font-semibold text-foreground">{tutorPayout.tutorName}</TableCell>
                                  <TableCell className="text-xs text-muted-foreground">
                                    <div>{tutorPayout.email}</div>
                                    <div>{tutorPayout.phone}</div>
                                  </TableCell>
                                  <TableCell className="text-center font-bold text-sm">{tutorPayout.totalCompletedSessions}</TableCell>
                                  <TableCell className="text-right font-medium">₹{tutorPayout.totalCollected}</TableCell>
                                  <TableCell className="text-right font-medium text-emerald-600">₹{tutorPayout.totalCommission}</TableCell>
                                  <TableCell className="text-right font-bold text-indigo-500">₹{tutorPayout.totalPayout}</TableCell>
                                  <TableCell className="text-right px-6">
                                    <div className="flex justify-end items-center gap-2">
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => handleMessageTutor({ userId: tutorPayout.userId, name: tutorPayout.tutorName })}
                                        className="font-semibold h-8 text-xs border-indigo-200 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 gap-1"
                                        title={`Message tutor ${tutorPayout.tutorName}`}
                                      >
                                        <MessageSquare className="h-3.5 w-3.5" /> Message
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => setExpandedTutorId(isExpanded ? null : tutorPayout.tutorId)}
                                        className="font-semibold h-8"
                                      >
                                        {isExpanded ? "Hide Logs" : "Audit Details"}
                                      </Button>
                                    </div>
                                  </TableCell>
                                </TableRow>

                                {isExpanded && (
                                  <TableRow className="bg-secondary/10 hover:bg-secondary/10">
                                    <TableCell colSpan={8} className="p-6">
                                      <div className="space-y-6">
                                        <h4 className="font-extrabold text-sm uppercase tracking-wider text-muted-foreground border-b pb-2 flex items-center gap-1.5">
                                          <History className="h-4 w-4 text-primary" /> Pricing Period Payout Log & Class Timeline
                                        </h4>

                                        {(() => {
                                          const subjectsInPeriods = Array.from(new Set(tutorPayout.pricingPeriods.map((p: any) => p.subject).filter(Boolean)));
                                          const activeSubject = selectedPayoutSubject[tutorPayout.tutorId] || subjectsInPeriods[0] || "";
                                          const filteredPeriods = tutorPayout.pricingPeriods.filter((p: any) => p.subject === activeSubject);

                                          return (
                                            <>
                                              {subjectsInPeriods.length > 1 && (
                                                <div className="flex flex-wrap gap-2 mb-4 bg-background p-2 px-3 rounded-lg border border-border/45 w-fit items-center">
                                                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mr-1">Filter Subject:</span>
                                                  {subjectsInPeriods.map((sub: any) => (
                                                    <button
                                                      key={sub}
                                                      onClick={() => setSelectedPayoutSubject(prev => ({ ...prev, [tutorPayout.tutorId]: sub }))}
                                                      className={`px-3 py-1 text-xs font-bold rounded-full transition-all duration-200 border ${
                                                        activeSubject === sub 
                                                          ? "bg-primary text-primary-foreground border-primary shadow-sm" 
                                                          : "bg-secondary text-muted-foreground hover:bg-secondary/80 border-transparent"
                                                      }`}
                                                    >
                                                      {sub}
                                                    </button>
                                                  ))}
                                                </div>
                                              )}

                                              {filteredPeriods.length === 0 ? (
                                                <p className="text-xs text-muted-foreground italic p-2 bg-background rounded-lg border border-dashed text-center">
                                                  No payout history recorded for this subject.
                                                </p>
                                              ) : (
                                                filteredPeriods.map((period: any, pIdx: number) => {
                                                  const fromDate = new Date(period.effectiveFrom).toLocaleDateString();
                                                  const toDate = period.effectiveTo ? new Date(period.effectiveTo).toLocaleDateString() : "Current Rate";
                                                  return (
                                                    <div key={pIdx} className="bg-card p-4 rounded-xl border shadow-sm space-y-3">
                                                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b pb-2 border-border/40 gap-2">
                                                        <div className="flex items-center gap-2">
                                                          <Badge className="bg-indigo-100 text-indigo-700 hover:bg-indigo-200 border-none font-bold">
                                                            Rate: ₹{period.rate}/hr
                                                          </Badge>
                                                          {period.subject && (
                                                            <Badge variant="outline" className="font-bold border-indigo-200 text-indigo-600 bg-indigo-50/50">
                                                              {period.subject}
                                                            </Badge>
                                                          )}
                                                          <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                                                            <Calendar className="h-3.5 w-3.5" /> Effective Period: {fromDate} – {toDate}
                                                          </span>
                                                        </div>
                                                        <div className="flex gap-4 text-xs font-bold text-muted-foreground">
                                                          <span>Bookings: <strong className="text-foreground">{period.bookingsCount}</strong></span>
                                                          <span>Sessions Taught: <strong className="text-foreground">{period.completedSessions}</strong></span>
                                                          <span>Collected: <strong className="text-foreground">₹{period.totalCollected}</strong></span>
                                                          <span>Payout: <strong className="text-indigo-500">₹{period.tutorPayout}</strong></span>
                                                        </div>
                                                      </div>

                                                      {/* Period Bookings list */}
                                                      {period.bookings.length === 0 ? (
                                                        <p className="text-xs text-muted-foreground italic p-2">No bookings recorded during this pricing period.</p>
                                                      ) : (
                                                        <div className="overflow-x-auto rounded-lg border border-border/60">
                                                          <Table>
                                                            <TableHeader className="bg-secondary/30 uppercase text-[9px] font-bold text-muted-foreground">
                                                              <TableRow>
                                                                <TableHead className="font-bold h-10">Student</TableHead>
                                                                <TableHead className="font-bold h-10">Subject</TableHead>
                                                                <TableHead className="font-bold h-10">Plan Type</TableHead>
                                                                <TableHead className="font-bold h-10">Timing</TableHead>
                                                                <TableHead className="font-bold h-10 text-center">Sessions Taught</TableHead>
                                                                <TableHead className="font-bold h-10 text-right">Amt Collected</TableHead>
                                                                <TableHead className="font-bold h-10 text-right">Commission</TableHead>
                                                                <TableHead className="font-bold h-10 text-right">Tutor Payout</TableHead>
                                                              </TableRow>
                                                            </TableHeader>
                                                            <TableBody>
                                                              {period.bookings.map((booking: any) => (
                                                                <TableRow key={booking.bookingId} className="hover:bg-secondary/10 transition-colors">
                                                                  <TableCell className="font-medium text-xs py-2">{booking.studentName}</TableCell>
                                                                  <TableCell className="text-xs py-2">{booking.subject}</TableCell>
                                                                  <TableCell className="py-2">
                                                                    <Badge variant="outline" className="text-[10px] font-semibold py-0.5 px-2 bg-primary/5 text-primary border-primary/20">{booking.planType}</Badge>
                                                                  </TableCell>
                                                                  <TableCell className="text-[11px] text-muted-foreground py-2">{booking.timing}</TableCell>
                                                                  <TableCell className="text-center font-bold text-xs py-2">{booking.completedSessions} / {booking.totalSessions}</TableCell>
                                                                  <TableCell className="text-right text-xs py-2">₹{booking.amountPaid}</TableCell>
                                                                  <TableCell className="text-right text-xs text-emerald-600 py-2">₹{Math.round(booking.commission)}</TableCell>
                                                                  <TableCell className="text-right font-bold text-indigo-500 text-xs py-2">₹{Math.round(booking.netPayout)}</TableCell>
                                                                </TableRow>
                                                              ))}
                                                            </TableBody>
                                                          </Table>
                                                        </div>
                                                      )}
                                                    </div>
                                                  );
                                                })
                                              )}
                                            </>
                                          );
                                        })()}
                                      </div>
                                    </TableCell>
                                  </TableRow>
                                )}
                              </Fragment>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="geo-analytics" className="space-y-8">
            <div className="grid gap-6 md:grid-cols-2">
              {/* Region Pie Chart Card */}
              <Card className="shadow-lg border border-border/50 bg-card/60 backdrop-blur-md overflow-hidden">
                <CardHeader className="bg-gradient-to-r from-indigo-500/10 via-indigo-500/5 to-transparent border-b pb-4">
                  <CardTitle className="text-xl flex items-center gap-2 font-bold text-foreground">
                    <Globe className="h-5 w-5 text-indigo-500" /> Regional Distribution (India)
                  </CardTitle>
                  <CardDescription>Visual breakdown of registered users by geographical zone.</CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  {statsLoading ? (
                    <div className="h-[300px] flex items-center justify-center">
                      <Skeleton className="h-48 w-48 rounded-full" />
                    </div>
                  ) : pieData.length === 0 ? (
                    <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground italic">
                      <Globe className="h-12 w-12 opacity-30 mb-2" />
                      <span>No regional data available yet</span>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
                      <div className="w-full sm:w-[50%] h-[260px] relative">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={pieData}
                              cx="50%"
                              cy="50%"
                              innerRadius={60}
                              outerRadius={85}
                              paddingAngle={4}
                              dataKey="value"
                            >
                              {pieData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip 
                              formatter={(value: any) => [`${value} registrations`, 'Count']}
                              contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                          <span className="text-2xl font-extrabold text-foreground">
                            {pieData.reduce((acc, curr) => acc + curr.value, 0)}
                          </span>
                          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Total Tutors</span>
                        </div>
                      </div>
                      
                      <div className="w-full sm:w-[45%] space-y-3">
                        <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Zones Summary</h4>
                        {pieData.map((d, index) => {
                          const total = pieData.reduce((acc, curr) => acc + curr.value, 0);
                          const pct = total > 0 ? ((d.value / total) * 100).toFixed(0) : "0";
                          return (
                            <div key={index} className="flex items-center justify-between text-sm p-1.5 border-b border-border/30 hover:bg-secondary/5 transition-colors">
                              <div className="flex items-center gap-2">
                                <div className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                                <span className="font-semibold text-foreground">{d.name}</span>
                              </div>
                              <span className="font-bold text-muted-foreground">{d.value} ({pct}%)</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Top Cities Bar Chart Card */}
              <Card className="shadow-lg border border-border/50 bg-card/60 backdrop-blur-md overflow-hidden">
                <CardHeader className="bg-gradient-to-r from-sky-500/10 via-sky-500/5 to-transparent border-b pb-4">
                  <CardTitle className="text-xl flex items-center gap-2 font-bold text-foreground">
                    <MapPin className="h-5 w-5 text-sky-500" /> Top Registered Cities
                  </CardTitle>
                  <CardDescription>Top 10 cities with the highest count of registered tutors.</CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  {statsLoading ? (
                    <div className="space-y-4 py-4 h-[300px] flex flex-col justify-end">
                      <Skeleton className="h-8 w-[80%] rounded" />
                      <Skeleton className="h-8 w-[60%] rounded" />
                      <Skeleton className="h-8 w-[90%] rounded" />
                    </div>
                  ) : topCitiesData.length === 0 ? (
                    <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground italic">
                      <MapPin className="h-12 w-12 opacity-30 mb-2" />
                      <span>No city registration data available yet</span>
                    </div>
                  ) : (
                    <div className="h-[280px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={topCitiesData}
                          layout="vertical"
                          margin={{ top: 10, right: 30, left: 20, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} opacity={0.15} />
                          <XAxis type="number" hide />
                          <YAxis 
                            dataKey="name" 
                            type="category" 
                            width={100}
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: 'hsl(var(--foreground))', fontSize: 11, fontWeight: 500 }}
                          />
                          <Tooltip 
                            formatter={(value: any) => [`${value} registrations`, 'Tutors']}
                            contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                          />
                          <Bar 
                            dataKey="count" 
                            fill="#0ea5e9" 
                            radius={[0, 4, 4, 0]}
                            barSize={15}
                          >
                            {topCitiesData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={index === 0 ? "#10b981" : "#0ea5e9"} opacity={1 - index * 0.08} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Geographical Zones Raw Table */}
            <Card className="shadow-lg border border-border/50 bg-card/60 backdrop-blur-md overflow-hidden">
              <CardHeader className="border-b pb-4">
                <CardTitle className="text-lg font-bold text-foreground">Detailed Regional Breakdown</CardTitle>
                <CardDescription>Complete statistics per regional zone across India.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="rounded-xl border shadow-sm overflow-hidden bg-card">
                  <Table>
                    <TableHeader className="bg-secondary/30 uppercase text-[10px] tracking-wider text-muted-foreground font-bold border-b border-border/40">
                      <TableRow>
                        <TableHead className="font-bold h-12">Zone</TableHead>
                        <TableHead className="font-bold h-12">States / Cities Covered</TableHead>
                        <TableHead className="font-bold h-12 text-right">Registration Count</TableHead>
                        <TableHead className="font-bold h-12 text-right px-6">Percentage</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[
                        { zone: "South India", states: "Karnataka, Tamil Nadu, Andhra Pradesh, Telangana, Kerala (e.g. Bangalore, Chennai, Hyderabad, Nuzvid, Vijayawada, Vizag)", count: geoStats.South || 0, color: "bg-emerald-500" },
                        { zone: "North India", states: "Delhi, Haryana, Punjab, Uttar Pradesh, Uttarakhand, Himachal (e.g. New Delhi, Noida, Gurgaon, Kanpur, Chandigarh)", count: geoStats.North || 0, color: "bg-indigo-500" },
                        { zone: "West India", states: "Maharashtra, Gujarat, Goa, Rajasthan, Madhya Pradesh (e.g. Mumbai, Pune, Thane, Ahmedabad, Surat)", count: geoStats.West || 0, color: "bg-sky-500" },
                        { zone: "East India", states: "West Bengal, Bihar, Odisha, Jharkhand, North-Eastern States (e.g. Kolkata, Patna, Bhubaneswar, Ranchi, Guwahati)", count: geoStats.East || 0, color: "bg-amber-500" },
                        { zone: "Other / Unspecified", states: "Not specified or couldn't be automatically mapped", count: geoStats.Unspecified || 0, color: "bg-slate-400" },
                      ].map((item, index) => {
                        const total = (geoStats.South || 0) + (geoStats.North || 0) + (geoStats.West || 0) + (geoStats.East || 0) + (geoStats.Unspecified || 0);
                        const pct = total > 0 ? ((item.count / total) * 100).toFixed(1) : "0.0";
                        return (
                          <TableRow key={index} className="hover:bg-secondary/10 transition-colors border-b border-border/40">
                            <TableCell className="font-semibold py-4 flex items-center gap-3">
                              <span className={`h-2.5 w-2.5 rounded-full ${item.color}`} />
                              {item.zone}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground max-w-[400px] truncate" title={item.states}>{item.states}</TableCell>
                            <TableCell className="text-right font-extrabold text-foreground text-sm">{item.count}</TableCell>
                            <TableCell className="text-right font-bold text-indigo-600 dark:text-indigo-400 px-6 text-sm">{pct}%</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Referrals Leaderboard Tab */}
          <TabsContent value="referrals" className="space-y-8">
            {/* Top KPI Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Card 1: Successful Referrals */}
              <Card className="shadow-md border border-border/50 bg-card/70 backdrop-blur-md relative overflow-hidden group hover:shadow-lg transition-all duration-300">
                <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-full blur-2xl -mr-6 -mt-6 group-hover:bg-emerald-500/20 transition-all" />
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Successful Referrals</span>
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <Trophy className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="text-3xl font-extrabold text-foreground tracking-tight">
                      {loadingReferrals ? <Skeleton className="h-9 w-20" /> : referralsStats?.totalCompleted ?? 0}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1">
                      <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[10px] font-bold px-1.5 py-0.5">
                        <CheckCircle className="h-3 w-3 mr-1" /> +₹500 / completion
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Card 2: Total Invites */}
              <Card className="shadow-md border border-border/50 bg-card/70 backdrop-blur-md relative overflow-hidden group hover:shadow-lg transition-all duration-300">
                <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/10 rounded-full blur-2xl -mr-6 -mt-6 group-hover:bg-blue-500/20 transition-all" />
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Total Invites / Sign-ups</span>
                    <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                      <Users className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="text-3xl font-extrabold text-foreground tracking-tight">
                      {loadingReferrals ? <Skeleton className="h-9 w-20" /> : referralsStats?.totalInvited ?? 0}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 font-medium">
                      Across {referralsStats?.activeReferrersCount ?? 0} active referrers
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Card 3: Conversion Rate */}
              <Card className="shadow-md border border-border/50 bg-card/70 backdrop-blur-md relative overflow-hidden group hover:shadow-lg transition-all duration-300">
                <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/10 rounded-full blur-2xl -mr-6 -mt-6 group-hover:bg-indigo-500/20 transition-all" />
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Conversion Rate</span>
                    <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                      <TrendingUp className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="text-3xl font-extrabold text-foreground tracking-tight">
                      {loadingReferrals ? <Skeleton className="h-9 w-20" /> : `${referralsStats?.platformConversionRate ?? 0}%`}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 font-medium">
                      Tutors: {referralsStats?.tutorStats?.conversionRate ?? 0}% | Students: {referralsStats?.studentStats?.conversionRate ?? 0}%
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Card 4: Total Rewards Distributed */}
              <Card className="shadow-md border border-border/50 bg-card/70 backdrop-blur-md relative overflow-hidden group hover:shadow-lg transition-all duration-300">
                <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-full blur-2xl -mr-6 -mt-6 group-hover:bg-amber-500/20 transition-all" />
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Total Referral Rewards</span>
                    <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <DollarSign className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="text-3xl font-extrabold text-foreground tracking-tight">
                      {loadingReferrals ? <Skeleton className="h-9 w-20" /> : `₹${(referralsStats?.totalRewardsDistributed ?? 0).toLocaleString()}`}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 font-medium">
                      Tutors: ₹{(referralsStats?.tutorStats?.totalEarnings ?? 0).toLocaleString()} | Students: ₹{(referralsStats?.studentStats?.totalEarnings ?? 0).toLocaleString()}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Main Leaderboard Card */}
            <Card className="shadow-lg border border-border/50 bg-card/60 backdrop-blur-md overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border-b pb-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <CardTitle className="text-xl flex items-center gap-2 font-bold text-foreground">
                      <Trophy className="h-5 w-5 text-amber-500" /> Referrals Performance Leaderboard
                    </CardTitle>
                    <CardDescription className="mt-0.5">
                      Ranked list of all referrers from most successful referrals to least.
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchReferralsLeaderboard}
                      disabled={loadingReferrals}
                      className="rounded-lg h-9 font-semibold text-xs gap-1.5"
                    >
                      <Activity className={`h-4 w-4 ${loadingReferrals ? 'animate-spin' : ''}`} />
                      Refresh
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleDownloadReferralsCSV}
                      disabled={loadingReferrals || filteredAndSortedReferrals.length === 0}
                      className="rounded-lg h-9 font-semibold text-xs gap-1.5"
                    >
                      <Download className="h-4 w-4 text-emerald-500" />
                      Export CSV
                    </Button>
                    <Button
                      variant="default"
                      size="sm"
                      onClick={handleSendReferralEmails}
                      disabled={isSendingReferralEmails}
                      className="rounded-lg h-9 font-semibold text-xs gap-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white shadow-sm"
                    >
                      <Sparkles className={`h-4 w-4 ${isSendingReferralEmails ? 'animate-bounce' : ''}`} />
                      Send Referral Emails
                    </Button>
                  </div>
                </div>

                {/* Segmented View Switcher (All / Tutors List / Students List) */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-4 border-t border-border/40 mt-4">
                  <div className="flex items-center gap-1.5 bg-secondary/60 p-1.5 rounded-xl border border-border/60 max-w-fit flex-wrap">
                    <button
                      type="button"
                      onClick={() => setReferralRoleFilter("all")}
                      className={`rounded-lg h-8 px-3.5 text-xs font-semibold transition-all cursor-pointer ${
                        referralRoleFilter === "all"
                          ? "bg-primary text-primary-foreground shadow-sm font-bold"
                          : "text-foreground/75 hover:text-foreground hover:bg-card/90"
                      }`}
                    >
                      All Referrers ({referralsLeaderboard.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setReferralRoleFilter("tutor")}
                      className={`rounded-lg h-8 px-3.5 text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                        referralRoleFilter === "tutor"
                          ? "bg-primary text-primary-foreground shadow-sm font-bold"
                          : "text-foreground/75 hover:text-foreground hover:bg-card/90"
                      }`}
                    >
                      <Award className={`h-3.5 w-3.5 ${referralRoleFilter === "tutor" ? "text-primary-foreground" : "text-primary"}`} />
                      Tutors List ({referralsLeaderboard.filter(r => r.role === 'tutor').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setReferralRoleFilter("student")}
                      className={`rounded-lg h-8 px-3.5 text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                        referralRoleFilter === "student"
                          ? "bg-purple-600 text-white shadow-sm font-bold"
                          : "text-foreground/75 hover:text-foreground hover:bg-card/90"
                      }`}
                    >
                      <GraduationCap className={`h-3.5 w-3.5 ${referralRoleFilter === "student" ? "text-white" : "text-purple-500"}`} />
                      Students List ({referralsLeaderboard.filter(r => r.role === 'student').length})
                    </button>
                  </div>

                  {/* Right side controls: Search & Sort selector */}
                  <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
                    <div className="relative min-w-[220px] w-full sm:w-auto">
                      <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search name, code, phone..."
                        value={referralSearch}
                        onChange={(e) => setReferralSearch(e.target.value)}
                        className="pl-9 h-9 text-xs rounded-lg bg-background text-foreground border-border/80"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
                      <Select value={referralSortBy} onValueChange={(val: any) => setReferralSortBy(val)}>
                        <SelectTrigger className="h-9 text-xs w-[180px] rounded-lg bg-background text-foreground border-border/80 font-medium">
                          <SelectValue placeholder="Sort By" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="successful">Most Successful (Class Done)</SelectItem>
                          <SelectItem value="invited">Most Total Invites</SelectItem>
                          <SelectItem value="earnings">Highest Total Earnings</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <button
                      type="button"
                      onClick={() => setReferralOnlyActive(!referralOnlyActive)}
                      className={`h-9 px-3 text-xs font-semibold rounded-lg shrink-0 border transition-all flex items-center cursor-pointer ${
                        referralOnlyActive
                          ? "border-primary/50 text-primary bg-primary/10 hover:bg-primary/20"
                          : "border-border/80 text-foreground/80 bg-background hover:bg-card hover:text-foreground"
                      }`}
                      title="Toggle between showing everyone or only referrers with at least 1 invite"
                    >
                      <UserCheck className={`h-3.5 w-3.5 mr-1 ${referralOnlyActive ? "text-primary" : "text-muted-foreground"}`} />
                      {referralOnlyActive ? "Active (>0 Invites)" : "All Members"}
                    </button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-6">
                {loadingReferrals ? (
                  <div className="space-y-3 py-4">
                    <Skeleton className="h-12 w-full rounded-xl" />
                    <Skeleton className="h-12 w-full rounded-xl" />
                    <Skeleton className="h-12 w-full rounded-xl" />
                    <Skeleton className="h-12 w-full rounded-xl" />
                    <Skeleton className="h-12 w-full rounded-xl" />
                  </div>
                ) : filteredAndSortedReferrals.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed mt-2">
                    <Trophy className="mx-auto mb-4 h-16 w-16 opacity-30 text-amber-500" />
                    <h3 className="text-lg font-semibold text-foreground mb-1">No Referrals Found</h3>
                    <p className="text-sm max-w-md mx-auto">
                      {referralSearch
                        ? `No results matched "${referralSearch}". Try a different search term or clear the filter.`
                        : referralOnlyActive
                        ? "No referrers currently have active invite sign-ups."
                        : "No referrers registered in this category."}
                    </p>
                    {referralSearch && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setReferralSearch("")}
                        className="mt-4 rounded-lg text-xs"
                      >
                        Clear Search Filter
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border shadow-sm overflow-x-auto bg-card">
                    <Table>
                      <TableHeader className="bg-secondary/30 uppercase text-[10px] tracking-wider text-muted-foreground font-bold border-b border-border/40">
                        <TableRow>
                          <TableHead className="font-bold h-12 w-16 text-center">Rank</TableHead>
                          <TableHead className="font-bold h-12 min-w-[220px]">Referrer Profile</TableHead>
                          <TableHead className="font-bold h-12">Role</TableHead>
                          <TableHead className="font-bold h-12">Referral Code</TableHead>
                          <TableHead className="font-bold h-12 text-center">Total Invites</TableHead>
                          <TableHead className="font-bold h-12">Successful Referrals</TableHead>
                          <TableHead className="font-bold h-12">Conversion</TableHead>
                          <TableHead className="font-bold h-12 text-right">Total Rewards</TableHead>
                          <TableHead className="font-bold h-12 text-right px-6">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredAndSortedReferrals.map((referrer, index) => {
                          const rank = index + 1;
                          const hasCompletions = (referrer.completedCount || 0) > 0;
                          const hasInvites = (referrer.invitedCount || 0) > 0;

                          return (
                            <TableRow
                              key={`${referrer.role}-${referrer.id}`}
                              className={`hover:bg-secondary/15 transition-colors border-b border-border/40 ${
                                rank === 1 && hasCompletions ? "bg-amber-500/5" : ""
                              }`}
                            >
                              {/* Rank Badge */}
                              <TableCell className="text-center font-bold py-3">
                                {rank === 1 && hasCompletions ? (
                                  <Badge className="bg-amber-500 hover:bg-amber-600 text-white font-black px-2 py-0.5 text-xs shadow-md shadow-amber-500/20">
                                    🏆 #1
                                  </Badge>
                                ) : rank === 2 && hasCompletions ? (
                                  <Badge className="bg-slate-400 hover:bg-slate-500 text-white font-black px-2 py-0.5 text-xs shadow-md">
                                    🥈 #2
                                  </Badge>
                                ) : rank === 3 && hasCompletions ? (
                                  <Badge className="bg-amber-700 hover:bg-amber-800 text-white font-black px-2 py-0.5 text-xs shadow-md">
                                    🥉 #3
                                  </Badge>
                                ) : (
                                  <span className="font-mono text-xs text-muted-foreground font-semibold">
                                    #{rank}
                                  </span>
                                )}
                              </TableCell>

                              {/* Referrer Profile */}
                              <TableCell className="py-3">
                                <div className="flex items-center gap-3">
                                  <div className="h-10 w-10 rounded-full border border-primary/10 shadow-sm overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                                    {referrer.avatar ? (
                                      <img
                                        src={resolveAssetUrl(referrer.avatar)}
                                        alt={referrer.name}
                                        className="h-full w-full object-cover"
                                        onError={(e: any) => {
                                          e.target.onerror = null;
                                          e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(referrer.name || "U")}&background=random`;
                                        }}
                                      />
                                    ) : (
                                      <span className="font-bold text-sm text-primary uppercase">
                                        {(referrer.name || "U").charAt(0)}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex flex-col min-w-0">
                                    <span className="font-semibold text-foreground leading-tight text-sm truncate capitalize">
                                      {referrer.name || "–"}
                                    </span>
                                    <span className="text-[11px] text-muted-foreground truncate mt-0.5">
                                      {referrer.email || referrer.phone || "No contact info"}
                                    </span>
                                    {referrer.city && referrer.city !== "Remote" && (
                                      <span className="text-[10px] text-muted-foreground/80 flex items-center gap-0.5 mt-0.5">
                                        <MapPin className="h-2.5 w-2.5" /> {referrer.city}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </TableCell>

                              {/* Role */}
                              <TableCell>
                                {referrer.role === "tutor" ? (
                                  <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 text-xs font-semibold">
                                    Tutor
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20 text-xs font-semibold">
                                    Student
                                  </Badge>
                                )}
                              </TableCell>

                              {/* Referral Code with One-Click Copy */}
                              <TableCell>
                                {referrer.referralCode ? (
                                  <button
                                    onClick={() => handleCopyReferralCode(referrer.referralCode)}
                                    className="group flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-secondary/50 hover:bg-secondary border border-border/50 text-xs font-mono font-bold tracking-wider text-foreground transition-all"
                                    title="Click to copy referral code"
                                  >
                                    <span>{referrer.referralCode}</span>
                                    {copiedCode === referrer.referralCode ? (
                                      <Check className="h-3 w-3 text-emerald-500" />
                                    ) : (
                                      <Copy className="h-3 w-3 text-muted-foreground group-hover:text-foreground opacity-60 group-hover:opacity-100 transition-opacity" />
                                    )}
                                  </button>
                                ) : (
                                  <span className="text-xs text-muted-foreground">–</span>
                                )}
                              </TableCell>

                              {/* Total Invites */}
                              <TableCell className="text-center font-bold text-foreground text-sm">
                                <span className={hasInvites ? "text-foreground font-extrabold" : "text-muted-foreground font-normal"}>
                                  {referrer.invitedCount ?? 0}
                                </span>
                              </TableCell>

                              {/* Successful Referrals (Class Completed) */}
                              <TableCell>
                                <div className="flex flex-col items-start gap-1">
                                  <Badge
                                    className={`text-xs font-bold px-2.5 py-0.5 flex items-center gap-1 border ${
                                      hasCompletions
                                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                                        : "bg-secondary/40 text-muted-foreground border-transparent font-normal"
                                    }`}
                                  >
                                    {hasCompletions && <CheckCircle className="h-3.5 w-3.5 text-emerald-500 shrink-0" />}
                                    {referrer.completedCount ?? 0} Successful
                                  </Badge>
                                  {referrer.pendingCount > 0 && (
                                    <span className="text-[10px] text-muted-foreground font-medium pl-0.5">
                                      {referrer.pendingCount} in progress / registered
                                    </span>
                                  )}
                                </div>
                              </TableCell>

                              {/* Conversion Rate */}
                              <TableCell>
                                <div className="space-y-1 w-24">
                                  <div className="flex justify-between items-center text-xs">
                                    <span className="font-bold text-foreground">{referrer.conversionRate ?? 0}%</span>
                                  </div>
                                  <div className="w-full bg-secondary/80 rounded-full h-1.5 overflow-hidden">
                                    <div
                                      className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                                      style={{ width: `${Math.min(referrer.conversionRate ?? 0, 100)}%` }}
                                    />
                                  </div>
                                </div>
                              </TableCell>

                              {/* Total Rewards */}
                              <TableCell className="text-right">
                                <span className="font-extrabold text-emerald-600 dark:text-emerald-400 text-sm">
                                  ₹{(referrer.totalEarnings ?? 0).toLocaleString()}
                                </span>
                              </TableCell>

                              {/* Actions */}
                              <TableCell className="text-right px-6">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setSelectedReferrerForDetail(referrer);
                                    setIsReferrerDetailDialogOpen(true);
                                  }}
                                  className="h-8 text-xs font-semibold rounded-lg hover:bg-primary/10 hover:text-primary transition-colors gap-1.5"
                                  title="View list of all students referred by this user"
                                >
                                  <Eye className="h-3.5 w-3.5 text-primary" />
                                  View ({referrer.invitedCount ?? 0})
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="conversations">
            <Card className="shadow-lg border border-border/50 bg-card/60 backdrop-blur-md overflow-hidden p-6">
              <AdminConversationViewer />
            </Card>
          </TabsContent>

          <TabsContent value="messages">
            <Card className="shadow-lg border border-border/50 bg-card/60 backdrop-blur-md overflow-hidden p-0">
              <ChatPanel initialActiveUserId={activeChatUserId} initialActiveUser={activeChatUser} />
            </Card>
          </TabsContent>

          <TabsContent value="custom-services">
            <CustomServiceRequestsViewer />
          </TabsContent>
        </Tabs>
        </div>
      </div>

      {/* Referrer Details & Referred Students Modal */}
      <Dialog open={isReferrerDetailDialogOpen} onOpenChange={setIsReferrerDetailDialogOpen}>
        <DialogContent className="sm:max-w-[700px] max-h-[85vh] overflow-y-auto border border-border bg-card/95 backdrop-blur-md shadow-2xl rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2 text-foreground">
              <Trophy className="h-5 w-5 text-amber-500" /> Referred Students Breakdown
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground mt-0.5">
              Complete history of students referred by this member and their class completion progress.
            </DialogDescription>
          </DialogHeader>

          {selectedReferrerForDetail && (
            <div className="space-y-6 pt-2">
              {/* Referrer Header Banner */}
              <div className="p-4 rounded-xl bg-secondary/40 border border-border/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-full border shadow-sm overflow-hidden shrink-0 bg-muted flex items-center justify-center font-bold text-lg text-primary uppercase">
                    {selectedReferrerForDetail.avatar ? (
                      <img
                        src={resolveAssetUrl(selectedReferrerForDetail.avatar)}
                        alt={selectedReferrerForDetail.name}
                        className="h-full w-full object-cover"
                        onError={(e: any) => {
                          e.target.onerror = null;
                          e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedReferrerForDetail.name || "U")}&background=random`;
                        }}
                      />
                    ) : (
                      (selectedReferrerForDetail.name || "U").charAt(0)
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-foreground text-base capitalize">{selectedReferrerForDetail.name}</h4>
                      <Badge variant="outline" className="text-[10px] uppercase font-bold">
                        {selectedReferrerForDetail.role}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {selectedReferrerForDetail.email} {selectedReferrerForDetail.phone ? `• ${selectedReferrerForDetail.phone}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {selectedReferrerForDetail.userId && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-indigo-200 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 font-semibold text-xs gap-1.5 h-8"
                      onClick={() => {
                        sessionStorage.setItem("active_chat_user_id", selectedReferrerForDetail.userId);
                        setActiveChatUserId(selectedReferrerForDetail.userId);
                        setActiveTab("messages");
                        setIsReferrerDetailDialogOpen(false);
                        toast.success(`Opening chat thread with ${selectedReferrerForDetail.name}`);
                      }}
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Message {selectedReferrerForDetail.role === "tutor" ? "Tutor" : "Student"}
                    </Button>
                  )}
                  <div className="text-right">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase block">Referral Code</span>
                    <span className="font-mono font-bold text-sm text-foreground">{selectedReferrerForDetail.referralCode || "–"}</span>
                  </div>
                  <div className="text-right pl-3 border-l border-border/50">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase block">Total Earned</span>
                    <span className="font-extrabold text-sm text-emerald-600 dark:text-emerald-400">
                      ₹{(selectedReferrerForDetail.totalEarnings || 0).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Referred Students Table */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h5 className="font-bold text-sm text-foreground flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-primary" />
                    Referred Students ({selectedReferrerForDetail.referredStudents?.length || 0})
                  </h5>
                  <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-bold">
                    {selectedReferrerForDetail.completedCount || 0} Qualified (Completed Class)
                  </Badge>
                </div>

                {(!selectedReferrerForDetail.referredStudents || selectedReferrerForDetail.referredStudents.length === 0) ? (
                  <div className="py-12 text-center text-muted-foreground bg-secondary/10 rounded-xl border border-dashed">
                    <Users className="mx-auto mb-2 h-10 w-10 opacity-30 text-muted-foreground" />
                    <p className="text-sm font-semibold">No students have signed up with this referral code yet.</p>
                  </div>
                ) : (
                  <div className="rounded-xl border shadow-sm overflow-hidden bg-card">
                    <Table>
                      <TableHeader className="bg-secondary/30 uppercase text-[10px] tracking-wider text-muted-foreground font-bold">
                        <TableRow>
                          <TableHead className="font-bold h-10">Student</TableHead>
                          <TableHead className="font-bold h-10">Class / Grade</TableHead>
                          <TableHead className="font-bold h-10">Signed Up</TableHead>
                          <TableHead className="font-bold h-10">Status</TableHead>
                          <TableHead className="font-bold h-10 text-right">Completed Classes</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedReferrerForDetail.referredStudents.map((st: any) => (
                          <TableRow key={st.id} className="hover:bg-secondary/10 text-xs">
                            <TableCell className="py-2.5">
                              <div className="font-semibold text-foreground capitalize">{st.name}</div>
                              <div className="text-[11px] text-muted-foreground">{st.email || st.phone || "–"}</div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="bg-secondary/20 text-[10px] font-medium">
                                {st.studentClass || "–"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {st.registeredAt ? new Date(st.registeredAt).toLocaleDateString() : "–"}
                            </TableCell>
                            <TableCell>
                              {st.status === "completed" ? (
                                <Badge className="bg-emerald-500 text-white font-bold text-[10px] gap-1 px-2 py-0.5">
                                  <CheckCircle className="h-3 w-3" /> Class Done (₹500 Rewarded)
                                </Badge>
                              ) : st.status === "enrolled" ? (
                                <Badge className="bg-blue-500 text-white font-bold text-[10px] gap-1 px-2 py-0.5">
                                  <Clock className="h-3 w-3" /> Enrolled / Active
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-[10px] text-muted-foreground font-normal">
                                  Registered (No Class Yet)
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-right font-bold text-foreground">
                              {st.completedClassesCount ?? 0}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end pt-4 border-t mt-4">
            <Button
              variant="outline"
              onClick={() => setIsReferrerDetailDialogOpen(false)}
              className="rounded-lg h-9 px-4 text-xs font-semibold"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Rejection Reason Modal */}
      <Dialog open={isRejectDialogOpen} onOpenChange={setIsRejectDialogOpen}>
        <DialogContent className="sm:max-w-[500px] border border-border bg-card/95 backdrop-blur-md shadow-2xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2 text-rose-600">
              <XCircle className="h-5 w-5" /> Reject Tutor Application
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground mt-1">
              Please provide a clear reason for rejecting this tutor application. The tutor will see this message on their dashboard and in their email notification, helping them understand what corrections are needed.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label htmlFor="rejection-reason" className="text-sm font-semibold text-foreground">
                Reason for Rejection <span className="text-rose-500">*</span>
              </label>
              <Textarea
                id="rejection-reason"
                placeholder="e.g., The uploaded resume is blurry and unreadable. Please upload a clear PDF of your resume. Also, please expand your bio to be at least 100 characters."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={5}
                className="resize-none rounded-xl border-border focus-visible:ring-rose-500 focus-visible:ring-offset-0 focus-visible:border-rose-500 bg-background/50 transition-all"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => {
                setIsRejectDialogOpen(false);
                setRejectTutorId(null);
                setRejectionReason("");
              }}
              disabled={isRejecting}
              className="rounded-lg h-10 px-4 hover:bg-secondary/20"
            >
              Cancel
            </Button>
            <Button
              onClick={submitRejection}
              disabled={!rejectionReason.trim() || isRejecting}
              className="bg-rose-600 hover:bg-rose-700 text-white rounded-lg h-10 px-4 shadow-md shadow-rose-600/10 font-medium"
            >
              {isRejecting ? "Rejecting..." : "Confirm Reject"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Tutor Details Modal */}
      <Dialog open={isDetailDialogOpen} onOpenChange={setIsDetailDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold flex items-center gap-2">
              <Shield className="h-6 w-6 text-primary" /> Tutor Credentials Profile
            </DialogTitle>
            <DialogDescription>
              Full details and verification documents for this tutor profile.
            </DialogDescription>
          </DialogHeader>

          {selectedTutorForDetail && (
            isEditingProfile ? (
              <div className="space-y-6 py-4">
                {/* Profile Photo Uploader */}
                <div className="p-4 rounded-xl border bg-secondary/10 border-border/50 flex flex-col sm:flex-row items-center gap-4">
                  <div className="relative group shrink-0">
                    <div className="h-20 w-20 rounded-full border-2 border-primary/30 shadow-md overflow-hidden bg-muted flex items-center justify-center">
                      {editPhoto ? (
                        <img 
                          src={resolveAssetUrl(editPhoto)} 
                          alt="Tutor Avatar" 
                          className="h-full w-full object-cover" 
                          onError={(e: any) => {
                            e.target.onerror = null;
                            e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(editName || "T")}&background=random&size=200`;
                          }}
                        />
                      ) : (
                        <span className="font-bold text-3xl text-primary uppercase">
                          {(editName || "T").charAt(0)}
                        </span>
                      )}
                    </div>
                    {isUploadingPhoto && (
                      <div className="absolute inset-0 rounded-full bg-black/50 flex items-center justify-center text-white">
                        <Loader2 className="h-6 w-6 animate-spin" />
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 flex-1 text-center sm:text-left">
                    <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Profile Picture</label>
                    <p className="text-xs text-muted-foreground">Upload a professional photo for this tutor (JPG, PNG, WebP up to 5MB).</p>
                    <div className="flex flex-wrap items-center gap-2 pt-1 justify-center sm:justify-start">
                      <input 
                        type="file" 
                        ref={photoInputRef} 
                        onChange={(e) => handleUploadTutorPhoto(e, false)} 
                        accept="image/jpeg,image/png,image/webp,image/gif" 
                        className="hidden" 
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs font-semibold gap-1.5 bg-background shadow-sm hover:bg-primary hover:text-primary-foreground transition-all"
                        onClick={() => photoInputRef.current?.click()}
                        disabled={isUploadingPhoto}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {editPhoto ? "Change Photo" : "Upload Photo"}
                      </Button>
                      {editPhoto && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-8 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
                          onClick={() => setEditPhoto("")}
                          disabled={isUploadingPhoto}
                        >
                          Remove Photo
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Profile fields: Name, Phone, Timezone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Full Name</label>
                    <Input 
                      value={editName} 
                      onChange={(e) => setEditName(e.target.value)} 
                      placeholder="Tutor's Full Name"
                      className="bg-background text-sm font-semibold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Phone Number</label>
                    <Input 
                      value={editPhone} 
                      onChange={(e) => setEditPhone(e.target.value)} 
                      placeholder="Phone number"
                      className="bg-background text-sm font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Timezone</label>
                    <Select value={editTimezone} onValueChange={setEditTimezone}>
                      <SelectTrigger className="bg-background text-sm font-semibold">
                        <SelectValue placeholder="Select Timezone" />
                      </SelectTrigger>
                      <SelectContent className="max-h-[220px]">
                        {COMMON_TIMEZONES.map((tz) => (
                          <SelectItem key={tz} value={tz}>{tz}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Category</label>
                    <Select value={editCategory} onValueChange={(val) => {
                      setEditCategory(val);
                    }}>
                      <SelectTrigger className="bg-background text-sm font-semibold">
                        <SelectValue placeholder="Select Category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Academic">Academic</SelectItem>
                        <SelectItem value="Extracurricular">Extracurricular</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">City</label>
                    <Input 
                      value={editCity} 
                      onChange={(e) => setEditCity(e.target.value)} 
                      placeholder="City"
                      className="bg-background text-sm font-semibold"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Address (Offline Classroom)</label>
                    <Input 
                      value={editAddress} 
                      onChange={(e) => setEditAddress(e.target.value)} 
                      placeholder="Full Address"
                      className="bg-background text-sm font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Google Maps URL</label>
                    <Input 
                      value={editGoogleMapsUrl} 
                      onChange={(e) => setEditGoogleMapsUrl(e.target.value)} 
                      placeholder="https://maps.google.com/..."
                      className="bg-background text-sm font-semibold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Direct Google Meet Link</label>
                    <Input 
                      value={editGoogleMeetLink} 
                      onChange={(e) => setEditGoogleMeetLink(e.target.value)} 
                      placeholder="https://meet.google.com/abc-defg-hij"
                      className="bg-background text-sm font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Teaching Mode</label>
                    <Select value={editMode} onValueChange={setEditMode}>
                      <SelectTrigger className="bg-background text-sm font-semibold">
                        <SelectValue placeholder="Select Mode" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Online">Online</SelectItem>
                        <SelectItem value="Offline">Offline</SelectItem>
                        <SelectItem value="Both">Online & Offline</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Highest Qualification</label>
                    <Input 
                      value={editQualification} 
                      onChange={(e) => setEditQualification(e.target.value)} 
                      placeholder="Degree, e.g. B.Tech CS"
                      className="bg-background text-sm font-semibold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Teaching Experience (Years)</label>
                    <Input 
                      type="number"
                      value={editExperience} 
                      onChange={(e) => setEditExperience(e.target.value)} 
                      placeholder="Years"
                      className="bg-background text-sm font-semibold"
                    />
                  </div>
                </div>

                {/* Bio */}
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Professional Bio</label>
                  <Textarea 
                    value={editBio} 
                    onChange={(e) => setEditBio(e.target.value)} 
                    placeholder="Tell students about your qualifications and teaching methodology..."
                    rows={4}
                    className="bg-background text-sm leading-relaxed"
                  />
                </div>

                {/* Classes Taught */}
                <div className="space-y-2">
                  <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Classes / Grade Levels Taught</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {CLASS_TAUGHT_OPTIONS.map((c) => {
                      const isChecked = editClassesTaught.includes(c);
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setEditClassesTaught(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c])}
                          className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-all text-left ${
                            isChecked
                              ? "bg-primary text-primary-foreground border-primary shadow-sm"
                              : "bg-background text-foreground border-border hover:bg-secondary/40"
                          }`}
                        >
                          <span className="truncate">{c}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Boards Taught */}
                {(editCategory === "Academic") && (
                  <div className="space-y-2">
                    <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Educational Boards Taught</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {BOARD_TAUGHT_OPTIONS.map((b) => {
                        const isChecked = editBoardsTaught.includes(b);
                        return (
                          <button
                            key={b}
                            type="button"
                            onClick={() => setEditBoardsTaught(prev => prev.includes(b) ? prev.filter(x => x !== b) : [...prev, b])}
                            className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-all text-left ${
                              isChecked
                                ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                                : "bg-background text-foreground border-border hover:bg-secondary/40"
                            }`}
                          >
                            <span className="truncate">{b}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Preferred Languages to Speak */}
                <div className="space-y-3 border-t pt-4">
                  <div>
                    <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block flex items-center gap-1">
                      <Languages className="h-3.5 w-3.5 text-primary" /> Preferred Languages to Speak
                    </label>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Languages the tutor is comfortable speaking & teaching in.</p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {PREFERRED_LANGUAGE_OPTIONS.map((lang) => {
                      const isChecked = editLanguages.includes(lang);
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => setEditLanguages(prev => prev.includes(lang) ? prev.filter(l => l !== lang) : [...prev, lang])}
                          className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-all text-left ${
                            isChecked
                              ? "bg-primary text-primary-foreground border-primary shadow-sm"
                              : "bg-background text-foreground border-border hover:bg-secondary/40"
                          }`}
                        >
                          <div className={`h-3.5 w-3.5 rounded border flex items-center justify-center shrink-0 ${isChecked ? "bg-white text-primary border-white" : "border-muted-foreground/60"}`}>
                            {isChecked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                          </div>
                          <span className="truncate">{lang}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2 items-center pt-1">
                    <Input
                      placeholder="Add another language..."
                      value={editOtherLanguageText}
                      onChange={(e) => setEditOtherLanguageText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const trimmed = editOtherLanguageText.trim();
                          if (trimmed) {
                            const formatted = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
                            if (!editLanguages.includes(formatted)) {
                              setEditLanguages(prev => [...prev, formatted]);
                            }
                            setEditOtherLanguageText("");
                          }
                        }
                      }}
                      className="h-8 text-xs bg-background"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        const trimmed = editOtherLanguageText.trim();
                        if (trimmed) {
                          const formatted = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
                          if (!editLanguages.includes(formatted)) {
                            setEditLanguages(prev => [...prev, formatted]);
                          }
                          setEditOtherLanguageText("");
                        }
                      }}
                      className="h-8 text-xs shrink-0"
                    >
                      <PlusCircle className="mr-1 h-3.5 w-3.5" /> Add
                    </Button>
                  </div>
                  {editLanguages.filter(l => !PREFERRED_LANGUAGE_OPTIONS.includes(l as any)).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {editLanguages.filter(l => !PREFERRED_LANGUAGE_OPTIONS.includes(l as any)).map(lang => (
                        <Badge key={lang} variant="secondary" className="text-xs bg-primary/10 text-primary border-primary/20 flex items-center gap-1">
                          {lang}
                          <button
                            type="button"
                            onClick={() => setEditLanguages(prev => prev.filter(l => l !== lang))}
                            className="hover:text-destructive transition-colors ml-1"
                          >
                            ×
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                {/* Subjects & Rates */}
                <div className="space-y-2 border-t pt-4">
                  <div className="flex justify-between items-center">
                    <label className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Subjects & Hourly Rates</label>
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm"
                      className="text-xs h-8 border-primary/20 text-primary hover:bg-primary/5 font-semibold"
                      onClick={() => setEditSubjectRates(prev => [...prev, { subject: "", rate: 300 }])}
                    >
                      + Add Subject
                    </Button>
                  </div>

                  <div className="space-y-2 mt-2">
                    {editSubjectRates.map((sr, idx) => (
                      <div key={idx} className="flex gap-2 items-center">
                        <div className="flex items-center gap-1 shrink-0">
                          <Button type="button" variant="ghost" size="icon" className="h-8 w-7 p-0" disabled={idx === 0} onClick={() => setEditSubjectRates(prev => {
                            const next = [...prev];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            return next;
                          })}>
                            <ChevronUp className="h-4 w-4" />
                          </Button>
                          <Button type="button" variant="ghost" size="icon" className="h-8 w-7 p-0" disabled={idx === editSubjectRates.length - 1} onClick={() => setEditSubjectRates(prev => {
                            const next = [...prev];
                            [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                            return next;
                          })}>
                            <ChevronDown className="h-4 w-4" />
                          </Button>
                        </div>
                        <Input
                          value={sr.subject.replace(/\s*\((Academic|Extracurricular)\)/i, "")}
                          onChange={(e) => setEditSubjectRates(prev => prev.map((item, i) => i === idx ? { ...item, subject: e.target.value } : item))}
                          onBlur={() => setEditSubjectRates(prev => prev.map((item, i) => i === idx ? { ...item, subject: formatSubjectName(item.subject) } : item))}
                          className="flex-1 bg-background text-sm"
                          placeholder="Subject name"
                          aria-label={`Edit subject name ${idx + 1}`}
                        />

                        <div className="flex items-center border rounded-lg bg-background px-3 w-32">
                          <span className="text-muted-foreground text-sm font-semibold">₹</span>
                          <Input 
                            type="number"
                            value={sr.rate}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setEditSubjectRates(prev => prev.map((item, i) => i === idx ? { ...item, rate: val } : item));
                            }}
                            className="border-0 shadow-none focus-visible:ring-0 text-right h-9 text-sm font-bold p-1 pr-0"
                            placeholder="Rate"
                          />
                          <span className="text-muted-foreground text-xs font-normal ml-1">/hr</span>
                        </div>

                        <Button 
                          type="button" 
                          variant="ghost" 
                          size="icon" 
                          className="text-muted-foreground hover:text-destructive h-9 w-9"
                          onClick={() => setEditSubjectRates(prev => prev.filter((_, i) => i !== idx))}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}

                    {editSubjectRates.length === 0 && (
                      <div className="p-4 rounded-xl border border-dashed text-center text-xs text-muted-foreground italic">
                        No subjects added. Tutors must teach at least one subject.
                      </div>
                    )}
                  </div>
                </div>

                {/* Edit Actions Footer */}
                <div className="flex justify-end gap-2.5 pt-4 border-t border-border/40">
                  <Button 
                    type="button"
                    variant="ghost"
                    onClick={() => setIsEditingProfile(false)}
                    disabled={isSavingProfile}
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="button"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                    onClick={handleSaveTutorProfile}
                    disabled={isSavingProfile}
                  >
                    {isSavingProfile ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </div>
            ) : (
            <div className="space-y-6 py-4">
              {/* Header profile info */}
              <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center p-4 rounded-xl bg-secondary/10 border border-border/40">
                <div className="relative group shrink-0">
                  <div className="h-20 w-20 rounded-full border-2 border-primary/20 shadow-md overflow-hidden bg-muted flex items-center justify-center">
                    {selectedTutorForDetail.photo || selectedTutorForDetail.avatar ? (
                      <img 
                        src={resolveAssetUrl(selectedTutorForDetail.photo || selectedTutorForDetail.avatar)} 
                        alt={selectedTutorForDetail.name} 
                        className="h-full w-full object-cover" 
                        onError={(e: any) => {
                          e.target.onerror = null;
                          e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedTutorForDetail.name || "T")}&background=random&size=200`;
                        }}
                      />
                    ) : (
                      <span className="font-bold text-3xl text-primary uppercase">
                        {(selectedTutorForDetail.name || "T").charAt(0)}
                      </span>
                    )}
                  </div>

                  {/* 1-Click Change Photo Button */}
                  <input 
                    type="file" 
                    ref={directPhotoInputRef} 
                    onChange={(e) => handleUploadTutorPhoto(e, true)} 
                    accept="image/jpeg,image/png,image/webp,image/gif" 
                    className="hidden" 
                  />
                  <button
                    type="button"
                    onClick={() => directPhotoInputRef.current?.click()}
                    disabled={isUploadingPhoto}
                    className="absolute -bottom-1 -right-1 bg-primary text-primary-foreground hover:bg-primary/90 p-1.5 rounded-full shadow-md border-2 border-background transition-transform hover:scale-110"
                    title="Change tutor profile picture"
                  >
                    {isUploadingPhoto ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Camera className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
                <div className="flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-bold text-foreground leading-tight">{selectedTutorForDetail.name}</h3>
                    <Badge variant={selectedTutorForDetail.status === "approved" ? "default" : "secondary"} className={selectedTutorForDetail.status === "approved" ? "bg-emerald-600 hover:bg-emerald-600 border-none" : ""}>
                      {selectedTutorForDetail.status ? selectedTutorForDetail.status.toUpperCase() : "PENDING"}
                    </Badge>
                    <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20">
                      {selectedTutorForDetail.category}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {selectedTutorForDetail.city || "Remote"}
                    {selectedTutorForDetail.pincode ? ` - ${selectedTutorForDetail.pincode}` : ""}
                  </p>
                  
                  {/* Reviews rating */}
                  <div className="flex items-center gap-1 text-sm pt-1">
                    <Star className="h-4 w-4 fill-warning text-warning" />
                    <span className="font-semibold text-foreground">{selectedTutorForDetail.rating ?? 0}</span>
                    <span className="text-muted-foreground">({selectedTutorForDetail.reviewCount ?? 0} reviews)</span>
                  </div>
                </div>

                <Button
                  size="sm"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold gap-1.5 shadow-sm hover:shadow-indigo-500/20 shrink-0 self-start sm:self-center"
                  onClick={() => handleMessageTutor(selectedTutorForDetail)}
                >
                  <MessageSquare className="h-4 w-4" /> Message Tutor
                </Button>
              </div>

               {/* Contact Information */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-card p-4 rounded-xl border">
                <div>
                  <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Email Address</span>
                  <span className="text-sm font-semibold text-foreground mt-0.5 block">{selectedTutorForDetail.email || "No email provided"}</span>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Phone Number</span>
                  <span className="text-sm font-semibold text-foreground mt-0.5 block">{selectedTutorForDetail.phone || "No phone provided"}</span>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Registration Date</span>
                  <span className="text-sm font-semibold text-foreground mt-0.5 block">
                    {selectedTutorForDetail.createdAt ? new Date(selectedTutorForDetail.createdAt).toLocaleString() : "Not available"}
                  </span>
                </div>
              </div>

              {/* Source (Where did they hear about us?) */}
              {selectedTutorForDetail.hearAboutUs && (
                <div className="space-y-2">
                  <h4 className="text-sm font-bold text-foreground uppercase tracking-wider">Where did they hear about us?</h4>
                  <div className="p-4 rounded-xl bg-indigo-50/20 dark:bg-indigo-950/10 border border-indigo-100/30 leading-relaxed text-sm text-foreground font-medium">
                    {selectedTutorForDetail.hearAboutUs}
                  </div>
                </div>
              )}

              {/* Professional Bio */}
              <div className="space-y-2">
                <h4 className="text-sm font-bold text-foreground uppercase tracking-wider">Professional Bio</h4>
                <div className="p-4 rounded-xl bg-secondary/5 border leading-relaxed text-sm text-muted-foreground min-h-[60px] whitespace-pre-wrap">
                  {selectedTutorForDetail.bio || "No professional bio written yet."}
                </div>
              </div>

              {/* Credentials & Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Highest Qualification</span>
                  <span className="text-sm font-semibold text-foreground bg-secondary/15 px-3 py-2 rounded-lg border border-border/30 block">
                    {selectedTutorForDetail.qualification || "Not specified"}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Teaching Experience</span>
                  <span className="text-sm font-semibold text-foreground bg-secondary/15 px-3 py-2 rounded-lg border border-border/30 block">
                    {selectedTutorForDetail.experience ? `${selectedTutorForDetail.experience} Years` : "Not specified"}
                  </span>
                </div>
              </div>

              {/* Target Classes and Boards Taught */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider block flex items-center gap-1">
                    <GraduationCap className="h-3.5 w-3.5 text-primary" /> Classes / Grade Levels Taught
                  </span>
                  {selectedTutorForDetail.classesTaught && selectedTutorForDetail.classesTaught.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 bg-secondary/15 p-3 rounded-lg border border-border/30">
                      {selectedTutorForDetail.classesTaught.map((cls: string) => (
                        <Badge key={cls} variant="outline" className="bg-primary/10 text-primary border-primary/20 text-xs font-semibold">
                          {cls}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground italic bg-secondary/15 p-3 rounded-lg border border-border/30 block">
                      Not specified
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider block flex items-center gap-1">
                    <Award className="h-3.5 w-3.5 text-indigo-500" /> Educational Boards Taught
                  </span>
                  {selectedTutorForDetail.boardsTaught && selectedTutorForDetail.boardsTaught.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 bg-secondary/15 p-3 rounded-lg border border-border/30">
                      {selectedTutorForDetail.boardsTaught.map((board: string) => (
                        <Badge key={board} variant="outline" className="bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-200/50 text-xs font-semibold">
                          {board}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground italic bg-secondary/15 p-3 rounded-lg border border-border/30 block">
                      Not specified
                    </span>
                  )}
                </div>
              </div>

              {/* Preferred Languages to Speak */}
              <div className="space-y-1.5">
                <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider block flex items-center gap-1">
                  <Languages className="h-3.5 w-3.5 text-primary" /> Preferred Languages to Speak
                </span>
                {selectedTutorForDetail.languages && selectedTutorForDetail.languages.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 bg-secondary/15 p-3 rounded-lg border border-border/30">
                    <span className="text-sm font-semibold text-primary mr-1">
                      {selectedTutorForDetail.languages.join(" · ")}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedTutorForDetail.languages.map((lang: string) => (
                        <Badge key={lang} variant="outline" className="bg-primary/10 text-primary border-primary/20 text-xs font-semibold">
                          {lang}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground italic bg-secondary/15 p-3 rounded-lg border border-border/30 block">
                    Not specified
                  </span>
                )}
              </div>

              {/* Subjects and Rates */}
              <div className="space-y-2">
                <h4 className="text-sm font-bold text-foreground uppercase tracking-wider">Subjects & Hourly Rates</h4>
                {selectedTutorForDetail.subjectRates && selectedTutorForDetail.subjectRates.length > 0 ? (
                  <div className="border rounded-xl overflow-hidden bg-card shadow-sm">
                    <Table>
                      <TableHeader className="bg-secondary/40 text-[9px] uppercase tracking-wider font-bold">
                        <TableRow>
                          <TableHead className="font-bold h-9">Subject</TableHead>
                          <TableHead className="font-bold h-9 text-right px-4">Hourly Rate</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedTutorForDetail.subjectRates.map((sr: any, idx: number) => (
                          <TableRow key={idx} className="hover:bg-secondary/5 border-b last:border-0 border-border/40">
                            <TableCell className="font-bold text-xs py-2">{sr.subject.replace(/\s*\((Academic|Extracurricular)\)/i, "")}</TableCell>
                            <TableCell className="text-right font-extrabold text-xs text-emerald-600 py-2 px-4">₹{sr.rate}/hr</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="p-3 bg-secondary/10 rounded-lg text-xs text-muted-foreground italic border border-dashed text-center">
                    Default rate applies: ₹{selectedTutorForDetail.hourlyRate || 500}/hr (No subject-specific rates set)
                  </div>
                )}
              </div>

               {/* Classroom Location (Offline/Hybrid) */}
              {(selectedTutorForDetail.mode?.toLowerCase() === "offline" || selectedTutorForDetail.mode?.toLowerCase() === "both") && selectedTutorForDetail.address && (
                <div className="space-y-2">
                  <h4 className="text-sm font-bold text-foreground uppercase tracking-wider">Classroom Location (Offline)</h4>
                  <div className="p-4 rounded-xl bg-secondary/5 border space-y-3">
                    <div>
                      <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block">Classroom Address</span>
                      <span className="text-sm font-semibold text-foreground mt-0.5 block">{selectedTutorForDetail.address}</span>
                    </div>

                    <div className="relative w-full h-40 overflow-hidden rounded-lg border bg-secondary/20 shadow-inner">
                      <iframe
                        title="Tutor Classroom Location Map"
                        width="100%"
                        height="100%"
                        style={{ border: 0 }}
                        loading="lazy"
                        src={`https://maps.google.com/maps?q=${encodeURIComponent(selectedTutorForDetail.address + ", " + (selectedTutorForDetail.city || ""))}&t=&z=14&ie=UTF8&iwloc=&output=embed`}
                      />
                    </div>

                    {selectedTutorForDetail.googleMapsUrl && (
                      <a 
                        href={selectedTutorForDetail.googleMapsUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-rose-500 hover:underline inline-flex items-center gap-1"
                      >
                        <MapPin className="h-3.5 w-3.5" /> View on Google Maps
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* Direct Google Meet Link Section */}
              {selectedTutorForDetail.googleMeetLink && (
                <div className="space-y-2">
                  <h4 className="text-sm font-bold text-foreground uppercase tracking-wider">Direct Google Meet Link</h4>
                  <div className="p-4 rounded-xl border border-emerald-100 dark:border-emerald-900/40 bg-emerald-50/20 dark:bg-emerald-950/10 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600">
                        <Video className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-foreground">Google Meet Room</p>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate max-w-[280px]">
                          {selectedTutorForDetail.googleMeetLink}
                        </p>
                      </div>
                    </div>
                    <a 
                      href={selectedTutorForDetail.googleMeetLink.startsWith('http') ? selectedTutorForDetail.googleMeetLink : `https://${selectedTutorForDetail.googleMeetLink}`} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-emerald-600 hover:text-emerald-700 bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 py-2 px-4 rounded-lg border border-emerald-200 dark:border-emerald-900/30 transition-colors inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Open Meet
                    </a>
                  </div>
                </div>
              )}

              {/* KYC Document Section */}
              <div className="space-y-2">
                <h4 className="text-sm font-bold text-foreground uppercase tracking-wider">Resume / CV</h4>
                {selectedTutorForDetail.verificationDocument ? (
                  <div className="p-4 rounded-xl border border-indigo-100 dark:border-indigo-900/40 bg-indigo-50/20 dark:bg-indigo-950/10 flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">📄</span>
                      <div>
                        <p className="text-xs font-bold text-foreground">Resume / CV Document</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">Uploaded resume or CV (PDF/Image)</p>
                      </div>
                    </div>
                    <a 
                      href={resolveAssetUrl(selectedTutorForDetail.verificationDocument)} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-700 bg-indigo-100 hover:bg-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-400 py-2 px-4 rounded-lg border border-indigo-200 dark:border-indigo-900/30 transition-colors"
                    >
                      Open Document
                    </a>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-secondary/5 border border-dashed text-center text-xs text-muted-foreground italic">
                    No Resume/CV document has been uploaded yet.
                  </div>
                )}
              </div>

              {/* Book Verification Demo Section */}
              <div className="space-y-2 border-t pt-4 border-border/40 mt-4">
                <h4 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Video className="h-4 w-4 text-blue-500" /> Book Verification Demo Class
                </h4>
                <p className="text-xs text-muted-foreground">
                  Send a request to the tutor to schedule a demo class with the administrator for verification.
                </p>

                {/* Tutor Availability Info */}
                {((selectedTutorForDetail.availability && selectedTutorForDetail.availability.length > 0) || 
                  (selectedTutorForDetail.availableTimings && selectedTutorForDetail.availableTimings.length > 0)) ? (
                  <div className="mt-3 p-4 rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50/10 dark:bg-amber-950/5 space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="text-xs font-bold text-amber-800 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> Tutor's General Availability
                      </span>
                      <Badge variant="outline" className="bg-amber-100/50 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-900 text-[10px] font-bold">
                        Timezone: {selectedTutorForDetail.timezone ? `${getTimeZoneAbbreviation(selectedTutorForDetail.timezone)} (${selectedTutorForDetail.timezone})` : 'IST (Asia/Kolkata)'}
                      </Badge>
                    </div>

                    {selectedTutorForDetail.availability && selectedTutorForDetail.availability.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
                        {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => {
                          const rawSlots = selectedTutorForDetail.availability.filter((a: any) => a.day === day);
                          if (rawSlots.length === 0) return null;
                          
                          // Deduplicate slots to prevent displaying the exact same timings
                          const seen = new Set<string>();
                          const daySlots = rawSlots.filter((slot: any) => {
                            const key = `${slot.startTime}-${slot.endTime}`;
                            if (seen.has(key)) return false;
                            seen.add(key);
                            return true;
                          });

                          return (
                            <div key={day} className="flex flex-col p-2 border rounded-lg bg-background/50">
                              <span className="font-bold text-foreground text-xs">{day}</span>
                              <div className="flex flex-wrap gap-1 mt-1">
                                {daySlots.map((slot: any, idx: number) => (
                                  <Badge key={idx} variant="secondary" className="text-[9px] font-semibold py-0.5 px-1.5 bg-secondary/50">
                                    {format(parse(slot.startTime, 'HH:mm', new Date()), 'h:mm a')} - {format(parse(slot.endTime, 'HH:mm', new Date()), 'h:mm a')}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {selectedTutorForDetail.availableTimings.map((timing: string, i: number) => (
                          <Badge key={i} variant="secondary" className="text-[10px] py-0.5 px-2 font-medium">{timing}</Badge>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-3 p-3 rounded-xl border border-dashed text-center text-xs text-muted-foreground italic">
                    No availability timings or days specified by this tutor.
                  </div>
                )}
                <div className="flex flex-col sm:flex-row gap-3 items-end sm:items-center mt-2 p-4 border rounded-xl bg-secondary/5">
                  <div className="flex-1 w-full space-y-1">
                    <label htmlFor="demo-datetime" className="text-[10px] font-bold text-muted-foreground uppercase">
                      Select Date & Time
                    </label>
                    <Input 
                      id="demo-datetime"
                      type="datetime-local" 
                      className="bg-background shadow-sm h-9 text-xs" 
                      value={verificationDemoTiming}
                      onChange={(e) => setVerificationDemoTiming(e.target.value)}
                    />
                  </div>
                  <Button 
                    type="button"
                    onClick={handleBookVerificationDemo}
                    disabled={isBookingDemo}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-9 px-4 shrink-0 shadow-sm hover:shadow-blue-500/20"
                  >
                    {isBookingDemo ? "Booking..." : "Request Demo Class"}
                  </Button>
                </div>
              </div>

              {/* Quick Actions Footer inside Modal */}
              <div className="flex flex-wrap gap-2.5 justify-end pt-4 border-t border-border/40">
                {selectedTutorForDetail.status === "pending" ? (
                  <>
                    <Button 
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold" 
                      onClick={() => {
                        handleApproval(selectedTutorForDetail.id, "approved");
                        setIsDetailDialogOpen(false);
                      }}
                    >
                      <CheckCircle className="mr-1.5 h-4 w-4" /> Approve Tutor
                    </Button>
                    <Button 
                      variant="outline"
                      className="text-rose-600 hover:bg-rose-50 border-rose-200 font-bold" 
                      onClick={() => {
                        handleApproval(selectedTutorForDetail.id, "rejected");
                        setIsDetailDialogOpen(false);
                      }}
                    >
                      <XCircle className="mr-1.5 h-4 w-4" /> Reject Tutor
                    </Button>
                  </>
                ) : (
                  <>
                    {selectedTutorForDetail.status === "approved" && (
                      <Button 
                        variant="outline"
                        className="text-rose-600 hover:bg-rose-50 border-rose-200 font-bold" 
                        onClick={() => {
                          handleApproval(selectedTutorForDetail.id, "rejected");
                          setIsDetailDialogOpen(false);
                        }}
                      >
                        <XCircle className="mr-1.5 h-4 w-4" /> Disapprove Tutor
                      </Button>
                    )}
                    <Button 
                      variant={selectedTutorForDetail.featured ? "outline" : "default"} 
                      className={`font-bold ${
                        selectedTutorForDetail.featured 
                          ? "border-amber-500/50 text-amber-600 hover:bg-amber-50" 
                          : "bg-indigo-600 hover:bg-indigo-700 text-white"
                      }`}
                      onClick={() => {
                        toggleFeatured(selectedTutorForDetail);
                        // Update modal state instantly to reflect UI feature changes
                        setSelectedTutorForDetail((prev: any) => prev ? { ...prev, featured: !prev.featured } : null);
                      }}
                    >
                      <Star className={`mr-1.5 h-4 w-4 ${selectedTutorForDetail.featured ? "fill-amber-400 text-amber-500" : ""}`} />
                      {selectedTutorForDetail.featured ? "Remove Featured" : "Make Featured"}
                    </Button>
                  </>
                 )}
                 <Button 
                   variant={selectedTutorForDetail.isVerified ? "outline" : "default"} 
                   className={`font-bold ${
                     selectedTutorForDetail.isVerified 
                       ? "border-blue-500/50 text-blue-600 hover:bg-blue-50" 
                       : "bg-blue-600 hover:bg-blue-700 text-white shadow-sm hover:shadow-blue-500/20"
                   }`}
                   onClick={() => {
                     toggleVerified(selectedTutorForDetail);
                     setSelectedTutorForDetail((prev: any) => prev ? { ...prev, isVerified: !prev.isVerified } : null);
                   }}
                 >
                   <CheckCircle className={`mr-1.5 h-4 w-4 ${selectedTutorForDetail.isVerified ? "fill-blue-500 text-white" : ""}`} />
                   {selectedTutorForDetail.isVerified ? "Remove Verified" : "Give Verified"}
                 </Button>
                 <Button 
                   className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold gap-1.5 shadow-sm hover:shadow-indigo-500/20"
                   onClick={() => handleMessageTutor(selectedTutorForDetail)}
                 >
                   <MessageSquare className="h-4 w-4" /> Message Tutor
                 </Button>
                 <Button 
                   variant="outline"
                   className="border-primary/20 text-primary hover:bg-primary/5 font-bold"
                   onClick={() => setIsEditingProfile(true)}
                 >
                   Edit Profile
                 </Button>
                 <Button variant="ghost" onClick={() => setIsDetailDialogOpen(false)}>
                   Close
                 </Button>
              </div>
            </div>
            )
          )}
        </DialogContent>
      </Dialog>

      {/* Student Details Modal */}
      <Dialog 
        open={isStudentDetailDialogOpen} 
        onOpenChange={(open) => {
          setIsStudentDetailDialogOpen(open);
          if (!open) setIsEditingStudentProfile(false);
        }}
      >
        <DialogContent className={`${isEditingStudentProfile ? "sm:max-w-lg" : "sm:max-w-md"} w-[calc(100vw-2rem)] sm:w-full max-h-[90vh] overflow-y-auto transition-all p-4 sm:p-6`}>
          <DialogHeader className="pr-10 sm:pr-12">
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
              <DialogTitle className="text-xl sm:text-2xl font-bold flex items-center gap-2">
                <GraduationCap className="h-5 w-5 sm:h-6 sm:w-6 text-indigo-500 shrink-0" /> 
                <span>{isEditingStudentProfile ? "Edit Student Details" : "Student Profile"}</span>
              </DialogTitle>
              {!isEditingStudentProfile && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditingStudentProfile(true)}
                  className="rounded-lg h-8 text-xs font-bold border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 gap-1.5 shadow-sm shrink-0"
                >
                  <Pencil className="h-3 w-3" /> Edit Details
                </Button>
              )}
            </div>
            <DialogDescription className="text-xs sm:text-sm">
              {isEditingStudentProfile 
                ? "Update student registration credentials, contact details, and grade level."
                : "View detailed registration information for this student account."
              }
            </DialogDescription>
          </DialogHeader>

          {selectedStudentForDetail && (
            isEditingStudentProfile ? (
              <div className="space-y-4 py-2">
                <div className="p-3 bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-900/40 rounded-xl text-xs text-indigo-700 dark:text-indigo-300 font-medium flex items-center gap-2">
                  <Pencil className="h-4 w-4 shrink-0 text-indigo-600" />
                  <span>Editing registration details for <strong>{selectedStudentForDetail.full_name}</strong>. Changes apply across active classes.</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-xs font-bold text-foreground">Full Name *</Label>
                    <Input
                      value={editStudentName}
                      onChange={(e) => setEditStudentName(e.target.value)}
                      placeholder="e.g. Abhiram Kumar"
                      className="h-9 text-xs sm:text-sm bg-background font-semibold"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-foreground">Account Type</Label>
                    <Select value={editStudentOrParent} onValueChange={setEditStudentOrParent}>
                      <SelectTrigger className="h-9 text-xs sm:text-sm bg-background font-semibold">
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Student">Student</SelectItem>
                        <SelectItem value="Parent">Parent</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {editStudentOrParent === "Parent" && (
                    <div className="space-y-1 animate-in fade-in duration-150">
                      <Label className="text-xs font-bold text-foreground">Child (Student) Name</Label>
                      <Input
                        value={editStudentChildName}
                        onChange={(e) => setEditStudentChildName(e.target.value)}
                        placeholder="Child's full name"
                        className="h-9 text-xs sm:text-sm bg-background font-semibold"
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-foreground">Email Address *</Label>
                    <Input
                      type="email"
                      value={editStudentEmail}
                      onChange={(e) => setEditStudentEmail(e.target.value)}
                      placeholder="email@example.com"
                      className="h-9 text-xs sm:text-sm bg-background"
                    />
                  </div>

                  <InternationalPhoneInput
                    id="editStudentPhone"
                    label="Phone Number"
                    required={false}
                    value={editStudentPhone}
                    onChange={(fullPhone) => setEditStudentPhone(fullPhone)}
                  />

                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-foreground">Class / Grade</Label>
                    <Select value={editStudentClass} onValueChange={setEditStudentClass}>
                      <SelectTrigger className="h-9 text-xs sm:text-sm bg-background font-semibold">
                        <SelectValue placeholder="Select class" />
                      </SelectTrigger>
                      <SelectContent className="max-h-[220px]">
                        {STUDENT_CLASS_OPTIONS.map((c) => (
                          <SelectItem key={c} value={c}>{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-foreground">Board</Label>
                    <Select
                      value={editStudentBoard}
                      onValueChange={(value) => {
                        setEditStudentBoard(value);
                        if (value !== "State") setEditStudentState("");
                        if (value !== "Other") setEditStudentOtherBoard("");
                      }}
                    >
                      <SelectTrigger className="h-9 text-xs sm:text-sm bg-background font-semibold">
                        <SelectValue placeholder="Select board" />
                      </SelectTrigger>
                      <SelectContent>
                        {STUDENT_BOARD_OPTIONS.map((board) => (
                          <SelectItem key={board} value={board}>{board}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {editStudentBoard === "Other" && (
                    <div className="space-y-1 animate-in fade-in duration-150">
                      <Label className="text-xs font-bold text-foreground">Specify school board *</Label>
                      <Input
                        value={editStudentOtherBoard}
                        onChange={(e) => setEditStudentOtherBoard(e.target.value)}
                        maxLength={100}
                        placeholder="Enter the student's school board"
                        className="h-9 text-xs sm:text-sm bg-background font-semibold"
                      />
                    </div>
                  )}

                  {editStudentBoard === "State" && (
                    <div className="space-y-1 animate-in fade-in duration-150">
                      <Label className="text-xs font-bold text-foreground">Which State? *</Label>
                      <Input
                        value={editStudentState}
                        onChange={(e) => setEditStudentState(e.target.value)}
                        maxLength={100}
                        placeholder="Enter the student's state"
                        className="h-9 text-xs sm:text-sm bg-background font-semibold"
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-foreground">Interested Subject</Label>
                    <Select value={editStudentInterestedSubject} onValueChange={setEditStudentInterestedSubject}>
                      <SelectTrigger className="h-9 text-xs sm:text-sm bg-background font-semibold">
                        <SelectValue placeholder="Select subject" />
                      </SelectTrigger>
                      <SelectContent className="max-h-[220px]">
                        {ALL_SUBJECTS.map((sub) => (
                          <SelectItem key={sub} value={sub}>{sub}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-xs font-bold text-foreground">Time Zone</Label>
                    <Select value={editStudentTimezone} onValueChange={setEditStudentTimezone}>
                      <SelectTrigger className="h-9 text-xs sm:text-sm bg-background font-semibold">
                        <SelectValue placeholder="Select timezone" />
                      </SelectTrigger>
                      <SelectContent className="max-h-[220px]">
                        {COMMON_TIMEZONES.map((tz) => (
                          <SelectItem key={tz} value={tz}>{tz}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-xs font-bold text-foreground">How they heard about us</Label>
                    <Select value={editStudentHeardAboutUs} onValueChange={setEditStudentHeardAboutUs}>
                      <SelectTrigger className="h-9 text-xs sm:text-sm bg-background font-semibold">
                        <SelectValue placeholder="Select source" />
                      </SelectTrigger>
                      <SelectContent className="max-h-[220px]">
                        {STUDENT_HEARD_ABOUT_US_OPTIONS.map((opt) => (
                          <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsEditingStudentProfile(false)}
                    disabled={isSavingStudentProfile}
                    className="h-9 text-xs font-semibold"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    onClick={handleSaveStudentDetail}
                    disabled={isSavingStudentProfile}
                    className="h-9 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 shadow-sm"
                  >
                    {isSavingStudentProfile ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving...
                      </>
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5" /> Save Changes
                      </>
                    )}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-6 py-4">
                {/* Header profile section with Avatar */}
                <div className="flex items-center gap-4 pb-4 border-b">
                  <div className="h-16 w-16 rounded-full border shadow-sm overflow-hidden bg-muted flex items-center justify-center shrink-0">
                    {selectedStudentForDetail.avatar ? (
                      <img 
                        src={resolveAssetUrl(selectedStudentForDetail.avatar)} 
                        alt={selectedStudentForDetail.full_name} 
                        className="h-full w-full object-cover" 
                        onError={(e: any) => {
                          e.target.onerror = null;
                          e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedStudentForDetail.full_name || "S")}&background=random&size=200`;
                        }}
                      />
                    ) : (
                      <span className="font-bold text-2xl text-indigo-500 uppercase">
                        {(selectedStudentForDetail.full_name || "S").charAt(0)}
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-foreground leading-tight">
                      {selectedStudentForDetail.full_name}
                    </h3>
                    <Badge variant="outline" className="mt-1 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 border-indigo-200">
                      {selectedStudentForDetail.student_or_parent || "Student"}
                    </Badge>
                  </div>
                </div>

                {/* General details grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block">Email Address</span>
                    <span className="text-sm font-semibold text-foreground break-all">{selectedStudentForDetail.email || "–"}</span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block">Phone Number</span>
                    <span className="text-sm font-semibold text-foreground">{selectedStudentForDetail.phone || "–"}</span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block">Class / Grade</span>
                    <span className="text-sm font-semibold text-foreground">
                      <Badge variant="outline" className="bg-secondary/20">{selectedStudentForDetail.student_class || selectedStudentForDetail.studentClass || "–"}</Badge>
                    </span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block">Board</span>
                    <span className="text-sm font-semibold text-foreground">
                      {(() => {
                        const board = selectedStudentForDetail.student_board || selectedStudentForDetail.studentBoard;
                        const state = selectedStudentForDetail.student_state || selectedStudentForDetail.studentState;
                        if (!board) return "–";
                        return board === "State" && state ? `${board} (${state})` : board;
                      })()}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block">Interested Subject(s)</span>
                    <span className="text-sm font-semibold text-foreground">
                      {selectedStudentForDetail.interested_subject || selectedStudentForDetail.interestedSubject || selectedStudentForDetail.subject ? (
                        <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20">
                          {selectedStudentForDetail.interested_subject || selectedStudentForDetail.interestedSubject || selectedStudentForDetail.subject}
                        </Badge>
                      ) : (
                        "–"
                      )}
                    </span>
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block">Time Zone</span>
                    <span className="text-sm font-semibold text-foreground">
                      {selectedStudentForDetail.timezone ? `${getTimeZoneAbbreviation(selectedStudentForDetail.timezone)} (${selectedStudentForDetail.timezone})` : 'IST (Asia/Kolkata)'}
                    </span>
                  </div>
                </div>

                {/* Conditional section if Parent was registered */}
                {selectedStudentForDetail.student_or_parent === "Parent" && selectedStudentForDetail.student_name && (
                  <div className="space-y-1 p-3 rounded-lg bg-indigo-500/5 border border-indigo-500/10">
                    <span className="text-[10px] text-indigo-500 font-bold uppercase tracking-wider block">Child (Student) Name</span>
                    <span className="text-sm font-bold text-foreground">{selectedStudentForDetail.student_name}</span>
                  </div>
                )}

                {/* Referral Source */}
                <div className="space-y-1 p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold uppercase tracking-wider block flex items-center gap-1">
                    <Sparkles className="h-3 w-3" /> How they heard about us
                  </span>
                  <span className="text-sm font-bold text-foreground">
                    {selectedStudentForDetail.heard_about_us || selectedStudentForDetail.heardAboutUs || "Not specified / Existing User"}
                  </span>
                </div>

                {/* Referral Code & Attribution */}
                {(() => {
                  const refInfo = selectedStudentForDetail.referralInfo;
                  const usedCode = selectedStudentForDetail.usedReferralCode || refInfo?.usedReferralCode || selectedStudentForDetail.marketingRefCode;
                  const referrer = refInfo?.referrer;
                  const referrerName = selectedStudentForDetail.referrerName || referrer?.name;
                  const referrerRole = selectedStudentForDetail.referrerRole || referrer?.role;
                  const referrerEmail = selectedStudentForDetail.referrerEmail || referrer?.email;
                  const referrerPhone = referrer?.phone;
                  const hasReferral = Boolean(usedCode || referrerName || selectedStudentForDetail.referredBy);

                  return (
                    <div className={`space-y-2.5 p-3.5 rounded-xl border transition-all ${
                      hasReferral 
                        ? "bg-gradient-to-br from-purple-500/10 via-indigo-500/5 to-purple-500/5 border-purple-500/30 dark:border-purple-500/20 shadow-sm" 
                        : "bg-secondary/15 border-border/60"
                    }`}>
                      <div className="flex items-center justify-between">
                        <span className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                          hasReferral ? "text-purple-600 dark:text-purple-400" : "text-muted-foreground"
                        }`}>
                          <Gift className="h-3.5 w-3.5" /> Referral Code & Attribution
                        </span>
                        {hasReferral ? (
                          <Badge className="bg-purple-600 hover:bg-purple-700 text-white font-mono text-[10px] px-2 py-0.5 shadow-sm">
                            Referred Signup
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] font-medium text-muted-foreground border-border">
                            Direct Signup
                          </Badge>
                        )}
                      </div>

                      {hasReferral ? (
                        <div className="space-y-2 pt-0.5">
                          {/* Referral code applied */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-card/90 dark:bg-card/70 p-2.5 rounded-lg border border-purple-200/60 dark:border-purple-900/40 gap-2">
                            <div className="space-y-0.5">
                              <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block">Referral Code Used</span>
                              <span className="text-xs text-muted-foreground">Code submitted at signup</span>
                            </div>
                            <span className="font-mono font-bold text-sm tracking-wider text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-3 py-1 rounded-md border border-purple-200 dark:border-purple-800 shadow-sm select-all self-start sm:self-auto">
                              {usedCode || (referrer?.referralCode) || "APPLIED"}
                            </span>
                          </div>

                          {/* Whom they used / Referrer details */}
                          <div className="bg-card/90 dark:bg-card/70 p-2.5 rounded-lg border border-purple-200/60 dark:border-purple-900/40 space-y-1.5">
                            <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block">
                              Referred By (Owner of Code)
                            </span>
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span className="text-sm font-bold text-foreground flex items-center gap-1.5">
                                {referrerName || "Referred User"}
                              </span>
                              {referrerRole && (
                                <Badge variant="outline" className={`text-[10px] font-bold capitalize ${
                                  referrerRole === 'tutor' 
                                    ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200' 
                                    : referrerRole === 'student' 
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200' 
                                    : 'bg-purple-50 text-purple-600 border-purple-200'
                                }`}>
                                  {referrerRole === 'tutor' ? '👨‍🏫 Tutor' : referrerRole === 'student' ? '🎓 Student' : '📢 Affiliate'}
                                </Badge>
                              )}
                            </div>

                            {(referrerEmail || referrerPhone || referrer?.referralCode) && (
                              <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 border-t border-border/40">
                                {referrerEmail && (
                                  <span className="flex items-center gap-1 break-all">
                                    <Mail className="h-3 w-3 text-muted-foreground shrink-0" /> {referrerEmail}
                                  </span>
                                )}
                                {referrerPhone && (
                                  <span className="flex items-center gap-1">
                                    <Phone className="h-3 w-3 text-muted-foreground shrink-0" /> {referrerPhone}
                                  </span>
                                )}
                                {referrer?.referralCode && (
                                  <span className="flex items-center gap-1 font-mono text-[11px]">
                                    <Tag className="h-3 w-3 text-muted-foreground shrink-0" /> {referrer.referralCode}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs text-muted-foreground py-0.5">
                          No referral code was used during registration (direct sign up).
                        </div>
                      )}
                    </div>
                  );
                })()}

                <section className="space-y-3 rounded-xl border border-border/60 bg-secondary/10 p-4">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-indigo-500" />
                    <h4 className="text-sm font-bold text-foreground">Admin Notes &amp; Remarks</h4>
                  </div>
                  <div className="space-y-2">
                    <Textarea
                      value={studentAdminNote}
                      onChange={(e) => setStudentAdminNote(e.target.value)}
                      placeholder="Add a note about this student..."
                      maxLength={5000}
                      rows={3}
                      disabled={isSavingStudentAdminNote}
                    />
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleAddStudentAdminNote}
                        disabled={!studentAdminNote.trim() || isSavingStudentAdminNote}
                        className="gap-1.5"
                      >
                        {isSavingStudentAdminNote ? (
                          <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving...</>
                        ) : (
                          <><PlusCircle className="h-3.5 w-3.5" /> Add Note</>
                        )}
                      </Button>
                    </div>
                  </div>
                  <div className="max-h-56 space-y-2 overflow-y-auto">
                    {(selectedStudentForDetail.adminNotes || []).length > 0 ? (
                      [...selectedStudentForDetail.adminNotes]
                        .sort((a: StudentAdminNote, b: StudentAdminNote) => new Date(b.createdAt || "").getTime() - new Date(a.createdAt || "").getTime())
                        .map((note: StudentAdminNote) => (
                          <div key={note._id || `${note.createdAt}-${note.text}`} className="rounded-lg border bg-background p-3">
                            <p className="whitespace-pre-wrap break-words text-sm text-foreground">{note.text}</p>
                            <time className="mt-2 block text-[11px] text-muted-foreground">
                              {note.createdAt ? new Date(note.createdAt).toLocaleString() : "Date unavailable"}
                            </time>
                          </div>
                        ))
                    ) : (
                      <p className="text-xs text-muted-foreground">No notes have been added for this student.</p>
                    )}
                  </div>
                </section>

                {/* Dates / Metadata */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 pt-4 border-t text-xs text-muted-foreground">
                  <div>
                    <span>Joined Date:</span>
                    <span className="block font-medium text-foreground mt-0.5">
                      {selectedStudentForDetail.createdAt ? new Date(selectedStudentForDetail.createdAt).toLocaleString() : "Not available"}
                    </span>
                  </div>
                  <div>
                    <span>User ID:</span>
                    <span className="block font-mono text-[10px] text-foreground mt-0.5 select-all break-all">
                      {selectedStudentForDetail._id || selectedStudentForDetail.id || "–"}
                    </span>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-2 border-t">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsEditingStudentProfile(true)}
                    className="rounded-lg h-9 text-xs font-bold border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 gap-1.5 shadow-sm"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit Details
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setIsStudentDetailDialogOpen(false)}
                    className="rounded-lg h-9 px-4 text-xs hover:bg-secondary/20 hover:text-foreground"
                  >
                    Close
                  </Button>
                </div>
              </div>
            )
          )}
        </DialogContent>
      </Dialog>

      {/* Assessment Answers Dialog */}
      <Dialog open={isAnswersDialogOpen} onOpenChange={setIsAnswersDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-teal-600" />
              AI Assessment Review
            </DialogTitle>
            <DialogDescription>
              Reviewing quiz responses submitted by {selectedAssessmentPayment?.studentName}.
            </DialogDescription>
          </DialogHeader>

          {selectedAssessmentPayment && (
            <div className="space-y-6 mt-4">
              {/* Score / Meta summary */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5 bg-gradient-to-r from-teal-500/15 via-teal-500/5 to-transparent border border-teal-500/20 rounded-2xl">
                <div>
                  <h4 className="font-bold text-foreground text-sm">Graded Assessment Score</h4>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Submitted: {selectedAssessmentPayment.assessmentAttemptedAt ? new Date(selectedAssessmentPayment.assessmentAttemptedAt).toLocaleString() : "N/A"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {(() => {
                    const currentTotal = Object.keys(editedScores).reduce((acc, qid) => acc + (editedScores[qid] || 0), 0);
                    const isModified = currentTotal !== selectedAssessmentPayment.assessmentScore;
                    return (
                      <div className="text-right">
                        <span className="text-[10px] text-muted-foreground uppercase font-extrabold block">Total Score</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {isModified && (
                            <span className="text-xs text-muted-foreground line-through mr-1">
                              {selectedAssessmentPayment.assessmentScore}/100
                            </span>
                          )}
                          <span className={`font-extrabold px-3 py-1.5 rounded-xl text-lg shadow-sm text-white ${isModified ? 'bg-indigo-600' : 'bg-teal-600'}`}>
                            {currentTotal}/100
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Answers details */}
              <div className="space-y-6">
                {/* Part A: Multiple Choice Questions */}
                <div className="space-y-3">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground border-b pb-1.5 flex items-center gap-1">
                    <CheckCircle className="h-4 w-4 text-teal-600" /> Part A: MCQs (Auto-Graded, 5 pts each)
                  </h4>
                  {[
                    { id: "q1", question: "What does the 'AI' in 'AI Future Skills' stand for?", correct: "Artificial Intelligence" },
                    { id: "q2", question: "Which of the following is an example of an AI-powered system that can write essays, answer questions, and write code?", correct: "A chatbot like ChatGPT" },
                    { id: "q3", question: "How does a machine learning model learn to recognize a dog in an image?", correct: "By looking at thousands of labeled dog photos" },
                    { id: "q4", question: "What is 'prompt engineering' in the context of generative AI?", correct: "Writing clear instructions to guide an AI's response" },
                    { id: "q5", question: "When an AI chatbot creates an answer that sounds very convincing but is completely made up and incorrect, this is called:", correct: "A hallucination" },
                    { id: "q6", question: "Why is data important for training Artificial Intelligence models?", correct: "AI models use data to find patterns and learn from examples" },
                    { id: "q7", question: "What is an 'algorithm' in computer science?", correct: "A step-by-step set of instructions to solve a problem" },
                    { id: "q8", question: "What is the main difference between a regular computer and an AI robot?", correct: "A robot has physical sensors and actuators to interact with the physical world" },
                    { id: "q9", question: "What is a 'deepfake'?", correct: "An AI-generated fake video or image that looks extremely realistic" },
                    { id: "q10", question: "If an AI tool asks you to upload personal details like your home address or phone number to test its features, what is the best practice?", correct: "Do not share personal details and check with a parent or teacher" }
                  ].map((q, idx) => {
                    const studentAns = selectedAssessmentPayment.assessmentAnswers?.[q.id];
                    const isCorrect = studentAns === q.correct;
                    const qScore = editedScores[q.id] || 0;

                    return (
                      <div key={q.id} className="p-3.5 border border-border/40 rounded-xl space-y-2 bg-card">
                        <div className="font-semibold text-xs text-foreground flex items-start gap-2">
                          <span className="h-5 w-5 bg-secondary text-foreground text-[10px] rounded-full flex items-center justify-center shrink-0 mt-0.5 font-bold">
                            {idx + 1}
                          </span>
                          <span className="flex-1 leading-snug">{q.question}</span>
                          <Badge variant="outline" className={`font-bold shrink-0 text-[10px] px-1.5 py-0.5 border-none ${isCorrect ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                            {qScore} / 5 pts
                          </Badge>
                        </div>

                        <div className="grid gap-1.5 text-xs pl-7">
                          <div className={`p-2 rounded-lg flex items-center justify-between ${
                            isCorrect 
                              ? "bg-emerald-500/5 text-emerald-800 dark:text-emerald-300 border border-emerald-500/10" 
                              : "bg-rose-500/5 text-rose-800 dark:text-rose-300 border border-rose-500/10"
                          }`}>
                            <span className="leading-snug">
                              <strong>Student's Answer:</strong> {studentAns || "No answer submitted"}
                            </span>
                            {isCorrect ? (
                              <CheckCircle className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                            )}
                          </div>

                          {!isCorrect && (
                            <div className="p-2 rounded-lg bg-emerald-500/5 text-emerald-800 dark:text-emerald-300 border border-emerald-500/10">
                              <strong>Correct Option:</strong> {q.correct}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Part B: Written Explanations */}
                <div className="space-y-3 pt-2">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground border-b pb-1.5 flex items-center gap-1">
                    <BookOpen className="h-4 w-4 text-teal-600" /> Part B: Written Explanations (Heuristic Auto-Graded, 10 pts max)
                  </h4>
                  {[
                    { id: "t1", question: "In your own words, explain how an AI model learns to complete a task (like identifying fruits or predicting weather) without being explicitly programmed for it.", keywords: "patterns, data, examples, train, learn, predict, features" },
                    { id: "t2", question: "Imagine you want an AI chatbot to help you write a science fiction story about a friendly robot. Write a good, detailed prompt that you would use to get the best result.", keywords: "role, context, instructions, topic, friendly, story, robot, details" },
                    { id: "t3", question: "Why is it important to make sure that the data used to train AI models is fair and diverse? What could happen if the data is biased?", keywords: "fairness, bias, unfair, diverse, mistakes, discrimination, incorrect" },
                    { id: "t4", question: "Identify one way you or your family uses AI in daily life (e.g., streaming recommendations, map navigation, voice helpers) and explain how it makes tasks easier.", keywords: "recommend, map, assistant, easier, save, time, search, smart" },
                    { id: "t5", question: "If you use an AI tool to write an assignment or project for school, why is it risky to copy and paste the answer directly without reading or editing it?", keywords: "incorrect, hallucination, cheat, plagiarism, check, learn, fact" }
                  ].map((t, idx) => {
                    const studentAns = selectedAssessmentPayment.assessmentAnswers?.[t.id];
                    const currentScore = editedScores[t.id] !== undefined ? editedScores[t.id] : 0;

                    return (
                      <div key={t.id} className="p-4 border border-border/40 rounded-xl space-y-3 bg-card shadow-sm">
                        <div className="font-semibold text-xs text-foreground flex items-start gap-2">
                          <span className="h-5 w-5 bg-secondary text-foreground text-[10px] rounded-full flex items-center justify-center shrink-0 mt-0.5 font-bold">
                            {idx + 11}
                          </span>
                          <span className="flex-1 leading-snug">{t.question}</span>
                          <Badge variant="outline" className={`font-bold shrink-0 text-[10px] px-1.5 py-0.5 border-none ${currentScore >= 7 ? 'bg-indigo-100 text-indigo-700' : currentScore >= 4 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-700'}`}>
                            {currentScore} / 10 pts
                          </Badge>
                        </div>

                        <div className="text-xs pl-7 space-y-2.5">
                          {/* Student Answer Textarea display */}
                          <div className="p-3 bg-secondary/10 rounded-xl border leading-relaxed text-muted-foreground italic min-h-[45px] whitespace-pre-wrap">
                            {studentAns || "No response submitted."}
                          </div>

                          {/* Matching Guidelines */}
                          <div className="text-[10px] text-muted-foreground leading-normal bg-secondary/5 p-2 rounded-lg border border-border/30">
                            <strong>Grading Target Keywords:</strong> <code className="text-teal-600 dark:text-teal-400">{t.keywords}</code>
                          </div>

                          {/* Override controls */}
                          <div className="flex items-center gap-3 mt-1.5 pt-1.5 border-t border-border/30">
                            <span className="text-[10px] uppercase font-bold text-muted-foreground">Override Score:</span>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={10}
                                value={currentScore}
                                onChange={(e) => {
                                  const val = Math.max(0, Math.min(10, Number(e.target.value)));
                                  setEditedScores(prev => ({ ...prev, [t.id]: val }));
                                }}
                                className="w-14 h-8 text-center text-xs font-bold rounded-lg border border-border/50 bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary shadow-sm"
                              />
                              <span className="text-xs text-muted-foreground">/ 10 pts</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Action */}
              <div className="flex justify-end gap-2.5 pt-4 border-t">
                <Button 
                  disabled={isSavingScores}
                  variant="outline"
                  onClick={handleSaveScores}
                  className="border-teal-600 text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/20 font-bold h-10 rounded-lg px-4 shadow-sm"
                >
                  {isSavingScores ? (
                    <span className="flex items-center gap-1.5">
                      <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin"></span>
                      Saving...
                    </span>
                  ) : "Save Score Updates"}
                </Button>
                {!selectedAssessmentPayment.shortlisted && (
                  <Button 
                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold h-10 rounded-lg px-4 shadow-sm"
                    onClick={() => {
                      handleShortlist(selectedAssessmentPayment._id);
                      setIsAnswersDialogOpen(false);
                    }}
                  >
                    Shortlist Student
                  </Button>
                )}
                <Button variant="outline" onClick={() => setIsAnswersDialogOpen(false)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Booking Details Modal */}
      <Dialog open={isBookingDetailDialogOpen} onOpenChange={setIsBookingDetailDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold flex items-center gap-2">
              <BookOpen className="h-6 w-6 text-primary" /> Booking Detail Audit
            </DialogTitle>
            <DialogDescription>
              View metadata, contact information, and meeting links for this booking transaction.
            </DialogDescription>
          </DialogHeader>

          {selectedBookingForDetail && (() => {
            const tutorObj = tutors.find((t: any) =>
              (t.id && selectedBookingForDetail.tutorId && (t.id === selectedBookingForDetail.tutorId || t._id === selectedBookingForDetail.tutorId)) ||
              (t._id && selectedBookingForDetail.tutorId && (t._id === selectedBookingForDetail.tutorId || t.id === selectedBookingForDetail.tutorId)) ||
              (t.name && selectedBookingForDetail.tutorName && t.name.toLowerCase() === selectedBookingForDetail.tutorName.toLowerCase())
            );
            const tutorResumeDoc = selectedBookingForDetail.tutorVerificationDocument || tutorObj?.verificationDocument;

            return (
            <div className="space-y-6 py-4">
              {/* Core metadata stats grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-secondary/15 border border-border/40">
                <div>
                  <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block">Booking ID</span>
                  <span className="text-xs font-mono font-bold text-foreground mt-0.5 block">
                    {selectedBookingForDetail._id}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block">Status</span>
                  <Badge variant="outline" className={`mt-0.5 border-none font-bold text-[10px] ${
                    selectedBookingForDetail.status === 'enrolled' ? 'bg-indigo-100 text-indigo-700' :
                    selectedBookingForDetail.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                    selectedBookingForDetail.status === 'completed' ? 'bg-blue-100 text-blue-700' :
                    selectedBookingForDetail.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                    'bg-red-100 text-red-700'
                  }`}>
                    {selectedBookingForDetail.status.toUpperCase()}
                  </Badge>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block">Subject</span>
                  <span className="text-sm font-semibold text-foreground mt-0.5 block truncate" title={selectedBookingForDetail.subject}>
                    {selectedBookingForDetail.subject}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block">Plan Type</span>
                  <Badge variant="secondary" className="mt-0.5 text-xs bg-primary/10 text-primary hover:bg-primary/20">
                    {selectedBookingForDetail.planType || "Demo Session"}
                  </Badge>
                </div>
              </div>

              {selectedBookingForDetail.topicToLearn && (
                <div className="p-3.5 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/60 dark:border-purple-800/50">
                  <span className="text-[10px] text-purple-900 dark:text-purple-300 font-bold uppercase tracking-wider flex items-center gap-1.5 mb-1">
                    <BookOpen className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
                    Student's Requested Topics to Learn
                  </span>
                  <p className="text-xs text-foreground font-medium pl-5 whitespace-pre-wrap leading-relaxed">
                    {selectedBookingForDetail.topicToLearn}
                  </p>
                </div>
              )}

              {/* Timing and Financials Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-card border">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Date & Timing</span>
                      <span className="text-sm font-semibold text-foreground mt-1 flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-primary" /> {selectedBookingForDetail.timing}
                      </span>
                    </div>
                    {['pending', 'confirmed', 'enrolled', 'rejected'].includes(selectedBookingForDetail.status) && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs font-semibold text-primary border-primary/30 hover:bg-primary/5 gap-1"
                        onClick={() => {
                          setReschedulingBooking(selectedBookingForDetail);
                          setIsRescheduleDialogOpen(true);
                        }}
                      >
                        <Clock className="h-3 w-3" /> Reschedule
                      </Button>
                    )}
                    {['pending', 'confirmed'].includes(selectedBookingForDetail.status) && selectedBookingForDetail.subject === "Verification Demo Class" && (
                      <Button
                        size="sm"
                        className="h-7 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white gap-1"
                        onClick={() => {
                          setBookingToComplete({
                            id: selectedBookingForDetail._id,
                            tutorName: selectedBookingForDetail.tutorName || "Unknown Tutor",
                            timing: selectedBookingForDetail.timing,
                            subject: selectedBookingForDetail.subject,
                            existingComment: selectedBookingForDetail.adminComment || ""
                          });
                          setAdminCompletionComment(selectedBookingForDetail.adminComment || "");
                        }}
                      >
                        <CheckCircle className="h-3 w-3" /> Completed
                      </Button>
                    )}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-card border">
                  <span className="text-xs text-muted-foreground font-bold uppercase tracking-wider block">Amount Paid (Gross)</span>
                  <span className="text-lg font-bold text-emerald-600 mt-0.5 block">
                    ₹{selectedBookingForDetail.amountPaid || 0}
                  </span>
                </div>
              </div>

              {/* Reschedule Request Audit Banner */}
              {selectedBookingForDetail.rescheduleRequest && selectedBookingForDetail.rescheduleRequest.status && (
                <div className={`p-4 rounded-xl border space-y-2 shadow-sm ${
                  selectedBookingForDetail.rescheduleRequest.status === 'pending'
                    ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50'
                    : selectedBookingForDetail.rescheduleRequest.status === 'approved'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50'
                    : 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50'
                }`}>
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-primary" />
                      Reschedule Record ({selectedBookingForDetail.rescheduleRequest.requestedBy || 'User'})
                    </span>
                    <Badge variant="outline" className="text-[10px] font-bold uppercase">
                      {selectedBookingForDetail.rescheduleRequest.status}
                    </Badge>
                  </div>
                  <div className="text-xs space-y-1">
                    <p><strong>Proposed/Rescheduled Timing:</strong> {selectedBookingForDetail.rescheduleRequest.requestedTiming}</p>
                    {selectedBookingForDetail.rescheduleRequest.reason && (
                      <p className="text-muted-foreground italic">"{selectedBookingForDetail.rescheduleRequest.reason}"</p>
                    )}
                    {selectedBookingForDetail.rescheduledAt && (
                      <p className="text-[11px] text-muted-foreground">
                        Rescheduled At: {new Date(selectedBookingForDetail.rescheduledAt).toLocaleString()} by {selectedBookingForDetail.rescheduledBy || 'Admin'}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Cancellation & Rejection Audit Banner */}
              {(selectedBookingForDetail.status === 'cancelled' || selectedBookingForDetail.status === 'rejected') && (
                <div className="p-4 rounded-xl bg-red-50/80 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="h-8 w-8 rounded-full bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-300 flex items-center justify-center font-bold shrink-0">
                        <XCircle className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-red-950 dark:text-red-100">
                          {selectedBookingForDetail.status === 'rejected' ? 'Demo Request Declined' : 'Class Booking Cancelled'}
                        </h4>
                        <p className="text-xs text-red-700 dark:text-red-300/90">
                          Cancelled / Declined By: <span className="font-bold underline text-red-950 dark:text-red-100">
                            {selectedBookingForDetail.cancelledBy === 'Tutor' ? `Tutor (${selectedBookingForDetail.tutorName})` :
                             selectedBookingForDetail.cancelledBy === 'Admin' ? 'Admin / Platform Manager' :
                             `Student (${selectedBookingForDetail.studentName || 'Student'})`}
                          </span>
                        </p>
                      </div>
                    </div>
                    {selectedBookingForDetail.cancelledAt && (
                      <span className="text-[11px] font-mono text-red-700 dark:text-red-300 bg-white/80 dark:bg-red-900/40 px-2.5 py-1 rounded-md border border-red-200 dark:border-red-800/40 font-medium">
                        {new Date(selectedBookingForDetail.cancelledAt).toLocaleString()}
                      </span>
                    )}
                  </div>

                  <div className="bg-white/90 dark:bg-card/80 p-3 rounded-lg border border-red-100 dark:border-red-900/40">
                    <span className="text-[10px] uppercase font-bold text-red-600 dark:text-red-400 tracking-wider block mb-1">
                      Reason for Cancellation / Rejection
                    </span>
                    <p className="text-sm font-semibold text-foreground leading-relaxed whitespace-pre-wrap">
                      {selectedBookingForDetail.cancellationReason || "No specific reason provided."}
                    </p>
                  </div>
                </div>
              )}

              {/* Participant Profiles: Tutor and Student Side-by-Side */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {/* Tutor Card */}
                <div className="p-4 rounded-xl bg-card border flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <span className="text-[10px] text-indigo-600 font-extrabold uppercase tracking-wider block">Tutor Information</span>
                    <h4 className="font-bold text-sm text-foreground">{selectedBookingForDetail.tutorName}</h4>
                    <div className="space-y-1 text-xs text-muted-foreground">
                      <p className="truncate"><strong>Email:</strong> {selectedBookingForDetail.tutorEmail || "N/A"}</p>
                      <p><strong>Phone:</strong> {selectedBookingForDetail.tutorPhone || "N/A"}</p>
                      {tutorResumeDoc ? (
                        <p className="pt-0.5 flex items-center gap-1">
                          <strong className="text-muted-foreground">Resume:</strong>{" "}
                          <a
                            href={resolveAssetUrl(tutorResumeDoc)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline inline-flex items-center gap-1"
                          >
                            <FileText className="h-3.5 w-3.5" /> View Resume
                          </a>
                        </p>
                      ) : (
                        <p className="pt-0.5"><strong>Resume:</strong> <span className="italic">Not uploaded</span></p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    {selectedBookingForDetail.tutorUserId ? (
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="flex-1 gap-1.5 h-9 font-semibold text-xs border-indigo-200 text-indigo-600 hover:bg-indigo-50/50"
                        onClick={() => {
                          const tutorData = {
                            id: selectedBookingForDetail.tutorUserId,
                            full_name: selectedBookingForDetail.tutorName || "Tutor",
                            email: selectedBookingForDetail.tutorEmail || "",
                            role: "tutor",
                            avatar: selectedBookingForDetail.tutorPhoto || "",
                            tutorProfileId: selectedBookingForDetail.tutorId
                          };
                          sessionStorage.setItem("active_chat_user_id", selectedBookingForDetail.tutorUserId);
                          sessionStorage.setItem("active_chat_user", JSON.stringify(tutorData));
                          setActiveChatUserId(selectedBookingForDetail.tutorUserId);
                          setActiveChatUser(tutorData);
                          setActiveTab("messages");
                          setIsBookingDetailDialogOpen(false);
                          toast.success(`Opening chat thread with tutor ${selectedBookingForDetail.tutorName}`);
                        }}
                      >
                        <MessageSquare className="h-4 w-4" /> Message Tutor
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" className="flex-1 h-9 text-xs" disabled>
                        No Tutor Chat Available
                      </Button>
                    )}
                    {tutorResumeDoc && (
                      <a
                        href={resolveAssetUrl(tutorResumeDoc)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 h-9 px-3 font-semibold text-xs rounded-md border border-indigo-200 bg-indigo-50/80 text-indigo-600 hover:bg-indigo-100 transition-colors shrink-0"
                      >
                        <FileText className="h-4 w-4" /> View Resume
                      </a>
                    )}
                  </div>
                </div>

                {/* Student Card */}
                <div className="p-4 rounded-xl bg-card border flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <span className="text-[10px] text-sky-600 font-extrabold uppercase tracking-wider block">Student Information</span>
                    <h4 className="font-bold text-sm text-foreground">{selectedBookingForDetail.studentName}</h4>
                    <div className="space-y-1 text-xs text-muted-foreground">
                      <p className="truncate"><strong>Email:</strong> {selectedBookingForDetail.studentEmail || "N/A"}</p>
                      <p><strong>Phone:</strong> {selectedBookingForDetail.studentPhone || "N/A"}</p>
                      <p><strong>Class:</strong> {selectedBookingForDetail.studentClass || "N/A"}</p>
                      <p><strong>Parent Name:</strong> {selectedBookingForDetail.parentName || "N/A"}</p>
                      <p className="truncate"><strong>Subject:</strong> {selectedBookingForDetail.subject || "N/A"}</p>
                    </div>
                  </div>
                  {selectedBookingForDetail.studentId ? (
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="w-full gap-1.5 h-9 font-semibold text-xs border-sky-200 text-sky-600 hover:bg-sky-50/50"
                      onClick={() => {
                        const studentData = {
                          id: selectedBookingForDetail.studentId,
                          full_name: selectedBookingForDetail.studentName || "Student",
                          email: selectedBookingForDetail.studentEmail || "",
                          role: "student",
                          avatar: ""
                        };
                        sessionStorage.setItem("active_chat_user_id", selectedBookingForDetail.studentId);
                        sessionStorage.setItem("active_chat_user", JSON.stringify(studentData));
                        setActiveChatUserId(selectedBookingForDetail.studentId);
                        setActiveChatUser(studentData);
                        setActiveTab("messages");
                        setIsBookingDetailDialogOpen(false);
                        toast.success(`Opening chat thread with student ${selectedBookingForDetail.studentName}`);
                      }}
                    >
                      <MessageSquare className="h-4 w-4" /> Message Student
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" className="w-full h-9 text-xs" disabled>
                      No Student Chat Available
                    </Button>
                  )}
                </div>
              </div>

              {/* Classroom Meeting Room Link details */}
              <div className="space-y-3">
                <span className="text-xs font-bold text-foreground uppercase tracking-wider block">Live Session Classrooms</span>
                
                {selectedBookingForDetail.sessions && selectedBookingForDetail.sessions.length > 0 ? (
                  /* Package session calendar logs */
                  <div className="border rounded-xl overflow-hidden bg-card shadow-inner max-h-60 overflow-y-auto divide-y divide-border/40">
                    {selectedBookingForDetail.sessions.map((session: any, sIdx: number) => {
                      const sessMeetLink = session.meetingLink || `https://meet.jit.si/cuvasol-tutor-class-${selectedBookingForDetail._id}-session-${sIdx + 1}`;
                      return (
                        <div key={sIdx} className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3.5 bg-card hover:bg-secondary/5 transition-colors gap-3">
                          <div className="flex items-center gap-3">
                            <span className="h-7 w-7 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center">
                              #{sIdx + 1}
                            </span>
                            <div>
                              <p className="font-bold text-xs text-foreground">{session.date}</p>
                              <p className="text-[11px] text-muted-foreground mt-0.5">Time: {session.time}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-between sm:justify-end">
                            <Badge variant="outline" className={`px-2 py-0.5 border-none text-[9px] uppercase font-bold tracking-wider ${
                              session.status === 'completed' ? 'bg-green-100 text-green-700' :
                              session.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                              'bg-blue-100 text-blue-700'
                            }`}>
                              {session.status}
                            </Badge>
                            
                            {session.status !== 'cancelled' && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs font-bold bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800"
                                asChild
                              >
                                <a 
                                  href={getMeetingHref(sessMeetLink, '', "Admin Moderator", '')}
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                >
                                  <Video className="h-3.5 w-3.5 mr-1" /> {sessMeetLink.includes('meet.google.com') ? 'Join Google Meet' : 'Join Jitsi Room'}
                                </a>
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* Standard / Demo class Meet links */
                  <div className="p-4 rounded-xl border border-indigo-100 dark:border-indigo-900/40 bg-indigo-50/20 dark:bg-indigo-950/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="flex items-start gap-3">
                      <span className="text-2xl mt-0.5">🎥</span>
                      <div>
                        <p className="text-xs font-bold text-foreground">
                          {selectedBookingForDetail.meetingLink?.includes('meet.google.com') 
                            ? 'Google Meet Classroom' 
                            : 'Jitsi Meet Classroom'}
                        </p>
                        <p className="text-[10px] text-muted-foreground mt-1 max-w-sm">
                          This is a dynamic secure video conference room. You can join the room as a moderator helper to support the live session.
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex gap-2 w-full sm:w-auto shrink-0 justify-end">
                      <Button
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-9 px-4 text-xs shadow-sm"
                        asChild
                      >
                        <a 
                          href={getMeetingHref(selectedBookingForDetail.meetingLink, selectedBookingForDetail._id, "Admin Moderator", '', selectedBookingForDetail.subject)}
                          target="_blank" 
                          rel="noopener noreferrer"
                        >
                          <Video className="h-3.5 w-3.5 mr-1.5" /> Join Room
                        </a>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 px-3 text-xs"
                        onClick={() => {
                          const link = getMeetingHref(selectedBookingForDetail.meetingLink, selectedBookingForDetail._id, "Admin Moderator", '', selectedBookingForDetail.subject);
                          navigator.clipboard.writeText(link);
                          toast.success("Meeting link copied to clipboard!");
                        }}
                      >
                        Copy Link
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {/* Modal footer controls */}
              <div className="flex justify-end pt-4 border-t border-border/40">
                <Button variant="ghost" onClick={() => setIsBookingDetailDialogOpen(false)}>
                  Close
                </Button>
              </div>
            </div>
            );
          })()}
        </DialogContent>
      </Dialog>
      {/* Complete Booking Confirmation Modal with Admin Comment */}
      <Dialog
        open={bookingToComplete !== null}
        onOpenChange={(open) => {
          if (!open) {
            setBookingToComplete(null);
            setAdminCompletionComment("");
          }
        }}
      >
        <DialogContent className="sm:max-w-[480px] border border-border bg-card/95 backdrop-blur-md shadow-2xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2 text-blue-600">
              <CheckCircle className="h-5 w-5" /> Mark Demo as Completed
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground mt-1">
              Mark the verification demo for <strong className="text-foreground">{bookingToComplete?.tutorName}</strong> as completed.
              {bookingToComplete?.timing && (
                <span className="block mt-0.5 text-xs text-muted-foreground">
                  Scheduled Time: <strong className="text-foreground">{bookingToComplete.timing}</strong>
                </span>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="admin-completion-comment" className="text-xs font-semibold flex items-center justify-between">
                <span>Admin Comment / Feedback</span>
                <span className="text-[11px] text-muted-foreground font-normal">(Optional)</span>
              </Label>
              <Textarea
                id="admin-completion-comment"
                placeholder="e.g. Tutor attended demo session via direct link. Good communication, subject expertise verified, profile approved..."
                value={adminCompletionComment}
                onChange={(e) => setAdminCompletionComment(e.target.value)}
                rows={3}
                className="text-xs resize-none rounded-lg"
              />
              <p className="text-[11px] text-muted-foreground">
                This comment will be saved to the verification demo record for reference.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-border/40">
            <Button
              variant="ghost"
              onClick={() => {
                setBookingToComplete(null);
                setAdminCompletionComment("");
              }}
              disabled={isCompletingBooking}
              className="rounded-lg h-9 px-4 hover:bg-secondary/20 font-semibold text-xs"
            >
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (bookingToComplete) {
                  try {
                    setIsCompletingBooking(true);
                    await handleUpdateBookingStatus(
                      bookingToComplete.id,
                      'completed',
                      undefined,
                      adminCompletionComment.trim()
                    );
                    setBookingToComplete(null);
                    setAdminCompletionComment("");
                  } finally {
                    setIsCompletingBooking(false);
                  }
                }
              }}
              disabled={isCompletingBooking}
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg h-9 px-4 shadow-md font-semibold text-xs flex items-center gap-1.5"
            >
              {isCompletingBooking ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <CheckCircle className="h-3.5 w-3.5" /> Mark Completed
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reschedule Dialog */}
      <RescheduleDialog
        isOpen={isRescheduleDialogOpen}
        onOpenChange={setIsRescheduleDialogOpen}
        booking={reschedulingBooking}
        userRole="Admin"
        onSuccess={(updatedBooking) => {
          setBookings(prev => prev.map(b => b._id === updatedBooking._id ? { ...b, ...updatedBooking } : b));
          if (selectedBookingForDetail && selectedBookingForDetail._id === updatedBooking._id) {
            setSelectedBookingForDetail((prev: any) => ({ ...prev, ...updatedBooking }));
          }
          fetchTutors();
        }}
      />
    </PageLayout>
  );
};

export default AdminDashboard;
