import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { CalendarClock, Download, FileText, GraduationCap, Layers3, Loader2, Plus, RefreshCw, Search, Users } from "lucide-react";
import { toast } from "@/components/ui/sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import PageLayout from "@/components/layout/PageLayout";
import { useAuth } from "@/contexts/AuthContext";
import API_URL from "@/config/api";
import { resolveAssetUrl } from "@/lib/assetUrl";

type Student = {
  _id: string;
  full_name: string;
  email: string;
  phone?: string;
  student_name?: string;
  student_class?: string;
  student_board?: string;
  student_state?: string;
  student_or_parent?: string;
  interested_subject?: string;
  subject_interests?: string[];
  heard_about_us?: string;
  referralCode?: string;
  usedReferralCode?: string;
  marketingRefCode?: string;
  createdAt: string;
};

type Tutor = {
  _id: string;
  userId?: { email?: string; phone?: string; timezone?: string; createdAt?: string };
  name: string;
  photo?: string;
  verificationDocument?: string;
  category: string;
  mode: string;
  qualification?: string;
  rating?: number;
  reviewCount?: number;
  experience?: number;
  city?: string;
  pincode?: string;
  address?: string;
  googleMapsUrl?: string;
  googleMeetLink?: string;
  bio?: string;
  subjects?: string[];
  languages?: string[];
  classesTaught?: string[];
  boardsTaught?: string[];
  hourlyRate?: number;
  subjectRates?: Array<{ subject: string; rate: number }>;
  status: string;
  isVerified?: boolean;
  rejectionReason?: string;
  hearAboutUs?: string;
  featured?: boolean;
  timezone?: string;
  availableTimings?: string[];
  availability?: Array<{ day: string; startTime: string; endTime: string }>;
  demoSlots?: Array<{ date: string; time: string; available: boolean }>;
  workExperience?: Array<{ role: string; company: string; duration: string; description?: string }>;
  introVideo?: { url?: string; title?: string; provider?: string };
  mediaGallery?: { videos?: Array<{ url: string; title?: string }>; images?: Array<{ url: string; caption?: string }> };
  hasVideoFeature?: boolean;
  referralCode?: string;
  createdAt: string;
};

type EnrolledStudent = {
  studentName: string;
  studentEmail: string;
  studentPhone?: string;
  enrolledAt: string;
  subscriptionStatus: string;
};

type Group = {
  _id: string;
  title: string;
  standard: string;
  board: string;
  subject: string;
  tutorName: string;
  tutorEmail?: string;
  tutorId?: { name?: string; status?: string };
  pricing?: { monthlyFee?: number; currency?: string };
  schedule: Array<{ dayOfWeek: string; startTime: string; endTime: string }>;
  status: string;
  startDate: string;
  createdAt: string;
  enrolledStudents: EnrolledStudent[];
};

type Overview = { students: Student[]; tutors: Tutor[]; groups: Group[] };

const EMPTY_OVERVIEW: Overview = { students: [], tutors: [], groups: [] };
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const coordinatorAuthConfig = () => {
  const token = localStorage.getItem("auth_token");
  return { headers: { Authorization: `Bearer ${token}` } };
};

const getErrorMessage = (error: unknown, fallback: string) => (
  axios.isAxiosError<{ message?: string }>(error) ? error.response?.data?.message || fallback : fallback
);

const formatDate = (value?: string) => {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not available"
    : `${date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })} IST`;
};

