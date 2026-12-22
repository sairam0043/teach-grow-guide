import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { Calendar, Users, Clock, DollarSign, BookOpen, AlertCircle, Save, CheckCircle, PlusCircle, Check, Video, Sparkles, Trash2, GraduationCap, Award, Settings, Briefcase, Gift, Copy, CreditCard, Eye, EyeOff, ShieldCheck, ShieldAlert, ArrowRight, MessageSquare, Image as ImageIcon, FileText, Camera, Upload, X, Loader2, ExternalLink, Languages, Play, UserCheck, ChevronUp, ChevronDown } from "lucide-react";
import { canUserManageVideo, parseVideoUrl, GalleryVideo, GalleryImage } from "@/lib/videoHelper";
import { CLASS_TAUGHT_OPTIONS, BOARD_TAUGHT_OPTIONS } from "@/pages/RegisterTutor";
import { PREFERRED_LANGUAGE_OPTIONS } from "@/constants/languages";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PageLayout from "@/components/layout/PageLayout";
import { useAuth } from "@/contexts/AuthContext";
import { useSelector, useDispatch } from "react-redux";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { InternationalPhoneInput } from "@/components/ui/international-phone-input";
import { parsePhoneString, validatePhoneInput } from "@/constants/countryCodes";
import { fetchTutorStats, updateTutorAvailability } from "@/redux/slices/dashboardSlice";
import { updateUser } from "@/redux/slices/authSlice";
import { RootState, AppDispatch } from "@/redux/store";
import TutorBatchDashboard from "@/components/batches/TutorBatchDashboard";
import { toast } from "@/components/ui/sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import API_URL from "@/config/api";
import { Textarea } from "@/components/ui/textarea";
import { resolveAssetUrl } from "@/lib/assetUrl";
import ChatPanel from "@/components/chat/ChatPanel";
import { detectUserTimeZone, COMMON_TIMEZONES, formatBookingTime, formatSessionDateTime } from "@/utils/timezone";
import { getMeetingHref } from "@/utils/meeting";
import { RescheduleDialog, DeclineRescheduleDialog } from "@/components/booking/RescheduleDialog";
import TutorVerificationBooking from "@/components/tutor/TutorVerificationBooking";
import TutorAttendanceManager from "@/components/tutor/TutorAttendanceManager";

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

const standardizeSubjectName = (sub: string): string => {
  return sub
    .toLowerCase()
    .replace(/\s*\((academic|extracurricular)\)/i, "")
    .replace(/&/g, "and")
    .replace(/\s*\/\s*/g, "/")
    .replace(/\s+/g, " ")
    .trim();
};

