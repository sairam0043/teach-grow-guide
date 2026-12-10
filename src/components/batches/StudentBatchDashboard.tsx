import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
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
  ExternalLink,
  RefreshCw,
  UserCheck,
  CreditCard,
  XCircle,
  Sparkles,
  ArrowRight
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "@/components/ui/sonner";
import API_URL from "@/config/api";
import { resolveAssetUrl } from "@/lib/assetUrl";

declare global {
  interface Window {
    Razorpay: any;
  }
}

interface StudentBatchDashboardProps {
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentPhone?: string;
}

export const StudentBatchDashboard: React.FC<StudentBatchDashboardProps> = ({
  studentId,
  studentName,
  studentEmail,
  studentPhone = ""
}) => {
  const [enrolledBatches, setEnrolledBatches] = useState<any[]>([]);
  const [waitlistedBatches, setWaitlistedBatches] = useState<any[]>([]);
  const [availableBatches, setAvailableBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isRenewing, setIsRenewing] = useState<string | null>(null);

  const fetchStudentBatches = async () => {
    try {
      setLoading(true);
      const requests = [
        axios.get(`${API_URL}/batches?status=published,active`)
      ];
      if (studentId) {
        requests.push(axios.get(`${API_URL}/batches/student/${studentId}`));
      }

      const responses = await Promise.all(requests);
      setAvailableBatches(Array.isArray(responses[0].data) ? responses[0].data : []);
      if (studentId && responses[1]) {
        setEnrolledBatches(responses[1].data.enrolled || []);
        setWaitlistedBatches(responses[1].data.waitlisted || []);
      }
    } catch (err: any) {
      console.error("Error fetching student batches:", err);
      toast.error(err.response?.data?.message || "Failed to load group batches");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudentBatches();
  }, [studentId]);

  const handleRenewSubscription = async (batch: any) => {
    try {
      setIsRenewing(batch._id);
      const res = await axios.post(`${API_URL}/batches/${batch._id}/create-order`, {
        studentId,
        studentName,
        studentEmail,
        studentPhone,
        isRenewal: true
      });

      const orderData = res.data.order;

      if (orderData.isSandbox) {
        // Mock Sandbox renewal
        toast.loading("Processing mock sandbox subscription renewal...");
        setTimeout(async () => {
          try {
            await axios.post(`${API_URL}/batches/${batch._id}/verify-payment`, {
              razorpay_order_id: orderData.orderId,
              razorpay_payment_id: `pay_mock_${Date.now()}`,
              razorpay_signature: "mock_signature",
              studentId,
              studentName,
              studentEmail,
              isRenewal: true
            });
            toast.dismiss();
            toast.success("Subscription renewed successfully! +30 Days added.");
            fetchStudentBatches();
          } catch (e: any) {
            toast.dismiss();
            toast.error(e.response?.data?.message || "Failed to verify renewal");
          } finally {
            setIsRenewing(null);
          }
        }, 800);
      } else {
        // Real Razorpay
        const options = {
          key: orderData.keyId,
          amount: Math.round(orderData.amount * 100),
          currency: orderData.currency || "INR",
          name: "Cuvasol Tutor - Group Batch Renewal",
          description: `Monthly Renewal: ${batch.title}`,
          order_id: orderData.orderId,
          handler: async function (response: any) {
            try {
              toast.loading("Verifying renewal payment...");
              await axios.post(`${API_URL}/batches/${batch._id}/verify-payment`, {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                studentId,
                studentName,
                studentEmail,
                isRenewal: true
              });
              toast.dismiss();
              toast.success("Subscription renewed successfully! +30 Days added.");
              fetchStudentBatches();
            } catch (err: any) {
              toast.dismiss();
              toast.error(err.response?.data?.message || "Renewal verification failed");
            } finally {
              setIsRenewing(null);
            }
          },
          prefill: {
            name: studentName,
            email: studentEmail,
            contact: studentPhone
          },
          theme: { color: "#7c3aed" },
          modal: {
            ondismiss: function () {
              setIsRenewing(null);
              toast.warning("Renewal payment cancelled.");
            }
          }
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
      }
    } catch (err: any) {
      setIsRenewing(null);
      toast.error(err.response?.data?.message || "Failed to initiate renewal");
    }
  };

  const handleCancelSubscription = async (batchId: string, title: string) => {
    if (!window.confirm(`Are you sure you want to cancel your monthly subscription for ${title}? Your access will stay active until your current 30-day billing period ends.`)) {
      return;
    }

    try {
      await axios.post(`${API_URL}/batches/${batchId}/cancel-subscription`, { studentId });
      toast.success("Subscription cancelled. Access remains active until billing period expires.");
      fetchStudentBatches();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to cancel subscription");
    }
  };

  if (loading) {
    return (
      <Card className="border border-border/60">
        <CardContent className="p-12 text-center text-muted-foreground">
          Loading your group batch classes...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      {/* Available batch advertisements */}
      {availableBatches.length > 0 && (
        <Card className="border-border/60 shadow-md overflow-hidden">
          <CardHeader className="border-b bg-gradient-to-r from-purple-500/10 via-purple-500/5 to-transparent pb-4">
            <CardTitle className="text-xl flex items-center gap-2 font-bold text-foreground">
              <Sparkles className="h-5 w-5 text-purple-600" />
              Available Group Batches
            </CardTitle>
            <CardDescription>Choose a batch and enroll from the batch page.</CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {availableBatches.map(batch => {
                const fee = batch.isDiscountedFeeEnabled !== false && batch.pricing?.discountedFee
                  ? batch.pricing.discountedFee
                  : batch.pricing?.monthlyFee || 0;
                const scheduleText = batch.schedule?.map((slot: any) =>
                  `${slot.dayOfWeek}: ${slot.startTime} - ${slot.endTime}`
                ).join(" | ");

                return (
                  <div key={batch._id} className="flex flex-col rounded-xl border bg-card p-5 shadow-sm">
                    <div className="mb-3">
                      <h3 className="font-bold text-foreground">{batch.title}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {batch.standard} • {batch.board} • {batch.subject}
                      </p>
                    </div>
                    <div className="flex-1 space-y-2 text-xs text-muted-foreground">
                      <p><strong className="text-foreground">Timings:</strong> {scheduleText || "To be announced"}</p>
                      <p><strong className="text-foreground">Weekly classes:</strong> {batch.classesPerWeek || 2}</p>
                      <p><strong className="text-foreground">Price:</strong> ₹{fee.toLocaleString()} / month</p>
                    </div>
                    <Button asChild size="sm" className="mt-4 bg-purple-600 hover:bg-purple-700 text-white font-bold">
                      <Link to="/batches">Enroll</Link>
                    </Button>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Active Enrolled Batches */}
      <Card className="shadow-md border-border/60 overflow-hidden">
        <CardHeader className="bg-gradient-to-r from-purple-500/10 via-purple-500/5 to-transparent border-b pb-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <CardTitle className="text-xl flex items-center gap-2 font-bold text-foreground">
                <Users className="h-5 w-5 text-purple-600" />
                My Enrolled Group Batches ({enrolledBatches.length})
              </CardTitle>
              <CardDescription>
                Small group batches with at least 2 scheduled classes/week (60 minutes each).
              </CardDescription>
            </div>
            <Button asChild size="sm" className="bg-purple-600 hover:bg-purple-700 text-white font-bold gap-1 shadow-sm">
              <Link to="/batches">
                Browse More Batches <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {enrolledBatches.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed space-y-3">
              <Users className="mx-auto h-12 w-12 opacity-30 text-purple-600" />
              <h4 className="text-base font-bold text-foreground">No Group Batches Enrolled Yet</h4>
              <p className="text-xs max-w-md mx-auto">
                Join our premium small group batch classes (8th–12th standard) with at least 2 scheduled sessions per week, top verified educators, and affordable monthly plans.
              </p>
              <Button asChild className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs">
                <Link to="/batches">Explore Group Batches</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              {enrolledBatches.map(batch => {
                const enrollment = batch.studentEnrollment || {};
                const attendance = batch.attendanceStats || { rate: 100, totalClasses: 0, presentCount: 0 };
                const daysRemaining = enrollment.subscriptionEndDate
                  ? Math.ceil((new Date(enrollment.subscriptionEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                  : 30;

                return (
                  <div
                    key={batch._id}
                    className="p-5 sm:p-6 bg-card border rounded-2xl shadow-sm space-y-5 hover:shadow-md transition-shadow"
                  >
                    {/* Top Row: Title, Grade, Board, Tutor */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-extrabold text-lg text-foreground">{batch.title}</h3>
                          <Badge variant="outline" className="font-bold text-xs bg-purple-50 text-purple-700 border-purple-200">
                            {batch.standard} • {batch.board}
                          </Badge>
                          {batch.isAllSubjectPackage && (
                            <Badge className="bg-amber-500 text-white text-[10px] font-bold">
                              All-Subject Package
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                          <span>Subject: <strong className="text-foreground">{batch.subject}</strong></span>
                          {batch.isTutorEnabled !== false && (
                            <>
                              <span>•</span>
                              <span>Assigned Tutor: <strong className="text-foreground">{batch.tutorName || "Tutor"}</strong></span>
                            </>
                          )}
                        </p>
                      </div>

                      {/* Google Meet Classroom Join Button */}
                      {batch.meetingLink ? (
                        <Button asChild size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5 shadow-md shrink-0">
                          <a href={batch.meetingLink} target="_blank" rel="noopener noreferrer">
                            <Video className="h-4 w-4" /> Join Classroom (Google Meet)
                          </a>
                        </Button>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground text-xs">
                          Class link will be updated by tutor
                        </Badge>
                      )}
                    </div>

                    {/* Middle Grid: Weekly Timetable & Monthly Subscription */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Weekly Schedule */}
                      <div className="p-4 bg-secondary/15 rounded-xl border space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                            <Calendar className="h-4 w-4 text-primary" /> Weekly Schedule (2 Classes / Week)
                          </span>
                          <span className="text-[10px] uppercase font-bold text-muted-foreground">60 Mins Each</span>
                        </div>
                        <div className="space-y-1.5">
                          {batch.schedule?.map((slot: any, i: number) => (
                            <div key={i} className="flex justify-between items-center text-xs p-2 rounded-lg bg-card border">
                              <span className="font-bold text-foreground">{slot.dayOfWeek}</span>
                              <span className="font-semibold text-primary">{slot.startTime} – {slot.endTime}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Subscription Status & Renewal */}
                      <div className="p-4 bg-secondary/15 rounded-xl border space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                            <CreditCard className="h-4 w-4 text-purple-600" /> Monthly Subscription
                          </span>
                          <Badge className={enrollment.subscriptionStatus === "active" ? "bg-emerald-600 text-white text-[10px] font-bold" : "bg-rose-500 text-white text-[10px] font-bold"}>
                            {enrollment.subscriptionStatus === "active" ? "Active" : "Cancelled"}
                          </Badge>
                        </div>

                        <div className="text-xs space-y-1">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Monthly Plan:</span>
                            <span className="font-bold text-foreground">₹{(batch.isDiscountedFeeEnabled !== false && batch.pricing?.discountedFee
                              ? batch.pricing.discountedFee
                              : batch.pricing?.monthlyFee).toLocaleString()} / month</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Billing Period Ends:</span>
                            <span className="font-semibold text-foreground">
                              {enrollment.subscriptionEndDate ? new Date(enrollment.subscriptionEndDate).toLocaleDateString() : "Active"}
                              {daysRemaining > 0 && daysRemaining <= 7 ? (
                                <span className="text-amber-600 font-bold ml-1">({daysRemaining} days left)</span>
                              ) : null}
                            </span>
                          </div>
                        </div>

                        <div className="pt-2 flex items-center gap-2">
                          <Button
                            size="sm"
                            disabled={isRenewing === batch._id}
                            onClick={() => handleRenewSubscription(batch)}
                            className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs h-8 flex-1"
                          >
                            <RefreshCw className={`h-3.5 w-3.5 mr-1 ${isRenewing === batch._id ? "animate-spin" : ""}`} />
                            {isRenewing === batch._id ? "Renewing..." : "Renew for Next Month"}
                          </Button>
                          {enrollment.subscriptionStatus === "active" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleCancelSubscription(batch._id, batch.title)}
                              className="text-xs h-8 text-rose-600 hover:bg-rose-50 border-rose-200"
                            >
                              Cancel
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Attendance & Study Materials Tabs */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      {/* Attendance Card */}
                      <div className="p-4 bg-emerald-500/5 rounded-xl border border-emerald-500/20 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                            <UserCheck className="h-4 w-4 text-emerald-600" /> Attendance Record
                          </span>
                          <span className="font-extrabold text-sm text-emerald-600">{attendance.rate}% Attended</span>
                        </div>
                        <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${attendance.rate}%` }} />
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {attendance.presentCount} present of {attendance.totalClasses} classes conducted
                        </p>
                      </div>

                      {/* Study Materials List */}
                      <div className="p-4 bg-blue-500/5 rounded-xl border border-blue-500/20 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                            <BookOpen className="h-4 w-4 text-blue-600" /> Lesson Notes & Study Materials ({batch.studyMaterials?.length || 0})
                          </span>
                        </div>
                        {(!batch.studyMaterials || batch.studyMaterials.length === 0) ? (
                          <p className="text-[11px] text-muted-foreground italic">No study materials uploaded yet by your tutor.</p>
                        ) : (
                          <div className="max-h-28 overflow-y-auto space-y-1.5 pr-1">
                            {batch.studyMaterials.map((mat: any) => (
                              <div key={mat._id} className="p-1.5 bg-card rounded-lg border text-xs flex justify-between items-center">
                                <span className="font-semibold text-foreground truncate max-w-[200px]">{mat.title}</span>
                                <Button asChild size="sm" variant="ghost" className="h-6 text-[10px] text-blue-600 hover:underline px-1.5">
                                  <a href={mat.fileUrl} target="_blank" rel="noopener noreferrer">
                                    <ExternalLink className="h-3 w-3 mr-0.5" /> View
                                  </a>
                                </Button>
                              </div>
                            ))}
                          </div>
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

      {/* Waitlisted Batches */}
      {waitlistedBatches.length > 0 && (
        <Card className="border-border/60 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2 font-bold text-foreground">
              <Clock className="h-5 w-5 text-amber-500" /> My Waitlisted Batches ({waitlistedBatches.length})
            </CardTitle>
            <CardDescription>
              Batches where you are in the queue. You will be notified via email as soon as a seat opens up.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2">
              {waitlistedBatches.map(batch => (
                <div key={batch._id} className="p-4 bg-amber-50/50 dark:bg-amber-950/20 rounded-xl border border-amber-200/60 dark:border-amber-800/40 space-y-1 text-xs">
                  <div className="flex justify-between items-start">
                    <span className="font-bold text-foreground text-sm">{batch.title}</span>
                    <Badge variant="outline" className="text-[10px] font-bold bg-amber-100 text-amber-800 border-amber-300">
                      Waitlisted
                    </Badge>
                  </div>
                  <p className="text-muted-foreground">{batch.standard} • {batch.board} • {batch.subject}</p>
                  <p className="text-[11px] text-muted-foreground pt-1">
                    2 Classes / Week • Fee: ₹{(batch.pricing?.discountedFee || batch.pricing?.monthlyFee).toLocaleString()} / month
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default StudentBatchDashboard;