const getTodayDate = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const downloadCsv = (filename: string, rows: string[][]) => {
  const contents = rows
    .map((row) => row.map((value) => `"${value.replace(/"/g, '""')}"`).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(new Blob([contents], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

const CoordinatorDashboard = () => {
  const { user } = useAuth();
  const [overview, setOverview] = useState<Overview>(EMPTY_OVERVIEW);
  const [loading, setLoading] = useState(true);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [isGroupFormOpen, setIsGroupFormOpen] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [tutorSearch, setTutorSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [selectedTutor, setSelectedTutor] = useState<Tutor | null>(null);
  const [selectedTutorId, setSelectedTutorId] = useState("");
  const [accountForm, setAccountForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    password: "",
    student_class: "",
    student_board: "",
  });
  const [groupForm, setGroupForm] = useState({
    title: "",
    standard: "Class 10",
    board: "CBSE",
    subject: "",
    monthlyFee: "1499",
    minStudents: "3",
    maxStudents: "5",
    startDate: getTodayDate(),
    firstDay: "Tuesday",
    firstStart: "18:00",
    firstEnd: "19:00",
    secondDay: "Thursday",
    secondStart: "18:00",
    secondEnd: "19:00",
    description: "",
  });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_URL}/dashboard/coordinator/overview`, coordinatorAuthConfig());
      setOverview(response.data);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Unable to load coordinator dashboard"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const submitAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreatingAccount(true);
    try {
      await axios.post(`${API_URL}/dashboard/coordinator/accounts`, accountForm, coordinatorAuthConfig());
      toast.success("Student account created");
      setAccountForm({
        full_name: "",
        email: "",
        phone: "",
        password: "",
        student_class: "",
        student_board: "",
      });
      await loadOverview();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Unable to create student account"));
    } finally {
      setCreatingAccount(false);
    }
  };

  const submitGroup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreatingGroup(true);
    try {
      const schedule = [
        { dayOfWeek: groupForm.firstDay, startTime: groupForm.firstStart, endTime: groupForm.firstEnd },
        { dayOfWeek: groupForm.secondDay, startTime: groupForm.secondStart, endTime: groupForm.secondEnd },
      ];
      await axios.post(
        `${API_URL}/dashboard/coordinator/groups`,
        {
          title: groupForm.title,
          standard: groupForm.standard,
          board: groupForm.board,
          subject: groupForm.subject,
          monthlyFee: Number(groupForm.monthlyFee),
          minStudents: Number(groupForm.minStudents),
          maxStudents: Number(groupForm.maxStudents),
          startDate: groupForm.startDate,
          schedule,
          tutorId: selectedTutorId || undefined,
          description: groupForm.description,
        },
        coordinatorAuthConfig(),
      );
      toast.success("Group created");
      setIsGroupFormOpen(false);
      setGroupForm((current) => ({ ...current, title: "", subject: "", description: "" }));
      await loadOverview();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Unable to create group"));
    } finally {
      setCreatingGroup(false);
    }
  };

  const approvedTutors = overview.tutors.filter((tutor) => tutor.status === "approved");
  const filteredStudents = useMemo(() => {
    const query = studentSearch.trim().toLowerCase();
    return [...overview.students]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((student) => !query || [
        student.full_name,
        student.student_name,
        student.email,
        student.phone,
        student.student_class,
        student.student_board,
        student.student_state,
        student.interested_subject,
        student.heard_about_us,
        student.referralCode,
        student.usedReferralCode,
        student.marketingRefCode,
      ].some((value) => value?.toLowerCase().includes(query)));
  }, [overview.students, studentSearch]);
  const filteredTutors = useMemo(() => {
    const query = tutorSearch.trim().toLowerCase();
    return [...overview.tutors]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((tutor) => !query || [
        tutor.name,
        tutor.userId?.email,
        tutor.userId?.phone,
        tutor.category,
        tutor.mode,
        tutor.city,
        tutor.pincode,
        tutor.subjects?.join(" "),
        tutor.boardsTaught?.join(" "),
        tutor.classesTaught?.join(" "),
        tutor.status,
      ].some((value) => value?.toLowerCase().includes(query)));
  }, [overview.tutors, tutorSearch]);

  return (
    <PageLayout>
      <main className="container mx-auto space-y-6 px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Coordinator dashboard</p>
            <h1 className="text-3xl font-bold">Welcome, {user?.full_name || "Coordinator"}</h1>
          </div>
          <Button variant="outline" onClick={loadOverview} disabled={loading}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Refresh
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <SummaryCard icon={<Users className="h-5 w-5" />} label="Student accounts" value={overview.students.length} />
          <SummaryCard icon={<GraduationCap className="h-5 w-5" />} label="Tutors" value={overview.tutors.length} />
          <SummaryCard icon={<Layers3 className="h-5 w-5" />} label="Groups" value={overview.groups.length} />
        </div>

        <Tabs defaultValue="groups" className="space-y-5">
          <TabsList className="flex h-auto flex-wrap">
            <TabsTrigger value="groups">Groups</TabsTrigger>
            <TabsTrigger value="students">Student registrations</TabsTrigger>
            <TabsTrigger value="tutors">Tutor details</TabsTrigger>
            <TabsTrigger value="accounts">Create student account</TabsTrigger>
          </TabsList>

          <TabsContent value="groups" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">Group batches</h2>
                <p className="text-sm text-muted-foreground">Review existing groups or create a new scheduled batch.</p>
              </div>
              <Button onClick={() => setIsGroupFormOpen(true)}>
                <Plus className="mr-2 h-4 w-4" /> Create Batch
              </Button>
            </div>

            <Dialog open={isGroupFormOpen} onOpenChange={setIsGroupFormOpen}>
              <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
                <DialogHeader>
                  <DialogTitle>Create New Group Batch</DialogTitle>
                  <DialogDescription>Enter the group details and weekly class schedule.</DialogDescription>
                </DialogHeader>
                <form onSubmit={submitGroup} className="grid gap-4 py-2 md:grid-cols-2 xl:grid-cols-3">
                  <Field label="Group name"><Input required value={groupForm.title} onChange={(e) => setGroupForm({ ...groupForm, title: e.target.value })} /></Field>
                  <Field label="Class">
                    <select className="h-10 rounded-md border bg-background px-3 text-sm" value={groupForm.standard} onChange={(e) => setGroupForm({ ...groupForm, standard: e.target.value })}>
                      {["Class 8", "Class 9", "Class 10", "Class 11", "Class 12"].map((item) => <option key={item}>{item}</option>)}
                    </select>
                  </Field>
                  <Field label="Board"><Input required value={groupForm.board} onChange={(e) => setGroupForm({ ...groupForm, board: e.target.value })} /></Field>
                  <Field label="Subject"><Input required value={groupForm.subject} onChange={(e) => setGroupForm({ ...groupForm, subject: e.target.value })} /></Field>
                  <Field label="Approved tutor">
                    <select className="h-10 rounded-md border bg-background px-3 text-sm" value={selectedTutorId} onChange={(e) => setSelectedTutorId(e.target.value)}>
                      <option value="">Not assigned</option>
                      {approvedTutors.map((tutor) => <option key={tutor._id} value={tutor._id}>{tutor.name} · {tutor.subjects?.join(", ") || tutor.category}</option>)}
                    </select>
                  </Field>
                  <Field label="Monthly fee (INR)"><Input required type="number" min="0" value={groupForm.monthlyFee} onChange={(e) => setGroupForm({ ...groupForm, monthlyFee: e.target.value })} /></Field>
                  <Field label="Minimum students"><Input required type="number" min="1" max="10" value={groupForm.minStudents} onChange={(e) => setGroupForm({ ...groupForm, minStudents: e.target.value })} /></Field>
                  <Field label="Maximum students"><Input required type="number" min="1" max="10" value={groupForm.maxStudents} onChange={(e) => setGroupForm({ ...groupForm, maxStudents: e.target.value })} /></Field>
                  <Field label="Start date"><Input required type="date" value={groupForm.startDate} onChange={(e) => setGroupForm({ ...groupForm, startDate: e.target.value })} /></Field>
                  <div className="md:col-span-2 xl:col-span-3">
                    <p className="mb-2 flex items-center gap-2 text-sm font-medium"><CalendarClock className="h-4 w-4" />Weekly schedule (at least two sessions)</p>
                    <div className="grid gap-3 md:grid-cols-2">
                      {(["first", "second"] as const).map((slot) => {
                        const dayKey = slot === "first" ? "firstDay" : "secondDay";
                        const startKey = slot === "first" ? "firstStart" : "secondStart";
                        const endKey = slot === "first" ? "firstEnd" : "secondEnd";
                        return (
                          <div key={slot} className="grid grid-cols-3 gap-2">
                            <select className="h-10 rounded-md border bg-background px-2 text-sm" value={groupForm[dayKey]} onChange={(e) => setGroupForm({ ...groupForm, [dayKey]: e.target.value })}>
                              {DAYS.map((day) => <option key={day}>{day}</option>)}
                            </select>
                            <Input type="time" required value={groupForm[startKey]} onChange={(e) => setGroupForm({ ...groupForm, [startKey]: e.target.value })} />
                            <Input type="time" required value={groupForm[endKey]} onChange={(e) => setGroupForm({ ...groupForm, [endKey]: e.target.value })} />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="md:col-span-2 xl:col-span-3">
                    <Label htmlFor="group-description">Description</Label>
                    <Textarea id="group-description" value={groupForm.description} onChange={(e) => setGroupForm({ ...groupForm, description: e.target.value })} />
                  </div>
                  <div className="md:col-span-2 xl:col-span-3">
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" onClick={() => setIsGroupFormOpen(false)} disabled={creatingGroup}>
                        Cancel
                      </Button>
                      <Button type="submit" disabled={creatingGroup}>
                        {creatingGroup ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                        {creatingGroup ? "Creating..." : "Create Batch"}
                      </Button>
                    </div>
                  </div>
                </form>
              </DialogContent>
            </Dialog>

            <Card>
              <CardHeader><CardTitle>Groups and enrollments</CardTitle><CardDescription>Student enrollment timestamps are shown for each group.</CardDescription></CardHeader>
              <CardContent className="space-y-4">
                {loading ? <LoadingMessage /> : overview.groups.length === 0 ? <EmptyMessage text="No groups found." /> : overview.groups.map((group) => (
                  <div key={group._id} className="rounded-lg border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold">{group.title}</h3>
                        <p className="text-sm text-muted-foreground">{group.standard} · {group.board} · {group.subject}</p>
                        <p className="mt-1 text-sm">Tutor: {group.tutorName || group.tutorId?.name || "Not assigned"}{group.tutorEmail ? ` (${group.tutorEmail})` : ""}</p>
                        <p className="text-sm text-muted-foreground">Created {formatDate(group.createdAt)} · Starts {formatDate(group.startDate)}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="outline">{group.status}</Badge>
                        <Badge variant="secondary">{group.enrolledStudents?.length || 0} enrolled</Badge>
                        {group.pricing?.monthlyFee !== undefined && <Badge variant="outline">₹{group.pricing.monthlyFee}/month</Badge>}
                      </div>
                    </div>
                    {group.schedule?.length > 0 && <p className="mt-3 text-sm text-muted-foreground">Schedule: {group.schedule.map((slot) => `${slot.dayOfWeek} ${slot.startTime}–${slot.endTime}`).join(" · ")}</p>}
                    {group.enrolledStudents?.length > 0 && (
                      <div className="mt-3 overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead><tr className="border-b text-muted-foreground"><th className="py-2 pr-4">Student</th><th className="py-2 pr-4">Email</th><th className="py-2 pr-4">Enrolled</th><th className="py-2">Status</th></tr></thead>
                          <tbody>{group.enrolledStudents.map((student, index) => (
                            <tr className="border-b last:border-0" key={`${student.studentEmail}-${index}`}>
                              <td className="py-2 pr-4">{student.studentName}</td><td className="py-2 pr-4">{student.studentEmail}</td><td className="py-2 pr-4">{formatDate(student.enrolledAt)}</td><td className="py-2">{student.subscriptionStatus}</td>
                            </tr>
                          ))}</tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="students">
            <Card>
              <CardHeader className="border-b bg-secondary/20">
                <CardTitle>Registered Students</CardTitle>
                <CardDescription>Search the student list or select a student name to view their complete account details.</CardDescription>
                <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative w-full sm:max-w-sm">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={studentSearch}
                      onChange={(event) => setStudentSearch(event.target.value)}
                      placeholder="Search name, email, phone, board..."
                      className="pl-9"
                      disabled={loading}
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => downloadCsv("coordinator-students.csv", [
                      ["Student ID", "Full Name", "Email", "Phone", "Class", "Board", "State", "Interested Subject", "Registration Source", "Referral Code", "Registered At"],
                      ...filteredStudents.map((student) => [
                        student._id,
                        student.full_name,
                        student.email,
                        student.phone || "",
                        student.student_class || "",
                        student.student_board || "",
                        student.student_state || "",
                        student.interested_subject || student.subject_interests?.join("; ") || "",
                        student.heard_about_us || "",
                        student.usedReferralCode || student.marketingRefCode || "",
                        formatDate(student.createdAt),
                      ]),
                    ])}
                    disabled={filteredStudents.length === 0}
                  >
                    <Download className="mr-2 h-4 w-4" /> Export CSV
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {loading ? <LoadingMessage /> : overview.students.length === 0 ? <EmptyMessage text="No student accounts found." /> : filteredStudents.length === 0 ? <EmptyMessage text={`No students match "${studentSearch}".`} /> : (
                  <div className="overflow-x-auto">
                    <Table className="min-w-[1050px]">
                      <TableHeader className="bg-secondary/40">
                        <TableRow>
                          <TableHead>Student ID</TableHead>
                          <TableHead>Full name</TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead>Contact</TableHead>
                          <TableHead>Board / state</TableHead>
                          <TableHead>Interested subject</TableHead>
                          <TableHead>Source / referral</TableHead>
                          <TableHead className="text-right">Registered</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredStudents.map((student) => (
                          <TableRow key={student._id} className="hover:bg-secondary/20">
                            <TableCell className="font-mono text-xs text-muted-foreground">{student._id.slice(-8)}</TableCell>
                            <TableCell>
                              <button type="button" className="text-left font-semibold hover:text-primary hover:underline" onClick={() => setSelectedStudent(student)}>
                                {student.full_name || "—"}
                              </button>
                              {student.student_or_parent === "Parent" && student.student_name && <span className="block text-xs text-muted-foreground">Student: {student.student_name}</span>}
                              {student.student_class && <span className="block text-xs text-muted-foreground">{student.student_class}</span>}
                            </TableCell>
                            <TableCell>{student.email || "—"}</TableCell>
                            <TableCell>{student.phone || "—"}</TableCell>
                            <TableCell>{[student.student_board, student.student_state].filter(Boolean).join(" · ") || "—"}</TableCell>
                            <TableCell>{student.interested_subject || student.subject_interests?.join(", ") || "—"}</TableCell>
                            <TableCell>
                              <span className="block max-w-[190px] truncate" title={student.heard_about_us || ""}>{student.heard_about_us || "Direct"}</span>
                              {(student.usedReferralCode || student.marketingRefCode) && <Badge variant="outline" className="mt-1 font-mono">{student.usedReferralCode || student.marketingRefCode}</Badge>}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">{formatDate(student.createdAt)}</TableCell>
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
            <Card>
              <CardHeader className="border-b bg-secondary/20">
                <CardTitle>All Tutors</CardTitle>
                <CardDescription>Search the tutor directory or open a tutor to review their full profile and registration details.</CardDescription>
                <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative w-full sm:max-w-sm">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={tutorSearch}
                      onChange={(event) => setTutorSearch(event.target.value)}
                      placeholder="Search name, email, city, subject..."
                      className="pl-9"
                      disabled={loading}
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => downloadCsv("coordinator-tutors.csv", [
                      ["Tutor ID", "Name", "Email", "Phone", "Category", "City", "Subjects", "Status", "Verified", "Registered At"],
                      ...filteredTutors.map((tutor) => [
                        tutor._id,
                        tutor.name,
                        tutor.userId?.email || "",
                        tutor.userId?.phone || "",
                        tutor.category || "",
                        tutor.city || "",
                        tutor.subjects?.join("; ") || "",
                        tutor.status,
                        tutor.isVerified ? "Yes" : "No",
                        formatDate(tutor.userId?.createdAt || tutor.createdAt),
                      ]),
                    ])}
                    disabled={filteredTutors.length === 0}
                  >
                    <Download className="mr-2 h-4 w-4" /> Export CSV
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {loading ? <LoadingMessage /> : overview.tutors.length === 0 ? <EmptyMessage text="No tutor profiles found." /> : filteredTutors.length === 0 ? <EmptyMessage text={`No tutors match "${tutorSearch}".`} /> : (
                  <div className="overflow-x-auto">
                    <Table className="min-w-[1050px]">
                      <TableHeader className="bg-secondary/40">
                        <TableRow>
                          <TableHead>Tutor ID</TableHead>
                          <TableHead>Name / location</TableHead>
                          <TableHead>Email / phone</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Subjects / classes</TableHead>
                          <TableHead>Experience</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Resume / CV</TableHead>
                          <TableHead className="text-right">Registered</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredTutors.map((tutor) => (
                          <TableRow key={tutor._id} className="hover:bg-secondary/20">
                            <TableCell className="font-mono text-xs text-muted-foreground">{tutor._id.slice(-8)}</TableCell>
                            <TableCell>
                              <button type="button" className="text-left font-semibold hover:text-primary hover:underline" onClick={() => setSelectedTutor(tutor)}>
                                {tutor.name || "—"}
                              </button>
                              <span className="block text-xs text-muted-foreground">{tutor.city || "Remote"}{tutor.pincode ? ` (${tutor.pincode})` : ""}</span>
                            </TableCell>
                            <TableCell>{tutor.userId?.email || "—"}<span className="block text-xs text-muted-foreground">{tutor.userId?.phone || "—"}</span></TableCell>
                            <TableCell><Badge variant="outline">{tutor.category || "—"}</Badge></TableCell>
                            <TableCell>
                              <span className="block max-w-[220px] truncate" title={tutor.subjects?.join(", ") || ""}>{tutor.subjects?.join(", ") || "—"}</span>
                              <span className="block max-w-[220px] truncate text-xs text-muted-foreground" title={tutor.classesTaught?.join(", ") || ""}>{tutor.classesTaught?.join(", ") || "—"}</span>
                            </TableCell>
                            <TableCell>{tutor.experience ?? 0} yrs</TableCell>
                            <TableCell><Badge variant={tutor.status === "approved" ? "default" : "secondary"}>{tutor.status}</Badge>{tutor.isVerified && <span className="mt-1 block text-xs text-muted-foreground">Verified</span>}</TableCell>
                            <TableCell>
                              {tutor.verificationDocument ? (
                                <a href={resolveAssetUrl(tutor.verificationDocument)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                                  <FileText className="h-4 w-4" /> View CV
                                </a>
                              ) : "—"}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">{formatDate(tutor.userId?.createdAt || tutor.createdAt)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="accounts">
            <Card>
              <CardHeader><CardTitle>Create student account</CardTitle><CardDescription>Accounts created here are recorded in the student registration list with a timestamp.</CardDescription></CardHeader>
              <CardContent>
                <form onSubmit={submitAccount} className="grid gap-4 md:grid-cols-2">
                  <Field label="Full name"><Input required value={accountForm.full_name} onChange={(e) => setAccountForm({ ...accountForm, full_name: e.target.value })} /></Field>
                  <Field label="Email"><Input required type="email" value={accountForm.email} onChange={(e) => setAccountForm({ ...accountForm, email: e.target.value })} /></Field>
                  <Field label="Phone"><Input type="tel" value={accountForm.phone} onChange={(e) => setAccountForm({ ...accountForm, phone: e.target.value })} /></Field>
                  <Field label="Temporary password"><Input required type="password" minLength={8} value={accountForm.password} onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })} /></Field>
                  <Field label="Class"><Input value={accountForm.student_class} onChange={(e) => setAccountForm({ ...accountForm, student_class: e.target.value })} /></Field>
                  <Field label="Board"><Input value={accountForm.student_board} onChange={(e) => setAccountForm({ ...accountForm, student_board: e.target.value })} /></Field>
                  <div className="md:col-span-2"><Button type="submit" disabled={creatingAccount}>{creatingAccount ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}Create account</Button></div>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Dialog open={Boolean(selectedStudent)} onOpenChange={(open) => !open && setSelectedStudent(null)}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Student details</DialogTitle>
              <DialogDescription>Account profile and registration information.</DialogDescription>
            </DialogHeader>
            {selectedStudent && (
              <div className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
                <DetailLine label="Student ID" value={selectedStudent._id} />
                <DetailLine label="Registered at" value={formatDate(selectedStudent.createdAt)} />
                <DetailLine label="Full name" value={selectedStudent.full_name} />
                <DetailLine label="Account type" value={selectedStudent.student_or_parent || "Student"} />
                <DetailLine label="Student name" value={selectedStudent.student_name || "—"} />
                <DetailLine label="Email" value={selectedStudent.email} />
                <DetailLine label="Phone" value={selectedStudent.phone || "—"} />
                <DetailLine label="Class" value={selectedStudent.student_class || "—"} />
                <DetailLine label="Board" value={selectedStudent.student_board || "—"} />
                <DetailLine label="State" value={selectedStudent.student_state || "—"} />
                <DetailLine label="Interested subject" value={selectedStudent.interested_subject || selectedStudent.subject_interests?.join(", ") || "—"} />
                <DetailLine label="Registration source" value={selectedStudent.heard_about_us || "Direct"} />
                <DetailLine label="Referral code" value={selectedStudent.referralCode || "—"} />
                <DetailLine label="Used referral code" value={selectedStudent.usedReferralCode || selectedStudent.marketingRefCode || "—"} />
              </div>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={Boolean(selectedTutor)} onOpenChange={(open) => !open && setSelectedTutor(null)}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
            <DialogHeader>
              <DialogTitle>Tutor profile</DialogTitle>
              <DialogDescription>Full tutor profile, qualifications, availability, and registration details. Banking information and authentication tokens are excluded.</DialogDescription>
            </DialogHeader>
            {selectedTutor && (
              <div className="space-y-5">
                <div className="flex items-center gap-4">
                  {selectedTutor.photo && <img src={resolveAssetUrl(selectedTutor.photo)} alt="" className="h-16 w-16 rounded-full object-cover" />}
                  <div>
                    <h3 className="text-xl font-semibold">{selectedTutor.name}</h3>
                    <div className="mt-1 flex gap-2">
                      <Badge variant={selectedTutor.status === "approved" ? "default" : "secondary"}>{selectedTutor.status}</Badge>
                      <Badge variant="outline">{selectedTutor.category}</Badge>
                      {selectedTutor.isVerified && <Badge variant="outline">Verified</Badge>}
                    </div>
                  </div>
                </div>
                <div className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
                  <DetailLine label="Tutor ID" value={selectedTutor._id} />
                  <DetailLine label="Registered at" value={formatDate(selectedTutor.userId?.createdAt || selectedTutor.createdAt)} />
                  <DetailLine label="Email" value={selectedTutor.userId?.email || "—"} />
                  <DetailLine label="Phone" value={selectedTutor.userId?.phone || "—"} />
                  <DetailLine label="Category / teaching mode" value={`${selectedTutor.category || "—"} · ${selectedTutor.mode || "—"}`} />
                  <DetailLine label="Qualification / experience" value={`${selectedTutor.qualification || "—"} · ${selectedTutor.experience ?? 0} years`} />
                  <DetailLine label="Address" value={[selectedTutor.address, selectedTutor.city, selectedTutor.pincode].filter(Boolean).join(", ") || "—"} />
                  <DetailLine label="Timezone" value={selectedTutor.timezone || selectedTutor.userId?.timezone || "—"} />
                  <DetailLine label="Subjects" value={selectedTutor.subjects?.join(", ") || "—"} />
                  <DetailLine label="Classes taught" value={selectedTutor.classesTaught?.join(", ") || "—"} />
                  <DetailLine label="Boards taught" value={selectedTutor.boardsTaught?.join(", ") || "—"} />
                  <DetailLine label="Languages" value={selectedTutor.languages?.join(", ") || "—"} />
                  <DetailLine label="Hourly rate" value={`₹${selectedTutor.hourlyRate ?? 0}`} />
                  <DetailLine label="Subject rates" value={selectedTutor.subjectRates?.map((rate) => `${rate.subject}: ₹${rate.rate}`).join(", ") || "—"} />
                  <DetailLine label="Rating" value={`${selectedTutor.rating ?? 0} (${selectedTutor.reviewCount ?? 0} reviews)`} />
                  <DetailLine label="Featured / referral code" value={`${selectedTutor.featured ? "Featured" : "Standard"} · ${selectedTutor.referralCode || "—"}`} />
                  <DetailLine label="Profile source" value={selectedTutor.hearAboutUs || "—"} />
                  <DetailLine label="Map / meeting link" value={[selectedTutor.googleMapsUrl, selectedTutor.googleMeetLink].filter(Boolean).join(" · ") || "—"} />
                  <DetailLine label="Availability" value={selectedTutor.availability?.map((slot) => `${slot.day} ${slot.startTime}–${slot.endTime}`).join(", ") || selectedTutor.availableTimings?.join(", ") || "—"} />
                  <DetailLine label="Demo slots" value={selectedTutor.demoSlots?.map((slot) => `${slot.date} ${slot.time} (${slot.available ? "available" : "booked"})`).join(", ") || "—"} />
                  {selectedTutor.rejectionReason && <DetailLine label="Review note" value={selectedTutor.rejectionReason} />}
                </div>
                <section>
                  <h4 className="mb-2 font-semibold">Professional bio</h4>
                  <p className="whitespace-pre-wrap rounded-lg border bg-secondary/10 p-3 text-sm text-muted-foreground">{selectedTutor.bio || "No bio provided."}</p>
                </section>
                {selectedTutor.verificationDocument && (
                  <a href={resolveAssetUrl(selectedTutor.verificationDocument)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-primary hover:underline">
                    <FileText className="h-4 w-4" /> View resume / verification document
                  </a>
                )}
                {selectedTutor.introVideo?.url && (
                  <DetailLine label="Introduction video" value={`${selectedTutor.introVideo.title || selectedTutor.introVideo.provider || "Video"}: ${selectedTutor.introVideo.url}`} />
                )}
                {selectedTutor.workExperience?.length ? (
                  <section>
                    <h4 className="mb-2 font-semibold">Work experience</h4>
                    <div className="space-y-2">{selectedTutor.workExperience.map((item, index) => (
                      <div key={`${item.company}-${index}`} className="rounded-lg border p-3 text-sm">
                        <p className="font-medium">{item.role} at {item.company}</p>
                        <p className="text-muted-foreground">{item.duration}{item.description ? ` · ${item.description}` : ""}</p>
                      </div>
                    ))}</div>
                  </section>
                ) : null}
                {(selectedTutor.mediaGallery?.videos?.length || selectedTutor.mediaGallery?.images?.length) ? (
                  <section>
                    <h4 className="mb-2 font-semibold">Media gallery</h4>
                    <div className="space-y-1 text-sm">
                      {selectedTutor.mediaGallery?.videos?.map((video, index) => <a key={`${video.url}-${index}`} className="block truncate text-primary hover:underline" href={resolveAssetUrl(video.url)} target="_blank" rel="noopener noreferrer">{video.title || `Video ${index + 1}`}</a>)}
                      {selectedTutor.mediaGallery?.images?.map((image, index) => <a key={`${image.url}-${index}`} className="block truncate text-primary hover:underline" href={resolveAssetUrl(image.url)} target="_blank" rel="noopener noreferrer">{image.caption || `Image ${index + 1}`}</a>)}
                    </div>
                  </section>
                ) : null}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </main>
    </PageLayout>
  );
};

const SummaryCard = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) => (
  <Card><CardContent className="flex items-center gap-4 p-5"><div className="rounded-full bg-primary/10 p-3 text-primary">{icon}</div><div><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-bold">{value}</p></div></CardContent></Card>
);

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="space-y-2"><Label>{label}</Label>{children}</div>
);

const DetailLine = ({ label, value }: { label: string; value: string }) => (
  <p className="text-sm"><span className="font-medium">{label}:</span> <span className="text-muted-foreground">{value || "—"}</span></p>
);

const LoadingMessage = () => <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading dashboard data…</div>;

const EmptyMessage = ({ text }: { text: string }) => <p className="py-4 text-sm text-muted-foreground">{text}</p>;

export default CoordinatorDashboard;
