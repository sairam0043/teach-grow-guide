import React, { useState, useEffect } from "react";
import axios from "axios";
import {
  Users,
  Video,
  Calendar,
  Clock,
  BookOpen,
  CheckCircle,
  AlertCircle,
  FileText,
  Upload,
  UserCheck,
  PlusCircle,
  ExternalLink,
  Trash2,
  RefreshCw
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/sonner";
import API_URL from "@/config/api";
import { useAuth } from "@/contexts/AuthContext";

interface TutorBatchDashboardProps {
  tutorId: string;
  tutorName: string;
}

const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const TutorBatchDashboard: React.FC<TutorBatchDashboardProps> = ({
  tutorId,
  tutorName
}) => {
  const { session } = useAuth();
  const authToken = (session as { token?: string } | null)?.token;
  const authConfig = authToken ? { headers: { Authorization: `Bearer ${authToken}` } } : {};
  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isCreatingBatch, setIsCreatingBatch] = useState(false);
  const [newBatch, setNewBatch] = useState({
    title: "",
    standard: "Class 10",
    board: "CBSE",
    subject: "",
    description: "",
    monthlyFee: 1499,
    schedule: [
      { dayOfWeek: "Tuesday", startTime: "18:00" },
      { dayOfWeek: "Thursday", startTime: "18:00" }
    ]
  });

  // Attendance Dialog State
  const [attendanceBatch, setAttendanceBatch] = useState<any | null>(null);
  const [isAttendanceOpen, setIsAttendanceOpen] = useState<boolean>(false);
  const [attendanceDate, setAttendanceDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [attendanceTopic, setAttendanceTopic] = useState<string>("");
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, "Present" | "Absent" | "Late" | "Excused">>({});
  const [attendanceSubmitting, setAttendanceSubmitting] = useState<boolean>(false);

  // Study Materials Dialog State
  const [materialsBatch, setMaterialsBatch] = useState<any | null>(null);
  const [isMaterialsOpen, setIsMaterialsOpen] = useState<boolean>(false);
  const [newMaterial, setNewMaterial] = useState({ title: "", description: "", fileUrl: "", fileType: "pdf" });
  const [materialSubmitting, setMaterialSubmitting] = useState<boolean>(false);

  const fetchTutorBatches = async () => {
    if (!tutorId) return;
    try {
      setLoading(true);
      const res = await axios.get(`${API_URL}/batches/tutor/${tutorId}`, authConfig);
      setBatches(Array.isArray(res.data) ? res.data : []);
    } catch (err: any) {
      console.error("Error fetching tutor batches:", err);
      toast.error(err.response?.data?.message || "Failed to load assigned batches");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTutorBatches();
  }, [tutorId, authToken]);

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const uniqueSlots = new Set(newBatch.schedule.map(slot => `${slot.dayOfWeek}-${slot.startTime}`));
    if (newBatch.schedule.length < 2 || uniqueSlots.size !== newBatch.schedule.length) {
      toast.error("Add at least two different weekly class times.");
      return;
    }

    const schedule = newBatch.schedule.map(slot => {
      const [hours, minutes] = slot.startTime.split(":").map(Number);
      const endMinutes = (hours * 60 + minutes + 60) % (24 * 60);
      return {
        ...slot,
        endTime: `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`,
        timezone: "Asia/Kolkata"
      };
    });

    setIsCreatingBatch(true);
    try {
      await axios.post(`${API_URL}/batches`, {
        title: newBatch.title.trim(),
        standard: newBatch.standard,
        board: newBatch.board,
        subject: newBatch.subject.trim(),
        description: newBatch.description.trim(),
        pricing: { monthlyFee: Number(newBatch.monthlyFee), currency: "INR" },
        schedule
      }, authConfig);
      toast.success("Group class submitted. It will appear to students after admin approval.");
      setIsCreateOpen(false);
      setNewBatch({
        title: "",
        standard: "Class 10",
        board: "CBSE",
        subject: "",
        description: "",
        monthlyFee: 1499,
        schedule: [
          { dayOfWeek: "Tuesday", startTime: "18:00" },
          { dayOfWeek: "Thursday", startTime: "18:00" }
        ]
      });
      await fetchTutorBatches();
    } catch (err: unknown) {
      const message = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message
        : undefined;
      toast.error(message || "Failed to submit group class");
    } finally {
      setIsCreatingBatch(false);
    }
  };

  const openAttendance = (batch: any) => {
    setAttendanceBatch(batch);
    setAttendanceDate(new Date().toISOString().split("T")[0]);
    setAttendanceTopic("");
    const initial: Record<string, "Present" | "Absent" | "Late" | "Excused"> = {};
    (batch.enrolledStudents || []).forEach((s: any) => {
      initial[s.studentId] = "Present";
    });
    setAttendanceRecords(initial);
    setIsAttendanceOpen(true);
  };

  const handleSaveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attendanceBatch) return;
    if (!attendanceDate) {
      toast.error("Please select a date");
      return;
    }

    const studentRecords = (attendanceBatch.enrolledStudents || []).map((s: any) => ({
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
      toast.success("Attendance logged successfully for your batch!");
      setIsAttendanceOpen(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to save attendance");
    } finally {
      setAttendanceSubmitting(false);
    }
  };

  const openMaterials = (batch: any) => {
    setMaterialsBatch(batch);
    setNewMaterial({ title: "", description: "", fileUrl: "", fileType: "pdf" });
    setIsMaterialsOpen(true);
  };

  const handleAddMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!materialsBatch) return;
    if (!newMaterial.title.trim() || !newMaterial.fileUrl.trim()) {
      toast.error("Please enter a title and file link");
      return;
    }

    setMaterialSubmitting(true);
    try {
      const res = await axios.post(`${API_URL}/batches/${materialsBatch._id}/study-materials`, {
        title: newMaterial.title,
        description: newMaterial.description,
        fileUrl: newMaterial.fileUrl,
        fileType: newMaterial.fileType,
        uploadedBy: tutorName || "Tutor"
      });
      toast.success("Study material uploaded for the batch!");
      setMaterialsBatch((prev: any) => prev ? { ...prev, studyMaterials: res.data.studyMaterials } : null);
      setNewMaterial({ title: "", description: "", fileUrl: "", fileType: "pdf" });
      fetchTutorBatches();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to upload study material");
    } finally {
      setMaterialSubmitting(false);
    }
  };

  const handleDeleteMaterial = async (materialId: string) => {
    if (!materialsBatch) return;
    try {
      const res = await axios.delete(`${API_URL}/batches/${materialsBatch._id}/study-materials/${materialId}`);
      toast.success("Study material deleted.");
      setMaterialsBatch((prev: any) => prev ? { ...prev, studyMaterials: res.data.studyMaterials } : null);
      fetchTutorBatches();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to delete material");
    }
  };

  if (loading) {
    return (
      <Card className="border border-border/60">
        <CardContent className="p-12 text-center text-muted-foreground">
          Loading your assigned group batch classes...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <Card className="border-border/60 shadow-md overflow-hidden">
        <CardHeader className="bg-gradient-to-r from-purple-500/10 via-indigo-500/5 to-transparent border-b pb-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <CardTitle className="text-xl flex items-center gap-2 font-bold text-foreground">
                <Users className="h-5 w-5 text-purple-600" />
                My Assigned Group Batches ({batches.length})
              </CardTitle>
              <CardDescription>
                Lead small group interactive sessions (3–5 students) according to each batch's weekly schedule (60 minutes per class).
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={() => setIsCreateOpen(true)} className="gap-1 h-9 bg-purple-600 hover:bg-purple-700">
                <PlusCircle className="h-3.5 w-3.5" /> Create Group Class
              </Button>
              <Button variant="outline" size="sm" onClick={fetchTutorBatches} className="gap-1 h-9">
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {batches.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed space-y-2">
              <Users className="mx-auto h-12 w-12 opacity-30 text-purple-600" />
              <h4 className="text-base font-bold text-foreground">No Group Batches Assigned Yet</h4>
              <p className="text-xs max-w-md mx-auto">
                Platform administrators assign batches to verified educators based on your subjects and availability. Once assigned, your batches and student rosters will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {batches.map(batch => {
                const activeStudents = (batch.enrolledStudents || []).filter((s: any) => s.subscriptionStatus === "active");

                return (
                  <div key={batch._id} className="p-5 sm:p-6 bg-card border rounded-2xl shadow-sm space-y-4 hover:shadow-md transition-shadow">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-extrabold text-lg text-foreground">{batch.title}</h3>
                          <Badge variant="outline" className="font-bold text-xs bg-purple-50 text-purple-700 border-purple-200">
                            {batch.standard} • {batch.board}
                          </Badge>
                          {batch.approvalStatus === "pending" ? (
                            <Badge className="bg-amber-500 text-white text-[10px] font-bold">Awaiting admin approval</Badge>
                          ) : batch.approvalStatus === "rejected" ? (
                            <Badge variant="destructive" className="text-[10px] font-bold">Rejected</Badge>
                          ) : (
                            <Badge className="bg-emerald-600 text-white text-[10px] font-bold">
                              {activeStudents.length} / {batch.maxStudents} Students
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          Subject: <strong className="text-foreground">{batch.subject}</strong>
                        </p>
                      </div>

                      {batch.approvalStatus !== "pending" && batch.approvalStatus !== "rejected" && <div className="flex items-center gap-2">
                        {batch.meetingLink ? (
                          <Button asChild size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5 shadow-md">
                            <a href={batch.meetingLink} target="_blank" rel="noopener noreferrer">
                              <Video className="h-4 w-4" /> Start Class (Google Meet)
                            </a>
                          </Button>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground text-xs">
                            No meeting link set
                          </Badge>
                        )}
                      </div>}
                    </div>

                    {batch.approvalStatus === "pending" ? (
                      <p className="text-sm text-amber-700 dark:text-amber-300">
                        Your submission is under review and will be listed to students once approved by an administrator.
                      </p>
                    ) : batch.approvalStatus === "rejected" ? (
                      <p className="text-sm text-destructive">
                        This group class was not approved. {batch.approvalReason || "Please contact the platform administrator for details."}
                      </p>
                    ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                      {/* Weekly Schedule */}
                      <div className="p-3.5 bg-secondary/15 rounded-xl border space-y-1.5 md:col-span-1">
                        <span className="font-bold text-foreground flex items-center gap-1.5">
                          <Calendar className="h-4 w-4 text-primary" /> 2 Classes / Week (60m)
                        </span>
                        <div className="space-y-1">
                          {batch.schedule?.map((slot: any, i: number) => (
                            <div key={i} className="text-foreground text-[11px] font-semibold">
                              • {slot.dayOfWeek}: {slot.startTime} – {slot.endTime}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Enrolled Students Roster */}
                      <div className="p-3.5 bg-secondary/15 rounded-xl border space-y-1.5 md:col-span-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-foreground flex items-center gap-1.5">
                            <Users className="h-4 w-4 text-purple-600" /> Student Roster ({activeStudents.length})
                          </span>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openAttendance(batch)}
                              className="h-7 text-xs font-bold text-emerald-700 bg-emerald-50 border-emerald-300 hover:bg-emerald-100 gap-1"
                            >
                              <UserCheck className="h-3.5 w-3.5" /> Mark Attendance
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openMaterials(batch)}
                              className="h-7 text-xs font-bold text-blue-700 bg-blue-50 border-blue-300 hover:bg-blue-100 gap-1"
                            >
                              <FileText className="h-3.5 w-3.5" /> Study Materials ({batch.studyMaterials?.length || 0})
                            </Button>
                          </div>
                        </div>

                        {activeStudents.length === 0 ? (
                          <p className="text-[11px] text-muted-foreground italic">No students enrolled in this batch yet.</p>
                        ) : (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {activeStudents.map((s: any) => (
                              <Badge key={s.studentId} variant="secondary" className="px-2.5 py-1 text-xs font-semibold">
                                {s.studentName} {s.studentPhone ? `(${s.studentPhone})` : ""}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create a Group Class</DialogTitle>
            <DialogDescription>
              Submit your class details for admin review. Students can discover and enroll only after approval.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateBatch} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="tutor-batch-title">Class title</Label>
              <Input
                id="tutor-batch-title"
                required
                value={newBatch.title}
                onChange={e => setNewBatch({ ...newBatch, title: e.target.value })}
                placeholder="e.g. Class 10 Mathematics - Algebra"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tutor-batch-standard">Class / grade</Label>
                <select
                  id="tutor-batch-standard"
                  value={newBatch.standard}
                  onChange={e => setNewBatch({ ...newBatch, standard: e.target.value })}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {["Class 8", "Class 9", "Class 10", "Class 11", "Class 12"].map(standard => (
                    <option key={standard} value={standard}>{standard}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tutor-batch-board">Board</Label>
                <select
                  id="tutor-batch-board"
                  value={newBatch.board}
                  onChange={e => setNewBatch({ ...newBatch, board: e.target.value })}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {["CBSE", "ICSE / ISC", "State Board", "IGCSE / Cambridge", "IB", "Other"].map(board => (
                    <option key={board} value={board}>{board}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tutor-batch-subject">Subject</Label>
                <Input
                  id="tutor-batch-subject"
                  required
                  value={newBatch.subject}
                  onChange={e => setNewBatch({ ...newBatch, subject: e.target.value })}
                  placeholder="Mathematics"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tutor-batch-fee">Monthly fee (INR)</Label>
                <Input
                  id="tutor-batch-fee"
                  type="number"
                  min="1"
                  required
                  value={newBatch.monthlyFee}
                  onChange={e => setNewBatch({ ...newBatch, monthlyFee: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tutor-batch-description">Class description</Label>
              <Textarea
                id="tutor-batch-description"
                rows={3}
                value={newBatch.description}
                onChange={e => setNewBatch({ ...newBatch, description: e.target.value })}
                placeholder="Topics, learning goals, and class expectations"
              />
            </div>
            <div className="space-y-3 rounded-lg border p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <Label>Weekly schedule</Label>
                  <p className="text-xs text-muted-foreground">At least 2 weekly classes, 60 minutes each.</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const dayOfWeek = WEEK_DAYS.find(day => !newBatch.schedule.some(slot => slot.dayOfWeek === day)) || "Monday";
                    setNewBatch({
                      ...newBatch,
                      schedule: [...newBatch.schedule, { dayOfWeek, startTime: "18:00" }]
                    });
                  }}
                >
                  <PlusCircle className="mr-1 h-4 w-4" /> Add day
                </Button>
              </div>
              {newBatch.schedule.map((slot, index) => (
                <div key={index} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                  <div className="space-y-1">
                    <Label htmlFor={`tutor-batch-day-${index}`}>Day</Label>
                    <select
                      id={`tutor-batch-day-${index}`}
                      value={slot.dayOfWeek}
                      onChange={e => setNewBatch({
                        ...newBatch,
                        schedule: newBatch.schedule.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, dayOfWeek: e.target.value } : item
                        )
                      })}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    >
                      {WEEK_DAYS.map(day => <option key={day} value={day}>{day}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`tutor-batch-time-${index}`}>Start time</Label>
                    <Input
                      id={`tutor-batch-time-${index}`}
                      type="time"
                      required
                      value={slot.startTime}
                      onChange={e => setNewBatch({
                        ...newBatch,
                        schedule: newBatch.schedule.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, startTime: e.target.value } : item
                        )
                      })}
                    />
                  </div>
                  {newBatch.schedule.length > 2 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove weekly class ${index + 1}`}
                      onClick={() => setNewBatch({
                        ...newBatch,
                        schedule: newBatch.schedule.filter((_, itemIndex) => itemIndex !== index)
                      })}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isCreatingBatch}>
                Cancel
              </Button>
              <Button type="submit" disabled={isCreatingBatch}>
                {isCreatingBatch ? "Submitting..." : "Submit for approval"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ATTENDANCE MODAL */}
      <Dialog open={isAttendanceOpen} onOpenChange={setIsAttendanceOpen}>
        <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-emerald-600" />
              Mark Attendance: {attendanceBatch?.title}
            </DialogTitle>
            <DialogDescription>Record student presence and topic covered during today's class session.</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveAttendance} className="space-y-4 py-2 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-secondary/20 rounded-xl border">
              <div className="space-y-1">
                <Label className="font-bold">Class Date *</Label>
                <Input
                  type="date"
                  value={attendanceDate}
                  onChange={e => setAttendanceDate(e.target.value)}
                  required
                  className="text-xs h-8 bg-background"
                />
              </div>
              <div className="space-y-1">
                <Label className="font-bold">Topic Covered</Label>
                <Input
                  placeholder="e.g. Thermodynamics and heat transfer equations"
                  value={attendanceTopic}
                  onChange={e => setAttendanceTopic(e.target.value)}
                  className="text-xs h-8 bg-background"
                />
              </div>
            </div>

            {/* Student attendance radio list */}
            <div className="space-y-2">
              <span className="font-bold text-foreground text-xs block">Enrolled Students</span>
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
                      {attendanceBatch?.enrolledStudents?.map((s: any) => (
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

      {/* STUDY MATERIALS MODAL */}
      <Dialog open={isMaterialsOpen} onOpenChange={setIsMaterialsOpen}>
        <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-600" />
              Batch Materials: {materialsBatch?.title}
            </DialogTitle>
            <DialogDescription>Share PDF notes, problem sets, and syllabus guides with your batch students.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs">
            <form onSubmit={handleAddMaterial} className="p-3.5 bg-secondary/30 rounded-xl border space-y-2.5">
              <span className="font-bold text-foreground text-xs block">Upload New Document / Resource Link</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Input
                  placeholder="Material Title (e.g. Chapter 1 Notes)"
                  value={newMaterial.title}
                  onChange={e => setNewMaterial({ ...newMaterial, title: e.target.value })}
                  required
                  className="text-xs h-8"
                />
                <Input
                  placeholder="Document URL / Google Drive link"
                  value={newMaterial.fileUrl}
                  onChange={e => setNewMaterial({ ...newMaterial, fileUrl: e.target.value })}
                  required
                  className="text-xs h-8"
                />
              </div>
              <Input
                placeholder="Optional description or chapter hints..."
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

            <div className="space-y-2">
              <span className="font-bold text-foreground text-xs block">Current Materials ({materialsBatch?.studyMaterials?.length || 0})</span>
              {materialsBatch?.studyMaterials?.length === 0 ? (
                <p className="text-muted-foreground p-3 border rounded-lg bg-secondary/10">No study materials added yet.</p>
              ) : (
                <div className="space-y-2">
                  {materialsBatch?.studyMaterials?.map((mat: any) => (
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
                            <ExternalLink className="h-3 w-3" /> View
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
    </div>
  );
};

export default TutorBatchDashboard;

