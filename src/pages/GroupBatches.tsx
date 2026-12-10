import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import {
  Users,
  Calendar,
  Clock,
  Video,
  BookOpen,
  CheckCircle,
  Search,
  Filter,
  CreditCard,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  GraduationCap,
  Layers,
  ChevronRight,
  AlertCircle
} from "lucide-react";
import PageLayout from "@/components/layout/PageLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrency } from "@/contexts/CurrencyContext";
import API_URL from "@/config/api";
import { resolveAssetUrl } from "@/lib/assetUrl";

declare global {
  interface Window {
    Razorpay: any;
  }
}

const STANDARDS = ["All Standards", "Class 8", "Class 9", "Class 10", "Class 11", "Class 12"];
const BOARDS = ["All Boards", "CBSE", "ICSE / ISC", "State Board", "IGCSE / Cambridge", "IB"];

export const GroupBatches = () => {
  const { user, role } = useAuth();
  const { formatPrice } = useCurrency();
  const navigate = useNavigate();

  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>("");
  const [selectedStandard, setSelectedStandard] = useState<string>("All Standards");
  const [selectedBoard, setSelectedBoard] = useState<string>("All Boards");
  const [packageTypeFilter, setPackageTypeFilter] = useState<"all" | "individual" | "package">("all");

  // Enrollment checkout modal state
  const [selectedBatchForEnroll, setSelectedBatchForEnroll] = useState<any | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState<boolean>(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState<boolean>(false);
  const [studentPhone, setStudentPhone] = useState<string>(user?.phone || "");

  // Waitlist modal state
  const [selectedBatchForWaitlist, setSelectedBatchForWaitlist] = useState<any | null>(null);
  const [isWaitlistOpen, setIsWaitlistOpen] = useState<boolean>(false);
  const [waitlistSubmitting, setWaitlistSubmitting] = useState<boolean>(false);
  const [waitlistNotes, setWaitlistNotes] = useState<string>("");

  const fetchBatches = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_URL}/batches?status=published,active`);
      const fetchedBatches = Array.isArray(res.data) ? res.data : [];
      setBatches(fetchedBatches);

      const pendingBatchId = sessionStorage.getItem("pending_batch_enrollment");
      if (pendingBatchId && user) {
        const pendingBatch = fetchedBatches.find((batch: any) => batch._id === pendingBatchId);
        sessionStorage.removeItem("pending_batch_enrollment");
        if (pendingBatch && role === "student") {
          setSelectedBatchForEnroll(pendingBatch);
          setStudentPhone(user.phone || "");
          setIsCheckoutOpen(true);
        }
      }
    } catch (err: any) {
      console.error("Error fetching batches:", err);
      toast.error(err.response?.data?.message || "Failed to load group batches");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBatches();
  }, []);

  const filteredBatches = useMemo(() => {
    return batches.filter(batch => {
      const matchesStandard = selectedStandard === "All Standards" || batch.standard === selectedStandard;
      const matchesBoard = selectedBoard === "All Boards" || batch.board?.toLowerCase() === selectedBoard.toLowerCase();
      const matchesPackage =
        packageTypeFilter === "all" ||
        (packageTypeFilter === "package" ? batch.isAllSubjectPackage : !batch.isAllSubjectPackage);

      const matchesSearch =
        !search.trim() ||
        batch.title?.toLowerCase().includes(search.toLowerCase()) ||
        batch.subject?.toLowerCase().includes(search.toLowerCase()) ||
        batch.standard?.toLowerCase().includes(search.toLowerCase()) ||
        (batch.isTutorEnabled !== false && batch.tutorName?.toLowerCase().includes(search.toLowerCase()));

      return matchesStandard && matchesBoard && matchesPackage && matchesSearch;
    });
  }, [batches, selectedStandard, selectedBoard, packageTypeFilter, search]);

  const handleStartEnrollment = (batch: any) => {
    if (!user) {
      sessionStorage.setItem("pending_batch_enrollment", batch._id);
      toast.info("Please log in as a student to enroll in this group batch.");
      navigate("/login");
      return;
    }
    if (role === "tutor") {
      toast.error("Tutor accounts cannot enroll in student batches.");
      return;
    }

    const activeStudents = (batch.enrolledStudents || []).filter((s: any) => s.subscriptionStatus === "active");
    if (activeStudents.length >= batch.maxStudents) {
      setSelectedBatchForWaitlist(batch);
      setIsWaitlistOpen(true);
      return;
    }

    setSelectedBatchForEnroll(batch);
    setStudentPhone(user?.phone || "");
    setIsCheckoutOpen(true);
  };

  const handleConfirmSubscriptionPayment = async () => {
    if (!selectedBatchForEnroll || !user) return;
    setIsProcessingPayment(true);

    const studentName = user.student_name || user.full_name || "Student";
    const studentEmail = user.email || "";

    try {
      const orderRes = await axios.post(`${API_URL}/batches/${selectedBatchForEnroll._id}/create-order`, {
        studentId: user.id || user._id,
        studentName,
        studentEmail,
        studentPhone: studentPhone.trim()
      });

      const orderData = orderRes.data.order;

      if (orderData.isSandbox) {
        // Mock Sandbox Payment Mode
        toast.loading("Processing mock sandbox payment...");
        setTimeout(async () => {
          try {
            await axios.post(`${API_URL}/batches/${selectedBatchForEnroll._id}/verify-payment`, {
              razorpay_order_id: orderData.orderId,
              razorpay_payment_id: `pay_mock_${Date.now()}`,
              razorpay_signature: "mock_signature",
              studentId: user.id || user._id,
              studentName,
              studentEmail,
              studentPhone: studentPhone.trim()
            });

            toast.dismiss();
            toast.success("Enrolled successfully in Group Batch! 🎉");
            setIsCheckoutOpen(false);
            navigate("/dashboard/student");
          } catch (verifyErr: any) {
            toast.dismiss();
            toast.error(verifyErr.response?.data?.message || "Sandbox payment verification failed");
          } finally {
            setIsProcessingPayment(false);
          }
        }, 1000);
      } else {
        // Live / Test Razorpay Gateway
        const options = {
          key: orderData.keyId,
          amount: Math.round(orderData.amount * 100),
          currency: orderData.currency || "INR",
          name: "Cuvasol Tutor - Group Batch",
          description: `Subscription: ${selectedBatchForEnroll.title}`,
          order_id: orderData.orderId,
          handler: async function (response: any) {
            try {
              toast.loading("Verifying transaction...");
              await axios.post(`${API_URL}/batches/${selectedBatchForEnroll._id}/verify-payment`, {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                studentId: user.id || user._id,
                studentName,
                studentEmail,
                studentPhone: studentPhone.trim()
              });

              toast.dismiss();
              toast.success("Enrolled successfully in Group Batch! 🎉");
              setIsCheckoutOpen(false);
              navigate("/dashboard/student");
            } catch (err: any) {
              toast.dismiss();
              toast.error(err.response?.data?.message || "Payment verification failed.");
            } finally {
              setIsProcessingPayment(false);
            }
          },
          prefill: {
            name: studentName,
            email: studentEmail,
            contact: studentPhone || ""
          },
          theme: { color: "#7c3aed" },
          modal: {
            ondismiss: function () {
              setIsProcessingPayment(false);
              toast.warning("Payment checkout cancelled.");
            }
          }
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
      }
    } catch (err: any) {
      console.error("Enrollment order error:", err);
      toast.error(err.response?.data?.message || "Failed to initiate payment");
      setIsProcessingPayment(false);
    }
  };

  const handleJoinWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatchForWaitlist || !user) {
      toast.info("Please log in to join the waitlist.");
      navigate("/login");
      return;
    }

    setWaitlistSubmitting(true);
    try {
      const res = await axios.post(`${API_URL}/batches/${selectedBatchForWaitlist._id}/join-waitlist`, {
        studentId: user.id || user._id,
        studentName: user.student_name || user.full_name || "Student",
        studentEmail: user.email || "",
        studentPhone: studentPhone.trim(),
        notes: waitlistNotes.trim()
      });

      toast.success(res.data.message || "Added to waitlist! We will notify you when a seat opens.");
      setIsWaitlistOpen(false);
      fetchBatches();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to join waitlist");
    } finally {
      setWaitlistSubmitting(false);
    }
  };

  return (
    <PageLayout>
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-b from-purple-900/20 via-background to-background py-16 sm:py-20 border-b border-border/40">
        <div className="container relative z-10 max-w-6xl text-center space-y-4">
          <Badge className="bg-purple-600 text-white font-extrabold px-3.5 py-1 text-xs shadow-sm uppercase tracking-wider inline-flex items-center gap-1.5 mb-2">
            <Users className="h-3.5 w-3.5" /> Small Group Learning (3 to 5 Students Only)
          </Badge>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-foreground tracking-tight leading-tight">
            Group Batch Classes for <span className="bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 bg-clip-text text-transparent">8th to 12th Standards</span>
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground max-w-3xl mx-auto leading-relaxed">
            Collaborative, interactive group classes with at least <strong>2 classes per week</strong>, <strong>60 minutes each</strong>, scheduled to fit each batch and led by verified top-tier educators on affordable monthly subscription plans.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-6 pt-4 text-xs font-semibold text-muted-foreground">
            <span className="flex items-center gap-1.5 text-foreground">
              <CheckCircle className="h-4 w-4 text-emerald-500" /> Small Group Classes
            </span>
            <span className="flex items-center gap-1.5 text-foreground">
              <CheckCircle className="h-4 w-4 text-emerald-500" /> 2+ Classes Weekly (60 Min Each)
            </span>
            <span className="flex items-center gap-1.5 text-foreground">
              <CheckCircle className="h-4 w-4 text-emerald-500" /> Live Google Meet Interactive
            </span>
            <span className="flex items-center gap-1.5 text-foreground">
              <CheckCircle className="h-4 w-4 text-emerald-500" /> Study Notes & Attendance Included
            </span>
          </div>
        </div>
      </section>

      {/* Filter and Discovery Section */}
      <section className="container max-w-7xl py-10 space-y-8">
        {/* Filters Controls */}
        <div className="bg-card border rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by topic, subject, grade, or tutor..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-10 h-10 text-xs bg-secondary/15 rounded-xl border-border/80"
              />
            </div>

            <Select value={selectedStandard} onValueChange={setSelectedStandard}>
              <SelectTrigger className="w-full md:w-[170px] h-10 text-xs bg-secondary/15 rounded-xl border-border/80">
                <SelectValue placeholder="Standard" />
              </SelectTrigger>
              <SelectContent>
                {STANDARDS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={selectedBoard} onValueChange={setSelectedBoard}>
              <SelectTrigger className="w-full md:w-[170px] h-10 text-xs bg-secondary/15 rounded-xl border-border/80">
                <SelectValue placeholder="Board" />
              </SelectTrigger>
              <SelectContent>
                {BOARDS.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
              </SelectContent>
            </Select>

            <div className="flex items-center gap-1.5 p-1 bg-secondary/30 rounded-xl border w-full md:w-auto">
              <button
                type="button"
                onClick={() => setPackageTypeFilter("all")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  packageTypeFilter === "all" ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setPackageTypeFilter("individual")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  packageTypeFilter === "individual" ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Individual Subjects
              </button>
              <button
                type="button"
                onClick={() => setPackageTypeFilter("package")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  packageTypeFilter === "package" ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                All-Subject Packs
              </button>
            </div>
          </div>

          <div className="flex justify-between items-center text-xs text-muted-foreground pt-1 border-t">
            <span>
              Showing <strong className="text-foreground">{filteredBatches.length}</strong> available group batches
            </span>
            <span>Monthly subscriptions renew every 30 days • Cancel anytime</span>
          </div>
        </div>

        {/* Batches Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(n => (
              <Card key={n} className="h-80 animate-pulse bg-secondary/20 rounded-2xl" />
            ))}
          </div>
        ) : filteredBatches.length === 0 ? (
          <div className="py-20 text-center text-muted-foreground bg-card rounded-2xl border border-dashed space-y-3">
            <Users className="h-16 w-16 mx-auto opacity-30 text-purple-600" />
            <h3 className="text-xl font-bold text-foreground">No Batches Match Your Filters</h3>
            <p className="text-xs max-w-md mx-auto">
              Try adjusting your standard, board, or subject search. Or contact us to request a dedicated batch for your syllabus!
            </p>
            <Button onClick={() => { setSelectedStandard("All Standards"); setSelectedBoard("All Boards"); setPackageTypeFilter("all"); setSearch(""); }} variant="outline" size="sm">
              Reset Filters
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredBatches.map(batch => {
              const activeCount = (batch.enrolledStudents || []).filter((s: any) => s.subscriptionStatus === "active").length;
              const isFull = activeCount >= batch.maxStudents;
              const hasQuorum = activeCount >= batch.minStudents;
              const seatsLeft = Math.max(0, batch.maxStudents - activeCount);
              const isDiscountedFeeEnabled = batch.isDiscountedFeeEnabled !== false;
              const fee = isDiscountedFeeEnabled && batch.pricing?.discountedFee
                ? batch.pricing.discountedFee
                : batch.pricing?.monthlyFee;

              return (
                <Card
                  key={batch._id}
                  className="group flex flex-col justify-between border-border/70 hover:border-purple-500/50 rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden bg-card"
                >
                  <CardHeader className="p-5 pb-3 bg-gradient-to-br from-purple-500/5 to-secondary/20 border-b border-border/40">
                    <div className="flex justify-between items-start gap-2 mb-2">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="outline" className="font-extrabold text-[11px] bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30">
                          {batch.standard}
                        </Badge>
                        <Badge variant="outline" className="font-bold text-[11px] bg-secondary text-foreground">
                          {batch.board}
                        </Badge>
                      </div>

                      {batch.isAllSubjectPackage ? (
                        <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white font-black text-[10px] uppercase shadow-xs">
                          ★ Complete Package
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[10px] font-bold text-muted-foreground">
                          Single Subject
                        </Badge>
                      )}
                    </div>

                    <CardTitle className="text-lg font-black text-foreground group-hover:text-purple-600 transition-colors line-clamp-2">
                      {batch.title}
                    </CardTitle>
                    <CardDescription className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                      Subject: <strong className="text-foreground">{batch.subject}</strong>
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="p-5 flex-1 space-y-4 text-xs">
                    {/* Tutor info */}
                    {batch.isTutorEnabled !== false && (
                      <div className="flex items-center gap-3 p-3 bg-secondary/15 rounded-xl border border-border/50">
                        <img
                          src={resolveAssetUrl(batch.tutorPhoto) || `https://ui-avatars.com/api/?name=${encodeURIComponent(batch.tutorName || "Tutor")}&background=random`}
                          alt={batch.tutorName || "Tutor"}
                          className="h-10 w-10 rounded-xl object-cover border shadow-xs"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-foreground text-xs truncate">{batch.tutorName || "Assigned Tutor"}</p>
                          <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                            <ShieldCheck className="h-3 w-3 text-emerald-600" /> Verified Cuvasol Educator
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Weekly schedule */}
                    <div className="space-y-1.5 p-3 rounded-xl bg-purple-500/5 border border-purple-500/15">
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="font-bold text-purple-700 dark:text-purple-300 flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" /> {batch.schedule?.length || batch.classesPerWeek || 2} Classes Weekly (60 Min Each)
                        </span>
                        <span className="text-[10px] font-semibold text-muted-foreground">IST Time</span>
                      </div>
                      <div className="space-y-1 pt-0.5">
                        {batch.schedule?.map((slot: any, idx: number) => (
                          <div key={idx} className="flex justify-between items-center font-bold text-foreground text-[11px]">
                            <span>{slot.dayOfWeek}:</span>
                            <span className="text-primary">{slot.startTime} – {slot.endTime}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {(batch.isMinStudentsEnabled !== false || batch.isMaxStudentsEnabled !== false) && (
                      <div className="space-y-1.5">
                        <div className="flex justify-between items-center text-[11px]">
                          {batch.isMaxStudentsEnabled !== false && (
                            <span className="font-bold text-foreground">
                              {isFull ? (
                                <span className="text-rose-600">Batch Full ({batch.maxStudents}/{batch.maxStudents} Seats)</span>
                              ) : (
                                <span>{activeCount} of {batch.maxStudents} Seats Filled ({seatsLeft} left)</span>
                              )}
                            </span>
                          )}
                          {batch.isMinStudentsEnabled !== false && (hasQuorum ? (
                            <span className="text-[10px] font-bold text-emerald-600">✓ Quorum Met (≥{batch.minStudents})</span>
                          ) : (
                            <span className="text-[10px] font-semibold text-amber-600">Needs {batch.minStudents - activeCount} to start</span>
                          ))}
                        </div>
                        {batch.isMaxStudentsEnabled !== false && (
                          <div className="grid grid-cols-5 gap-1 h-2 rounded-full overflow-hidden bg-secondary">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <div
                                key={i}
                                className={`h-full rounded-sm transition-all ${
                                  i < activeCount
                                    ? i >= 3
                                      ? "bg-purple-600"
                                      : "bg-emerald-500"
                                    : "bg-muted-foreground/15"
                                }`}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Description preview */}
                    {batch.description && (
                      <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                        {batch.description}
                      </p>
                    )}
                  </CardContent>

                  {/* Pricing and Action Footer */}
                  <div className="p-5 pt-3 bg-secondary/10 border-t border-border/40 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl font-black text-foreground">₹{fee.toLocaleString()}</span>
                        <span className="text-xs text-muted-foreground font-semibold">/ month</span>
                      </div>
                      {isDiscountedFeeEnabled && batch.pricing?.discountedFee && (
                        <span className="text-[10px] text-muted-foreground line-through">
                          ₹{batch.pricing.monthlyFee.toLocaleString()}
                        </span>
                      )}
                    </div>

                    {isFull ? (
                      <Button
                        size="sm"
                        onClick={() => handleStartEnrollment(batch)}
                        className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs h-9 shadow-sm"
                      >
                        Join Waitlist
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => handleStartEnrollment(batch)}
                        className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs h-9 shadow-md gap-1"
                      >
                        Enroll Now <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* ENROLLMENT & CHECKOUT MODAL */}
      <Dialog open={isCheckoutOpen} onOpenChange={setIsCheckoutOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-purple-600" />
              Enroll in Group Batch
            </DialogTitle>
            <DialogDescription>
              Confirm your subscription details and proceed with secure Razorpay checkout.
            </DialogDescription>
          </DialogHeader>

          {selectedBatchForEnroll && (
            <div className="space-y-4 py-2 text-xs">
              <div className="p-4 bg-purple-500/10 rounded-2xl border border-purple-500/20 space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-extrabold text-sm text-foreground">{selectedBatchForEnroll.title}</h4>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {selectedBatchForEnroll.standard} • {selectedBatchForEnroll.board} • {selectedBatchForEnroll.subject}
                    </p>
                  </div>
                  <Badge className="bg-purple-600 text-white font-bold text-[10px]">
                    2 Classes / Wk
                  </Badge>
                </div>

                <div className="pt-2 border-t border-purple-500/20 space-y-1">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Classes per week:</span>
                    <span className="font-bold text-foreground">2 Classes (60 Minutes each)</span>
                  </div>
                  {selectedBatchForEnroll.isTutorEnabled !== false && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Assigned Tutor:</span>
                      <span className="font-bold text-foreground">{selectedBatchForEnroll.tutorName || "Tutor"}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-muted-foreground">
                    <span>Monthly Fee (30 Days):</span>
                    <span className="font-extrabold text-sm text-purple-600">
                      ₹{(selectedBatchForEnroll.isDiscountedFeeEnabled !== false && selectedBatchForEnroll.pricing?.discountedFee
                        ? selectedBatchForEnroll.pricing.discountedFee
                        : selectedBatchForEnroll.pricing?.monthlyFee).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Student details confirmation */}
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="font-bold text-xs">Student Name</Label>
                  <Input
                    value={user?.student_name || user?.full_name || ""}
                    disabled
                    className="text-xs h-9 bg-secondary/30"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="font-bold text-xs">Student Email</Label>
                  <Input
                    value={user?.email || ""}
                    disabled
                    className="text-xs h-9 bg-secondary/30"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="font-bold text-xs">Contact Mobile Number *</Label>
                  <Input
                    placeholder="Enter 10-digit mobile number"
                    value={studentPhone}
                    onChange={e => setStudentPhone(e.target.value)}
                    required
                    className="text-xs h-9"
                  />
                </div>
              </div>

              <div className="p-3 bg-secondary/20 rounded-xl border text-[11px] text-muted-foreground space-y-1">
                <p className="font-semibold text-foreground flex items-center gap-1">
                  <CheckCircle className="h-3.5 w-3.5 text-emerald-600" />
                  What is included in your monthly subscription:
                </p>
                <ul className="list-disc list-inside space-y-0.5 pl-1">
                  <li>2 live interactive 60-min sessions per week with your tutor</li>
                  {selectedBatchForEnroll.isMaxStudentsEnabled !== false && (
                    <li>Max {selectedBatchForEnroll.maxStudents} students for guaranteed personal attention</li>
                  )}
                  <li>Live Google Meet classroom access & meeting links</li>
                  <li>Full study materials, notes, and attendance tracking</li>
                </ul>
              </div>

              <DialogFooter className="gap-2 sm:gap-0 pt-2">
                <Button variant="outline" onClick={() => setIsCheckoutOpen(false)} disabled={isProcessingPayment}>
                  Cancel
                </Button>
                <Button
                  onClick={handleConfirmSubscriptionPayment}
                  disabled={isProcessingPayment || !studentPhone.trim()}
                  className="bg-purple-600 hover:bg-purple-700 text-white font-bold"
                >
                  {isProcessingPayment ? "Connecting..." : `Pay ₹${(selectedBatchForEnroll.isDiscountedFeeEnabled !== false && selectedBatchForEnroll.pricing?.discountedFee
                    ? selectedBatchForEnroll.pricing.discountedFee
                    : selectedBatchForEnroll.pricing?.monthlyFee).toLocaleString()} & Enroll`}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* JOIN WAITLIST MODAL */}
      <Dialog open={isWaitlistOpen} onOpenChange={setIsWaitlistOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-500" />
              Join Batch Waitlist
            </DialogTitle>
            <DialogDescription>
              {selectedBatchForWaitlist?.isMaxStudentsEnabled === false
                ? "This batch is currently full. Join the priority queue to be notified as soon as a seat becomes available."
                : `This batch is currently full (${selectedBatchForWaitlist?.maxStudents}/${selectedBatchForWaitlist?.maxStudents} seats occupied). Join the priority queue to be notified as soon as a seat becomes available.`}
            </DialogDescription>
          </DialogHeader>

          {selectedBatchForWaitlist && (
            <form onSubmit={handleJoinWaitlistSubmit} className="space-y-4 py-2 text-xs">
              <div className="p-3.5 bg-amber-500/10 rounded-xl border border-amber-500/20 space-y-1">
                <h4 className="font-bold text-foreground text-xs">{selectedBatchForWaitlist.title}</h4>
                <p className="text-[11px] text-muted-foreground">
                  {selectedBatchForWaitlist.standard} • {selectedBatchForWaitlist.board} • {selectedBatchForWaitlist.subject}
                </p>
                <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold pt-1">
                  Current waitlist queue: {selectedBatchForWaitlist.waitlist?.filter((w: any) => w.status === "waiting").length || 0} students
                </p>
              </div>

              <div className="space-y-1">
                <Label className="font-bold">Contact Phone Number</Label>
                <Input
                  placeholder="Enter phone number"
                  value={studentPhone}
                  onChange={e => setStudentPhone(e.target.value)}
                  className="text-xs h-9"
                />
              </div>

              <div className="space-y-1">
                <Label className="font-bold">Optional notes / Preferred timings</Label>
                <Input
                  placeholder="e.g. Can also attend weekends if another batch opens"
                  value={waitlistNotes}
                  onChange={e => setWaitlistNotes(e.target.value)}
                  className="text-xs h-9"
                />
              </div>

              <DialogFooter className="gap-2 sm:gap-0 pt-2">
                <Button type="button" variant="outline" onClick={() => setIsWaitlistOpen(false)} disabled={waitlistSubmitting}>
                  Cancel
                </Button>
                <Button type="submit" disabled={waitlistSubmitting} className="bg-amber-600 hover:bg-amber-700 text-white font-bold">
                  {waitlistSubmitting ? "Joining..." : "Join Priority Waitlist"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </PageLayout>
  );
};

export default GroupBatches;