const formatSubjectName = (sub: string): string => {
  return sub
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map(word => word ? word.charAt(0).toUpperCase() + word.slice(1) : "")
    .join(" ");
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

const TutorDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const name = String(user?.user_metadata?.full_name || "Tutor");

  const dispatch = useDispatch<AppDispatch>();
  const { tutorStats, loading: statsLoading } = useSelector((state: RootState) => state.dashboard);

  const [tutorProfile, setTutorProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<any[]>([]);

  const initialName = String(user?.user_metadata?.full_name || user?.full_name || "Tutor");
  const [profileName, setProfileName] = useState(initialName);
  const [profilePhone, setProfilePhone] = useState(user?.phone || "");

  const [tutorTimezone, setTutorTimezone] = useState(() => {
    return user?.user_metadata?.timezone || user?.timezone || detectUserTimeZone();
  });

  useEffect(() => {
    if (user) {
      setProfileName(String(user.user_metadata?.full_name || user.full_name || "Tutor"));
      setProfilePhone(user.phone || "");
      if (user.timezone) {
        setTutorTimezone(user.timezone);
      } else if (user.user_metadata?.timezone) {
        setTutorTimezone(user.user_metadata.timezone);
      }
    }
  }, [user]);

  const timezonesList = tutorTimezone && !COMMON_TIMEZONES.includes(tutorTimezone)
    ? [tutorTimezone, ...COMMON_TIMEZONES]
    : COMMON_TIMEZONES;

  // Tab redirects
  const [activeTab, setActiveTab] = useState(() => {
    const saved = sessionStorage.getItem("tutor_dashboard_tab");
    if (saved) {
      sessionStorage.removeItem("tutor_dashboard_tab");
      return saved;
    }
    return "demos";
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
      const tabsElement = document.getElementById("tutor-tabs-container");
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

  const [loadingBookings, setLoadingBookings] = useState(true);
  const [expandedBookingId, setExpandedBookingId] = useState<string | null>(null);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [expandedStudentNotesId, setExpandedStudentNotesId] = useState<string | null>(null);
  const [studentNotes, setStudentNotes] = useState<Record<string, { _id: string; note: string; createdAt: string }[]>>({});
  const [studentNoteDrafts, setStudentNoteDrafts] = useState<Record<string, string>>({});
  const [loadingStudentNotesId, setLoadingStudentNotesId] = useState<string | null>(null);
  const [savingStudentNoteId, setSavingStudentNoteId] = useState<string | null>(null);

  const [isGoogleConnected, setIsGoogleConnected] = useState(false);
  const [checkingGoogle, setCheckingGoogle] = useState(true);

  useEffect(() => {
    const checkGoogleCalendarStatus = async () => {
      if (!tutorProfile?.id) return;
      try {
        const res = await axios.get(`${API_URL}/auth/google-calendar/status`, {
          params: { tutorId: tutorProfile.id }
        });
        setIsGoogleConnected(res.data.connected);
      } catch (err) {
        console.error("Error checking Google Calendar status:", err);
      } finally {
        setCheckingGoogle(false);
      }
    };
    checkGoogleCalendarStatus();
  }, [tutorProfile?.id]);

  const handleGoogleConnect = async () => {
    if (!tutorProfile?.id) return;
    try {
      const res = await axios.get(`${API_URL}/auth/google-calendar/url`, {
        params: { tutorId: tutorProfile.id }
      });
      if (res.data.url) {
        window.location.href = res.data.url;
      }
    } catch (err) {
      console.error("Error getting Google Calendar auth URL:", err);
      toast.error("Failed to start Google Calendar authentication.");
    }
  };

  const handleGoogleDisconnect = async () => {
    if (!tutorProfile?.id) return;
    try {
      const res = await axios.post(`${API_URL}/auth/google-calendar/disconnect`, {
        tutorId: tutorProfile.id
      });
      if (res.data.success) {
        setIsGoogleConnected(false);
        toast.success("Successfully disconnected Google Calendar.");
      }
    } catch (err) {
      console.error("Error disconnecting Google Calendar:", err);
      toast.error("Failed to disconnect Google Calendar.");
    }
  };

  // Rejection Reason states
  const [rejectingBookingId, setRejectingBookingId] = useState<string | null>(null);
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState(false);
  const [rejectReasonType, setRejectReasonType] = useState<string>("");
  const [customRejectReason, setCustomRejectReason] = useState<string>("");
  const [isSubmittingRejection, setIsSubmittingRejection] = useState(false);

  const REJECTION_REASONS = [
    "Schedule Conflict / Slot unavailable",
    "Subject / Skill level mismatch",
    "Personal emergency / Time off",
    "Technical / Internet issue",
    "Other"
  ];

  const handleRejectSubmit = async () => {
    if (!rejectingBookingId) return;
    if (!rejectReasonType) {
      toast.error("Please select a reason for rejection");
      return;
    }
    const finalReason = rejectReasonType === "Other" ? customRejectReason : rejectReasonType;
    if (rejectReasonType === "Other" && !customRejectReason.trim()) {
      toast.error("Please specify your reason");
      return;
    }

    setIsSubmittingRejection(true);
    try {
      await axios.put(`${API_URL}/tutors/booking/${rejectingBookingId}/status`, {
        status: 'rejected',
        cancellationReason: finalReason,
        cancelledBy: 'Tutor'
      });
      toast.success("Booking rejected successfully.");
      setBookings(prev => prev.map(b => b._id === rejectingBookingId ? { ...b, status: 'rejected', cancellationReason: finalReason, cancelledBy: 'Tutor' } : b));
      setIsRejectDialogOpen(false);
      setRejectingBookingId(null);
      setRejectReasonType("");
      setCustomRejectReason("");
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to reject booking");
    } finally {
      setIsSubmittingRejection(false);
    }
  };

  // Outcome Dialog states
  const [outcomeBookingId, setOutcomeBookingId] = useState<string | null>(null);
  const [isOutcomeDialogOpen, setIsOutcomeDialogOpen] = useState(false);
  const [outcomeType, setOutcomeType] = useState<string>("");
  const [outcomeNotes, setOutcomeNotes] = useState<string>("");
  const [isSubmittingOutcome, setIsSubmittingOutcome] = useState(false);

  const handleOutcomeSubmit = async () => {
    if (!outcomeBookingId) return;
    if (!outcomeType) {
      toast.error("Please select an outcome");
      return;
    }

    let status = 'completed';
    let finalReason = "";

    if (outcomeType === "Completed successfully") {
      status = 'completed';
      finalReason = outcomeNotes.trim() ? `Completed successfully: ${outcomeNotes.trim()}` : "Completed successfully";
    } else {
      status = 'cancelled';
      const baseReason = outcomeType;
      finalReason = outcomeNotes.trim() ? `${baseReason}: ${outcomeNotes.trim()}` : baseReason;
    }

    setIsSubmittingOutcome(true);
    try {
      await axios.put(`${API_URL}/tutors/booking/${outcomeBookingId}/status`, {
        status,
        cancellationReason: finalReason,
        cancelledBy: status === 'cancelled' ? 'Tutor' : undefined
      });
      toast.success(`Booking status updated to ${status}.`);
      setBookings(prev => prev.map(b => b._id === outcomeBookingId ? { ...b, status, cancellationReason: finalReason, cancelledBy: status === 'cancelled' ? 'Tutor' : b.cancelledBy } : b));
      setIsOutcomeDialogOpen(false);
      setOutcomeBookingId(null);
      setOutcomeType("");
      setOutcomeNotes("");
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to update booking status");
    } finally {
      setIsSubmittingOutcome(false);
    }
  };

  // Reschedule states
  const [reschedulingBooking, setReschedulingBooking] = useState<any | null>(null);
  const [isRescheduleDialogOpen, setIsRescheduleDialogOpen] = useState(false);
  const [decliningBooking, setDecliningBooking] = useState<any | null>(null);
  const [isDeclineDialogOpen, setIsDeclineDialogOpen] = useState(false);

  const handleApproveReschedule = async (bookingId: string) => {
    try {
      const res = await axios.post(`${API_URL}/tutors/booking/${bookingId}/reschedule-confirm`, {
        action: 'approve',
        confirmedBy: 'Tutor'
      });
      toast.success("Reschedule request accepted! Calendar updated.");
      setBookings(prev => prev.map(b => b._id === bookingId ? res.data.booking : b));
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to accept reschedule request");
    }
  };

  useEffect(() => {
    const effectiveUserId = user?.id || (user as any)?._id || (() => {
      try {
        const stored = localStorage.getItem('user_info');
        if (stored) {
          const parsed = JSON.parse(stored);
          return parsed.id || parsed._id || parsed.userId || null;
        }
      } catch (e) {}
      return null;
    })();

    if (!effectiveUserId) return;

    const fetchUnreadCount = async () => {
      if (document.hidden) return; // skip polling when browser tab is inactive/backgrounded
      try {
        const res = await axios.get(`${API_URL}/messages/inbox/${effectiveUserId}`, {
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

  // Posts management states
  const [posts, setPosts] = useState<any[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [postTitle, setPostTitle] = useState("");
  const [postCaption, setPostCaption] = useState("");
  const [selectedPostImages, setSelectedPostImages] = useState<File[]>([]);
  const [postImagePreviews, setPostImagePreviews] = useState<string[]>([]);
  const [isPublishingPost, setIsPublishingPost] = useState(false);

  const fetchTutorPosts = async (tutorId: string) => {
    if (!tutorId) return;
    setLoadingPosts(true);
    try {
      const res = await axios.get(`${API_URL}/tutors/${tutorId}/posts`);
      setPosts(res.data || []);
    } catch (err) {
      console.error("Failed to fetch tutor posts", err);
    } finally {
      setLoadingPosts(false);
    }
  };

  const handlePostImagesSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (selectedPostImages.length + files.length > 5) {
      toast.error(`Maximum 5 images allowed per post. Already selected: ${selectedPostImages.length}`);
      return;
    }

    const validFiles: File[] = [];
    const newPreviews: string[] = [];

    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error(`File "${file.name}" exceeds 5MB limit.`);
        continue;
      }
      validFiles.push(file);
      newPreviews.push(URL.createObjectURL(file));
    }

    setSelectedPostImages(prev => [...prev, ...validFiles]);
    setPostImagePreviews(prev => [...prev, ...newPreviews]);
  };

  const removeSelectedPostImage = (index: number) => {
    setSelectedPostImages(prev => prev.filter((_, i) => i !== index));
    setPostImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

  const handlePublishPost = async () => {
    const tutorId = tutorProfile?._id || tutorProfile?.id || user?.id;
    if (!tutorId) {
      toast.error("Tutor profile not found.");
      return;
    }

    if (selectedPostImages.length === 0) {
      toast.error("Please select at least 1 image for your post.");
      return;
    }

    if (selectedPostImages.length > 5) {
      toast.error("Maximum 5 images allowed per post.");
      return;
    }

    setIsPublishingPost(true);
    try {
      const imageUrls: string[] = [];

      try {
        // Strategy 1: Attempt multi-image upload endpoint
        const formData = new FormData();
        selectedPostImages.forEach(file => {
          formData.append("images", file);
        });

        const uploadRes = await axios.post(`${API_URL}/upload/post-images`, formData);
        if (uploadRes.data?.urls && Array.isArray(uploadRes.data.urls)) {
          imageUrls.push(...uploadRes.data.urls);
        }
      } catch (multiErr) {
        console.warn("[POST UPLOAD] Multi-image route failed, attempting single image upload fallback...", multiErr);
        imageUrls.length = 0; // reset
        
        // Strategy 2: Fallback to uploading photos individually via /upload/photo
        for (const file of selectedPostImages) {
          const singleFormData = new FormData();
          singleFormData.append("photo", file);
          const singleRes = await axios.post(`${API_URL}/upload/photo`, singleFormData);
          if (singleRes.data?.url) {
            imageUrls.push(singleRes.data.url);
          }
        }
      }

      if (imageUrls.length === 0) {
        throw new Error("Failed to upload image files to the server.");
      }

      const postRes = await axios.post(`${API_URL}/tutors/${tutorId}/posts`, {
        title: postTitle.trim(),
        caption: postCaption.trim(),
        images: imageUrls
      });

      toast.success("Post published successfully!");
      setPosts(prev => [postRes.data, ...prev]);

      setPostTitle("");
      setPostCaption("");
      setSelectedPostImages([]);
      setPostImagePreviews([]);
    } catch (err: any) {
      console.error("Error publishing post:", err);
      let msg = err.response?.data?.message;
      if (!msg) {
        if (err.response?.status === 404) {
          msg = "Tutor profile or post endpoint not found (404). Please ensure backend is running.";
        } else {
          msg = err.message || "Failed to publish post.";
        }
      }
      toast.error(msg);
    } finally {
      setIsPublishingPost(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await axios.delete(`${API_URL}/tutors/posts/${postId}`);
      toast.success("Post deleted successfully.");
      setPosts(prev => prev.filter(p => p._id !== postId));
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to delete post.");
    }
  };

  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const [availability, setAvailability] = useState<{ day: string; selected: boolean; slots: { startTime: string; endTime: string }[] }[]>(
    DAYS.map(day => ({ day, selected: false, slots: [{ startTime: '05:00', endTime: '23:00' }] }))
  );
  const [isSavingAvailability, setIsSavingAvailability] = useState(false);

  // Profile Edit State
  const [profileData, setProfileData] = useState({
    bio: "",
    qualification: "",
    address: "",
    googleMapsUrl: "",
    googleMeetLink: "",
    mode: "Online",
  });
  const [subjectRates, setSubjectRates] = useState<{ subject: string; rate: number }[]>([]);
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [selectedBoards, setSelectedBoards] = useState<string[]>([]);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [otherLanguageText, setOtherLanguageText] = useState("");
  const [customLanguages, setCustomLanguages] = useState<string[]>([]);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectRate, setNewSubjectRate] = useState(300);
  const [customSubjectInput, setCustomSubjectInput] = useState(false);
  const [newSubjectCategory, setNewSubjectCategory] = useState("Academic");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [galleryVideos, setGalleryVideos] = useState<GalleryVideo[]>([]);
  const [galleryImages, setGalleryImages] = useState<GalleryImage[]>([]);
  const [mediaGalleryEnabled, setMediaGalleryEnabled] = useState(true);
  const [showcaseTab, setShowcaseTab] = useState<'videos' | 'photos'>('videos');
  const [newVideoUrl, setNewVideoUrl] = useState("");
  const [newVideoTitle, setNewVideoTitle] = useState("");
  const [isVideoUploading, setIsVideoUploading] = useState(false);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [newPhotoCaption, setNewPhotoCaption] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>("");
  const [selectedDocFile, setSelectedDocFile] = useState<File | null>(null);
  const [docNamePreview, setDocNamePreview] = useState<string>("");

  // Work Experience Editor states
  const [workExperience, setWorkExperience] = useState<{ role: string; company: string; duration: string; description?: string }[]>([]);
  const [newExpRole, setNewExpRole] = useState("");
  const [newExpCompany, setNewExpCompany] = useState("");
  const [newExpDuration, setNewExpDuration] = useState("");
  const [newExpDescription, setNewExpDescription] = useState("");

  const toggleLanguage = (lang: string) => {
    setSelectedLanguages((prev) =>
      prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]
    );
  };

  const handleAddOtherLanguage = () => {
    const trimmed = otherLanguageText.trim();
    if (!trimmed) return;
    const formatted = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
    if (!selectedLanguages.includes(formatted)) {
      setSelectedLanguages((prev) => [...prev, formatted]);
    }
    if (!customLanguages.includes(formatted)) {
      setCustomLanguages((prev) => [...prev, formatted]);
    }
    setOtherLanguageText("");
  };

  const handleRemoveCustomLanguage = (lang: string) => {
    setSelectedLanguages((prev) => prev.filter((l) => l !== lang));
    setCustomLanguages((prev) => prev.filter((l) => l !== lang));
  };

  // Payment Details Form State
  const [paymentForm, setPaymentForm] = useState({
    accountHolderName: "",
    bankName: "",
    accountNumber: "",
    confirmAccountNumber: "",
    ifscCode: "",
    accountType: "Savings Account",
    upiId: "",
    isConfirmed: false
  });
  const [showAccountNumber, setShowAccountNumber] = useState(false);
  const [isSavingPayment, setIsSavingPayment] = useState(false);

  const handleDocFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        toast.error("Document must be less than 10MB.");
        return;
      }
      setSelectedDocFile(file);
      setDocNamePreview(file.name);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Image must be less than 5MB.");
        return;
      }
      setSelectedFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  useEffect(() => {
    if (user?.id) {
      axios.get(`${API_URL}/tutors/user/${user.id}`)
        .then(res => {
          setTutorProfile(res.data);
          if (res.data._id || res.data.id) {
            fetchTutorPosts(res.data._id || res.data.id);
          }
          if (res.data.timezone) {
            setTutorTimezone(res.data.timezone);
          }
          const getFormattedMode = (m?: string) => {
            if (!m) return "Online";
            const norm = m.toLowerCase().trim();
            if (norm === "online") return "Online";
            if (norm === "offline") return "Offline";
            if (norm === "both") return "Both";
            return "Online";
          };

          setProfileData({
            bio: res.data.bio || "",
            qualification: res.data.qualification || "",
            address: res.data.address || "",
            googleMapsUrl: res.data.googleMapsUrl || "",
            googleMeetLink: res.data.googleMeetLink || "",
            mode: getFormattedMode(res.data.mode),
          });
          setWorkExperience(res.data.workExperience || []);
          if (res.data.mediaGallery) {
            setGalleryVideos(res.data.mediaGallery.videos || []);
            setGalleryImages(res.data.mediaGallery.images || []);
            setMediaGalleryEnabled(res.data.mediaGallery.isEnabled !== false);
          } else if (res.data.introVideo?.url) {
            setGalleryVideos([{
              url: res.data.introVideo.url,
              embedUrl: res.data.introVideo.embedUrl,
              title: res.data.introVideo.title || `Introduction with ${res.data.name}`,
              provider: res.data.introVideo.provider
            }]);
          }
          setSelectedClasses(res.data.classesTaught || []);
          setSelectedBoards(res.data.boardsTaught || []);
          setSelectedLanguages(res.data.languages || []);
          if (res.data.languages && Array.isArray(res.data.languages)) {
            const custom = res.data.languages.filter(
              (l: string) => !PREFERRED_LANGUAGE_OPTIONS.includes(l as any)
            );
            setCustomLanguages(custom);
          }
          const legacyRates = res.data.subjectRates && res.data.subjectRates.length > 0
            ? res.data.subjectRates
            : (res.data.subjects || []).map((sub: string) => ({ subject: sub, rate: res.data.hourlyRate || 300 }));
          setSubjectRates(legacyRates);
          if (res.data.paymentDetails) {
            setPaymentForm({
              accountHolderName: res.data.paymentDetails.accountHolderName || "",
              bankName: res.data.paymentDetails.bankName || "",
              accountNumber: res.data.paymentDetails.accountNumber || "",
              confirmAccountNumber: res.data.paymentDetails.accountNumber || "",
              ifscCode: res.data.paymentDetails.ifscCode || "",
              accountType: res.data.paymentDetails.accountType || "Savings Account",
              upiId: res.data.paymentDetails.upiId || "",
              isConfirmed: Boolean(res.data.paymentDetails.isConfirmed)
            });
          }
          dispatch(fetchTutorStats(res.data.id)); // Database object ID natively fetched
          axios.get(`${API_URL}/dashboard/tutor/${res.data.id}/bookings`)
            .then(bRes => setBookings(bRes.data))
            .catch(err => console.error("Error fetching bookings", err))
            .finally(() => setLoadingBookings(false));
        })
        .catch(err => {
          console.error("Error fetching tutor profile", err);
          setLoadingBookings(false);
        })
        .finally(() => setLoading(false));
    }
  }, [user, dispatch]);

  useEffect(() => {
    if (tutorStats?.availability && tutorStats.availability.length > 0) {
      setAvailability(prev => prev.map(p => {
        const foundSlots = tutorStats.availability?.filter(a => a.day === p.day);
        if (foundSlots && foundSlots.length > 0) {
          // Deduplicate slots to prevent displaying duplicates in edit inputs
          const seen = new Set<string>();
          const uniqueSlots = foundSlots
            .map(s => ({ startTime: s.startTime, endTime: s.endTime }))
            .filter(slot => {
              const key = `${slot.startTime}-${slot.endTime}`;
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            });

          return {
            ...p,
            selected: true,
            slots: uniqueSlots
          };
        }
        return { ...p, selected: false, slots: [{ startTime: '05:00', endTime: '23:00' }] };
      }));
    }
  }, [tutorStats?.availability]);

  const handleSaveAvailability = () => {
    if (!tutorProfile) return;

    const selectedDays = availability.filter(a => a.selected);
    if (selectedDays.length === 0) {
      toast.error("Please select at least one available day.");
      return;
    }

    for (const day of selectedDays) {
      for (const slot of day.slots) {
        if (!slot.startTime || !slot.endTime) {
          toast.error(`Please set valid times for ${day.day}.`);
          return;
        }
        if (slot.endTime <= slot.startTime) {
          toast.error(`End time must be later than start time for ${day.day}.`);
          return;
        }
      }
    }

    const payload = selectedDays.flatMap(dayObj => {
      // Deduplicate slots for saving safely
      const seen = new Set<string>();
      const uniqueSlots = dayObj.slots.filter(slot => {
        const key = `${slot.startTime}-${slot.endTime}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      return uniqueSlots.map(slot => ({ day: dayObj.day, startTime: slot.startTime, endTime: slot.endTime }));
    });

    setIsSavingAvailability(true);
    dispatch(updateTutorAvailability({ tutorId: tutorProfile.id, availability: payload }))
      .unwrap()
      .then(() => toast.success("Availability saved successfully"))
      .catch(() => toast.error("Failed to save availability"))
      .finally(() => setIsSavingAvailability(false));
  };

  const handleBookingAction = async (bookingId: string, status: string) => {
    try {
      await axios.put(`${API_URL}/tutors/booking/${bookingId}/status`, { status });
      toast.success(`Booking marked as ${status}.`);
      setBookings(prev => prev.map(b => b._id === bookingId ? { ...b, status } : b));
    } catch (err: any) {
      toast.error(err.response?.data?.message || `Failed to update booking`);
    }
  };

  const handleSessionStatusChange = async (bookingId: string, sessionIdx: number, newStatus: string) => {
    try {
      await axios.put(`${API_URL}/tutors/booking/${bookingId}/session/${sessionIdx}/status`, { status: newStatus });
      toast.success(`Session marked as ${newStatus}`);
      setBookings(prev => prev.map(b => {
        if (b._id === bookingId) {
          const newSessions = [...b.sessions];
          newSessions[sessionIdx] = { ...newSessions[sessionIdx], status: newStatus };
          return { ...b, sessions: newSessions };
        }
        return b;
      }));
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to update session status");
    }
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tutorProfile?.id) {
      toast.error("Tutor profile not found. Please refresh the page.");
      return;
    }

    if (!paymentForm.accountHolderName.trim()) {
      toast.error("Please enter Account Holder Name");
      return;
    }
    if (!paymentForm.bankName.trim()) {
      toast.error("Please enter Bank Name");
      return;
    }
    if (!paymentForm.accountNumber.trim()) {
      toast.error("Please enter Bank Account Number");
      return;
    }
    if (paymentForm.accountNumber !== paymentForm.confirmAccountNumber) {
      toast.error("Bank Account Number and Confirm Account Number do not match");
      return;
    }
    if (!paymentForm.ifscCode.trim()) {
      toast.error("Please enter IFSC Code");
      return;
    }
    if (!paymentForm.isConfirmed) {
      toast.error("Please confirm that the bank details provided are accurate and belong to you");
      return;
    }

    setIsSavingPayment(true);
    try {
      const res = await axios.put(`${API_URL}/tutors/${tutorProfile.id}/payment-details`, {
        accountHolderName: paymentForm.accountHolderName.trim(),
        bankName: paymentForm.bankName.trim(),
        accountNumber: paymentForm.accountNumber.trim(),
        ifscCode: paymentForm.ifscCode.trim().toUpperCase(),
        accountType: paymentForm.accountType,
        upiId: paymentForm.upiId.trim(),
        isConfirmed: paymentForm.isConfirmed
      });

      if (res.data && res.data.tutor) {
        setTutorProfile(res.data.tutor);
      }
      toast.success("Payment details saved successfully!");
    } catch (error: any) {
      console.error("Error saving payment details:", error);
      toast.error(error.response?.data?.message || "Failed to save payment details");
    } finally {
      setIsSavingPayment(false);
    }
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tutorProfile?.id || !user?.id) {
      console.warn("[DEBUG] handleProfileUpdate aborted: tutorProfile.id=", tutorProfile?.id, "user.id=", user?.id);
      return;
    }
    setIsSavingProfile(true);
    try {
      let uploadedPhotoUrl = tutorProfile?.photo || "";
      if (selectedFile) {
        const formData = new FormData();
        formData.append("photo", selectedFile);
        const uploadRes = await axios.post(`${API_URL}/upload/photo`, formData, {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        });
        uploadedPhotoUrl = uploadRes.data.url;
      }

      let uploadedDocUrl = tutorProfile?.verificationDocument || "";
      if (selectedDocFile) {
        const formData = new FormData();
        formData.append("document", selectedDocFile);
        const uploadRes = await axios.post(`${API_URL}/upload/document`, formData, {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        });
        uploadedDocUrl = uploadRes.data.url;
      }

      if ((profileData.mode === "Offline" || profileData.mode === "Both") && !profileData.address.trim()) {
        toast.error("Please provide a classroom address for Offline/Both teaching mode.");
        setIsSavingProfile(false);
        return;
      }

      if (subjectRates.length === 0) {
        toast.error("Please add at least one subject with a rate.");
        setIsSavingProfile(false);
        return;
      }

      const payload = {
        bio: profileData.bio,
        qualification: profileData.qualification,
        address: profileData.address,
        googleMapsUrl: profileData.googleMapsUrl,
        googleMeetLink: profileData.googleMeetLink,
        mode: profileData.mode,
        subjectRates: subjectRates.map(sr => ({ ...sr, subject: formatSubjectName(sr.subject) })),
        classesTaught: selectedClasses,
        boardsTaught: selectedBoards,
        languages: selectedLanguages,
        photo: uploadedPhotoUrl,
        verificationDocument: uploadedDocUrl,
        timezone: tutorTimezone,
        workExperience,
        mediaGallery: canUserManageVideo(user, tutorProfile) ? {
          videos: galleryVideos,
          images: galleryImages,
          isEnabled: mediaGalleryEnabled
        } : undefined,
        introVideo: canUserManageVideo(user, tutorProfile) && galleryVideos.length > 0 ? {
          url: galleryVideos[0].url,
          title: galleryVideos[0].title || "",
          isEnabled: mediaGalleryEnabled
        } : undefined
      };

      console.log("[DEBUG] handleProfileUpdate: payload=", payload);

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

      const [authRes, tutorRes] = await Promise.all([
        axios.put(`${API_URL}/auth/profile/${user.id}`, {
          full_name: profileName,
          phone: cleanPhone,
          timezone: tutorTimezone
        }),
        axios.put(`${API_URL}/tutors/${tutorProfile.id}/profile`, payload)
      ]);

      if (authRes.data && authRes.data.user) {
        dispatch(updateUser({
          full_name: authRes.data.user.full_name,
          phone: authRes.data.user.phone,
          timezone: authRes.data.user.timezone
        }));
      }

      // Update local state from response
      if (tutorRes.data) {
        console.log("[DEBUG] handleProfileUpdate success: res.data=", tutorRes.data);
        setTutorProfile(tutorRes.data);
      }
      setSelectedFile(null);
      setSelectedDocFile(null);
      setDocNamePreview("");

      toast.success("Public profile updated successfully!");
    } catch (error: any) {
      console.error("[DEBUG] handleProfileUpdate error:", error, error.response?.data);
      toast.error(error.response?.data?.message || "Failed to update profile");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const enrolledClasses = bookings.filter(b => b.status === 'enrolled');
  const demoRequests = bookings.filter(b => b.status !== 'enrolled');

  // Extract unique students
  const uniqueStudents = Array.from(new Map(enrolledClasses.map(cls => [cls.studentId, cls])).values());

  const handleToggleStudentNotes = async (studentId: string) => {
    if (expandedStudentNotesId === studentId) {
      setExpandedStudentNotesId(null);
      return;
    }

    setExpandedStudentNotesId(studentId);
    setLoadingStudentNotesId(studentId);
    try {
      const tutorId = tutorProfile?._id || tutorProfile?.id;
      const token = localStorage.getItem("auth_token");
      if (!tutorId || !token) {
        throw new Error("Tutor authentication is required to load student notes.");
      }
      const res = await axios.get(
        `${API_URL}/dashboard/tutor/${tutorId}/students/${studentId}/notes`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setStudentNotes(prev => ({ ...prev, [studentId]: res.data.notes || [] }));
    } catch (err: any) {
      console.error("Failed to load student notes:", err);
      toast.error(err.response?.data?.message || err.message || "Failed to load student notes.");
    } finally {
      setLoadingStudentNotesId(null);
    }
  };

  const handleAddStudentNote = async (student: any) => {
    const note = (studentNoteDrafts[student.studentId] || "").trim();
    if (!note) {
      toast.error("Write a note before saving.");
      return;
    }

    const tutorId = tutorProfile?._id || tutorProfile?.id;
    const token = localStorage.getItem("auth_token");
    if (!tutorId || !token) {
      toast.error("Tutor authentication is required to save student notes.");
      return;
    }

    setSavingStudentNoteId(student.studentId);
    try {
      const res = await axios.post(
        `${API_URL}/dashboard/tutor/${tutorId}/students/${student.studentId}/notes`,
        { note },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setStudentNotes(prev => ({
        ...prev,
        [student.studentId]: [res.data.note, ...(prev[student.studentId] || [])]
      }));
      setStudentNoteDrafts(prev => ({ ...prev, [student.studentId]: "" }));
      toast.success("Student note saved.");
    } catch (err: any) {
      console.error("Failed to save student note:", err);
      toast.error(err.response?.data?.message || err.message || "Failed to save student note.");
    } finally {
      setSavingStudentNoteId(null);
    }
  };

  const photoSrc =
    resolveAssetUrl(tutorProfile?.photo) ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random&size=400`;

  return (
    <PageLayout>
      <div className="container py-10 max-w-7xl">
        <div className="mb-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-4xl font-extrabold text-foreground tracking-tight">Hello, {name}</h1>
              {tutorProfile && (
                tutorProfile.isVerified ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shadow-sm">
                    <CheckCircle className="h-3.5 w-3.5 fill-blue-500 text-white" />
                    Verified Educator
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 shadow-sm">
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
                    Not Verified Yet
                  </span>
                )
              )}
            </div>
            <p className="text-lg text-muted-foreground mt-1">Manage your teaching schedule, students, and profile.</p>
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
            {tutorProfile?.status === "approved" && (
              <Button
                variant="outline"
                className="flex items-center gap-2 border-primary/20 hover:bg-primary/5 hover:text-primary transition-all duration-300 rounded-lg shadow-sm w-fit"
                onClick={() => navigate("/tutor/welcome")}
              >
                <Sparkles className="h-4 w-4 text-amber-500" />
                Getting Started Guide
              </Button>
            )}
          </div>
        </div>

        {/* Verification Banner for Unverified Tutors */}
        {!tutorProfile?.isVerified && tutorProfile?.status !== "rejected" && (
          <div className="mb-8 relative overflow-hidden rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-orange-500/10 backdrop-blur-sm p-5 sm:p-6 shadow-md transition-all">
            <div className="absolute -top-12 -right-12 h-36 w-36 rounded-full bg-amber-500/10 blur-2xl pointer-events-none" />
            <div className="absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-orange-500/10 blur-2xl pointer-events-none" />

            <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-amber-500/20 ring-4 ring-amber-500/10">
                  <ShieldAlert className="h-6 w-6" />
                </div>

                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-base sm:text-lg text-foreground tracking-tight flex items-center gap-1.5">
                      Your Profile is Not Verified Yet
                    </h3>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                      Get Verified
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    You do not have the <strong className="text-foreground font-semibold">Verified Tutor Badge</strong> yet. Verified educators appear at the top of search results, display a verified checkmark on cards, and receive up to <strong className="text-foreground font-semibold">3x more student demo bookings</strong>.
                  </p>

                  {/* Verification Checklist */}
                  <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <div className={`h-4 w-4 rounded-full flex items-center justify-center text-[10px] ${tutorProfile?.verificationDocument ? 'bg-emerald-500 text-white font-bold' : 'bg-muted border text-muted-foreground'}`}>
                        {tutorProfile?.verificationDocument ? '✓' : '1'}
                      </div>
                      <span className={tutorProfile?.verificationDocument ? 'text-foreground font-medium' : ''}>
                        Resume/CV Document {tutorProfile?.verificationDocument ? '(Uploaded)' : '(Required)'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div className={`h-4 w-4 rounded-full flex items-center justify-center text-[10px] ${tutorProfile?.photo ? 'bg-emerald-500 text-white font-bold' : 'bg-muted border text-muted-foreground'}`}>
                        {tutorProfile?.photo ? '✓' : '2'}
                      </div>
                      <span className={tutorProfile?.photo ? 'text-foreground font-medium' : ''}>
                        Profile Photo {tutorProfile?.photo ? '(Added)' : '(Recommended)'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div className="h-4 w-4 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold flex items-center justify-center text-[10px] border border-amber-500/40">
                        3
                      </div>
                      <span className="text-foreground font-medium">
                        Verification Demo Class with Admin
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 w-full lg:w-auto shrink-0 justify-end pt-2 lg:pt-0 border-t lg:border-t-0 border-amber-500/20">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigateToTab("profile")}
                  className="w-full sm:w-auto border-amber-500/30 hover:bg-amber-500/10 text-foreground font-semibold text-xs rounded-xl h-9 gap-1.5 shadow-sm"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Update Profile Details
                </Button>
                <Button
                  size="sm"
                  onClick={() => navigateToTab("messages")}
                  className="w-full sm:w-auto bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white font-bold text-xs rounded-xl h-9 gap-1.5 shadow-md shadow-amber-600/20"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Request Demo Verification
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {tutorProfile?.status === "pending" && (
          <Alert variant="destructive" className="mb-8 border-amber-500/50 bg-amber-500/10 text-slate-900 dark:text-slate-100 shadow-sm rounded-xl">
            <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            <AlertTitle className="font-bold text-lg text-red-900 dark:text-red-300 flex items-center justify-between flex-wrap gap-2">
              <span>Account Pending Approval</span>
              <Button
                size="sm"
                onClick={() => navigateToTab("verification")}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-8 px-3 rounded-lg shadow-sm gap-1.5"
              >
                <Calendar className="h-3.5 w-3.5" /> Book Verification Slot with Admin
              </Button>
            </AlertTitle>
            <AlertDescription className="mt-2 text-sm leading-relaxed text-black font-bold">
              Your tutor profile is under review by our admin team. You can book your preferred verification demo slot with the platform administrator to fast-track your profile verification and activation!
            </AlertDescription>
          </Alert>
        )}

        {tutorProfile?.status === "rejected" && (
          <Alert variant="destructive" className="mb-8 border-rose-500 bg-rose-500/10 text-rose-800 dark:text-rose-500 shadow-sm rounded-xl">
            <AlertCircle className="h-5 w-5 text-rose-600" />
            <AlertTitle className="font-bold text-lg">Application Status: Rejected</AlertTitle>
            <AlertDescription className="mt-2 text-sm leading-relaxed">
              Your tutor application was rejected by the admin team.
              {tutorProfile?.rejectionReason && (
                <div className="mt-3 p-3 bg-rose-200/50 dark:bg-rose-950/40 rounded-xl text-rose-900 dark:text-rose-200 border border-rose-300/40 dark:border-rose-900/50">
                  <span className="font-bold block mb-1">Reason for Rejection:</span>
                  <p className="whitespace-pre-wrap leading-relaxed">{tutorProfile.rejectionReason}</p>
                </div>
              )}
              <span className="block mt-3 font-semibold text-foreground leading-loose">
                How to resolve: Please update your bio, qualification, or re-upload a clean, valid Resume/CV document (PDF/Image) under{" "}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigateToTab("profile")}
                  className="mx-1 h-8 px-3 border-rose-200 dark:border-rose-900 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg text-xs shadow-sm inline-flex items-center gap-1.5 cursor-pointer align-middle transition-all"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Profile Settings
                </Button>{" "}
                and click "Update Public Profile" to automatically re-submit your profile for review!
              </span>
            </AlertDescription>
          </Alert>
        )}

        {unreadMessagesCount > 0 && (
          <Alert className="mb-8 border-indigo-500/40 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-indigo-500/10 text-foreground shadow-md rounded-2xl p-5 border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="h-10 w-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm animate-pulse">
                <MessageSquare className="h-5 w-5" />
              </div>
              <div>
                <AlertTitle className="font-bold text-base flex items-center gap-2 text-indigo-950 dark:text-indigo-200">
                  New Message from Platform Admin & Support
                  <span className="bg-rose-500 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full animate-bounce">
                    {unreadMessagesCount} unread
                  </span>
                </AlertTitle>
                <AlertDescription className="text-xs text-muted-foreground mt-0.5">
                  You have incoming messages from Cuvasol administrators regarding your application, demo sessions, or account support.
                </AlertDescription>
              </div>
            </div>
            <Button
              size="sm"
              onClick={() => navigateToTab("messages")}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-sm hover:shadow-indigo-500/20 shrink-0 gap-1.5 self-end sm:self-center"
            >
              <MessageSquare className="h-4 w-4" /> Open Messages
            </Button>
          </Alert>
        )}

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-10">
          {[
            { icon: Clock, label: "Demo Requests", value: tutorStats?.demoRequests || 0, color: "text-indigo-600", bg: "bg-indigo-100 dark:bg-indigo-900/30", tab: "demos" },
            { icon: Users, label: "Active Students", value: uniqueStudents.length, color: "text-blue-600", bg: "bg-blue-100 dark:bg-blue-900/30", tab: "students" },
            { icon: Calendar, label: "Upcoming Classes", value: enrolledClasses.length, color: "text-green-600", bg: "bg-green-100 dark:bg-green-900/30", tab: "schedule" },
            { icon: DollarSign, label: "Total Earnings", value: `₹${enrolledClasses.reduce((acc, curr) => acc + (curr.baseInrAmount || curr.amountPaid || 0), 0)}`, color: "text-emerald-600", bg: "bg-emerald-100 dark:bg-emerald-900/30", tab: "earnings" },
          ].map((stat) => (
            <Card
              key={stat.label}
              onClick={() => navigateToTab(stat.tab)}
              className="border-none shadow-md hover:shadow-xl transition-all duration-300 cursor-pointer hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary hover:bg-secondary/10"
            >
              <CardContent className="flex items-center gap-5 p-6">
                <div className={`flex h-14 w-14 items-center justify-center rounded-2xl ${stat.bg}`}>
                  <stat.icon className={`h-7 w-7 ${stat.color}`} />
                </div>
                <div>
                  {statsLoading ? (
                    <Skeleton className="h-8 w-16 mb-1" />
                  ) : (
                    <p className="text-3xl font-bold text-foreground tracking-tight">
                      {String(stat.value)}
                    </p>
                  )}
                  <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div id="tutor-tabs-container" className="scroll-mt-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
          <TabsList className="bg-secondary/50 p-1 rounded-xl shadow-sm border mb-4 h-auto justify-start w-full overflow-x-auto whitespace-nowrap">
            <TabsTrigger value="demos" className="rounded-lg px-6 py-2.5 shrink-0">Demo Requests</TabsTrigger>
            <TabsTrigger value="schedule" className="rounded-lg px-6 py-2.5 shrink-0">Class Schedule</TabsTrigger>
            <TabsTrigger value="batches" className="rounded-lg px-6 py-2.5 shrink-0 flex items-center gap-1.5 font-bold text-purple-700 dark:text-purple-300">
              <Users className="h-4 w-4 text-purple-600" />
              My Group Batches
            </TabsTrigger>
            <TabsTrigger value="attendance" className="rounded-lg px-6 py-2.5 shrink-0 flex items-center gap-1.5">
              <UserCheck className="h-4 w-4 text-emerald-600" />
              Attendance
            </TabsTrigger>
            <TabsTrigger value="students" className="rounded-lg px-6 py-2.5 shrink-0">Students</TabsTrigger>
            <TabsTrigger value="availability" className="rounded-lg px-6 py-2.5 shrink-0">Availability</TabsTrigger>
            <TabsTrigger 
              value="verification" 
              className={`rounded-lg px-6 py-2.5 shrink-0 flex items-center gap-1.5 ${
                !tutorProfile?.isVerified 
                  ? "bg-blue-50/70 text-blue-700 font-bold border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800" 
                  : ""
              }`}
            >
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Verification
              {!tutorProfile?.isVerified && (
                <span className="h-2 w-2 rounded-full bg-amber-500 animate-ping ml-1" />
              )}
            </TabsTrigger>
            <TabsTrigger value="earnings" className="rounded-lg px-6 py-2.5 shrink-0">My Earnings</TabsTrigger>
            <TabsTrigger value="payment" className="rounded-lg px-6 py-2.5 shrink-0 flex items-center gap-1.5">
              <CreditCard className="h-4 w-4 text-emerald-600" />
              Payment Details
            </TabsTrigger>
            <TabsTrigger value="referrals" className="rounded-lg px-6 py-2.5 shrink-0 flex items-center gap-1.5">
              <Gift className="h-4 w-4 text-emerald-500" />
              Refer & Earn
            </TabsTrigger>
            <TabsTrigger 
              value="messages" 
              className={`rounded-lg px-6 py-2.5 shrink-0 flex items-center gap-1.5 transition-all ${
                unreadMessagesCount > 0 
                  ? "bg-indigo-50 text-indigo-700 font-bold border border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800" 
                  : ""
              }`}
            >
              <MessageSquare className="h-4 w-4 text-indigo-600" />
              Messages
              {unreadMessagesCount > 0 && (
                <span className="h-5 w-5 bg-rose-500 text-white font-extrabold text-[10px] flex items-center justify-center rounded-full shrink-0 animate-pulse">
                  {unreadMessagesCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="posts" className="rounded-lg px-6 py-2.5 shrink-0 flex items-center gap-1.5">
              <Camera className="h-4 w-4 text-purple-500" />
              Posts & Updates
            </TabsTrigger>
            <TabsTrigger
              value="profile"
              className={`rounded-lg px-6 py-2.5 shrink-0 flex items-center gap-1.5 transition-all ${tutorProfile?.status === "rejected"
                ? "border border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-400 font-semibold hover:bg-rose-500/20 data-[state=active]:bg-rose-600 data-[state=active]:text-white"
                : ""
                }`}
            >
              <Settings className="h-4 w-4" />
              Profile Settings
            </TabsTrigger>
          </TabsList>

          <TabsContent value="demos">
            <Card className="shadow-md border-border/50">
              <CardHeader className="bg-secondary/20 border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2"><Clock className="h-5 w-5 text-indigo-500" /> Requested Demo Bookings</CardTitle>
                <CardDescription>Manage incoming demo requests from new students.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                {loadingBookings ? (
                  <div className="space-y-4 py-4">
                    <Skeleton className="h-20 w-full rounded-xl" />
                    <Skeleton className="h-20 w-full rounded-xl" />
                  </div>
                ) : demoRequests.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed mt-4">
                    <Clock className="mx-auto mb-4 h-16 w-16 opacity-30 text-indigo-500" />
                    <h3 className="text-lg font-semibold text-foreground mb-2">No Demo Requests</h3>
                    <p>You don't have any pending demo requests right now.</p>
                  </div>
                ) : (
                  <div className="space-y-4 mt-4">
                    {demoRequests.map((booking: any) => (
                      <div key={booking._id} className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-card p-5 rounded-xl border shadow-sm hover:shadow-md transition-shadow">
                        <div className="mb-4 sm:mb-0">
                          <p className="font-bold text-lg text-foreground flex items-center gap-2">
                            <Users className="h-5 w-5 text-primary" /> Student: {booking.studentName}
                          </p>
                          {booking.subject && <p className="text-sm font-medium text-primary mt-1 px-2 py-0.5 bg-primary/10 rounded-md inline-block">{booking.subject}</p>}
                          {booking.topicToLearn && (
                            <div className="mt-2.5 p-3 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/60 dark:border-purple-800/50 max-w-xl">
                              <span className="font-bold text-xs text-purple-900 dark:text-purple-300 flex items-center gap-1.5 mb-1">
                                <BookOpen className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                                Topics Student Needs Explained:
                              </span>
                              <p className="text-xs text-foreground/90 font-medium pl-5 whitespace-pre-wrap leading-relaxed">
                                {booking.topicToLearn}
                              </p>
                            </div>
                          )}
                          <div className="text-sm text-muted-foreground mt-2 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setReschedulingBooking(booking);
                                setIsRescheduleDialogOpen(true);
                              }}
                              className="inline-flex items-center gap-1.5 text-sm text-foreground hover:text-primary transition-colors group cursor-pointer text-left bg-secondary/30 hover:bg-primary/10 border border-border/60 hover:border-primary/40 px-2.5 py-1 rounded-lg shadow-xs"
                              title="Click date to open date toggle & reschedule"
                            >
                              <Calendar className="h-4 w-4 text-primary group-hover:scale-110 transition-transform" />
                              <span className="font-bold underline decoration-primary/40 underline-offset-2 group-hover:decoration-primary">
                                {formatBookingTime(booking, tutorTimezone)}
                              </span>
                              <Badge variant="outline" className="text-[10px] bg-background text-primary border-primary/30 font-semibold ml-1">
                                Change Date ▾
                              </Badge>
                            </button>
                            {['confirmed', 'pending'].includes(booking.status) && (booking.utcTiming ? new Date(booking.utcTiming).getTime() + 2 * 3600 * 1000 < Date.now() : isBookingPast(booking.timing)) && (
                              <Badge className="bg-green-100 text-green-700 hover:bg-green-200 border-none ml-2">Past Demo</Badge>
                            )}
                          </div>
                          {booking.rescheduleRequest && booking.rescheduleRequest.status === 'pending' && (
                            booking.rescheduleRequest.requestedBy === 'Student' ? (
                              <div className="w-full mt-3 p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                                    <Clock className="h-4 w-4 text-amber-600" /> Reschedule Requested by Student
                                  </span>
                                  <Badge variant="outline" className="bg-amber-100 text-amber-800 border-amber-300 text-[10px] font-bold">
                                    ACTION REQUIRED
                                  </Badge>
                                </div>
                                <p className="text-xs text-amber-950 dark:text-amber-100">
                                  <strong>Proposed New Time:</strong> <span className="font-bold text-primary">{booking.rescheduleRequest.requestedTiming}</span>
                                </p>
                                {booking.rescheduleRequest.reason && (
                                  <p className="text-[11px] text-muted-foreground italic">Reason: "{booking.rescheduleRequest.reason}"</p>
                                )}
                                <div className="flex items-center gap-2 pt-1">
                                  <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs h-8" onClick={() => handleApproveReschedule(booking._id)}>
                                    <Check className="h-3.5 w-3.5 mr-1" /> Accept Reschedule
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
                                  Awaiting Student Approval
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
                            {booking.status === 'pending' && (
                              <>
                                {!(booking.utcTiming ? new Date(booking.utcTiming).getTime() + 2 * 3600 * 1000 < Date.now() : isBookingPast(booking.timing)) ? (
                                  <>
                                    <Button
                                      size="sm"
                                      className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm flex items-center gap-1 font-semibold"
                                      onClick={() => handleBookingAction(booking._id, 'confirmed')}
                                    >
                                      <Check className="mr-1 h-4 w-4" /> Accept Request
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="w-full sm:w-auto text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                                      onClick={() => {
                                        setRejectingBookingId(booking._id);
                                        setIsRejectDialogOpen(true);
                                      }}
                                    >
                                      Reject
                                    </Button>
                                  </>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="w-full sm:w-auto text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                                    onClick={() => {
                                      setRejectingBookingId(booking._id);
                                      setIsRejectDialogOpen(true);
                                    }}
                                  >
                                    Dismiss Request
                                  </Button>
                                )}
                              </>
                            )}
                            {booking.status === 'confirmed' && (
                              <>
                                {!(booking.utcTiming ? new Date(booking.utcTiming).getTime() + 2 * 3600 * 1000 < Date.now() : isBookingPast(booking.timing)) && (
                                  <Button
                                    size="sm"
                                    className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm flex items-center gap-1 animate-pulse"
                                    asChild
                                  >
                                    <a
                                      href={getMeetingHref(booking.meetingLink, booking._id, name, user?.email || '', booking.subject, profileData.googleMeetLink || tutorProfile?.googleMeetLink)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      <Video className="h-4 w-4" /> Join Demo Room
                                    </a>
                                  </Button>
                                )}
                                {booking.subject !== "Verification Demo Class" && (
                                  <Button
                                    size="sm"
                                    className="w-full sm:w-auto bg-green-600 hover:bg-green-700 text-white shadow-sm"
                                    onClick={() => {
                                      setOutcomeBookingId(booking._id);
                                      setIsOutcomeDialogOpen(true);
                                    }}
                                  >
                                    <Check className="mr-1 h-4 w-4" /> Mark Completed
                                  </Button>
                                )}
                                {(!booking.rescheduleRequest || booking.rescheduleRequest.status !== 'pending') && !(booking.utcTiming ? new Date(booking.utcTiming).getTime() + 2 * 3600 * 1000 < Date.now() : isBookingPast(booking.timing)) && (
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
                                  setRejectingBookingId(booking._id);
                                  setIsRejectDialogOpen(true);
                                }}>Reject</Button>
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

          <TabsContent value="schedule">
            <Card className="shadow-md border-border/50">
              <CardHeader className="bg-secondary/20 border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2"><Calendar className="h-5 w-5 text-green-500" /> Active Class Schedule</CardTitle>
                <CardDescription>Your ongoing paid classes.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                {enrolledClasses.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed mt-4">
                    <Calendar className="mx-auto mb-4 h-16 w-16 opacity-30 text-green-500" />
                    <h3 className="text-lg font-semibold text-foreground mb-2">No Active Classes</h3>
                    <p>You don't have any enrolled classes right now.</p>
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
                                <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1.5"><Users className="h-3.5 w-3.5 text-primary" /> Student: <span className="font-semibold text-foreground">{cls.studentName}</span></p>
                              </div>
                              <div className="text-left sm:text-right w-full sm:w-auto">
                                <span className="text-xs font-bold text-muted-foreground block uppercase tracking-wider">Plan Type</span>
                                <span className="font-extrabold text-indigo-500 text-sm sm:text-base">{cls.planType}</span>
                              </div>
                            </div>

                            {/* Progress Indicator */}
                            <div className="space-y-2 bg-secondary/10 p-4 rounded-xl border border-border/40">
                              <div className="flex justify-between items-center text-xs font-semibold">
                                <span className="text-muted-foreground">Class Completion Status</span>
                                <span className="text-foreground">{completedSessions} of {totalSessions} Classes Completed ({percentComplete}%)</span>
                              </div>
                              <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                                <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${percentComplete}%` }} />
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-2 justify-between items-center pt-2">
                              <span className="text-sm font-medium text-muted-foreground flex items-center gap-1.5"><Clock className="h-4 w-4 text-primary" /> {formatBookingTime(cls, tutorTimezone)}</span>

                              <div className="flex gap-2 w-full sm:w-auto justify-end mt-2 sm:mt-0">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setExpandedBookingId(isExpanded ? null : cls._id)}
                                  className="font-semibold"
                                >
                                  {isExpanded ? "Hide Schedule ▲" : "View Schedule ▼"}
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
                                      ? formatSessionDateTime(session.utcDate, tutorTimezone)
                                      : { date: session.date, time: session.time };

                                    return (
                                      <div key={sIdx} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-card hover:bg-secondary/5 transition-colors gap-3">
                                        <div className="flex items-center gap-3">
                                          <div className="h-8 w-8 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center">
                                            #{sIdx + 1}
                                          </div>
                                          <div>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setReschedulingBooking(cls);
                                                setIsRescheduleDialogOpen(true);
                                              }}
                                              className="text-left group cursor-pointer hover:underline decoration-primary/40 flex items-center gap-1.5"
                                              title="Click date to open date toggle & reschedule"
                                            >
                                              <span className="font-bold text-sm text-foreground group-hover:text-primary transition-colors">{formattedSession.date}</span>
                                              <span className="text-[10px] text-primary underline">Change ▾</span>
                                            </button>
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

                                          <div className="flex gap-2">
                                            {session.status === 'scheduled' && (
                                              <>
                                                {!isSessionPast(formattedSession.date, formattedSession.time) && (
                                                  <Button
                                                    size="sm"
                                                    className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm flex items-center gap-1 font-semibold text-xs animate-pulse"
                                                    asChild
                                                  >
                                                    <a
                                                      href={getMeetingHref(session.meetingLink, `${cls._id}-session-${sIdx + 1}`, name, user?.email || '', cls.subject, profileData.googleMeetLink || tutorProfile?.googleMeetLink)}
                                                      target="_blank"
                                                      rel="noopener noreferrer"
                                                    >
                                                      <Video className="h-3.5 w-3.5" /> Start Classroom
                                                    </a>
                                                  </Button>
                                                )}
                                                <Button
                                                  size="sm"
                                                  className="bg-green-600 hover:bg-green-700 text-white shadow-sm text-xs font-semibold"
                                                  onClick={() => handleSessionStatusChange(cls._id, sIdx, 'completed')}
                                                >
                                                  <Check className="mr-1 h-3.5 w-3.5" /> Complete
                                                </Button>
                                                <Button
                                                  size="sm"
                                                  variant="outline"
                                                  className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 text-xs"
                                                  onClick={() => handleSessionStatusChange(cls._id, sIdx, 'cancelled')}
                                                >
                                                  Cancel
                                                </Button>
                                              </>
                                            )}
                                          </div>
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
                              <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1"><Users className="h-3 w-3" /> Student: {cls.studentName}</p>
                            </div>
                            <Badge className="bg-indigo-100 text-indigo-700 hover:bg-indigo-200 border-none px-3 py-1">{cls.planType}</Badge>
                          </div>

                          {cls.topicToLearn && (
                            <div className="mb-4 p-3 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/60 dark:border-purple-800/50">
                              <span className="font-bold text-xs text-purple-900 dark:text-purple-300 flex items-center gap-1.5 mb-1">
                                <BookOpen className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                                Topics to Cover:
                              </span>
                              <p className="text-xs text-foreground/90 font-medium pl-5 whitespace-pre-wrap leading-relaxed">
                                {cls.topicToLearn}
                              </p>
                            </div>
                          )}

                          {cls.rescheduleRequest && cls.rescheduleRequest.status === 'pending' && (
                            cls.rescheduleRequest.requestedBy === 'Student' ? (
                              <div className="mb-4 p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                                    <Clock className="h-4 w-4 text-amber-600" /> Reschedule Requested by Student
                                  </span>
                                  <Badge variant="outline" className="bg-amber-100 text-amber-800 border-amber-300 text-[10px] font-bold">
                                    ACTION REQUIRED
                                  </Badge>
                                </div>
                                <p className="text-xs text-amber-950 dark:text-amber-100">
                                  <strong>Proposed New Time:</strong> <span className="font-bold text-primary">{cls.rescheduleRequest.requestedTiming}</span>
                                </p>
                                {cls.rescheduleRequest.reason && (
                                  <p className="text-[11px] text-muted-foreground italic">Reason: "{cls.rescheduleRequest.reason}"</p>
                                )}
                                <div className="flex items-center gap-2 pt-1">
                                  <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs h-8" onClick={() => handleApproveReschedule(cls._id)}>
                                    <Check className="h-3.5 w-3.5 mr-1" /> Accept Reschedule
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
                                  Awaiting Student Approval
                                </Badge>
                              </div>
                            )
                          )}

                          <div className="mt-auto pt-4 border-t flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center">
                            <span className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setReschedulingBooking(cls);
                                  setIsRescheduleDialogOpen(true);
                                }}
                                className="inline-flex items-center gap-1.5 text-sm text-foreground hover:text-primary transition-colors group cursor-pointer text-left bg-secondary/30 hover:bg-primary/10 border border-border/60 hover:border-primary/40 px-2.5 py-1 rounded-lg shadow-xs"
                                title="Click date to open date toggle & reschedule"
                              >
                                <Clock className="h-4 w-4 text-primary group-hover:scale-110 transition-transform" />
                                <span className="font-bold underline decoration-primary/40 underline-offset-2 group-hover:decoration-primary">
                                  {formatBookingTime(cls, tutorTimezone)}
                                </span>
                                <Badge variant="outline" className="text-[10px] bg-background text-primary border-primary/30 font-semibold ml-1">
                                  Change Date ▾
                                </Badge>
                              </button>
                              {(cls.utcTiming ? new Date(cls.utcTiming).getTime() + 2 * 3600 * 1000 < Date.now() : isBookingPast(cls.timing)) && (
                                <Badge className="bg-green-100 text-green-700 hover:bg-green-200 border-none ml-2">Past Class</Badge>
                              )}
                            </span>
                            <div className="flex flex-wrap gap-2">
                              {(cls.utcTiming ? new Date(cls.utcTiming).getTime() + 2 * 3600 * 1000 < Date.now() : isBookingPast(cls.timing)) && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="w-full sm:w-auto text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100 font-semibold text-xs"
                                  onClick={() => navigateToTab("attendance")}
                                >
                                  <UserCheck className="h-3.5 w-3.5 mr-1" /> Class Attendance
                                </Button>
                              )}
                              {(!cls.rescheduleRequest || cls.rescheduleRequest.status !== 'pending') && !(cls.utcTiming ? new Date(cls.utcTiming).getTime() + 2 * 3600 * 1000 < Date.now() : isBookingPast(cls.timing)) && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="w-full sm:w-auto text-primary border-primary/30 hover:bg-primary/5 font-semibold text-xs"
                                  onClick={() => {
                                    setReschedulingBooking(cls);
                                    setIsRescheduleDialogOpen(true);
                                  }}
                                >
                                  <Clock className="h-3.5 w-3.5 mr-1" /> Reschedule
                                </Button>
                              )}
                              {!(cls.utcTiming ? new Date(cls.utcTiming).getTime() + 2 * 3600 * 1000 < Date.now() : isBookingPast(cls.timing)) && (
                                <Button
                                  size="sm"
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-md flex items-center gap-1 animate-pulse w-full sm:w-auto"
                                  asChild
                                >
                                  <a
                                    href={getMeetingHref(cls.meetingLink, cls._id, name, user?.email || '', cls.subject, profileData.googleMeetLink || tutorProfile?.googleMeetLink)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <Video className="h-4 w-4" /> Join Classroom
                                  </a>
                                </Button>
                              )}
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
            <TutorBatchDashboard
              tutorId={tutorProfile?._id || tutorProfile?.id || ""}
              tutorName={tutorProfile?.name || name || "Tutor"}
            />
          </TabsContent>

          <TabsContent value="attendance">
            <TutorAttendanceManager
              tutorId={tutorProfile?._id || tutorProfile?.id || user?.id || ""}
              tutorName={tutorProfile?.name || name || "Tutor"}
              tutorTimezone={tutorTimezone}
            />
          </TabsContent>

          <TabsContent value="students">
            <Card className="shadow-md border-border/50">
              <CardHeader className="bg-secondary/20 border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2"><Users className="h-5 w-5 text-blue-500" /> Enrolled Students</CardTitle>
                <CardDescription>A list of students currently taking your classes.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                {uniqueStudents.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed mt-4">
                    <Users className="mx-auto mb-4 h-16 w-16 opacity-30 text-blue-500" />
                    <h3 className="text-lg font-semibold text-foreground mb-2">No Students Yet</h3>
                    <p>Complete demo sessions to convert leads into enrolled students.</p>
                  </div>
                ) : (
                  <div className="grid gap-4 mt-4 sm:grid-cols-2 lg:grid-cols-3">
                    {uniqueStudents.map((cls: any) => (
                      <div key={cls.studentId} className="bg-card p-4 rounded-xl border shadow-sm">
                        <div className="flex items-center gap-4">
                          <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg shrink-0">
                            {cls.studentName.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground">{cls.studentName}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">Enrolled Subject: {cls.subject}</p>
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="mt-4 w-full"
                          onClick={() => handleToggleStudentNotes(cls.studentId)}
                        >
                          <MessageSquare className="h-4 w-4 mr-2" />
                          {expandedStudentNotesId === cls.studentId ? "Hide Notes & Remarks" : "Notes & Remarks"}
                        </Button>

                        {expandedStudentNotesId === cls.studentId && (
                          <div className="mt-4 space-y-3 border-t pt-4">
                            <Label htmlFor={`student-note-${cls.studentId}`} className="text-xs font-semibold">
                              Add a note or remark
                            </Label>
                            <Textarea
                              id={`student-note-${cls.studentId}`}
                              value={studentNoteDrafts[cls.studentId] || ""}
                              onChange={(e) => setStudentNoteDrafts(prev => ({ ...prev, [cls.studentId]: e.target.value }))}
                              maxLength={3000}
                              placeholder="Add a private note about this student..."
                              className="min-h-[90px] text-sm"
                            />
                            <Button
                              type="button"
                              size="sm"
                              className="w-full"
                              disabled={savingStudentNoteId === cls.studentId || !(studentNoteDrafts[cls.studentId] || "").trim()}
                              onClick={() => handleAddStudentNote(cls)}
                            >
                              {savingStudentNoteId === cls.studentId ? (
                                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...</>
                              ) : (
                                <><PlusCircle className="h-4 w-4 mr-2" /> Save Note</>
                              )}
                            </Button>

                            <div className="space-y-2 pt-1">
                              <p className="text-xs font-semibold text-muted-foreground">Previous notes</p>
                              {loadingStudentNotesId === cls.studentId ? (
                                <p className="text-xs text-muted-foreground">Loading notes...</p>
                              ) : (studentNotes[cls.studentId] || []).length === 0 ? (
                                <p className="text-xs text-muted-foreground">No notes yet.</p>
                              ) : (
                                (studentNotes[cls.studentId] || []).map((entry) => (
                                  <div key={entry._id} className="rounded-lg bg-secondary/30 p-3">
                                    <p className="text-sm whitespace-pre-wrap break-words">{entry.note}</p>
                                    <p className="text-[11px] text-muted-foreground mt-2">
                                      {new Date(entry.createdAt).toLocaleString()}
                                    </p>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="availability">
            <Card className="shadow-md border-border/50">
              <CardHeader className="bg-secondary/20 border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2"><Calendar className="h-5 w-5 text-orange-500" /> Manage Availability</CardTitle>
                <CardDescription>Select the days you are available and set your working hours.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4 max-w-2xl mt-4">
                  {availability.map((dayObj, i) => (
                    <div key={dayObj.day} className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 border rounded-xl bg-card hover:bg-secondary/10 transition-colors shadow-sm">
                      <div className="flex items-center gap-3 min-w-[140px]">
                        <Checkbox
                          id={`day-${dayObj.day}`}
                          checked={dayObj.selected}
                          onCheckedChange={(checked) => {
                            const newAvail = [...availability];
                            newAvail[i].selected = checked === true;
                            setAvailability(newAvail);
                          }}
                          className="h-5 w-5"
                        />
                        <Label htmlFor={`day-${dayObj.day}`} className="font-medium cursor-pointer text-base">{dayObj.day}</Label>
                      </div>

                      <div className={`flex flex-col gap-3 transition-opacity ${dayObj.selected ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
                        {dayObj.slots.map((slot, slotIdx) => (
                          <div key={slotIdx} className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-2 bg-secondary/30 p-1.5 rounded-lg border">
                              <Label className="text-xs text-muted-foreground w-8 text-center font-semibold">IN</Label>
                              <Input
                                type="time"
                                className="w-[130px] h-8 border-none bg-transparent shadow-none focus-visible:ring-0 px-2"
                                value={slot.startTime}
                                onChange={(e) => {
                                  const newAvail = [...availability];
                                  newAvail[i].slots[slotIdx].startTime = e.target.value;
                                  setAvailability(newAvail);
                                }}
                              />
                            </div>
                            <div className="flex items-center gap-2 bg-secondary/30 p-1.5 rounded-lg border">
                              <Label className="text-xs text-muted-foreground w-8 text-center font-semibold">OUT</Label>
                              <Input
                                type="time"
                                className="w-[130px] h-8 border-none bg-transparent shadow-none focus-visible:ring-0 px-2"
                                value={slot.endTime}
                                onChange={(e) => {
                                  const newAvail = [...availability];
                                  newAvail[i].slots[slotIdx].endTime = e.target.value;
                                  setAvailability(newAvail);
                                }}
                              />
                            </div>
                            {dayObj.slots.length > 1 && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={() => {
                                  const newAvail = [...availability];
                                  newAvail[i].slots = newAvail[i].slots.filter((_, idx) => idx !== slotIdx);
                                  setAvailability(newAvail);
                                }}
                              >
                                <PlusCircle className="h-4 w-4 rotate-45" />
                              </Button>
                            )}
                          </div>
                        ))}
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-fit text-xs h-7 gap-1 border-dashed"
                          onClick={() => {
                            const newAvail = [...availability];
                            newAvail[i].slots.push({ startTime: '05:00', endTime: '23:00' });
                            setAvailability(newAvail);
                          }}
                        >
                          <PlusCircle className="h-3 w-3" /> Add Slot
                        </Button>
                      </div>
                    </div>
                  ))}

                  <div className="pt-6 flex justify-end">
                    <Button onClick={handleSaveAvailability} disabled={isSavingAvailability} className="shadow-md rounded-full px-8">
                      {isSavingAvailability ? 'Saving...' : <><Save className="mr-2 h-4 w-4" /> Save Availability</>}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="verification">
            <TutorVerificationBooking
              tutorProfile={tutorProfile}
              onBookingUpdated={() => {
                const tutorId = tutorProfile?.id || tutorProfile?._id;
                if (tutorId) {
                  axios.get(`${API_URL}/dashboard/tutor/${tutorId}/bookings`)
                    .then(res => setBookings(res.data.bookings || []))
                    .catch(() => {});
                }
              }}
            />
          </TabsContent>

          <TabsContent value="earnings">
            <Card className="shadow-md border-border/50">
              <CardHeader className="bg-secondary/20 border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2"><DollarSign className="h-5 w-5 text-emerald-500" /> Earnings Ledger</CardTitle>
                <CardDescription>A record of all your enrolled class payments.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                {loadingBookings ? (
                  <div className="py-4"><Skeleton className="h-32 w-full rounded-xl" /></div>
                ) : enrolledClasses.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed mt-4">
                    <DollarSign className="mx-auto mb-4 h-16 w-16 opacity-30 text-emerald-500" />
                    <h3 className="text-lg font-semibold text-foreground mb-2">No Earnings Found</h3>
                    <p>You haven't earned anything yet. Teach a class to start earning!</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto mt-4 rounded-xl border shadow-sm">
                    <table className="w-full text-sm text-left">
                      <thead className="text-xs text-muted-foreground bg-secondary/50 uppercase border-b">
                        <tr>
                          <th className="px-6 py-4 font-medium">Date Enrolled</th>
                          <th className="px-6 py-4 font-medium">Student / Subject</th>
                          <th className="px-6 py-4 font-medium text-right">Amount Earned</th>
                        </tr>
                      </thead>
                      <tbody>
                        {enrolledClasses.map((cls: any) => (
                          <tr key={cls._id} className="bg-card border-b last:border-0 hover:bg-secondary/20 transition-colors">
                            <td className="px-6 py-4 whitespace-nowrap font-medium text-foreground">
                              {new Date(cls.createdAt).toLocaleDateString()}
                            </td>
                            <td className="px-6 py-4">
                              <div className="font-semibold text-foreground">{cls.studentName}</div>
                              <div className="text-muted-foreground text-xs">{cls.subject}</div>
                            </td>
                            <td className="px-6 py-4 text-right">
                              <div className="font-bold text-emerald-600 text-lg">
                                +₹{cls.baseInrAmount || cls.amountPaid}
                              </div>
                              {cls.currency && cls.currency !== 'INR' && (
                                <div className="text-[11px] text-muted-foreground font-normal">
                                  Paid {cls.currency} {cls.foreignAmount || cls.amountPaid} (Intl)
                                </div>
                              )}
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

          <TabsContent value="payment">
            <Card className="shadow-md border-border/50 max-w-4xl mx-auto">
              <CardHeader className="bg-secondary/10 border-b pb-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <CardTitle className="text-xl flex items-center gap-2 text-foreground font-bold">
                    <CreditCard className="h-5 w-5 text-emerald-600" /> Setup Payment Account
                  </CardTitle>
                  {tutorProfile?.paymentDetails?.accountNumber && (
                    <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-200 border-none px-2.5 py-1 text-xs font-semibold flex items-center gap-1 w-fit">
                      <ShieldCheck className="h-3.5 w-3.5" /> Account Verified
                    </Badge>
                  )}
                </div>
                <CardDescription className="text-sm text-muted-foreground mt-1">
                  Enter your bank account details securely. Monthly tutor payouts will be deposited directly to this account via RazorpayX.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 md:p-8">
                <form onSubmit={handlePaymentSubmit} className="space-y-6">
                  {/* Row 1: Account Holder Name & Bank Name */}
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="accountHolderName" className="text-sm font-semibold text-foreground flex items-center gap-1">
                        Account Holder Name <span className="text-rose-500">*</span>
                      </Label>
                      <Input
                        id="accountHolderName"
                        placeholder="As listed on bank passbook"
                        value={paymentForm.accountHolderName}
                        onChange={(e) => setPaymentForm({ ...paymentForm, accountHolderName: e.target.value })}
                        className="bg-secondary/20 border-border/50 shadow-sm"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="bankName" className="text-sm font-semibold text-foreground flex items-center gap-1">
                        Bank Name <span className="text-rose-500">*</span>
                      </Label>
                      <Input
                        id="bankName"
                        placeholder="e.g. HDFC Bank, State Bank of India"
                        value={paymentForm.bankName}
                        onChange={(e) => setPaymentForm({ ...paymentForm, bankName: e.target.value })}
                        className="bg-secondary/20 border-border/50 shadow-sm"
                        required
                      />
                    </div>
                  </div>

                  {/* Row 2: Bank Account Number & Confirm Account Number */}
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="accountNumber" className="text-sm font-semibold text-foreground flex items-center gap-1">
                        Bank Account Number <span className="text-rose-500">*</span>
                      </Label>
                      <div className="relative">
                        <Input
                          id="accountNumber"
                          type={showAccountNumber ? "text" : "password"}
                          placeholder="Enter account number"
                          value={paymentForm.accountNumber}
                          onChange={(e) => setPaymentForm({ ...paymentForm, accountNumber: e.target.value.replace(/[^0-9]/g, '') })}
                          className="bg-secondary/20 border-border/50 shadow-sm pr-10"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowAccountNumber(!showAccountNumber)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                          tabIndex={-1}
                        >
                          {showAccountNumber ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4 text-muted-foreground" />}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="confirmAccountNumber" className="text-sm font-semibold text-foreground flex items-center gap-1">
                        Confirm Account Number <span className="text-rose-500">*</span>
                      </Label>
                      <Input
                        id="confirmAccountNumber"
                        type="text"
                        placeholder="Re-enter account number"
                        value={paymentForm.confirmAccountNumber}
                        onChange={(e) => setPaymentForm({ ...paymentForm, confirmAccountNumber: e.target.value.replace(/[^0-9]/g, '') })}
                        className="bg-secondary/20 border-border/50 shadow-sm"
                        required
                      />
                    </div>
                  </div>

                  {/* Row 3: IFSC Code & Account Type */}
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="ifscCode" className="text-sm font-semibold text-foreground flex items-center gap-1">
                        IFSC Code <span className="text-rose-500">*</span>
                      </Label>
                      <Input
                        id="ifscCode"
                        placeholder="e.g. HDFC0001234"
                        value={paymentForm.ifscCode}
                        onChange={(e) => setPaymentForm({ ...paymentForm, ifscCode: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })}
                        className="bg-secondary/20 border-border/50 shadow-sm font-mono uppercase"
                        maxLength={11}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="accountType" className="text-sm font-semibold text-foreground flex items-center gap-1">
                        Account Type <span className="text-rose-500">*</span>
                      </Label>
                      <Select
                        value={paymentForm.accountType}
                        onValueChange={(val) => setPaymentForm({ ...paymentForm, accountType: val })}
                      >
                        <SelectTrigger id="accountType" className="bg-secondary/20 border-border/50 shadow-sm">
                          <SelectValue placeholder="Select account type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Savings Account">Savings Account</SelectItem>
                          <SelectItem value="Current Account">Current Account</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Row 4: UPI ID (Optional) */}
                  <div className="space-y-2">
                    <Label htmlFor="upiId" className="text-sm font-semibold text-foreground flex items-center gap-1">
                      UPI ID <span className="text-muted-foreground font-normal">(Optional)</span>
                    </Label>
                    <Input
                      id="upiId"
                      placeholder="e.g. yourname@upi"
                      value={paymentForm.upiId}
                      onChange={(e) => setPaymentForm({ ...paymentForm, upiId: e.target.value.trim() })}
                      className="bg-secondary/20 border-border/50 shadow-sm"
                    />
                  </div>

                  {/* Row 5: Checkbox Authorization */}
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-secondary/10 border border-border/40">
                    <Checkbox
                      id="paymentConfirmation"
                      checked={paymentForm.isConfirmed}
                      onCheckedChange={(checked) => setPaymentForm({ ...paymentForm, isConfirmed: checked === true })}
                      className="mt-0.5 rounded-sm data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
                    />
                    <Label htmlFor="paymentConfirmation" className="text-xs sm:text-sm font-normal text-muted-foreground leading-relaxed cursor-pointer select-none">
                      I confirm that the bank account details provided are correct and belong to me. I authorize Cuvasol Tutor to use these details for processing my tutor payments through RazorpayX.
                    </Label>
                  </div>

                  {/* Row 6: Submit Button */}
                  <div className="flex justify-end pt-2">
                    <Button
                      type="submit"
                      disabled={isSavingPayment || !paymentForm.isConfirmed}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-md px-8 h-11 rounded-lg transition-all"
                    >
                      {isSavingPayment ? "Saving Details..." : "Save Payment Details"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="messages">
            <ChatPanel initialActiveUserId={activeChatUserId} initialActiveUser={activeChatUser} />
          </TabsContent>

          <TabsContent value="profile">
            <Card className="shadow-md border-border/50">
              <CardHeader className="bg-secondary/20 border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2"><AlertCircle className="h-5 w-5 text-blue-500" /> Public Profile Settings</CardTitle>
                <CardDescription>Customize how students see you on the platform.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="grid lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-1 border rounded-xl p-5 bg-secondary/10 self-start shadow-sm">
                    <h4 className="font-semibold mb-4 text-foreground border-b pb-2">Account Overview</h4>

                    {/* Verification Status Badge Card */}
                    <div className="mb-5 p-3.5 rounded-xl border flex items-center justify-between gap-3 shadow-sm bg-card border-border/60">
                      <div>
                        <div className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Verification Badge</div>
                        <div className="text-sm font-bold text-foreground mt-0.5 flex items-center gap-1.5">
                          {tutorProfile?.isVerified ? (
                            <>
                              <CheckCircle className="h-4 w-4 fill-blue-500 text-white" />
                              <span className="text-blue-600 dark:text-blue-400">Verified Educator</span>
                            </>
                          ) : (
                            <>
                              <ShieldAlert className="h-4 w-4 text-amber-500" />
                              <span className="text-amber-600 dark:text-amber-400">Not Verified Yet</span>
                            </>
                          )}
                        </div>
                      </div>
                      <Badge variant={tutorProfile?.isVerified ? "default" : "outline"} className={tutorProfile?.isVerified ? "bg-blue-600 hover:bg-blue-700 text-white text-[10px]" : "border-amber-500/40 text-amber-600 dark:text-amber-400 text-[10px]"}>
                        {tutorProfile?.isVerified ? "Verified" : "Pending Demo"}
                      </Badge>
                    </div>

                    {/* Profile Photo Display and Upload */}
                    <div className="flex flex-col items-center mb-6 pb-6 border-b">
                      <div className="relative w-32 h-32 rounded-full overflow-hidden border-4 border-background shadow-md bg-secondary/30">
                        <img
                          src={photoPreview || photoSrc}
                          alt={name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random&size=400`;
                          }}
                        />
                      </div>
                      <div className="mt-4 w-full">
                        <Label htmlFor="photo-upload" className="text-xs font-semibold text-muted-foreground block mb-1">
                          Change Profile Photo
                        </Label>
                        <Input
                          id="photo-upload"
                          type="file"
                          accept="image/*"
                          className="bg-background cursor-pointer text-xs"
                          onChange={handleFileChange}
                        />
                      </div>
                    </div>

                    {/* Verification Credentials Display and Upload */}
                    <div className="flex flex-col mb-6 pb-6 border-b">
                      <Label htmlFor="doc-upload" className="text-xs font-semibold text-muted-foreground block mb-2">
                        Resume / CV (PDF/Image)
                      </Label>
                      <Input
                        id="doc-upload"
                        type="file"
                        accept="application/pdf,image/*"
                        className="bg-background cursor-pointer text-xs"
                        onChange={handleDocFileChange}
                      />
                      {docNamePreview && (
                        <p className="text-[10px] text-emerald-600 font-semibold mt-1.5">✓ Selected: {docNamePreview}</p>
                      )}
                      {tutorProfile?.verificationDocument && (
                        <div className="mt-3">
                          <a
                            href={resolveAssetUrl(tutorProfile.verificationDocument)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-semibold text-primary hover:underline flex items-center gap-1.5"
                          >
                            📄 View Uploaded Resume/CV
                          </a>
                        </div>
                      )}
                    </div>

                    <div className="space-y-4">
                      <div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Name</p>
                        <p className="font-medium text-foreground">{name}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Email</p>
                        <p className="font-medium text-foreground">{String(user?.email || "")}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Approval Status</p>
                        {loading ? (
                          <Skeleton className="h-5 w-20 mt-1" />
                        ) : (
                          <Badge variant={tutorProfile?.status === 'approved' ? 'default' : 'secondary'} className={`mt-1 ${tutorProfile?.status === 'approved' ? 'bg-green-600' : ''}`}>
                            {tutorProfile?.status ? tutorProfile.status.charAt(0).toUpperCase() + tutorProfile.status.slice(1) : "Unknown"}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Google Calendar Sync UI */}
                    <div className="mt-6 pt-6 border-t border-border">
                      <div className="flex items-center gap-2 mb-3">
                        <Calendar className="h-4.5 w-4.5 text-primary" />
                        <h5 className="font-semibold text-sm text-foreground">Google Calendar Sync</h5>
                      </div>
                      
                      <p className="text-xs text-muted-foreground mb-4 leading-relaxed">
                        Sync classes to your calendar and automatically generate Google Meet video links for your booked sessions.
                      </p>

                      {checkingGoogle ? (
                        <div className="h-9 w-full bg-secondary animate-pulse rounded-lg" />
                      ) : isGoogleConnected ? (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-muted-foreground">Status:</span>
                            <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-200 border-none font-semibold text-[10px] px-2 py-0.5">
                              Connected
                            </Badge>
                          </div>
                          <Button
                            variant="destructive"
                            size="sm"
                            className="w-full text-xs font-semibold rounded-lg h-9"
                            onClick={handleGoogleDisconnect}
                          >
                            Disconnect Calendar
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-muted-foreground">Status:</span>
                            <Badge variant="outline" className="border-border text-muted-foreground text-[10px] px-2 py-0.5">
                              Disconnected
                            </Badge>
                          </div>
                          <Button
                            variant="default"
                            size="sm"
                            className="w-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg h-9 flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                            onClick={handleGoogleConnect}
                          >
                            <Calendar className="h-3.5 w-3.5" />
                            Connect Google Calendar
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-2">
                    <form onSubmit={handleProfileUpdate} className="space-y-6">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor="name" className="text-sm font-semibold">Full Name</Label>
                          <Input
                            id="name"
                            value={profileName}
                            onChange={(e) => setProfileName(capitalizeName(e.target.value.replace(/[^a-zA-Z\s'-]/g, '')))}
                            className="bg-secondary/20 border-border/50 shadow-sm"
                            required
                          />
                        </div>
                        <InternationalPhoneInput
                          id="phone"
                          label="Phone Number"
                          required={false}
                          value={profilePhone}
                          onChange={(fullPhone) => setProfilePhone(fullPhone)}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="bio" className="text-sm font-semibold">Professional Bio</Label>
                        <textarea
                          id="bio"
                          rows={4}
                          value={profileData.bio}
                          onChange={(e) => setProfileData({ ...profileData, bio: e.target.value })}
                          placeholder="Tell students about yourself, your teaching style, and why they should choose you..."
                          className="flex min-h-[100px] w-full rounded-md border border-input bg-secondary/20 px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="qualification" className="text-sm font-semibold">Highest Qualification</Label>
                        <Input id="qualification" value={profileData.qualification} onChange={(e) => setProfileData({ ...profileData, qualification: e.target.value.replace(/[^a-zA-Z0-9\s.()/-]/g, '') })} placeholder="e.g. M.Sc. in Mathematics" className="bg-secondary/20 shadow-sm" />
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor="timezone" className="text-sm font-semibold">Time Zone</Label>
                          <Select value={tutorTimezone} onValueChange={setTutorTimezone}>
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

                        <div className="space-y-2">
                          <Label htmlFor="mode" className="text-sm font-semibold">Teaching Mode</Label>
                          <Select
                            value={profileData.mode}
                            onValueChange={(val) => setProfileData({ ...profileData, mode: val })}
                          >
                            <SelectTrigger id="mode" className="bg-secondary/20 border-border/50">
                              <SelectValue placeholder="Select teaching mode" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Online">Online Classes</SelectItem>
                              <SelectItem value="Offline">Offline Classes</SelectItem>
                              <SelectItem value="Both">Both (Online & Offline)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      {(profileData.mode?.toLowerCase() === "offline" || profileData.mode?.toLowerCase() === "both") && (
                        <div className="grid gap-4 sm:grid-cols-2 p-4 border rounded-xl bg-secondary/5 animate-in fade-in slide-in-from-top-2 duration-200">
                          <div className="space-y-2">
                            <Label htmlFor="address" className="text-sm font-semibold">Classroom Address</Label>
                            <Input
                              id="address"
                              value={profileData.address}
                              onChange={(e) => setProfileData({ ...profileData, address: e.target.value })}
                              placeholder="e.g. 1st Floor, Building Name, Street Name"
                              className="bg-secondary/20 shadow-sm"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="googleMapsUrl" className="text-sm font-semibold">Google Maps Link</Label>
                            <Input
                              id="googleMapsUrl"
                              type="url"
                              value={profileData.googleMapsUrl}
                              onChange={(e) => setProfileData({ ...profileData, googleMapsUrl: e.target.value })}
                              placeholder="e.g. https://maps.app.goo.gl/..."
                              className="bg-secondary/20 shadow-sm"
                            />
                          </div>
                        </div>
                      )}

                      {(profileData.mode?.toLowerCase() === "online" || profileData.mode?.toLowerCase() === "both") && (
                        <div className="p-4 border rounded-xl bg-secondary/5 animate-in fade-in slide-in-from-top-2 duration-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <Label htmlFor="tutorGoogleMeetLink" className="text-sm font-semibold flex items-center gap-2">
                              <Video className="h-4 w-4 text-emerald-600" />
                              Direct Google Meet Link
                              <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30">
                                Online Classes
                              </Badge>
                            </Label>
                            {profileData.googleMeetLink && (
                              <a
                                href={profileData.googleMeetLink.startsWith("http") ? profileData.googleMeetLink : `https://${profileData.googleMeetLink}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-primary hover:underline flex items-center gap-1 font-semibold"
                              >
                                <ExternalLink className="h-3 w-3" /> Test Link
                              </a>
                            )}
                          </div>
                          <Input
                            id="tutorGoogleMeetLink"
                            type="url"
                            value={profileData.googleMeetLink || ""}
                            onChange={(e) => setProfileData({ ...profileData, googleMeetLink: e.target.value })}
                            placeholder="e.g. https://meet.google.com/abc-defg-hij"
                            className="bg-secondary/20 shadow-sm"
                          />
                          <p className="text-xs text-muted-foreground">
                            Your direct Google Meet link for online classes and demo sessions. When students book sessions with you, this meeting link will be automatically used.
                          </p>
                        </div>
                      )}

                      {/* Exclusive Tutor Multi-Media Portfolio Showcase (Videos & Photos) */}
                      {canUserManageVideo(user, tutorProfile) && (
                        <div className="space-y-4 border-2 border-indigo-500/30 dark:border-indigo-500/20 rounded-2xl p-5 bg-gradient-to-br from-indigo-50/50 via-background to-purple-50/30 dark:from-indigo-950/20 dark:via-background dark:to-purple-950/10 shadow-sm relative overflow-hidden">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3 border-indigo-200/50 dark:border-indigo-800/30">
                            <div className="flex items-center gap-2.5">
                              <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md">
                                <Play className="h-4 w-4 fill-white" />
                              </div>
                              <div>
                                <h4 className="font-extrabold text-base text-foreground flex items-center gap-2">
                                  Teaching Portfolio & Media Showcase
                                  <Badge className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-[10px] px-2 py-0 border-0">
                                    VIP Feature
                                  </Badge>
                                </h4>
                                <p className="text-xs text-muted-foreground">
                                  Add multiple teaching demo videos and photo achievements to showcase on your profile & search cards.
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <Label htmlFor="gallery-enabled" className="text-xs font-semibold cursor-pointer">
                                {mediaGalleryEnabled ? "Showcase Active" : "Showcase Hidden"}
                              </Label>
                              <input
                                id="gallery-enabled"
                                type="checkbox"
                                checked={mediaGalleryEnabled}
                                onChange={(e) => setMediaGalleryEnabled(e.target.checked)}
                                className="h-4 w-4 rounded accent-indigo-600 cursor-pointer"
                              />
                            </div>
                          </div>

                          {/* Sub-Tabs: Videos & Photos */}
                          <div className="flex items-center gap-2 border-b border-border/40 pb-2">
                            <button
                              type="button"
                              onClick={() => setShowcaseTab('videos')}
                              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                                showcaseTab === 'videos'
                                  ? 'bg-primary text-primary-foreground shadow-sm'
                                  : 'bg-secondary/40 text-muted-foreground hover:text-foreground'
                              }`}
                            >
                              <Video className="h-4 w-4" />
                              Videos ({galleryVideos.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowcaseTab('photos')}
                              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                                showcaseTab === 'photos'
                                  ? 'bg-primary text-primary-foreground shadow-sm'
                                  : 'bg-secondary/40 text-muted-foreground hover:text-foreground'
                              }`}
                            >
                              <ImageIcon className="h-4 w-4" />
                              Photos & Notes ({galleryImages.length})
                            </button>
                          </div>

                          {/* Tab 1: Multiple Videos */}
                          {showcaseTab === 'videos' && (
                            <div className="space-y-4">
                              {/* Existing Videos List */}
                              {galleryVideos.length > 0 && (
                                <div className="space-y-2">
                                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                    Your Videos Playlist ({galleryVideos.length}):
                                  </p>
                                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                                    {galleryVideos.map((vid, idx) => {
                                      const parsed = parseVideoUrl(vid.url);
                                      return (
                                        <div
                                          key={idx}
                                          className="flex items-center justify-between gap-3 bg-background p-3 rounded-xl border border-border shadow-sm"
                                        >
                                          <div className="flex items-center gap-3 min-w-0">
                                            <div className="h-10 w-16 bg-secondary/80 rounded-lg overflow-hidden shrink-0 flex items-center justify-center relative">
                                              {vid.thumbnail ? (
                                                <img src={vid.thumbnail} alt="" className="w-full h-full object-cover" />
                                              ) : (
                                                <Play className="h-4 w-4 text-primary" />
                                              )}
                                              <span className="absolute bottom-0.5 right-0.5 text-[9px] bg-black/70 text-white px-1 rounded font-bold">
                                                #{idx + 1}
                                              </span>
                                            </div>
                                            <div className="min-w-0">
                                              <p className="text-xs font-bold text-foreground truncate">
                                                {vid.title || `Video #${idx + 1}`}
                                              </p>
                                              <p className="text-[11px] text-muted-foreground truncate">
                                                {vid.url}
                                              </p>
                                            </div>
                                          </div>
                                          <div className="flex items-center gap-1 shrink-0">
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="sm"
                                              onClick={() => {
                                                setGalleryVideos(prev => prev.filter((_, i) => i !== idx));
                                                toast.info("Video removed. Click 'Update Public Profile' to save.");
                                              }}
                                              className="h-8 w-8 p-0 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                                            >
                                              <Trash2 className="h-4 w-4" />
                                            </Button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {/* Add New Video Sub-Form */}
                              <div className="border border-border/80 bg-background/80 rounded-xl p-4 space-y-3">
                                <p className="text-xs font-extrabold uppercase tracking-wider text-primary flex items-center gap-1.5">
                                  <PlusCircle className="h-3.5 w-3.5" /> Add New Video to Playlist
                                </p>
                                <div className="grid gap-3 sm:grid-cols-2">
                                  <div className="space-y-1 sm:col-span-2">
                                    <Label className="text-xs font-bold text-foreground">Video Title</Label>
                                    <Input
                                      placeholder="e.g. Concept Walkthrough: Integration & Calculus"
                                      value={newVideoTitle}
                                      onChange={(e) => setNewVideoTitle(e.target.value)}
                                      className="text-xs bg-background"
                                    />
                                  </div>
                                  <div className="space-y-1 sm:col-span-2">
                                    <Label className="text-xs font-bold text-foreground">Video URL (YouTube, Vimeo, Google Drive, or Direct link)</Label>
                                    <div className="flex gap-2">
                                      <Input
                                        placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                                        value={newVideoUrl}
                                        onChange={(e) => setNewVideoUrl(e.target.value)}
                                        className="text-xs bg-background"
                                      />
                                      <Button
                                        type="button"
                                        disabled={!newVideoUrl.trim()}
                                        onClick={() => {
                                          if (!newVideoUrl.trim()) return;
                                          const parsed = parseVideoUrl(newVideoUrl);
                                          setGalleryVideos(prev => [
                                            ...prev,
                                            {
                                              url: newVideoUrl.trim(),
                                              embedUrl: parsed.embedUrl,
                                              title: newVideoTitle.trim() || `Lesson ${prev.length + 1}`,
                                              provider: parsed.provider,
                                              thumbnail: parsed.thumbnail
                                            }
                                          ]);
                                          setNewVideoUrl("");
                                          setNewVideoTitle("");
                                          toast.success("Video added to playlist! Click 'Update Public Profile' to save.");
                                        }}
                                        className="shrink-0 text-xs font-bold"
                                      >
                                        Add Video
                                      </Button>
                                    </div>
                                  </div>
                                </div>

                                {/* Or Upload Video File */}
                                <div className="pt-2 border-t border-border/40">
                                  <Label className="text-xs font-bold text-muted-foreground flex items-center gap-1.5 mb-1.5">
                                    <Upload className="h-3.5 w-3.5" /> Or Upload MP4/WebM Video File (Max 30MB)
                                  </Label>
                                  <Input
                                    type="file"
                                    accept="video/mp4,video/webm,video/quicktime"
                                    disabled={isVideoUploading}
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0];
                                      if (!file) return;
                                      if (file.size > 30 * 1024 * 1024) {
                                        toast.error("Video file size exceeds 30MB limit.");
                                        return;
                                      }
                                      setIsVideoUploading(true);
                                      const formData = new FormData();
                                      formData.append("video", file);
                                      try {
                                        toast.loading("Uploading video file...");
                                        const upRes = await axios.post(`${API_URL}/upload/video`, formData);
                                        toast.dismiss();
                                        if (upRes.data?.url) {
                                          setGalleryVideos(prev => [
                                            ...prev,
                                            {
                                              url: upRes.data.url,
                                              embedUrl: upRes.data.url,
                                              title: newVideoTitle.trim() || file.name.replace(/\.[^/.]+$/, ""),
                                              provider: 'upload'
                                            }
                                          ]);
                                          setNewVideoTitle("");
                                          toast.success("Video uploaded and added to playlist!");
                                        }
                                      } catch (err: any) {
                                        toast.dismiss();
                                        toast.error(err.response?.data?.message || "Failed to upload video");
                                      } finally {
                                        setIsVideoUploading(false);
                                      }
                                    }}
                                    className="text-xs bg-background cursor-pointer"
                                  />
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Tab 2: Multiple Photos & Notes */}
                          {showcaseTab === 'photos' && (
                            <div className="space-y-4">
                              {/* Existing Photos Grid */}
                              {galleryImages.length > 0 && (
                                <div className="space-y-2">
                                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                    Uploaded Photos & Notes ({galleryImages.length}):
                                  </p>
                                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[350px] overflow-y-auto pr-1">
                                    {galleryImages.map((img, idx) => (
                                      <div
                                        key={idx}
                                        className="group relative aspect-square rounded-xl overflow-hidden border border-border shadow-sm bg-secondary/20"
                                      >
                                        <img
                                          src={resolveAssetUrl(img.url)}
                                          alt={img.caption || ""}
                                          className="w-full h-full object-cover"
                                        />
                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                                          <Button
                                            type="button"
                                            size="sm"
                                            variant="destructive"
                                            onClick={() => {
                                              setGalleryImages(prev => prev.filter((_, i) => i !== idx));
                                              toast.info("Photo removed. Click 'Update Public Profile' to save.");
                                            }}
                                            className="h-8 w-8 p-0"
                                          >
                                            <Trash2 className="h-4 w-4" />
                                          </Button>
                                        </div>
                                        {img.caption && (
                                          <div className="absolute inset-x-0 bottom-0 bg-black/60 p-1 text-[10px] text-white truncate">
                                            {img.caption}
                                          </div>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Upload New Photos Sub-Form */}
                              <div className="border border-border/80 bg-background/80 rounded-xl p-4 space-y-3">
                                <p className="text-xs font-extrabold uppercase tracking-wider text-primary flex items-center gap-1.5">
                                  <PlusCircle className="h-3.5 w-3.5" /> Upload Photos / Certificates / Whiteboard Notes
                                </p>
                                <div className="grid gap-3 sm:grid-cols-2">
                                  <div className="space-y-1 sm:col-span-2">
                                    <Label className="text-xs font-bold text-foreground">Optional Photo Caption</Label>
                                    <Input
                                      placeholder="e.g. Mathematics state award certificate / Whiteboard session summary"
                                      value={newPhotoCaption}
                                      onChange={(e) => setNewPhotoCaption(e.target.value)}
                                      className="text-xs bg-background"
                                    />
                                  </div>
                                  <div className="space-y-1 sm:col-span-2">
                                    <Label className="text-xs font-bold text-foreground">Select Photo(s) (JPEG, PNG, WebP)</Label>
                                    <Input
                                      type="file"
                                      multiple
                                      accept="image/*"
                                      disabled={isUploadingPhotos}
                                      onChange={async (e) => {
                                        const files = e.target.files;
                                        if (!files || files.length === 0) return;
                                        setIsUploadingPhotos(true);
                                        toast.loading(`Uploading ${files.length} photo(s)...`);
                                        const newPhotos: GalleryImage[] = [];

                                        try {
                                          for (let i = 0; i < files.length; i++) {
                                            const formData = new FormData();
                                            formData.append("photo", files[i]);
                                            const upRes = await axios.post(`${API_URL}/upload/photo`, formData);
                                            if (upRes.data?.url) {
                                              newPhotos.push({
                                                url: upRes.data.url,
                                                caption: newPhotoCaption.trim()
                                              });
                                            }
                                          }
                                          toast.dismiss();
                                          if (newPhotos.length > 0) {
                                            setGalleryImages(prev => [...prev, ...newPhotos]);
                                            setNewPhotoCaption("");
                                            toast.success(`${newPhotos.length} photo(s) uploaded successfully! Click 'Update Public Profile' to save.`);
                                          }
                                        } catch (err: any) {
                                          toast.dismiss();
                                          toast.error(err.response?.data?.message || "Failed to upload photo(s)");
                                        } finally {
                                          setIsUploadingPhotos(false);
                                        }
                                      }}
                                      className="text-xs bg-background cursor-pointer"
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="space-y-4 border rounded-xl p-4 bg-secondary/5">
                        <div className="space-y-2">
                          <Label className="text-sm font-bold flex items-center gap-1.5 text-foreground">
                            <GraduationCap className="h-4 w-4 text-primary" /> Classes / Grade Levels Taught
                          </Label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {CLASS_TAUGHT_OPTIONS.map((c) => {
                              const isChecked = selectedClasses.includes(c);
                              return (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() => setSelectedClasses(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c])}
                                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-all text-left ${isChecked
                                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                    : "bg-background text-foreground border-border hover:bg-secondary/40"
                                    }`}
                                >
                                  <div className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 ${isChecked ? "bg-white text-primary border-white" : "border-muted-foreground"}`}>
                                    {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                                  </div>
                                  <span className="truncate">{c}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="space-y-2 pt-3 border-t border-border/40">
                          <Label className="text-sm font-bold flex items-center gap-1.5 text-foreground">
                            <Award className="h-4 w-4 text-indigo-500" /> Educational Boards Taught
                          </Label>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {BOARD_TAUGHT_OPTIONS.map((b) => {
                              const isChecked = selectedBoards.includes(b);
                              return (
                                <button
                                  key={b}
                                  type="button"
                                  onClick={() => setSelectedBoards(prev => prev.includes(b) ? prev.filter(x => x !== b) : [...prev, b])}
                                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-all text-left ${isChecked
                                    ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                                    : "bg-background text-foreground border-border hover:bg-secondary/40"
                                    }`}
                                >
                                  <div className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 ${isChecked ? "bg-white text-indigo-600 border-white" : "border-muted-foreground"}`}>
                                    {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                                  </div>
                                  <span className="truncate">{b}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Preferred Languages to Speak Section */}
                      <div className="space-y-4 border rounded-xl p-4 bg-secondary/5">
                        <div className="space-y-1">
                          <Label className="text-sm font-bold flex items-center gap-1.5 text-foreground">
                            <Languages className="h-4 w-4 text-primary" />
                            Preferred Languages to Speak
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            Select all languages you are comfortable teaching in.
                          </p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                          {PREFERRED_LANGUAGE_OPTIONS.map((lang) => {
                            const isChecked = selectedLanguages.includes(lang);
                            return (
                              <button
                                key={lang}
                                type="button"
                                onClick={() => toggleLanguage(lang)}
                                className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-all text-left ${isChecked
                                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                  : "bg-background text-foreground border-border hover:bg-secondary/40"
                                  }`}
                              >
                                <div className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 ${isChecked ? "bg-white text-primary border-white" : "border-muted-foreground/60"}`}>
                                  {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                                </div>
                                <span className="truncate">{lang}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Other languages */}
                        <div className="space-y-2 pt-3 border-t border-border/40">
                          <Label className="text-xs font-bold text-foreground block">
                            Other languages
                          </Label>
                          <div className="flex gap-2">
                            <Input
                              placeholder="Enter another language (optional)"
                              value={otherLanguageText}
                              onChange={(e) => setOtherLanguageText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleAddOtherLanguage();
                                }
                              }}
                              className="h-9 text-xs sm:text-sm bg-background"
                            />
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={handleAddOtherLanguage}
                              className="h-9 text-xs font-semibold shrink-0"
                            >
                              <PlusCircle className="mr-1 h-3.5 w-3.5" /> Add
                            </Button>
                          </div>

                          {customLanguages.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {customLanguages.map((lang) => (
                                <Badge
                                  key={lang}
                                  variant="secondary"
                                  className="flex items-center gap-1.5 px-2.5 py-1 text-xs bg-primary/10 text-primary border border-primary/20"
                                >
                                  <span>{lang}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveCustomLanguage(lang)}
                                    className="hover:text-destructive transition-colors ml-0.5"
                                    title="Remove"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Work Experience Section */}
                      <div className="space-y-4 border rounded-xl p-4 bg-secondary/5">
                        <Label className="text-sm font-extrabold text-foreground flex items-center gap-1.5">
                          <Briefcase className="h-4 w-4 text-primary" /> Work Experience History
                        </Label>

                        {/* Work Experience List */}
                        {workExperience.length === 0 ? (
                          <p className="text-xs text-muted-foreground italic p-3 bg-background rounded-lg border border-dashed text-center">
                            No work experience added yet. Add your previous teaching or professional roles below.
                          </p>
                        ) : (
                          <div className="space-y-2.5 max-h-[250px] overflow-y-auto pr-1">
                            {workExperience.map((exp, expIdx) => (
                              <div key={expIdx} className="flex items-start justify-between gap-4 bg-background p-3 rounded-lg border shadow-sm transition-all hover:border-primary/20 relative">
                                <div className="flex-1 space-y-0.5">
                                  <div className="font-bold text-sm text-foreground">{exp.role}</div>
                                  <div className="text-xs font-semibold text-primary">{exp.company}</div>
                                  <div className="text-[10px] text-muted-foreground font-medium">{exp.duration}</div>
                                  {exp.description && (
                                    <p className="text-xs text-muted-foreground leading-relaxed mt-1.5 border-t pt-1.5 border-border/40">
                                      {exp.description}
                                    </p>
                                  )}
                                </div>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 shrink-0"
                                  onClick={() => {
                                    setWorkExperience(prev => prev.filter((_, idx) => idx !== expIdx));
                                  }}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Add New Work Experience Sub-Form */}
                        <div className="space-y-3 pt-3 border-t border-border/40">
                          <p className="text-xs font-extrabold text-muted-foreground uppercase tracking-wider">Add Work Experience</p>
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1">
                              <Label className="text-[10px] font-bold text-muted-foreground uppercase">Role / Position</Label>
                              <Input
                                placeholder="e.g. Senior Physics Teacher"
                                value={newExpRole}
                                onChange={(e) => setNewExpRole(e.target.value)}
                                className="h-9 text-xs bg-background"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[10px] font-bold text-muted-foreground uppercase">School / Institution / Company</Label>
                              <Input
                                placeholder="e.g. Delhi Public School"
                                value={newExpCompany}
                                onChange={(e) => setNewExpCompany(e.target.value)}
                                className="h-9 text-xs bg-background"
                              />
                            </div>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-3">
                            <div className="space-y-1 sm:col-span-1">
                              <Label className="text-[10px] font-bold text-muted-foreground uppercase">Duration</Label>
                              <Input
                                placeholder="e.g. 2022 - Present or 3 years"
                                value={newExpDuration}
                                onChange={(e) => setNewExpDuration(e.target.value)}
                                className="h-9 text-xs bg-background"
                              />
                            </div>
                            <div className="space-y-1 sm:col-span-2">
                              <Label className="text-[10px] font-bold text-muted-foreground uppercase">Description / Key Achievements</Label>
                              <Input
                                placeholder="e.g. Taught AP level courses, prepared curriculum..."
                                value={newExpDescription}
                                onChange={(e) => setNewExpDescription(e.target.value)}
                                className="h-9 text-xs bg-background"
                              />
                            </div>
                          </div>

                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                              if (!newExpRole.trim()) {
                                toast.error("Please enter a role/position.");
                                return;
                              }
                              if (!newExpCompany.trim()) {
                                toast.error("Please enter a school or company name.");
                                return;
                              }
                              if (!newExpDuration.trim()) {
                                toast.error("Please enter duration.");
                                return;
                              }
                              setWorkExperience(prev => [...prev, {
                                role: newExpRole.trim(),
                                company: newExpCompany.trim(),
                                duration: newExpDuration.trim(),
                                description: newExpDescription.trim()
                              }]);
                              setNewExpRole("");
                              setNewExpCompany("");
                              setNewExpDuration("");
                              setNewExpDescription("");
                            }}
                            className="h-9 text-xs shrink-0 w-full sm:w-auto"
                          >
                            <PlusCircle className="mr-1 h-3.5 w-3.5" /> Add Experience
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-4 border rounded-xl p-4 bg-secondary/5">
                        <Label className="text-sm font-extrabold text-foreground flex items-center gap-1.5">
                          📚 Subjects & Hourly Rates
                        </Label>

                        {/* Subject Rates List */}
                        {subjectRates.length === 0 ? (
                          <p className="text-xs text-muted-foreground italic p-2 bg-background rounded-lg border border-dashed text-center">
                            No subjects added yet. Please add at least one subject below.
                          </p>
                        ) : (
                          <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
                            {subjectRates.map((sr, sIdx) => (
                              <div key={sIdx} className="flex items-center justify-between gap-4 bg-background p-3 rounded-lg border shadow-sm transition-all hover:border-primary/20">
                                <div className="flex items-center gap-1 min-w-0 flex-1">
                                  <div className="flex flex-col shrink-0">
                                    <Button type="button" variant="ghost" size="icon" className="h-5 w-6 p-0" disabled={sIdx === 0} onClick={() => setSubjectRates(prev => {
                                      const next = [...prev];
                                      [next[sIdx - 1], next[sIdx]] = [next[sIdx], next[sIdx - 1]];
                                      return next;
                                    })}>
                                      <ChevronUp className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button type="button" variant="ghost" size="icon" className="h-5 w-6 p-0" disabled={sIdx === subjectRates.length - 1} onClick={() => setSubjectRates(prev => {
                                      const next = [...prev];
                                      [next[sIdx], next[sIdx + 1]] = [next[sIdx + 1], next[sIdx]];
                                      return next;
                                    })}>
                                      <ChevronDown className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                  <Input
                                    value={sr.subject.replace(/\s*\((Academic|Extracurricular)\)/i, "")}
                                    onChange={(e) => setSubjectRates(prev => prev.map((item, idx) => idx === sIdx
                                      ? { ...item, subject: e.target.value }
                                      : item))}
                                    onBlur={() => setSubjectRates(prev => prev.map((item, idx) => idx === sIdx
                                      ? { ...item, subject: formatSubjectName(item.subject) }
                                      : item))}
                                    className="h-8 text-sm font-bold min-w-0"
                                    aria-label={`Edit subject name ${sIdx + 1}`}
                                  />
                                </div>
                                <div className="flex items-center gap-3 shrink-0">
                                  <div className="flex items-center gap-1">
                                    <span className="text-xs text-muted-foreground font-semibold">₹</span>
                                    <Input
                                      type="number"
                                      min={1}
                                      max={10000}
                                      className="w-20 h-8 text-xs font-bold text-center"
                                      value={sr.rate || ""}
                                      onChange={(e) => {
                                        const cleaned = e.target.value.replace(/[^0-9]/g, '');
                                        const val = cleaned === "" ? 0 : parseInt(cleaned, 10);
                                        setSubjectRates(prev => prev.map((item, idx) => idx === sIdx ? { ...item, rate: isNaN(val) ? 0 : val } : item));
                                      }}
                                    />
                                    <span className="text-[10px] text-muted-foreground">/hr</span>
                                  </div>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-8 p-0 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                                    onClick={() => {
                                      setSubjectRates(prev => prev.filter((_, idx) => idx !== sIdx));
                                    }}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Add New Subject Sub-Form */}
                        <div className="flex flex-col sm:flex-row gap-3 pt-3 border-t border-border/40 items-end sm:items-center">
                          <div className="flex-1 w-full space-y-1">
                            <Label className="text-[10px] font-bold text-muted-foreground uppercase">Subject Name</Label>
                            {customSubjectInput ? (
                              <div className="flex flex-col sm:flex-row gap-2 w-full">
                                <Select value={newSubjectCategory} onValueChange={setNewSubjectCategory}>
                                  <SelectTrigger className="h-9 text-xs bg-background w-full sm:w-36">
                                    <SelectValue placeholder="Category" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="Academic">Academic</SelectItem>
                                    <SelectItem value="Extracurricular">Extracurricular</SelectItem>
                                  </SelectContent>
                                </Select>
                                <div className="flex flex-1 gap-1.5 w-full">
                                  <Input
                                    placeholder="Enter subject name..."
                                    value={newSubjectName}
                                    onChange={(e) => setNewSubjectName(e.target.value.replace(/[^a-zA-Z0-9\s-]/g, ''))}
                                    className="h-9 text-xs bg-background"
                                  />
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => { setCustomSubjectInput(false); setNewSubjectName(""); }}
                                    className="h-9 px-2 text-xs shrink-0"
                                  >
                                    Back
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <Select
                                value={newSubjectName}
                                onValueChange={(val) => {
                                  if (val === "custom") {
                                    setCustomSubjectInput(true);
                                    setNewSubjectName("");
                                  } else {
                                    setNewSubjectName(val);
                                  }
                                }}
                              >
                                <SelectTrigger className="h-9 text-xs bg-background">
                                  <SelectValue placeholder="Choose subject..." />
                                </SelectTrigger>
                                <SelectContent>
                                  {[
                                    "Mathematics", "Physics", "Chemistry", "Biology", "Coding / Computer Science", "English", "History", "Geography", "Economics & Finance", "Foreign Languages",
                                    "Music (Vocal/Instruments)", "Dance", "Fine Arts & Drawing", "Chess", "Yoga & Meditation", "Public Speaking & Debate", "Creative Writing", "Photography & Video",
                                    "Malayalam"
                                  ]
                                    .filter(sub => !subjectRates.some(sr => standardizeSubjectName(sr.subject) === standardizeSubjectName(sub)))
                                    .map(sub => (
                                      <SelectItem key={sub} value={sub}>{sub}</SelectItem>
                                    ))
                                  }
                                  <SelectItem value="custom">+ Custom Subject...</SelectItem>
                                </SelectContent>
                              </Select>
                            )}
                          </div>

                          <div className="w-fit space-y-1">
                            <Label className="text-[10px] font-bold text-muted-foreground uppercase">Rate (₹/hr)</Label>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs text-muted-foreground">₹</span>
                              <Input
                                type="number"
                                min={1}
                                max={10000}
                                className="w-20 h-9 text-xs font-bold text-center bg-background"
                                value={newSubjectRate !== undefined ? newSubjectRate : ""}
                                onChange={(e) => {
                                  const cleaned = e.target.value.replace(/[^0-9]/g, '');
                                  const val = cleaned === "" ? "" : parseInt(cleaned, 10);
                                  setNewSubjectRate(isNaN(val as number) ? "" : val as any);
                                }}
                              />
                            </div>
                          </div>

                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                              if (!newSubjectName.trim()) {
                                toast.error("Please select or enter a subject name.");
                                return;
                              }
                              const subjectName = customSubjectInput
                                ? `${formatSubjectName(newSubjectName)} (${newSubjectCategory})`
                                : formatSubjectName(newSubjectName);

                              const stdNew = standardizeSubjectName(subjectName);
                              if (subjectRates.some(sr => standardizeSubjectName(sr.subject) === stdNew)) {
                                toast.error("This subject is already in your profile.");
                                return;
                              }
                              setSubjectRates(prev => [...prev, { subject: subjectName, rate: newSubjectRate as number }]);
                              setNewSubjectName("");
                              setCustomSubjectInput(false);
                            }}
                            className="h-9 text-xs shrink-0"
                          >
                            <PlusCircle className="mr-1 h-3.5 w-3.5" /> Add
                          </Button>
                        </div>
                      </div>

                      <div className="pt-2">
                        <Button type="submit" disabled={isSavingProfile} className="w-full sm:w-auto shadow-md rounded-full px-8">
                          {isSavingProfile ? "Saving..." : <><Save className="mr-2 h-4 w-4" /> Update Public Profile</>}
                        </Button>
                      </div>
                    </form>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="referrals">
            {(() => {
              const refParamVal = tutorStats?.referralCode || "";
              const shareLink = `${window.location.origin}/register/student?ref=${refParamVal}`;
              return (
                <div className="space-y-6">
                  {/* Header block with background gradient */}
                  <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 p-6 md:p-8 text-white shadow-lg">
                    <div className="absolute -right-10 -bottom-10 h-40 w-40 rounded-full bg-white/10 blur-xl" />
                    <div className="absolute -left-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-xl" />
                    <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                      <div className="space-y-2 max-w-2xl">
                        <span className="inline-flex items-center gap-1 bg-white/20 px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-sm">
                          <Sparkles className="h-3 w-3 animate-pulse" /> Tutor Rewards Program
                        </span>
                        <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight">Invite Students, Earn ₹500!</h2>
                        <p className="text-white/95 text-sm md:text-base leading-relaxed">
                          Students get <strong>₹200 instant wallet credits</strong> upon registration to book classes, and you earn <strong>₹500 cash reward</strong> when they complete their first regular class!
                        </p>
                      </div>
                      <div className="shrink-0 flex items-center justify-center bg-white/20 backdrop-blur-md rounded-2xl p-4 border border-white/10 shadow-inner">
                        <Gift className="h-14 w-14 text-white drop-shadow-md animate-bounce" />
                      </div>
                    </div>
                  </div>

                  {/* Grid with Referral Link and Stats */}
                  <div className="grid gap-6 md:grid-cols-2">
                    {/* Referral Link Card */}
                    <Card className="border-none shadow-md bg-card/65 backdrop-blur-md">
                      <CardHeader className="pb-4">
                        <CardTitle className="text-lg flex items-center gap-2">
                          <Gift className="h-5 w-5 text-emerald-500" />
                          Your Referral Details
                        </CardTitle>
                        <CardDescription>
                          Students get ₹200 wallet balance; you earn ₹500 per enrolled student.
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/10 mb-2">
                          <span className="text-sm font-semibold text-muted-foreground">Your Referral Code:</span>
                          <span className="text-sm font-mono font-bold bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 px-3 py-1 rounded-lg tracking-wider border border-emerald-200/20 shadow-sm">
                            {refParamVal || "Generating..."}
                          </span>
                        </div>

                        <div className="flex gap-2 items-center bg-secondary/35 p-2 rounded-xl border">
                          <input
                            type="text"
                            readOnly
                            value={shareLink}
                            className="bg-transparent border-none outline-none text-xs flex-1 px-2 font-mono text-muted-foreground select-all"
                          />
                          <Button
                            size="sm"
                            disabled={!refParamVal}
                            onClick={() => {
                              navigator.clipboard.writeText(shareLink);
                              toast.success("Referral link copied to clipboard!");
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5 shrink-0 rounded-lg h-9"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy</span>
                          </Button>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 pt-2">
                          <a
                            href={refParamVal ? `https://api.whatsapp.com/send?text=${encodeURIComponent(
                              `Hey! I'm teaching on Cuvasol Tutor. Register using my referral code: ${refParamVal} to get ₹200 credited to your student wallet for booking classes! Link: ${shareLink}`
                            )}` : "#"}
                            onClick={(e) => !refParamVal && e.preventDefault()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#25D366] hover:bg-[#128C7E] text-white font-bold rounded-xl text-sm transition-all shadow-sm cursor-pointer ${!refParamVal && 'opacity-50 cursor-not-allowed'}`}
                          >
                            <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                              <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.514 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.457L0 24zm6.59-4.846c1.6.95 3.188 1.449 4.825 1.451 5.436 0 9.86-4.42 9.864-9.864.002-2.637-1.019-5.117-2.879-6.98-1.858-1.863-4.331-2.887-6.977-2.889-5.442 0-9.87 4.422-9.873 9.869-.001 1.724.453 3.41 1.32 4.933l-.994 3.633 3.719-.976zm9.9-6.082c-.272-.136-1.614-.796-1.863-.886-.25-.09-.432-.136-.613.136-.182.272-.704.886-.863 1.068-.159.182-.318.204-.59.068-.272-.136-1.15-.424-2.19-1.353-.809-.721-1.355-1.613-1.514-1.886-.159-.272-.017-.419.119-.554.123-.122.272-.318.409-.477.136-.159.182-.272.272-.454.09-.182.045-.341-.023-.477-.068-.136-.613-1.477-.84-2.022-.222-.534-.445-.46-.613-.469-.159-.008-.341-.01-.523-.01s-.477.068-.727.341c-.25.272-.954.932-.954 2.272 0 1.34 1 .272 2.635 1.136 3.488 2.062 5.093 3.84 5.365 4.09.272.25.795.795.795 1.727 0 .932-.727 1.704-.84 1.886-.114.182-.227.363-.454.432s-.432-.023-.704-.159z" />
                            </svg>
                            Share via WhatsApp
                          </a>
                          <a
                            href={refParamVal ? `mailto:?subject=${encodeURIComponent(
                              "Join me on Cuvasol Tutor — Get ₹200 Free Wallet Credits!"
                            )}&body=${encodeURIComponent(
                              `Hi there,\n\nI invite you to register as a student on Cuvasol Tutor using my referral code: ${refParamVal} or direct link:\n${shareLink}\n\nYou'll get ₹200 credited to your wallet instantly to book your classes!\n\nHappy learning!`
                            )}` : "#"}
                            onClick={(e) => !refParamVal && e.preventDefault()}
                            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-secondary hover:bg-secondary/80 text-foreground font-semibold rounded-xl text-sm transition-all border shadow-sm cursor-pointer ${!refParamVal && 'opacity-50 cursor-not-allowed'}`}
                          >
                            ✉ Email Invitation
                          </a>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Referral Stats (Mock Tracker) */}
                    <Card className="border-none shadow-md bg-card/65 backdrop-blur-md">
                      <CardHeader className="pb-4">
                        <CardTitle className="text-lg flex items-center gap-2">
                          <Sparkles className="h-5 w-5 text-emerald-500" />
                          Rewards Tracker
                        </CardTitle>
                        <CardDescription>
                          Monitor your refer-and-earn metrics in real-time.
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-3 gap-3">
                          <div className="bg-secondary/20 p-4 rounded-xl border border-border/40 text-center">
                            <span className="block text-2xl font-black text-foreground">
                              {tutorStats?.referralStats?.invitedCount ?? 0}
                            </span>
                            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mt-1">Invited</span>
                          </div>
                          <div className="bg-secondary/20 p-4 rounded-xl border border-border/40 text-center">
                            <span className="block text-2xl font-black text-foreground">
                              {tutorStats?.referralStats?.completedCount ?? 0}
                            </span>
                            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mt-1">Successful Referrals</span>
                          </div>
                          <div className="bg-emerald-500/10 p-4 rounded-xl border border-emerald-500/20 text-center">
                            <span className="block text-2xl font-black text-emerald-600 dark:text-emerald-400">
                              ₹{tutorStats?.referralStats?.earnings ?? 0}
                            </span>
                            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block mt-1">Earned</span>
                          </div>
                        </div>
                        <p className="text-[10px] text-muted-foreground italic text-center mt-4">
                          Referral credits are updated automatically once a referred student registers and completes a regular class.
                        </p>
                        <p className="text-[10px] text-muted-foreground text-center mt-2">
                          If you have any queries reg referral program reach us at <a href="mailto:support@cuvasol.com" className="text-primary hover:underline font-medium">support@cuvasol.com</a>
                        </p>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Instructions / Program Rules Card */}
                  <Card className="border-none shadow-md bg-card/65 backdrop-blur-md overflow-hidden relative">
                    {/* Visual side highlights */}
                    <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-emerald-500" />
                    <CardHeader className="pb-3 pl-8">
                      <CardTitle className="text-lg flex items-center gap-2 text-foreground">
                        📋 Program Rules & Instructions
                      </CardTitle>
                      <CardDescription>
                        Please read the referral guidelines carefully to ensure eligibility.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pl-8 space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="p-4 rounded-xl bg-secondary/15 border border-border/30 hover:bg-secondary/25 transition-colors">
                          <div className="flex items-start gap-3">
                            <div className="h-6 w-6 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 font-bold text-xs">
                              1
                            </div>
                            <div className="space-y-1">
                              <h4 className="text-sm font-bold text-foreground">Referral Reward</h4>
                              <p className="text-xs text-muted-foreground leading-relaxed">
                                Each tutor can refer students. You will receive a <strong className="text-emerald-600 dark:text-emerald-400">₹500 reward</strong> when your referred student registers and completes a regular class.
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="p-4 rounded-xl bg-secondary/15 border border-border/30 hover:bg-secondary/25 transition-colors">
                          <div className="flex items-start gap-3">
                            <div className="h-6 w-6 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 font-bold text-xs">
                              2
                            </div>
                            <div className="space-y-1">
                              <h4 className="text-sm font-bold text-foreground">Completed Regular Classes Only</h4>
                              <p className="text-xs text-muted-foreground leading-relaxed">
                                The student must actually complete a <strong className="text-foreground">regular class</strong>. Free demo classes or incomplete bookings do <strong className="text-rose-500">not</strong> qualify.
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="p-4 rounded-xl bg-secondary/15 border border-border/30 hover:bg-secondary/25 transition-colors">
                          <div className="flex items-start gap-3">
                            <div className="h-6 w-6 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 font-bold text-xs">
                              3
                            </div>
                            <div className="space-y-1">
                              <h4 className="text-sm font-bold text-foreground">First Class Reward Limit</h4>
                              <p className="text-xs text-muted-foreground leading-relaxed">
                                The ₹500 reward applies <strong className="text-foreground">only to the student's first completed regular class</strong>. Subsequent sessions with that student will not generate additional referral rewards.
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="p-4 rounded-xl bg-secondary/15 border border-border/30 hover:bg-secondary/25 transition-colors">
                          <div className="flex items-start gap-3">
                            <div className="h-6 w-6 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 font-bold text-xs">
                              4
                            </div>
                            <div className="space-y-1 w-full">
                              <h4 className="text-sm font-bold text-foreground">Referral Reward Structure & Cap</h4>
                              <div className="text-xs text-muted-foreground leading-relaxed space-y-2">
                                <p>Earn ₹500 for each successfully registered student who completes a regular class:</p>
                                <div className="flex flex-wrap gap-1.5 pt-0.5">
                                  <div className="flex items-center gap-1 bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/15 px-2 py-0.5 rounded-md text-[11px] font-semibold">
                                    <span className="text-muted-foreground">1 Ref:</span>
                                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">₹500</span>
                                  </div>
                                  <div className="flex items-center gap-1 bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/15 px-2 py-0.5 rounded-md text-[11px] font-semibold">
                                    <span className="text-muted-foreground">3 Refs:</span>
                                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">₹1,500</span>
                                  </div>
                                  <div className="flex items-center gap-1 bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/15 px-2 py-0.5 rounded-md text-[11px] font-semibold">
                                    <span className="text-muted-foreground">5 Refs:</span>
                                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">₹2,500</span>
                                  </div>
                                  <div className="flex items-center gap-1 bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/15 px-2 py-0.5 rounded-md text-[11px] font-semibold">
                                    <span className="text-muted-foreground">10 Refs:</span>
                                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">₹5,000</span>
                                  </div>
                                </div>
                                <p className="text-[11px] pt-0.5">
                                  The maximum cumulative referral reward is capped at <strong className="text-foreground">₹5,000 INR per tutor</strong>.
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="p-4 rounded-xl bg-secondary/15 border border-border/30 hover:bg-secondary/25 transition-colors">
                          <div className="flex items-start gap-3">
                            <div className="h-6 w-6 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 font-bold text-xs">
                              5
                            </div>
                            <div className="space-y-1">
                              <h4 className="text-sm font-bold text-foreground">New Students Only</h4>
                              <p className="text-xs text-muted-foreground leading-relaxed">
                                Multiple tutors cannot refer a single student. To qualify, the referred student's email and phone number must not already exist in the database.
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="p-4 rounded-xl bg-secondary/15 border border-border/30 hover:bg-secondary/25 transition-colors">
                          <div className="flex items-start gap-3">
                            <div className="h-6 w-6 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 font-bold text-xs">
                              6
                            </div>
                            <div className="space-y-1">
                              <h4 className="text-sm font-bold text-foreground">Self-Booking Under Referrer</h4>
                              <p className="text-xs text-muted-foreground leading-relaxed">
                                A referred student <strong className="text-emerald-600 dark:text-emerald-400">can book</strong> a class or demo session with the same tutor who referred them. However, to count as a successful referral, they <strong className="text-foreground">must complete a regular class</strong> (just booking or a demo session alone does not qualify).
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/10 flex items-start gap-3 mt-4">
                        <AlertCircle className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <h4 className="text-xs font-bold text-emerald-800 dark:text-emerald-400">Flexible Learning Eligibility</h4>
                          <p className="text-[11px] text-emerald-700/90 dark:text-emerald-400/80 leading-relaxed">
                            The student is free to take their class with any tutor on the platform. As long as they sign up through your referral link and <strong>complete a regular class</strong>, you will be eligible to receive the referral reward.
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              );
            })()}
          </TabsContent>

          {/* Posts & Updates Tab Content */}
          <TabsContent value="posts">
            <Card className="shadow-md border-border/50">
              <CardHeader className="bg-secondary/20 border-b pb-4">
                <CardTitle className="text-xl flex items-center gap-2">
                  <ImageIcon className="h-5 w-5 text-purple-500" />
                  Share & Manage Posts
                </CardTitle>
                <CardDescription>
                  Post notes, classroom whiteboards, certificates, or study materials. You can attach up to 5 images per post.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 space-y-8">
                {/* Create New Post Form */}
                <div className="bg-card border rounded-2xl p-6 shadow-sm space-y-5">
                  <h3 className="font-bold text-lg text-foreground flex items-center gap-2">
                    <Camera className="h-5 w-5 text-primary" /> Create New Post
                  </h3>
                  
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="postTitle" className="font-semibold text-sm">Post Title / Topic (Optional)</Label>
                      <Input
                        id="postTitle"
                        placeholder="e.g. Physics Formula Cheat-Sheet & Class Notes"
                        value={postTitle}
                        onChange={(e) => setPostTitle(e.target.value)}
                        className="mt-1.5"
                      />
                    </div>

                    <div>
                      <Label htmlFor="postCaption" className="font-semibold text-sm">Caption / Description (Optional)</Label>
                      <Textarea
                        id="postCaption"
                        placeholder="Write a brief description or note for students..."
                        value={postCaption}
                        onChange={(e) => setPostCaption(e.target.value)}
                        className="mt-1.5 resize-none"
                        rows={3}
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <Label className="font-semibold text-sm flex items-center gap-1.5">
                          <Upload className="h-4 w-4 text-purple-600" /> Upload Images (Max 5)
                        </Label>
                        <Badge variant="outline" className={`${selectedPostImages.length === 5 ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' : 'bg-secondary'}`}>
                          {selectedPostImages.length} / 5 Images
                        </Badge>
                      </div>

                      {selectedPostImages.length < 5 && (
                        <label className="border-2 border-dashed border-purple-200 dark:border-purple-900/50 hover:border-purple-500 rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer transition-colors bg-purple-50/30 dark:bg-purple-950/10">
                          <Camera className="h-8 w-8 text-purple-500 mb-2" />
                          <span className="text-sm font-semibold text-foreground">Click to upload image files</span>
                          <span className="text-xs text-muted-foreground mt-1">PNG, JPG, WebP, GIF up to 5MB each</span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={handlePostImagesSelect}
                            className="hidden"
                          />
                        </label>
                      )}

                      {/* Selected Image Thumbnails */}
                      {postImagePreviews.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 mt-4">
                          {postImagePreviews.map((previewUrl, idx) => (
                            <div key={idx} className="relative group rounded-xl overflow-hidden border bg-muted aspect-square shadow-sm">
                              <img src={previewUrl} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                              <button
                                type="button"
                                onClick={() => removeSelectedPostImage(idx)}
                                className="absolute top-1.5 right-1.5 bg-rose-600 text-white rounded-full p-1 shadow-md hover:bg-rose-700 transition-colors"
                                title="Remove image"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                              <span className="absolute bottom-1 left-1 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded font-bold">
                                #{idx + 1}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <Button
                      onClick={handlePublishPost}
                      disabled={isPublishingPost || selectedPostImages.length === 0}
                      className="w-full sm:w-auto bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-xl px-8 shadow-md"
                    >
                      {isPublishingPost ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Publishing Post...
                        </>
                      ) : (
                        <>
                          <Upload className="mr-2 h-4 w-4" /> Publish Post
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {/* Existing Published Posts */}
                <div className="space-y-4">
                  <h3 className="font-bold text-lg text-foreground flex items-center gap-2">
                    <FileText className="h-5 w-5 text-primary" /> Published Posts ({posts.length})
                  </h3>

                  {loadingPosts ? (
                    <div className="space-y-4">
                      <Skeleton className="h-40 w-full rounded-2xl" />
                      <Skeleton className="h-40 w-full rounded-2xl" />
                    </div>
                  ) : posts.length === 0 ? (
                    <div className="py-16 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed">
                      <ImageIcon className="mx-auto mb-4 h-16 w-16 opacity-30 text-purple-500" />
                      <h3 className="text-lg font-semibold text-foreground mb-2">No Posts Published Yet</h3>
                      <p className="text-sm">Create your first post above with up to 5 images to showcase on your booking page.</p>
                    </div>
                  ) : (
                    <div className="grid gap-6 sm:grid-cols-1 lg:grid-cols-2">
                      {posts.map((post: any) => (
                        <div key={post._id} className="bg-card border rounded-2xl p-5 shadow-sm space-y-4 relative flex flex-col justify-between hover:shadow-md transition-shadow">
                          <div>
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <div>
                                {post.title && <h4 className="font-bold text-lg text-foreground">{post.title}</h4>}
                                <p className="text-xs text-muted-foreground">
                                  Posted on {new Date(post.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                                </p>
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeletePost(post._id)}
                                className="text-rose-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950 h-8 w-8 p-0 shrink-0"
                                title="Delete post"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>

                            {post.caption && (
                              <p className="text-sm text-foreground/90 whitespace-pre-wrap leading-relaxed mb-4">
                                {post.caption}
                              </p>
                            )}

                            {/* Image Grid (Max 5 images display) */}
                            {post.images && post.images.length > 0 && (
                              <div className={`grid gap-2 ${
                                post.images.length === 1 ? 'grid-cols-1' :
                                post.images.length === 2 ? 'grid-cols-2' :
                                'grid-cols-3 sm:grid-cols-3'
                              }`}>
                                {post.images.map((imgUrl: string, idx: number) => (
                                  <div key={idx} className="relative rounded-xl overflow-hidden border bg-muted aspect-square">
                                    <img
                                      src={resolveAssetUrl(imgUrl)}
                                      alt={`Post media ${idx + 1}`}
                                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-300 cursor-pointer"
                                      onClick={() => window.open(resolveAssetUrl(imgUrl), "_blank")}
                                    />
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
        </div>
      </div>

      {/* Rejection Reason Dialog */}
      <Dialog open={isRejectDialogOpen} onOpenChange={setIsRejectDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Demo Request</DialogTitle>
            <DialogDescription>
              Please specify the reason why you are declining this demo session request. The student will be notified.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Select Reason</Label>
              <Select value={rejectReasonType} onValueChange={setRejectReasonType}>
                <SelectTrigger className="w-full bg-secondary/10">
                  <SelectValue placeholder="Select a reason..." />
                </SelectTrigger>
                <SelectContent>
                  {REJECTION_REASONS.map(r => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {rejectReasonType === "Other" && (
              <div className="w-full space-y-2 animate-in fade-in duration-200">
                <Label htmlFor="customRejectReason" className="text-xs text-muted-foreground">Specify Reason</Label>
                <Textarea
                  id="customRejectReason"
                  placeholder="Explain to the student why you are rejecting the request..."
                  value={customRejectReason}
                  onChange={(e) => setCustomRejectReason(e.target.value)}
                  className="resize-none bg-secondary/10"
                  rows={3}
                />
              </div>
            )}

            <div className="flex gap-3 justify-end mt-4">
              <Button variant="outline" onClick={() => {
                setIsRejectDialogOpen(false);
                setRejectingBookingId(null);
                setRejectReasonType("");
                setCustomRejectReason("");
              }}>
                Cancel
              </Button>
              <Button onClick={handleRejectSubmit} disabled={isSubmittingRejection} className="bg-destructive hover:bg-destructive/90 text-white font-semibold">
                {isSubmittingRejection ? "Submitting..." : "Confirm Rejection"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* About the Booking / Outcome Dialog */}
      <Dialog open={isOutcomeDialogOpen} onOpenChange={setIsOutcomeDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>About the Booking</DialogTitle>
            <DialogDescription>
              Please update the session outcome and add any relevant details.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Session Outcome</Label>
              <Select value={outcomeType} onValueChange={setOutcomeType}>
                <SelectTrigger className="w-full bg-secondary/10">
                  <SelectValue placeholder="Select outcome..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Completed successfully">Completed successfully</SelectItem>
                  <SelectItem value="Student did not join (No-show)">Student did not join (No-show)</SelectItem>
                  <SelectItem value="Tutor was not available at that time">Tutor was not available at that time</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="w-full space-y-2">
              <Label htmlFor="outcomeNotes" className="text-xs text-muted-foreground">
                {outcomeType === "Other" ? "Specify Reason / Notes" : "Additional Notes / Reason (Optional)"}
              </Label>
              <Textarea
                id="outcomeNotes"
                placeholder={outcomeType === "Other" ? "Explain what happened..." : "Provide any extra details if needed..."}
                value={outcomeNotes}
                onChange={(e) => setOutcomeNotes(e.target.value)}
                className="resize-none bg-secondary/10"
                rows={3}
              />
            </div>

            <div className="flex gap-3 justify-end mt-4">
              <Button variant="outline" onClick={() => {
                setIsOutcomeDialogOpen(false);
                setOutcomeBookingId(null);
                setOutcomeType("");
                setOutcomeNotes("");
              }}>
                Cancel
              </Button>
              <Button
                onClick={handleOutcomeSubmit}
                disabled={isSubmittingOutcome || !outcomeType}
                className="bg-green-600 hover:bg-green-700 text-white font-semibold"
              >
                {isSubmittingOutcome ? "Updating..." : "Submit Outcome"}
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
        userRole="Tutor"
        userTimezone={tutorTimezone}
        onSuccess={(updatedBooking) => {
          setBookings(prev => prev.map(b => b._id === updatedBooking._id ? updatedBooking : b));
        }}
      />

      {/* Decline Reschedule Dialog */}
      <DeclineRescheduleDialog
        isOpen={isDeclineDialogOpen}
        onOpenChange={setIsDeclineDialogOpen}
        booking={decliningBooking}
        userRole="Tutor"
        onSuccess={(updatedBooking) => {
          setBookings(prev => prev.map(b => b._id === updatedBooking._id ? updatedBooking : b));
        }}
      />
    </PageLayout>
  );
};

export default TutorDashboard;
