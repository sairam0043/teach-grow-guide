import React, { useState, useEffect } from "react";
import axios from "axios";
import {
  Users,
  PlusCircle,
  Search,
  Calendar,
  Clock,
  Video,
  BookOpen,
  DollarSign,
  CheckCircle,
  AlertCircle,
  Trash2,
  Edit,
  UserCheck,
  FileText,
  Upload,
  UserPlus,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Tag,
  GraduationCap,
  Layers,
  ArrowRight,
  Power,
  PowerOff,
  XCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/sonner";
import API_URL from "@/config/api";
import { useAuth } from "@/contexts/AuthContext";

const STANDARDS = ["Class 8", "Class 9", "Class 10", "Class 11", "Class 12"];
const BOARDS = ["CBSE", "ICSE / ISC", "State Board", "IGCSE / Cambridge", "IB", "Other"];
const DAYS_OF_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const POPULAR_SUBJECTS = [
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "Coding / Computer Science",
  "English",
  "Social Science",
  "Economics",
  "All Subjects Complete Pack"
];

interface ScheduleSlot {
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  timezone?: string;
}

interface BatchFormData {
  title: string;
  standard: string;
  board: string;
  subject: string;
  isAllSubjectPackage: boolean;
  packageSubjectsText: string;
  description: string;
  tutorId: string;
  monthlyFee: number;
  discountedFee: number;
  minStudents: number;
  maxStudents: number;
  meetingLink: string;
  status: string;
  isEnabled: boolean;
  isTutorEnabled: boolean;
  isMonthlyFeeEnabled: boolean;
  isDiscountedFeeEnabled: boolean;
  isMinStudentsEnabled: boolean;
  isMaxStudentsEnabled: boolean;
  schedule: ScheduleSlot[];
}

interface Batch {
  _id: string;
  approvalStatus?: "pending" | "approved" | "rejected";
  approvalReason?: string;
  title: string;
  standard: string;
  board: string;
  subject: string;
  isAllSubjectPackage: boolean;
  packageSubjects?: string[];
  description?: string;
  tutorId?: string | null;
  tutorName?: string;
  tutorEmail?: string;
  tutorPhoto?: string;
  minStudents: number;
  maxStudents: number;
  classesPerWeek: number;
  classDurationMinutes: number;
  pricing: {
    monthlyFee: number;
    discountedFee?: number;
    currency?: string;
  };
  schedule: ScheduleSlot[];
  meetingLink?: string;
  status: "draft" | "published" | "active" | "completed" | "cancelled";
  isEnabled?: boolean;
  isTutorEnabled?: boolean;
  isMonthlyFeeEnabled?: boolean;
  isDiscountedFeeEnabled?: boolean;
  isMinStudentsEnabled?: boolean;
  isMaxStudentsEnabled?: boolean;
  enrolledStudents: Array<{
    _id: string;
    studentId: string;
    studentName: string;
    studentEmail: string;
    studentPhone?: string;
    enrolledAt: string;
    subscriptionStatus: "active" | "cancelled" | "expired" | "past_due";
    subscriptionStartDate: string;
    subscriptionEndDate: string;
    amountPaid: number;
  }>;
  waitlist: Array<{
    _id: string;
    studentId: string;
    studentName: string;
    studentEmail: string;
    studentPhone?: string;
    joinedAt: string;
    status: "waiting" | "promoted" | "declined";
  }>;
  studyMaterials: Array<{
    _id: string;
    title: string;
    description?: string;
    fileUrl: string;
    fileType?: string;
    uploadedBy?: string;
    uploadedAt: string;
  }>;
  createdAt: string;
}

interface FieldAvailabilityButtonsProps {
  isEnabled: boolean;
  onChange: (isEnabled: boolean) => void;
  disableDisabled?: boolean;
}

const FieldAvailabilityButtons: React.FC<FieldAvailabilityButtonsProps> = ({
  isEnabled,
  onChange,
  disableDisabled = false
}) => (
  <div className="flex items-center gap-1">
    <Button
      type="button"
      size="sm"
      variant={isEnabled ? "default" : "outline"}
      aria-pressed={isEnabled}
      onClick={() => onChange(true)}
      className="h-7 px-2 text-[10px]"
    >
      Enable
    </Button>
    <Button
      type="button"
      size="sm"
      variant={isEnabled ? "outline" : "destructive"}
      aria-pressed={!isEnabled}
      onClick={() => onChange(false)}
      disabled={disableDisabled}
      className="h-7 px-2 text-[10px]"
    >
      Disable
    </Button>
  </div>
);

export const AdminBatchManager: React.FC = () => {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [approvedTutors, setApprovedTutors] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [togglingBatchId, setTogglingBatchId] = useState<string | null>(null);
  const [search, setSearch] = useState<string>("");
  const [filterStandard, setFilterStandard] = useState<string>("all");
  const [filterBoard, setFilterBoard] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  // Create / Edit modal state
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [formSubmitting, setFormSubmitting] = useState<boolean>(false);

  const [formData, setFormData] = useState<BatchFormData>({
    title: "",
    standard: "Class 10",
    board: "CBSE",
    subject: "Mathematics",
    isAllSubjectPackage: false,
    packageSubjectsText: "Mathematics, Physics, Chemistry, Biology, English",
    description: "",
    tutorId: "",
    monthlyFee: 1499,
    discountedFee: 1299,
    minStudents: 3,
    maxStudents: 5,
    meetingLink: "",
    status: "published",
    isEnabled: true,
    isTutorEnabled: true,
    isMonthlyFeeEnabled: true,
    isDiscountedFeeEnabled: true,
    isMinStudentsEnabled: true,
    isMaxStudentsEnabled: true,
    schedule: [
      { dayOfWeek: "Tuesday", startTime: "18:00", endTime: "19:00", timezone: "Asia/Kolkata" },
      { dayOfWeek: "Thursday", startTime: "18:00", endTime: "19:00", timezone: "Asia/Kolkata" }
    ]
  });

  // Roster / Waitlist modal state
  const [rosterBatch, setRosterBatch] = useState<Batch | null>(null);
  const [isRosterOpen, setIsRosterOpen] = useState<boolean>(false);

  // Study Materials modal state
  const [materialsBatch, setMaterialsBatch] = useState<Batch | null>(null);
  const [isMaterialsOpen, setIsMaterialsOpen] = useState<boolean>(false);
  const [newMaterial, setNewMaterial] = useState({ title: "", description: "", fileUrl: "", fileType: "pdf" });
  const [materialSubmitting, setMaterialSubmitting] = useState<boolean>(false);

  // Attendance modal state
  const [attendanceBatch, setAttendanceBatch] = useState<Batch | null>(null);
  const [isAttendanceOpen, setIsAttendanceOpen] = useState<boolean>(false);
  const [attendanceDate, setAttendanceDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [attendanceTopic, setAttendanceTopic] = useState<string>("");
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, "Present" | "Absent" | "Late" | "Excused">>({});
  const [attendanceSubmitting, setAttendanceSubmitting] = useState<boolean>(false);
  const [attendanceHistory, setAttendanceHistory] = useState<any[]>([]);
  const { session } = useAuth();
  const authToken = (session as { token?: string } | null)?.token;
  const authConfig = authToken ? { headers: { Authorization: `Bearer ${authToken}` } } : {};

  const fetchBatches = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_URL}/batches?status=all&includeDisabled=true`, authConfig);
      setBatches(Array.isArray(res.data) ? res.data : []);
    } catch (err: any) {
      console.error("Failed to fetch batches:", err);
      toast.error(err.response?.data?.message || "Failed to load batches");
    } finally {
      setLoading(false);
    }
  };

  const fetchTutors = async () => {
    try {
      const res = await axios.get(`${API_URL}/tutors`);
      const all = Array.isArray(res.data) ? res.data : [];
      setApprovedTutors(all.filter((t: any) => t.status === "approved" || t.isVerified));
    } catch (e) {
      console.error("Failed to load approved tutors", e);
    }
  };

  useEffect(() => {
    fetchBatches();
    fetchTutors();
  }, []);

  // Helper to add 60 mins to HH:mm string
  const calculateEndTime = (startTime: string) => {
    if (!startTime || !startTime.includes(":")) return "19:00";
    const [h, m] = startTime.split(":").map(Number);
    const endH = (h + 1) % 24;
    return `${String(endH).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };

  const openCreateModal = () => {
    setEditingBatchId(null);
    setFormData({
      title: "",
      standard: "Class 10",
      board: "CBSE",
      subject: "Mathematics",
      isAllSubjectPackage: false,
      packageSubjectsText: "Mathematics, Physics, Chemistry, Biology, English",
      description: "",
      tutorId: "",
      monthlyFee: 1499,
      discountedFee: 1299,
      minStudents: 3,
      maxStudents: 5,
      meetingLink: "",
      status: "published",
      isEnabled: true,
      isTutorEnabled: true,
      isMonthlyFeeEnabled: true,
      isDiscountedFeeEnabled: true,
      isMinStudentsEnabled: true,
      isMaxStudentsEnabled: true,
      schedule: [
        { dayOfWeek: "Tuesday", startTime: "18:00", endTime: "19:00", timezone: "Asia/Kolkata" },
        { dayOfWeek: "Thursday", startTime: "18:00", endTime: "19:00", timezone: "Asia/Kolkata" }
      ]
    });
    setIsFormOpen(true);
  };

  const openEditModal = (batch: Batch) => {
    setEditingBatchId(batch._id);
    const schedule = batch.schedule?.length >= 2
      ? batch.schedule
      : [
          { dayOfWeek: "Tuesday", startTime: "18:00", endTime: "19:00", timezone: "Asia/Kolkata" },
          { dayOfWeek: "Thursday", startTime: "18:00", endTime: "19:00", timezone: "Asia/Kolkata" }
        ];

    setFormData({
      title: batch.title,
      standard: batch.standard,
      board: batch.board,
      subject: batch.subject,
      isAllSubjectPackage: batch.isAllSubjectPackage || false,
      packageSubjectsText: batch.packageSubjects?.join(", ") || "",
      description: batch.description || "",
      tutorId: batch.tutorId || "",
      monthlyFee: batch.pricing?.monthlyFee || 1499,
      discountedFee: batch.pricing?.discountedFee || 0,
      minStudents: batch.minStudents || 3,
      maxStudents: batch.maxStudents || 5,
      meetingLink: batch.meetingLink || "",
      status: batch.status || "published",
      isEnabled: batch.isEnabled !== false,
      isTutorEnabled: batch.isTutorEnabled !== false,
      isMonthlyFeeEnabled: batch.isMonthlyFeeEnabled !== false,
      isDiscountedFeeEnabled: batch.isDiscountedFeeEnabled !== false,
      isMinStudentsEnabled: batch.isMinStudentsEnabled !== false,
      isMaxStudentsEnabled: batch.isMaxStudentsEnabled !== false,
      schedule: schedule.map(slot => ({ ...slot }))
    });
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      toast.error("Please enter a batch title");
      return;
    }
    if (formData.schedule.length < 2) {
      toast.error("Please schedule at least two classes per week.");
      return;
    }

    const uniqueTimings = new Set(formData.schedule.map(slot => `${slot.dayOfWeek}-${slot.startTime}`));
    if (uniqueTimings.size !== formData.schedule.length) {
      toast.error("Please choose different timing slots for each weekly class.");
      return;
    }

    const schedule = formData.schedule.map(slot => ({
      ...slot,
      endTime: calculateEndTime(slot.startTime),
      timezone: "Asia/Kolkata"
    }));

    const packageSubjects = formData.isAllSubjectPackage
      ? formData.packageSubjectsText.split(",").map(s => s.trim()).filter(Boolean)
      : [];

    const payload = {
      title: formData.title.trim(),
      standard: formData.standard,
      board: formData.board,
      subject: formData.isAllSubjectPackage ? "All Subjects Complete Package" : formData.subject,
      isAllSubjectPackage: formData.isAllSubjectPackage,
      packageSubjects,
      description: formData.description,
      tutorId: formData.tutorId || null,
      pricing: {
        monthlyFee: Number(formData.monthlyFee),
        discountedFee: formData.discountedFee ? Number(formData.discountedFee) : null,
        currency: "INR"
      },
      schedule,
      meetingLink: formData.meetingLink.trim(),
      minStudents: Number(formData.minStudents) || 3,
      maxStudents: Number(formData.maxStudents) || 5,
      status: formData.status,
      isEnabled: formData.isEnabled,
      isTutorEnabled: formData.isTutorEnabled,
      isMonthlyFeeEnabled: formData.isMonthlyFeeEnabled,
      isDiscountedFeeEnabled: formData.isDiscountedFeeEnabled,
      isMinStudentsEnabled: formData.isMinStudentsEnabled,
      isMaxStudentsEnabled: formData.isMaxStudentsEnabled
    };

    setFormSubmitting(true);
    try {
      if (editingBatchId) {
        await axios.put(`${API_URL}/batches/${editingBatchId}`, payload, authConfig);
        toast.success("Batch updated successfully!");
      } else {
        await axios.post(`${API_URL}/batches`, payload, authConfig);
        toast.success("New group batch created successfully!");
      }
      setIsFormOpen(false);
      fetchBatches();
    } catch (err: any) {
      console.error("Error saving batch:", err);
      toast.error(err.response?.data?.message || "Failed to save batch");
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDeleteBatch = async (batchId: string, title: string) => {
    if (!window.confirm(`Are you sure you want to delete or cancel "${title}"?`)) return;
    try {
      await axios.delete(`${API_URL}/batches/${batchId}`, authConfig);
      toast.success("Batch removed / cancelled successfully.");
      fetchBatches();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to delete batch");
    }
  };

  const handleToggleBatch = async (batch: Batch) => {
    const isEnabled = batch.isEnabled === false;
    setTogglingBatchId(batch._id);
    try {
      await axios.put(`${API_URL}/batches/${batch._id}`, { isEnabled }, authConfig);
      setBatches(current =>
        current.map(item => item._id === batch._id ? { ...item, isEnabled } : item)
      );
      toast.success(`Batch ${isEnabled ? "enabled" : "disabled"} successfully.`);
    } catch (err: unknown) {
      console.error("Failed to update batch availability:", err);
      const message = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message
        : undefined;
      toast.error(message || "Failed to update batch availability");
    } finally {
      setTogglingBatchId(null);
    }
  };

  const handleBatchApproval = async (batchId: string, approvalStatus: "approved" | "rejected") => {
    try {
      await axios.put(`${API_URL}/batches/${batchId}/approval`, { approvalStatus }, authConfig);
      toast.success(`Group class ${approvalStatus}.`);
      fetchBatches();
    } catch (err: unknown) {
      const message = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message
        : undefined;
      toast.error(message || `Failed to ${approvalStatus === "approved" ? "approve" : "reject"} group class`);
    }
  };

  const openRoster = (batch: Batch) => {
    setRosterBatch(batch);
    setIsRosterOpen(true);
  };

  const handlePromoteWaitlist = async (studentId: string) => {
    if (!rosterBatch) return;
    try {
      await axios.post(`${API_URL}/batches/${rosterBatch._id}/waitlist/promote`, { studentId });
      toast.success("Student marked as promoted from waitlist.");
      fetchBatches();
      setRosterBatch(prev => {
        if (!prev) return null;
        return {
          ...prev,
          waitlist: prev.waitlist.map(w => w.studentId === studentId ? { ...w, status: "promoted" } : w)
        };
      });
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to promote student");
    }
  };

  const handleRemoveWaitlist = async (studentId: string) => {
    if (!rosterBatch) return;
    try {
      await axios.post(`${API_URL}/batches/${rosterBatch._id}/waitlist/remove`, { studentId });
      toast.success("Student removed from waitlist.");
      fetchBatches();
      setRosterBatch(prev => {
        if (!prev) return null;
        return {
          ...prev,
          waitlist: prev.waitlist.filter(w => w.studentId !== studentId)
        };
      });
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to remove from waitlist");
    }
  };

  const handleRefund = async (studentId: string, studentName: string) => {
    if (!rosterBatch) return;
    const reason = window.prompt(`Enter refund reason for ${studentName}:`, "Course batch schedule conflict");
    if (!reason) return;

    try {
      await axios.post(`${API_URL}/batches/${rosterBatch._id}/refund`, { studentId, reason });
      toast.success(`Refund processed for ${studentName}.`);
      fetchBatches();
      setIsRosterOpen(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to process refund");
    }
  };

  const openMaterials = (batch: Batch) => {
    setMaterialsBatch(batch);
    setNewMaterial({ title: "", description: "", fileUrl: "", fileType: "pdf" });
    setIsMaterialsOpen(true);
  };

  const handleAddMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!materialsBatch) return;
    if (!newMaterial.title.trim() || !newMaterial.fileUrl.trim()) {
      toast.error("Please enter a title and document link");
      return;
    }
    setMaterialSubmitting(true);
    try {
      const res = await axios.post(`${API_URL}/batches/${materialsBatch._id}/study-materials`, {
        title: newMaterial.title,
        description: newMaterial.description,
        fileUrl: newMaterial.fileUrl,
        fileType: newMaterial.fileType,
        uploadedBy: "Admin"
      });
      toast.success("Study material added successfully!");
      setMaterialsBatch(prev => prev ? { ...prev, studyMaterials: res.data.studyMaterials } : null);
      setNewMaterial({ title: "", description: "", fileUrl: "", fileType: "pdf" });
      fetchBatches();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to add study material");
    } finally {
      setMaterialSubmitting(false);
    }
  };

  const handleDeleteMaterial = async (materialId: string) => {
    if (!materialsBatch) return;
    try {
      const res = await axios.delete(`${API_URL}/batches/${materialsBatch._id}/study-materials/${materialId}`);
      toast.success("Study material deleted.");
      setMaterialsBatch(prev => prev ? { ...prev, studyMaterials: res.data.studyMaterials } : null);
      fetchBatches();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to delete material");
    }
  };

  const openAttendance = async (batch: Batch) => {
    setAttendanceBatch(batch);
    setAttendanceDate(new Date().toISOString().split("T")[0]);
    setAttendanceTopic("");
    // Default all enrolled students to Present
    const initial: Record<string, "Present" | "Absent" | "Late" | "Excused"> = {};
    (batch.enrolledStudents || []).forEach(s => {
      initial[s.studentId] = "Present";
    });
    setAttendanceRecords(initial);
    setIsAttendanceOpen(true);

    try {
      const res = await axios.get(`${API_URL}/batches/${batch._id}/attendance`);
      setAttendanceHistory(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attendanceBatch) return;
    if (!attendanceDate) {
      toast.error("Please select a class date");
      return;
    }

    const studentRecords = (attendanceBatch.enrolledStudents || []).map(s => ({
      studentId: s.studentId,
      studentName: s.studentName,
      studentEmail: s.studentEmail,
      status: attendanceRecords[s.studentId] || "Present"
    }));

    setAttendanceSubmitting(true);
    try {
      await axios.post(`${API_URL}/batches/${attendanceBatch._id}/attendance`, {
        classDate: attendanceDate,
        topicCovered: attendanceTopic,
        studentRecords
      });
      toast.success("Batch attendance saved successfully!");
      setIsAttendanceOpen(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to save attendance");
    } finally {
      setAttendanceSubmitting(false);
    }
  };

  // Filtered batches
  const filteredBatches = batches.filter(b => {
    const matchesSearch =
      !search.trim() ||
      b.title.toLowerCase().includes(search.toLowerCase()) ||
      b.subject.toLowerCase().includes(search.toLowerCase()) ||
      (b.tutorName && b.tutorName.toLowerCase().includes(search.toLowerCase()));

    const matchesStandard = filterStandard === "all" || b.standard === filterStandard;
    const matchesBoard = filterBoard === "all" || b.board.toLowerCase() === filterBoard.toLowerCase();
    const matchesStatus = filterStatus === "all" || b.status === filterStatus;

    return matchesSearch && matchesStandard && matchesBoard && matchesStatus;
  });

  const totalEnrolled = batches.reduce((acc, b) => acc + (b.enrolledStudents?.filter(s => s.subscriptionStatus === "active").length || 0), 0);
  const totalWaitlisted = batches.reduce((acc, b) => acc + (b.waitlist?.filter(w => w.status === "waiting").length || 0), 0);
  const totalMonthlyRevenue = batches.reduce((acc, b) => {
    const count = b.enrolledStudents?.filter(s => s.subscriptionStatus === "active").length || 0;
    const fee = b.pricing?.discountedFee || b.pricing?.monthlyFee || 0;
    return acc + count * fee;
  }, 0);

  return (
    <div className="space-y-6">
      {/* Top Banner & Metrics */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-gradient-to-r from-purple-600/10 via-indigo-600/10 to-transparent p-6 rounded-2xl border border-purple-500/20">
        <div>
          <h2 className="text-2xl font-extrabold text-foreground flex items-center gap-2.5">
            <Users className="h-7 w-7 text-purple-600" />
            Group Batch Classes Management
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Create, publish, and control group batches (3–5 students, 8th–12th standard, 2 or more classes/week, 60 minutes each).
          </p>
        </div>
        <Button onClick={openCreateModal} className="bg-purple-600 hover:bg-purple-700 text-white shadow-md font-bold text-sm h-10 px-5 gap-2">
          <PlusCircle className="h-4 w-4" /> Create New Batch
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border border-border/60 bg-card/60">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center font-bold">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-extrabold text-foreground">{batches.length}</p>
              <p className="text-xs text-muted-foreground font-medium">Total Batches</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border border-border/60 bg-card/60">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center font-bold">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-extrabold text-foreground">{totalEnrolled}</p>
              <p className="text-xs text-muted-foreground font-medium">Paid Enrolled Students</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border border-border/60 bg-card/60">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-extrabold text-foreground">{totalWaitlisted}</p>
              <p className="text-xs text-muted-foreground font-medium">Waitlisted Students</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border border-border/60 bg-card/60">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center font-bold">
              <DollarSign className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-extrabold text-foreground">₹{totalMonthlyRevenue.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground font-medium">Monthly MRR Run-rate</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col md:flex-row items-center gap-3 bg-secondary/20 p-4 rounded-xl border border-border/60">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by title, subject, tutor name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 text-xs bg-background"
          />
        </div>

        <Select value={filterStandard} onValueChange={setFilterStandard}>
          <SelectTrigger className="w-full md:w-[150px] h-9 text-xs bg-background">
            <SelectValue placeholder="Standard" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Standards</SelectItem>
            {STANDARDS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={filterBoard} onValueChange={setFilterBoard}>
          <SelectTrigger className="w-full md:w-[150px] h-9 text-xs bg-background">
            <SelectValue placeholder="Board" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Boards</SelectItem>
            {BOARDS.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-full md:w-[140px] h-9 text-xs bg-background">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="published">Published</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>

        <Button variant="outline" size="sm" onClick={fetchBatches} className="h-9 px-3 gap-1 shrink-0">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      {/* Batches Table */}
      <Card className="border border-border/60 shadow-sm overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-12 text-center text-muted-foreground">Loading group batches...</div>
          ) : filteredBatches.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground space-y-3">
              <Users className="h-12 w-12 mx-auto text-muted-foreground/30" />
              <p className="text-base font-semibold text-foreground">No Group Batches Found</p>
              <p className="text-xs">Create your first group batch class to offer structured small group learning.</p>
              <Button onClick={openCreateModal} size="sm" className="bg-purple-600 hover:bg-purple-700 text-white font-bold">
                <PlusCircle className="h-4 w-4 mr-1.5" /> Create Batch
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-secondary/40">
                  <TableRow>
                    <TableHead className="font-bold text-xs">Batch Info & Subject</TableHead>
                    <TableHead className="font-bold text-xs">Grade & Board</TableHead>
                    <TableHead className="font-bold text-xs">Assigned Tutor</TableHead>
                    <TableHead className="font-bold text-xs">Enrolled / Capacity</TableHead>
                    <TableHead className="font-bold text-xs">Weekly Timetable</TableHead>
                    <TableHead className="font-bold text-xs">Monthly Fee</TableHead>
                    <TableHead className="font-bold text-xs">Status</TableHead>
                    <TableHead className="text-right font-bold text-xs">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBatches.map(batch => {
                    const activeStudents = (batch.enrolledStudents || []).filter(s => s.subscriptionStatus === "active");
                    const waitlisted = (batch.waitlist || []).filter(w => w.status === "waiting");
                    const isFull = activeStudents.length >= batch.maxStudents;
                    const hasQuorum = activeStudents.length >= batch.minStudents;

                    return (
                      <TableRow key={batch._id} className="hover:bg-secondary/20 transition-colors">
                        <TableCell className="max-w-[240px]">
                          <div className="font-bold text-foreground text-sm line-clamp-1">{batch.title}</div>
                          <div className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
                            <Tag className="h-3 w-3 text-purple-600" />
                            {batch.isAllSubjectPackage ? (
                              <span className="font-semibold text-purple-600 dark:text-purple-400">All-Subject Package</span>
                            ) : (
                              <span>{batch.subject}</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-semibold text-xs bg-primary/5 border-primary/20">
                            {batch.standard}
                          </Badge>
                          <span className="text-xs text-muted-foreground block mt-1 font-medium">{batch.board}</span>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs font-semibold text-foreground">{batch.tutorName || "To be assigned"}</div>
                          {batch.meetingLink && (
                            <a
                              href={batch.meetingLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-blue-600 hover:underline flex items-center gap-1 mt-0.5"
                            >
                              <Video className="h-3 w-3" /> Meet Link
                            </a>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <span className={`font-extrabold text-sm ${isFull ? "text-rose-600" : hasQuorum ? "text-emerald-600" : "text-amber-600"}`}>
                              {activeStudents.length} / {batch.maxStudents}
                            </span>
                            <span className="text-[11px] text-muted-foreground">seats</span>
                          </div>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {hasQuorum ? (
                              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[9px] font-bold py-0 px-1.5">
                                Quorum Met (≥3)
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30 text-[9px] font-bold py-0 px-1.5">
                                Forming ({batch.minStudents - activeStudents.length} needed)
                              </Badge>
                            )}
                            {waitlisted.length > 0 && (
                              <Badge variant="outline" className="text-[9px] bg-purple-500/10 text-purple-700 border-purple-500/30 font-semibold py-0 px-1.5">
                                {waitlisted.length} waitlisted
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs font-medium space-y-0.5">
                            <div className="text-[10px] uppercase font-bold text-muted-foreground">2 Classes / Week (60m)</div>
                            {batch.schedule?.map((slot, i) => (
                              <div key={i} className="text-foreground text-[11px] font-semibold">
                                {slot.dayOfWeek}: {slot.startTime} - {slot.endTime}
                              </div>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-extrabold text-sm text-foreground">
                            ₹{(batch.pricing?.discountedFee || batch.pricing?.monthlyFee).toLocaleString()}
                          </div>
                          <div className="text-[10px] text-muted-foreground uppercase font-bold">/ month</div>
                        </TableCell>
                        <TableCell>
                          {batch.approvalStatus === "pending" ? (
                            <Badge className="mb-1 bg-amber-500 text-white">Awaiting approval</Badge>
                          ) : batch.approvalStatus === "rejected" ? (
                            <Badge variant="destructive" className="mb-1">Rejected</Badge>
                          ) : (
                            <Badge className="mb-1 bg-emerald-600 text-white">Approved</Badge>
                          )}
                          <Badge
                            className={`capitalize text-xs font-bold ${
                              batch.status === "active"
                                ? "bg-emerald-600 text-white"
                                : batch.status === "published"
                                ? "bg-blue-600 text-white"
                                : batch.status === "draft"
                                ? "bg-secondary text-secondary-foreground"
                                : "bg-rose-500 text-white"
                            }`}
                          >
                            {batch.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {batch.approvalStatus === "pending" && (
                              <>
                                <Button
                                  size="sm"
                                  onClick={() => handleBatchApproval(batch._id, "approved")}
                                  className="h-8 px-2 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700"
                                >
                                  <CheckCircle className="h-3.5 w-3.5" /> Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleBatchApproval(batch._id, "rejected")}
                                  className="h-8 px-2 text-xs gap-1 text-destructive"
                                >
                                  <XCircle className="h-3.5 w-3.5" /> Reject
                                </Button>
                              </>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleToggleBatch(batch)}
                              disabled={togglingBatchId !== null}
                              title={batch.isEnabled === false ? "Enable Batch" : "Disable Batch"}
                              className="h-8 px-2 text-xs font-semibold gap-1"
                            >
                              {batch.isEnabled === false ? (
                                <><Power className="h-3.5 w-3.5" /> Enable</>
                              ) : (
                                <><PowerOff className="h-3.5 w-3.5" /> Disable</>
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openRoster(batch)}
                              title="View Roster & Waitlist"
                              className="h-8 px-2 text-xs font-semibold gap-1 text-purple-700 dark:text-purple-300 border-purple-300 hover:bg-purple-50"
                            >
                              <Users className="h-3.5 w-3.5" /> Roster ({activeStudents.length})
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openAttendance(batch)}
                              title="Mark Batch Attendance"
                              className="h-8 px-2 text-xs font-semibold gap-1 text-emerald-700 dark:text-emerald-300 border-emerald-300 hover:bg-emerald-50"
                            >
                              <UserCheck className="h-3.5 w-3.5" /> Attendance
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openMaterials(batch)}
                              title="Study Materials"
                              className="h-8 px-2 text-xs font-semibold gap-1 text-blue-700 dark:text-blue-300 border-blue-300 hover:bg-blue-50"
                            >
                              <FileText className="h-3.5 w-3.5" /> Materials ({batch.studyMaterials?.length || 0})
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openEditModal(batch)}
                              title="Edit Batch"
                              className="h-8 w-8 p-0"
                            >
                              <Edit className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteBatch(batch._id, batch.title)}
                              title="Delete / Cancel Batch"
                              className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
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

      {/* CREATE / EDIT BATCH DIALOG */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Users className="h-5 w-5 text-purple-600" />
              {editingBatchId ? "Edit Group Batch" : "Create New Group Batch"}
            </DialogTitle>
            <DialogDescription>
              Configure weekly class times for your group (at least 2 classes/week, 60 minutes each).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleFormSubmit} className="space-y-4 py-2 text-xs">
            {/* Title */}
            <div className="space-y-1.5">
              <Label className="font-bold">Batch Title *</Label>
              <Input
                placeholder="e.g. Class 10 CBSE - Physics Mastery Batch (Tue & Thu 6 PM)"
                value={formData.title}
                onChange={e => setFormData({ ...formData, title: e.target.value })}
                required
                className="text-xs"
              />
            </div>

            {/* Standard and Board */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="font-bold">Standard / Grade (8th to 12th) *</Label>
                <Select value={formData.standard} onValueChange={v => setFormData({ ...formData, standard: v })}>
                  <SelectTrigger className="text-xs bg-background">
                    <SelectValue placeholder="Select Grade" />
                  </SelectTrigger>
                  <SelectContent>
                    {STANDARDS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="font-bold">Educational Board *</Label>
                <Select value={formData.board} onValueChange={v => setFormData({ ...formData, board: v })}>
                  <SelectTrigger className="text-xs bg-background">
                    <SelectValue placeholder="Select Board" />
                  </SelectTrigger>
                  <SelectContent>
                    {BOARDS.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Package Type and Subject */}
            <div className="p-3 bg-secondary/30 rounded-xl border space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-foreground">Package Type</span>
                  <p className="text-[11px] text-muted-foreground">Select whether this batch is for an individual subject or all-subjects bundle.</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={!formData.isAllSubjectPackage ? "default" : "outline"}
                    className="text-xs h-7"
                    onClick={() => setFormData({ ...formData, isAllSubjectPackage: false })}
                  >
                    Individual Subject
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={formData.isAllSubjectPackage ? "default" : "outline"}
                    className="text-xs h-7"
                    onClick={() => setFormData({ ...formData, isAllSubjectPackage: true, subject: "All Subjects Complete Package" })}
                  >
                    All-Subject Package
                  </Button>
                </div>
              </div>

              {!formData.isAllSubjectPackage ? (
                <div className="space-y-1.5">
                  <Label className="font-bold">Subject Name *</Label>
                  <Input
                    placeholder="e.g. Mathematics, Physics, Chemistry..."
                    value={formData.subject}
                    onChange={e => setFormData({ ...formData, subject: e.target.value })}
                    required
                    className="text-xs"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label className="font-bold">Subjects Included in Package (comma-separated)</Label>
                  <Input
                    placeholder="Mathematics, Physics, Chemistry, Biology, English"
                    value={formData.packageSubjectsText}
                    onChange={e => setFormData({ ...formData, packageSubjectsText: e.target.value })}
                    className="text-xs"
                  />
                </div>
              )}
            </div>

            {/* Weekly timetable */}
            <div className="p-3.5 bg-purple-500/5 rounded-xl border border-purple-500/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                  <Calendar className="h-4 w-4" /> Weekly Timetable ({formData.schedule.length} Classes / Week • 60 Mins Each)
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1"
                  onClick={() => {
                    const nextDay = DAYS_OF_WEEK.find(day => !formData.schedule.some(slot => slot.dayOfWeek === day)) || "Monday";
                    setFormData({
                      ...formData,
                      schedule: [...formData.schedule, {
                        dayOfWeek: nextDay,
                        startTime: "18:00",
                        endTime: "19:00",
                        timezone: "Asia/Kolkata"
                      }]
                    });
                  }}
                >
                  <PlusCircle className="h-3.5 w-3.5" /> Add Class
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {formData.schedule.map((slot, index) => (
                  <div key={index} className="p-2.5 bg-background rounded-lg border space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="text-[11px] font-bold text-muted-foreground uppercase">Class Session #{index + 1}</Label>
                      {formData.schedule.length > 2 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`Remove class session ${index + 1}`}
                          className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                          onClick={() => setFormData({
                            ...formData,
                            schedule: formData.schedule.filter((_, slotIndex) => slotIndex !== index)
                          })}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Select
                        value={slot.dayOfWeek}
                        onValueChange={dayOfWeek => setFormData({
                          ...formData,
                          schedule: formData.schedule.map((item, slotIndex) =>
                            slotIndex === index ? { ...item, dayOfWeek } : item
                          )
                        })}
                      >
                        <SelectTrigger className="text-xs h-8">
                          <SelectValue placeholder="Day" />
                        </SelectTrigger>
                        <SelectContent>
                          {DAYS_OF_WEEK.map(day => <SelectItem key={day} value={day}>{day}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Input
                        type="time"
                        value={slot.startTime}
                        onChange={e => setFormData({
                          ...formData,
                          schedule: formData.schedule.map((item, slotIndex) =>
                            slotIndex === index ? { ...item, startTime: e.target.value } : item
                          )
                        })}
                        required
                        className="text-xs h-8"
                      />
                    </div>
                    <p className="text-[10px] text-muted-foreground">Ends: {calculateEndTime(slot.startTime)} (60 mins)</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Assigned Tutor and Google Meet */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <Label className="font-bold">Assign Approved Tutor</Label>
                  <FieldAvailabilityButtons
                    isEnabled={formData.isTutorEnabled}
                    onChange={isTutorEnabled => setFormData({ ...formData, isTutorEnabled })}
                  />
                </div>
                <Select
                  value={formData.tutorId}
                  disabled={!formData.isTutorEnabled}
                  onValueChange={v => {
                    const tutor = approvedTutors.find(t => t.id === v || t._id === v);
                    setFormData({
                      ...formData,
                      tutorId: v,
                      meetingLink: tutor?.googleMeetLink || formData.meetingLink
                    });
                  }}
                >
                  <SelectTrigger className="text-xs bg-background">
                    <SelectValue placeholder="Select a Tutor" />
                  </SelectTrigger>
                  <SelectContent className="max-h-56">
                    <SelectItem value="unassigned">-- Unassigned / To be assigned --</SelectItem>
                    {approvedTutors.map(t => (
                      <SelectItem key={t.id || t._id} value={t.id || t._id}>
                        {t.name} ({t.category || "Tutor"}) {t.isVerified ? "✓" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="font-bold flex items-center gap-1">
                  <Video className="h-3.5 w-3.5 text-blue-600" /> Google Meet Classroom Link
                </Label>
                <Input
                  placeholder="https://meet.google.com/abc-defg-hij"
                  value={formData.meetingLink}
                  onChange={e => setFormData({ ...formData, meetingLink: e.target.value })}
                  className="text-xs"
                />
              </div>
            </div>

            {/* Pricing & Capacity */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <Label className="font-bold">Monthly Fee (₹) *</Label>
                  <FieldAvailabilityButtons
                    isEnabled={formData.isMonthlyFeeEnabled}
                    onChange={isMonthlyFeeEnabled => setFormData({ ...formData, isMonthlyFeeEnabled })}
                  />
                </div>
                <Input
                  type="number"
                  min="1"
                  value={formData.monthlyFee}
                  onChange={e => setFormData({ ...formData, monthlyFee: Number(e.target.value) })}
                  disabled={!formData.isMonthlyFeeEnabled}
                  required
                  className="text-xs"
                />
                <p className="text-[10px] text-muted-foreground">Required and always shown to students.</p>
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <Label className="font-bold">Discounted (₹)</Label>
                  <FieldAvailabilityButtons
                    isEnabled={formData.isDiscountedFeeEnabled}
                    onChange={isDiscountedFeeEnabled => setFormData({ ...formData, isDiscountedFeeEnabled })}
                    disableDisabled={Number(formData.discountedFee) > 0}
                  />
                </div>
                <Input
                  type="number"
                  min="0"
                  value={formData.discountedFee || ""}
                  onChange={e => setFormData({ ...formData, discountedFee: Number(e.target.value) })}
                  disabled={!formData.isDiscountedFeeEnabled}
                  placeholder="Optional"
                  className="text-xs"
                />
                {Number(formData.discountedFee) > 0 && (
                  <p className="text-[10px] text-muted-foreground">Clear the discount amount before disabling it.</p>
                )}
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <Label className="font-bold">Min Students (3)</Label>
                  <FieldAvailabilityButtons
                    isEnabled={formData.isMinStudentsEnabled}
                    onChange={isMinStudentsEnabled => setFormData({ ...formData, isMinStudentsEnabled })}
                  />
                </div>
                <Input
                  type="number"
                  min="1"
                  max="5"
                  value={formData.minStudents}
                  onChange={e => setFormData({ ...formData, minStudents: Number(e.target.value) })}
                  disabled={!formData.isMinStudentsEnabled}
                  className="text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <Label className="font-bold">Max Students (5)</Label>
                  <FieldAvailabilityButtons
                    isEnabled={formData.isMaxStudentsEnabled}
                    onChange={isMaxStudentsEnabled => setFormData({ ...formData, isMaxStudentsEnabled })}
                  />
                </div>
                <Input
                  type="number"
                  min="3"
                  max="10"
                  value={formData.maxStudents}
                  onChange={e => setFormData({ ...formData, maxStudents: Number(e.target.value) })}
                  disabled={!formData.isMaxStudentsEnabled}
                  className="text-xs"
                />
              </div>
            </div>

            {/* Description & Status */}
            <div className="space-y-1.5">
              <Label className="font-bold">Batch Curriculum & Description</Label>
              <Textarea
                placeholder="Comprehensive breakdown of curriculum, concepts covered, weekly expectations, homework guidelines..."
                value={formData.description}
                onChange={e => setFormData({ ...formData, description: e.target.value })}
                rows={2}
                className="text-xs"
              />
            </div>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <Label className="font-bold">Publishing Status:</Label>
                <Select value={formData.status} onValueChange={v => setFormData({ ...formData, status: v })}>
                  <SelectTrigger className="w-[130px] h-8 text-xs bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="published">Published</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
                <Label className="ml-2 font-bold">Availability:</Label>
                <Button
                  type="button"
                  size="sm"
                  variant={formData.isEnabled ? "default" : "outline"}
                  aria-pressed={formData.isEnabled}
                  onClick={() => setFormData({ ...formData, isEnabled: true })}
                >
                  Enable
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={formData.isEnabled ? "outline" : "destructive"}
                  aria-pressed={!formData.isEnabled}
                  onClick={() => setFormData({ ...formData, isEnabled: false })}
                >
                  Disable
                </Button>
              </div>

              <DialogFooter className="gap-2 sm:gap-0">
                <Button type="button" variant="outline" onClick={() => setIsFormOpen(false)} disabled={formSubmitting}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formSubmitting} className="bg-purple-600 hover:bg-purple-700 text-white font-bold">
                  {formSubmitting ? "Saving..." : editingBatchId ? "Update Batch" : "Create Batch"}
                </Button>
              </DialogFooter>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ROSTER & WAITLIST MODAL */}
      <Dialog open={isRosterOpen} onOpenChange={setIsRosterOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Users className="h-5 w-5 text-purple-600" />
              Roster & Waitlist: {rosterBatch?.title}
            </DialogTitle>
            <DialogDescription>
              Capacity: Minimum {rosterBatch?.minStudents || 3} students (Quorum), Maximum {rosterBatch?.maxStudents || 5} students.
            </DialogDescription>
          </DialogHeader>

          {rosterBatch && (
            <div className="space-y-6 py-2 text-xs">
              {/* Enrolled Students */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-foreground text-sm flex items-center gap-1.5">
                    <CheckCircle className="h-4 w-4 text-emerald-600" />
                    Enrolled Students ({rosterBatch.enrolledStudents?.filter(s => s.subscriptionStatus === "active").length || 0} / {rosterBatch.maxStudents})
                  </h4>
                  <Badge variant="outline" className="font-bold text-xs bg-emerald-50 text-emerald-700 border-emerald-300">
                    Monthly Subscriptions
                  </Badge>
                </div>

                {rosterBatch.enrolledStudents?.filter(s => s.subscriptionStatus === "active").length === 0 ? (
                  <p className="text-muted-foreground p-3 border rounded-lg bg-secondary/10">No students currently enrolled in this batch.</p>
                ) : (
                  <div className="border rounded-xl overflow-hidden">
                    <Table>
                      <TableHeader className="bg-secondary/40">
                        <TableRow>
                          <TableHead className="text-xs">Student Name</TableHead>
                          <TableHead className="text-xs">Email / Phone</TableHead>
                          <TableHead className="text-xs">Subscription Cycle</TableHead>
                          <TableHead className="text-xs">Status</TableHead>
                          <TableHead className="text-right text-xs">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rosterBatch.enrolledStudents?.filter(student => student.subscriptionStatus === "active").map(student => (
                          <TableRow key={student._id}>
                            <TableCell className="font-bold text-foreground">{student.studentName}</TableCell>
                            <TableCell className="text-muted-foreground">
                              {student.studentEmail}
                              {student.studentPhone ? ` • ${student.studentPhone}` : ""}
                            </TableCell>
                            <TableCell>
                              <span className="font-medium">
                                {student.subscriptionEndDate ? new Date(student.subscriptionEndDate).toLocaleDateString() : "Active"}
                              </span>
                            </TableCell>
                            <TableCell>
                              <Badge className={student.subscriptionStatus === "active" ? "bg-emerald-600 text-white" : "bg-rose-500 text-white"}>
                                {student.subscriptionStatus}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleRefund(student.studentId, student.studentName)}
                                className="h-7 text-xs text-rose-600 border-rose-200 hover:bg-rose-50"
                              >
                                Refund
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>

              {/* Waitlist Section */}
              <div className="space-y-2 pt-2 border-t">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-foreground text-sm flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-amber-500" />
                    Waitlist Queue ({rosterBatch.waitlist?.filter(w => w.status === "waiting").length || 0})
                  </h4>
                  <span className="text-[11px] text-muted-foreground">Automatically queued once batch hits 5 students</span>
                </div>

                {rosterBatch.waitlist?.length === 0 ? (
                  <p className="text-muted-foreground p-3 border rounded-lg bg-secondary/10">No students on waitlist.</p>
                ) : (
                  <div className="border rounded-xl overflow-hidden">
                    <Table>
                      <TableHeader className="bg-secondary/40">
                        <TableRow>
                          <TableHead className="text-xs">Waitlist Student</TableHead>
                          <TableHead className="text-xs">Contact</TableHead>
                          <TableHead className="text-xs">Joined At</TableHead>
                          <TableHead className="text-xs">Status</TableHead>
                          <TableHead className="text-right text-xs">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rosterBatch.waitlist?.map(wait => (
                          <TableRow key={wait._id}>
                            <TableCell className="font-bold text-foreground">{wait.studentName}</TableCell>
                            <TableCell className="text-muted-foreground">
                              {wait.studentEmail} {wait.studentPhone ? `• ${wait.studentPhone}` : ""}
                            </TableCell>
                            <TableCell>{new Date(wait.joinedAt).toLocaleDateString()}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-amber-700 bg-amber-50 border-amber-300">
                                {wait.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right space-x-1.5">
                              {wait.status === "waiting" && (
                                <Button
                                  size="sm"
                                  onClick={() => handlePromoteWaitlist(wait.studentId)}
                                  className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                                >
                                  Promote
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleRemoveWaitlist(wait.studentId)}
                                className="h-7 text-xs text-rose-600 hover:bg-rose-50"
                              >
                                Remove
                              </Button>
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
        </DialogContent>
      </Dialog>

      {/* STUDY MATERIALS MODAL */}
      <Dialog open={isMaterialsOpen} onOpenChange={setIsMaterialsOpen}>
        <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-600" />
              Study Materials: {materialsBatch?.title}
            </DialogTitle>
            <DialogDescription>Upload and share lesson notes, practice problem sheets, and reference PDFs.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs">
            {/* Add material form */}
            <form onSubmit={handleAddMaterial} className="p-3.5 bg-secondary/30 rounded-xl border space-y-2.5">
              <span className="font-bold text-foreground text-xs block">Add New Document / Study Material</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Input
                  placeholder="Material Title (e.g. Chapter 4 Practice Problems)"
                  value={newMaterial.title}
                  onChange={e => setNewMaterial({ ...newMaterial, title: e.target.value })}
                  required
                  className="text-xs h-8"
                />
                <Input
                  placeholder="File URL or Google Drive Link"
                  value={newMaterial.fileUrl}
                  onChange={e => setNewMaterial({ ...newMaterial, fileUrl: e.target.value })}
                  required
                  className="text-xs h-8"
                />
              </div>
              <Input
                placeholder="Optional brief notes or instructions for students..."
                value={newMaterial.description}
                onChange={e => setNewMaterial({ ...newMaterial, description: e.target.value })}
                className="text-xs h-8"
              />
              <div className="flex justify-end">
                <Button type="submit" disabled={materialSubmitting} size="sm" className="h-8 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white gap-1">
                  <Upload className="h-3.5 w-3.5" /> Upload Material
                </Button>
              </div>
            </form>

            {/* List of current materials */}
            <div className="space-y-2">
              <span className="font-bold text-foreground text-xs block">Current Materials ({materialsBatch?.studyMaterials?.length || 0})</span>
              {materialsBatch?.studyMaterials?.length === 0 ? (
                <p className="text-muted-foreground p-3 border rounded-lg bg-secondary/10">No study materials added yet.</p>
              ) : (
                <div className="space-y-2">
                  {materialsBatch?.studyMaterials?.map(mat => (
                    <div key={mat._id} className="p-3 bg-card border rounded-xl flex items-center justify-between gap-3 shadow-xs">
                      <div className="space-y-0.5">
                        <div className="font-bold text-foreground text-xs flex items-center gap-1.5">
                          <FileText className="h-4 w-4 text-blue-500" />
                          {mat.title}
                        </div>
                        {mat.description && <p className="text-[11px] text-muted-foreground">{mat.description}</p>}
                        <div className="text-[10px] text-muted-foreground">Uploaded on {new Date(mat.uploadedAt).toLocaleDateString()}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button asChild size="sm" variant="outline" className="h-7 text-xs gap-1">
                          <a href={mat.fileUrl} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-3 w-3" /> View / Download
                          </a>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteMaterial(mat._id)}
                          className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ATTENDANCE MODAL */}
      <Dialog open={isAttendanceOpen} onOpenChange={setIsAttendanceOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-emerald-600" />
              Batch Attendance: {attendanceBatch?.title}
            </DialogTitle>
            <DialogDescription>Mark and track attendance for enrolled students during weekly class sessions.</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveAttendance} className="space-y-4 py-2 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-secondary/20 rounded-xl border">
              <div className="space-y-1">
                <Label className="font-bold">Class Session Date *</Label>
                <Input
                  type="date"
                  value={attendanceDate}
                  onChange={e => setAttendanceDate(e.target.value)}
                  required
                  className="text-xs h-8 bg-background"
                />
              </div>
              <div className="space-y-1">
                <Label className="font-bold">Topic Covered in Class</Label>
                <Input
                  placeholder="e.g. Newton's laws of motion & numerical problems"
                  value={attendanceTopic}
                  onChange={e => setAttendanceTopic(e.target.value)}
                  className="text-xs h-8 bg-background"
                />
              </div>
            </div>

            {/* Student attendance radio list */}
            <div className="space-y-2">
              <span className="font-bold text-foreground text-xs block">Enrolled Student Roster</span>
              {attendanceBatch?.enrolledStudents?.length === 0 ? (
                <p className="text-muted-foreground p-3 border rounded-lg bg-secondary/10">No students enrolled to take attendance.</p>
              ) : (
                <div className="border rounded-xl overflow-hidden">
                  <Table>
                    <TableHeader className="bg-secondary/40">
                      <TableRow>
                        <TableHead className="text-xs">Student Name</TableHead>
                        <TableHead className="text-xs text-center">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {attendanceBatch?.enrolledStudents?.map(s => (
                        <TableRow key={s.studentId}>
                          <TableCell className="font-bold text-foreground">{s.studentName}</TableCell>
                          <TableCell className="text-center">
                            <div className="inline-flex rounded-lg border p-1 bg-secondary/20 gap-1">
                              {(["Present", "Absent", "Late", "Excused"] as const).map(status => (
                                <button
                                  key={status}
                                  type="button"
                                  onClick={() => setAttendanceRecords({ ...attendanceRecords, [s.studentId]: status })}
                                  className={`px-2.5 py-1 text-xs rounded-md font-semibold transition-all ${
                                    attendanceRecords[s.studentId] === status
                                      ? status === "Present"
                                        ? "bg-emerald-600 text-white shadow-xs"
                                        : status === "Absent"
                                        ? "bg-rose-600 text-white shadow-xs"
                                        : "bg-amber-600 text-white shadow-xs"
                                      : "text-muted-foreground hover:bg-secondary/40"
                                  }`}
                                >
                                  {status}
                                </button>
                              ))}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsAttendanceOpen(false)} disabled={attendanceSubmitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={attendanceSubmitting} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                {attendanceSubmitting ? "Saving..." : "Save Attendance"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminBatchManager;

