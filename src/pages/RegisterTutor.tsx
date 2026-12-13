import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import PageLayout from "@/components/layout/PageLayout";
import { Eye, EyeOff, Calendar, Clock, PlusCircle, Check, GraduationCap, Award, Briefcase, Trash2, Video, ExternalLink, Languages } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { GoogleLogin } from "@react-oauth/google";
import { PREFERRED_LANGUAGE_OPTIONS } from "@/constants/languages";

import { toast } from "@/components/ui/sonner";
import { useAuth } from "@/contexts/AuthContext";
import axios from "axios";
import API_URL from "@/config/api";
import { detectUserTimeZone, COMMON_TIMEZONES } from "@/utils/timezone";
import { InternationalPhoneInput } from "@/components/ui/international-phone-input";
import { parsePhoneString, validatePhoneInput } from "@/constants/countryCodes";

export const CLASS_TAUGHT_OPTIONS = [
  "Class 1 - 5 (Primary)",
  "Class 6 - 8 (Middle School)",
  "Class 9 - 10 (High School)",
  "Class 11 - 12 (Senior Secondary)",
  "College / University",
  "Competitive Exams"
];

export const BOARD_TAUGHT_OPTIONS = [
  "CBSE",
  "ICSE / ISC",
  "State Board",
  "IB (International Baccalaureate)",
  "IGCSE / Cambridge",
  "Other / University Board"
];

const capitalizeName = (str: string): string => {
  return str
    .split(' ')
    .map(word => word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : '')
    .join(' ');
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

const academicSubjects = [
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
  "Other"
];
const extracurricularSubjects = [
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

const RegisterTutor = () => {
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [timezone, setTimezone] = useState(detectUserTimeZone());
  const timezonesList = timezone && !COMMON_TIMEZONES.includes(timezone)
    ? [timezone, ...COMMON_TIMEZONES]
    : COMMON_TIMEZONES;
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");
  const [qualification, setQualification] = useState("");
  const [experience, setExperience] = useState("");
  const [workExperience, setWorkExperience] = useState<{ role: string; company: string; duration: string; description?: string }[]>([]);
  const [newExpRole, setNewExpRole] = useState("");
  const [newExpCompany, setNewExpCompany] = useState("");
  const [newExpDuration, setNewExpDuration] = useState("");
  const [newExpDescription, setNewExpDescription] = useState("");
  const [category, setCategory] = useState("");
  const [teachingMode, setTeachingMode] = useState("");
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [selectedBoards, setSelectedBoards] = useState<string[]>([]);
  const [address, setAddress] = useState("");
  const [googleMapsUrl, setGoogleMapsUrl] = useState("");
  const [googleMeetLink, setGoogleMeetLink] = useState("");
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [subjectRates, setSubjectRates] = useState<Record<string, number | string>>({});
  const [otherSubjectText, setOtherSubjectText] = useState("");
  const [customSubjects, setCustomSubjects] = useState<{ subject: string; category: string; rate: number }[]>([]);
  const [newCustomName, setNewCustomName] = useState("");
  const [newCustomCategory, setNewCustomCategory] = useState("Academic");
  const [newCustomRate, setNewCustomRate] = useState(300);
  const [bio, setBio] = useState("");
  const [hearAboutUs, setHearAboutUs] = useState("");
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const [availability, setAvailability] = useState<{ day: string; selected: boolean; slots: { startTime: string; endTime: string }[] }[]>(
    DAYS.map(day => ({ day, selected: false, slots: [{ startTime: '05:00', endTime: '23:00' }] }))
  );
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>("");
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(["English"]);
  const [otherLanguageText, setOtherLanguageText] = useState("");
  const [customLanguages, setCustomLanguages] = useState<string[]>([]);

  useEffect(() => {
    return () => {
      if (photoPreview) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Image must be less than 5MB.");
        return;
      }
      if (photoPreview) {
        URL.revokeObjectURL(photoPreview);
      }
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    } else {
      if (photoPreview) {
        URL.revokeObjectURL(photoPreview);
      }
      setPhotoFile(null);
      setPhotoPreview("");
    }
  };
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docName, setDocName] = useState<string>("");

  const handleDocChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        toast.error("Document must be less than 10MB.");
        return;
      }
      setDocFile(file);
      setDocName(file.name);
    } else {
      setDocFile(null);
      setDocName("");
    }
  };

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const { signUp, googleSignIn, user, role } = useAuth();

  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      if (role === "tutor") {
        navigate("/dashboard/tutor");
      } else if (role === "student") {
        navigate("/dashboard/student");
      } else if (role === "admin") {
        navigate("/dashboard/admin");
      }
    }
  }, [user, role, navigate]);

  const subjects = category === "Academic" ? academicSubjects : category === "Extracurricular" ? extracurricularSubjects : [];

  const toggleSubject = (s: string) => {
    setSelectedSubjects((prev) => {
      const isChecked = prev.includes(s);
      if (!isChecked) {
        setSubjectRates(prevRates => ({ ...prevRates, [s]: 300 }));
        return [...prev, s];
      } else {
        return prev.filter((x) => x !== s);
      }
    });
  };

  const toggleClass = (c: string) => {
    setSelectedClasses(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]);
  };

  const toggleBoard = (b: string) => {
    setSelectedBoards(prev => prev.includes(b) ? prev.filter(x => x !== b) : [...prev, b]);
  };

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsedPhone = parsePhoneString(phone);
    const phoneCheck = validatePhoneInput(parsedPhone.dialCode, parsedPhone.nationalNumber);
    if (!phoneCheck.isValid) {
      toast.error(phoneCheck.error || "Please enter a valid mobile number.");
      return;
    }

    if (!category || !teachingMode) {
      toast.error("Please select category and teaching mode.");
      return;
    }

    if (selectedClasses.length === 0) {
      toast.error("Please select at least one class / grade level you teach.");
      return;
    }

    if (category === "Academic" && selectedBoards.length === 0) {
      toast.error("Please select at least one educational board you teach.");
      return;
    }

    if (selectedLanguages.length === 0) {
      toast.error("Please select at least one preferred language to speak.");
      return;
    }

    const finalSubjectRates: { subject: string; rate: number }[] = [];
    selectedSubjects.filter(s => s !== "Other").forEach(sub => {
      finalSubjectRates.push({
        subject: sub,
        rate: Number(subjectRates[sub]) || 300
      });
    });

    if (selectedSubjects.includes("Other")) {
      if (customSubjects.length === 0) {
        toast.error("Please add at least one custom subject under 'Other'.");
        return;
      }
      customSubjects.forEach(cs => {
        finalSubjectRates.push({
          subject: `${cs.subject} (${cs.category})`,
          rate: cs.rate
        });
      });
    }

    if (finalSubjectRates.length === 0) {
      toast.error("Please select at least one subject.");
      return;
    }

    const finalSubjects = finalSubjectRates.map(sr => sr.subject);

    if (password !== confirmPassword) {
      toast.error("Password and confirm password must match.");
      return;
    }

    const selectedDays = availability.filter(a => a.selected);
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

    if (!docFile) {
      toast.error("Please upload your Resume/CV.");
      return;
    }

    if (!agreeTerms) {
      toast.error("You must accept the Terms & Conditions to submit your tutor application.");
      return;
    }

    setLoading(true);

    let photoUrl: string | undefined;
    if (photoFile) {
      try {
        const formData = new FormData();
        formData.append("photo", photoFile);
        const uploadRes = await axios.post(`${API_URL}/upload/photo`, formData, {
          headers: { "Content-Type": "multipart/form-data" }
        });
        photoUrl = uploadRes.data?.url;
      } catch (err: unknown) {
        const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Failed to upload photo.";
        toast.error(msg);
        setLoading(false);
        return;
      }
    }

    let docUrl: string | undefined;
    if (docFile) {
      try {
        const formData = new FormData();
        formData.append("document", docFile);
        const uploadRes = await axios.post(`${API_URL}/upload/document`, formData, {
          headers: { "Content-Type": "multipart/form-data" }
        });
        docUrl = uploadRes.data?.url;
      } catch (err: unknown) {
        const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Failed to upload resume/CV.";
        toast.error(msg);
        setLoading(false);
        return;
      }
    }

    const finalPhone = phoneCheck.fullPhone || phone;

    const { error } = await signUp(email, password, {
      full_name: name,
      phone: finalPhone,
      role: "tutor",
      timezone,
      category: category.toLowerCase(),
      subjects: JSON.stringify(finalSubjects),
      languages: JSON.stringify(selectedLanguages),
      preferredLanguages: JSON.stringify(selectedLanguages),
      classesTaught: JSON.stringify(selectedClasses),
      boardsTaught: JSON.stringify(selectedBoards),
      subjectRates: JSON.stringify(finalSubjectRates),
      hourlyRate: String(finalSubjectRates[0]?.rate || 300),
      bio,
      hearAboutUs,
      experience,
      qualification,
      workExperience: JSON.stringify(workExperience),
      city,
      pincode,
      teaching_mode: teachingMode.toLowerCase(),
      address: (teachingMode === "Offline" || teachingMode === "Both") ? address : "",
      google_maps_url: (teachingMode === "Offline" || teachingMode === "Both") ? googleMapsUrl : "",
      googleMeetLink: googleMeetLink.trim(),
      google_meet_link: googleMeetLink.trim(),
      availability: JSON.stringify(selectedDays.flatMap(dayObj => {
        const seen = new Set<string>();
        const uniqueSlots = dayObj.slots.filter(slot => {
          const key = `${slot.startTime}-${slot.endTime}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        return uniqueSlots.map(slot => ({ day: dayObj.day, startTime: slot.startTime, endTime: slot.endTime }));
      })),
      ...(photoUrl && { photo: photoUrl }),
      ...(docUrl && { verificationDocument: docUrl })
    });

    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    toast.success("Application submitted! Please check your email to confirm your account. Your application will be reviewed by our team.");
    setLoading(false);
    navigate("/login");
  };

  return (
    <PageLayout>
      <div className="flex items-center justify-center py-12">
        <Card className="w-full max-w-2xl shadow-card">
          <CardHeader className="text-center">
            <div className="mx-auto mb-2 flex h-16 w-auto items-center justify-center">
              <img src="/logo.png" alt="Logo" className="h-16 w-auto" />
            </div>
            <CardTitle className="text-2xl">Tutor Registration</CardTitle>
            <CardDescription>Join the Cuvasol Tutor community of expert educators</CardDescription>
          </CardHeader>
          <CardContent>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name</Label>
                  <Input id="name" required maxLength={100} value={name} onChange={(e) => setName(capitalizeName(e.target.value.replace(/[^a-zA-Z\s'-]/g, '')))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" required maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <InternationalPhoneInput
                  id="phone"
                  label="Phone Number"
                  required
                  value={phone}
                  onChange={(fullPhone) => setPhone(fullPhone)}
                />
                <div className="space-y-2">
                  <Label htmlFor="city">City</Label>
                  <Input id="city" required maxLength={100} value={city} onChange={(e) => setCity(e.target.value.replace(/[^a-zA-Z\s.-]/g, ''))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pincode">Pincode</Label>
                  <Input 
                    id="pincode" 
                    required 
                    maxLength={6} 
                    placeholder="6-digit code" 
                    value={pincode} 
                    onChange={(e) => setPincode(e.target.value.replace(/[^0-9]/g, ''))} 
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="timezone">Time Zone</Label>
                <Select value={timezone} onValueChange={setTimezone}>
                  <SelectTrigger id="timezone">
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

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="qualification">Qualification</Label>
                  <Input id="qualification" required maxLength={200} value={qualification} onChange={(e) => setQualification(e.target.value.replace(/[^a-zA-Z0-9\s.()/-]/g, ''))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="experience">Years of Experience</Label>
                  <Input id="experience" type="number" min={0} max={50} required value={experience} onChange={(e) => setExperience(e.target.value.replace(/[^0-9]/g, ''))} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select value={category} onValueChange={(v) => { setCategory(v); setSelectedSubjects([]); }}>
                    <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Academic">Academic</SelectItem>
                      <SelectItem value="Extracurricular">Extracurricular</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Teaching Mode</Label>
                  <Select value={teachingMode} onValueChange={setTeachingMode}>
                    <SelectTrigger><SelectValue placeholder="Select mode" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Online">Online</SelectItem>
                      <SelectItem value="Offline">Offline</SelectItem>
                      <SelectItem value="Both">Online, Offline</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-4 border rounded-xl p-4 bg-secondary/5">
                <div className="space-y-2">
                  <Label className="text-sm font-bold flex items-center gap-1.5 text-foreground">
                    <GraduationCap className="h-4 w-4 text-primary" /> Classes / Grade Levels Taught <span className="text-xs text-muted-foreground font-normal">(Select all that apply)</span>
                  </Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {CLASS_TAUGHT_OPTIONS.map((c) => {
                      const isChecked = selectedClasses.includes(c);
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => toggleClass(c)}
                          className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-all text-left ${
                            isChecked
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

                {(category === "Academic" || category === "") && (
                  <div className="space-y-2 pt-3 border-t border-border/40 animate-in fade-in duration-200">
                    <Label className="text-sm font-bold flex items-center gap-1.5 text-foreground">
                      <Award className="h-4 w-4 text-indigo-500" /> Educational Boards Taught <span className="text-xs text-muted-foreground font-normal">(Select all that apply)</span>
                    </Label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {BOARD_TAUGHT_OPTIONS.map((b) => {
                        const isChecked = selectedBoards.includes(b);
                        return (
                          <button
                            key={b}
                            type="button"
                            onClick={() => toggleBoard(b)}
                            className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-all text-left ${
                              isChecked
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
                )}
              </div>

              {/* Preferred Languages to Speak Section */}
              <div className="space-y-4 border rounded-xl p-4 bg-secondary/5 animate-in fade-in duration-200">
                <div className="space-y-1">
                  <Label className="text-sm font-bold flex items-center gap-1.5 text-foreground">
                    <Languages className="h-4 w-4 text-primary" />
                    Preferred Languages to Speak <span className="text-destructive">*</span>
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Select all languages you are comfortable teaching in.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {PREFERRED_LANGUAGE_OPTIONS.map((lang) => {
                    const isChecked = selectedLanguages.includes(lang);
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => toggleLanguage(lang)}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-xs sm:text-sm font-semibold transition-all text-left ${
                          isChecked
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
              <div className="space-y-4 border rounded-xl p-4 bg-secondary/5 animate-in fade-in duration-200">
                <Label className="text-sm font-bold flex items-center gap-1.5 text-foreground">
                  <Briefcase className="h-4 w-4 text-primary" /> Work Experience History <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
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

              {(teachingMode === "Offline" || teachingMode === "Both") && (
                <div className="grid gap-4 sm:grid-cols-2 p-4 border rounded-xl bg-secondary/5 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="space-y-2">
                    <Label htmlFor="address">Classroom Address</Label>
                    <Input 
                      id="address" 
                      maxLength={300} 
                      placeholder="e.g. 1st Floor, Building Name, Street Name" 
                      value={address} 
                      onChange={(e) => setAddress(e.target.value)} 
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="googleMapsUrl">Google Maps Link</Label>
                    <Input 
                      id="googleMapsUrl" 
                      type="url"
                      placeholder="e.g. https://maps.app.goo.gl/..." 
                      value={googleMapsUrl} 
                      onChange={(e) => setGoogleMapsUrl(e.target.value)} 
                    />
                  </div>
                </div>
              )}

              {(teachingMode === "Online" || teachingMode === "Both") && (
                <div className="p-4 border rounded-xl bg-secondary/5 animate-in fade-in slide-in-from-top-2 duration-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="googleMeetLink" className="flex items-center gap-2 font-medium text-foreground text-sm">
                      <Video className="h-4 w-4 text-emerald-600" />
                      Direct Google Meet Link <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
                      <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30">
                        Online Classes
                      </Badge>
                    </Label>
                    {googleMeetLink && (
                      <a
                        href={googleMeetLink.startsWith("http") ? googleMeetLink : `https://${googleMeetLink}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline flex items-center gap-1 font-semibold"
                      >
                        <ExternalLink className="h-3 w-3" /> Test Link
                      </a>
                    )}
                  </div>
                  <Input 
                    id="googleMeetLink" 
                    type="url"
                    placeholder="e.g. https://meet.google.com/abc-defg-hij" 
                    value={googleMeetLink} 
                    onChange={(e) => setGoogleMeetLink(e.target.value)} 
                    className="bg-background shadow-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                    Provide your personal or recurring Google Meet URL. When students book online classes or demo sessions with you, they will join via this meeting link.
                  </p>
                </div>
              )}

              {subjects.length > 0 && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-sm font-semibold">Select Subjects / Skills</Label>
                    <div className="flex flex-wrap gap-2">
                      {subjects.map((s) => (
                        <label
                          key={s}
                          className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-all hover:bg-secondary/80 ${
                            selectedSubjects.includes(s) ? "border-primary bg-primary/5 text-foreground font-medium" : "text-muted-foreground"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={selectedSubjects.includes(s)}
                            onChange={() => toggleSubject(s)}
                            className="accent-primary h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                          />
                          {s}
                        </label>
                      ))}
                    </div>
                  </div>

                  {selectedSubjects.filter(s => s !== "Other").length > 0 && (
                    <div className="space-y-3 p-4 border rounded-xl bg-secondary/5 animate-in fade-in slide-in-from-top-2 duration-200">
                      <Label className="text-sm font-semibold">Set Hourly Rates per Subject (₹/hr)</Label>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {selectedSubjects.filter(s => s !== "Other").map((s) => (
                          <div key={s} className="flex items-center justify-between gap-3 bg-background p-2.5 rounded-lg border shadow-sm">
                            <span className="text-xs font-semibold text-foreground truncate max-w-[150px]">{s}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-xs text-muted-foreground">₹</span>
                              <Input
                                type="number"
                                min={1}
                                max={10000}
                                className="w-24 h-8 text-xs font-bold"
                                value={subjectRates[s] !== undefined ? subjectRates[s] : 300}
                                onChange={(e) => {
                                  const cleaned = e.target.value.replace(/[^0-9]/g, '');
                                  const val = cleaned === "" ? "" : parseInt(cleaned, 10);
                                  setSubjectRates(prev => ({ ...prev, [s]: isNaN(val as number) ? "" : val }));
                                }}
                              />
                              <span className="text-[10px] text-muted-foreground">/hr</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedSubjects.includes("Other") && (
                    <div className="space-y-4 mt-3 p-4 border rounded-xl bg-secondary/5 animate-in fade-in slide-in-from-top-2 duration-200">
                      <Label className="text-xs font-semibold block mb-1">Add Custom Subjects</Label>

                      {customSubjects.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-3">
                          {customSubjects.map((cs, idx) => (
                            <Badge key={idx} variant="secondary" className="flex items-center gap-1.5 px-3 py-1 text-xs">
                              <span>{cs.subject} ({cs.category}) - ₹{cs.rate}/hr</span>
                              <button
                                type="button"
                                onClick={() => setCustomSubjects(prev => prev.filter((_, i) => i !== idx))}
                                className="text-muted-foreground hover:text-destructive font-bold text-xs"
                              >
                                ✕
                              </button>
                            </Badge>
                          ))}
                        </div>
                      )}

                      <div className="grid gap-3 sm:grid-cols-3 items-end bg-background p-3 rounded-lg border">
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold text-muted-foreground uppercase">Category</Label>
                          <Select value={newCustomCategory} onValueChange={setNewCustomCategory}>
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue placeholder="Category" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Academic">Academic</SelectItem>
                              <SelectItem value="Extracurricular">Extracurricular</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold text-muted-foreground uppercase">Subject Name</Label>
                          <Input
                            placeholder="e.g. Sanskrit"
                            value={newCustomName}
                            onChange={(e) => setNewCustomName(e.target.value.replace(/[^a-zA-Z0-9\s-]/g, ''))}
                            className="h-8 text-xs"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold text-muted-foreground uppercase">Rate (₹/hr)</Label>
                          <div className="flex gap-1.5 items-center">
                            <Input
                              type="number"
                              min={1}
                              max={10000}
                              value={newCustomRate}
                              onChange={(e) => {
                                const cleaned = e.target.value.replace(/[^0-9]/g, '');
                                setNewCustomRate(cleaned === "" ? 0 : parseInt(cleaned, 10));
                              }}
                              className="h-8 text-xs flex-1"
                            />
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => {
                                const trimmedName = newCustomName.trim();
                                if (!trimmedName) {
                                  toast.error("Please enter a subject name.");
                                  return;
                                }
                                const stdNew = standardizeSubjectName(trimmedName);

                                // Check standard checklist
                                const isAlreadySelectedStandard = selectedSubjects
                                  .filter(s => s !== "Other")
                                  .some(s => standardizeSubjectName(s) === stdNew);

                                if (isAlreadySelectedStandard) {
                                  toast.error("This subject is already selected in the checklist.");
                                  return;
                                }

                                // Check custom subjects list
                                const isAlreadyInCustom = customSubjects.some(
                                  cs => standardizeSubjectName(cs.subject) === stdNew
                                );

                                if (isAlreadyInCustom) {
                                  toast.error("This subject has already been added.");
                                  return;
                                }

                                setCustomSubjects(prev => [
                                  ...prev,
                                  { subject: trimmedName, category: newCustomCategory, rate: newCustomRate }
                                ]);
                                setNewCustomName("");
                              }}
                              className="h-8 text-xs px-3"
                            >
                              Add
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-4">
                <Label className="text-base font-semibold flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-primary" /> Available Demo Timings
                </Label>
                <div className="grid gap-3">
                  {availability.map((dayObj, i) => (
                    <div key={dayObj.day} className="flex flex-col sm:flex-row sm:items-center gap-4 p-3 border rounded-lg bg-secondary/5 hover:bg-secondary/10 transition-colors">
                      <div className="flex items-center gap-3 min-w-[120px]">
                        <Checkbox 
                           id={`day-${dayObj.day}`} 
                           checked={dayObj.selected}
                           onCheckedChange={(checked) => {
                             const newAvail = [...availability];
                             newAvail[i].selected = checked === true;
                             setAvailability(newAvail);
                           }}
                        />
                        <Label htmlFor={`day-${dayObj.day}`} className="font-medium cursor-pointer">{dayObj.day}</Label>
                      </div>
                      
                      {dayObj.selected && (
                        <div className="flex flex-col gap-2 animate-in fade-in slide-in-from-left-2 duration-200">
                          {dayObj.slots.map((slot, slotIdx) => (
                            <div key={slotIdx} className="flex items-center gap-3">
                              <div className="flex items-center gap-2">
                                <Clock className="h-3 w-3 text-muted-foreground" />
                                <Input 
                                  type="time" 
                                  className="w-[130px] h-8 text-xs" 
                                  value={slot.startTime}
                                  onChange={(e) => {
                                    const newAvail = [...availability];
                                    newAvail[i].slots[slotIdx].startTime = e.target.value;
                                    setAvailability(newAvail);
                                  }}
                                />
                              </div>
                              <span className="text-muted-foreground text-xs">to</span>
                              <div className="flex items-center gap-2">
                                <Input 
                                  type="time" 
                                  className="w-[130px] h-8 text-xs"
                                  value={slot.endTime}
                                  onChange={(e) => {
                                    const newAvail = [...availability];
                                    newAvail[i].slots[slotIdx].endTime = e.target.value;
                                    setAvailability(newAvail);
                                  }}
                                />
                              </div>
                              {dayObj.slots.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const newAvail = [...availability];
                                    newAvail[i].slots = newAvail[i].slots.filter((_, idx) => idx !== slotIdx);
                                    setAvailability(newAvail);
                                  }}
                                  className="text-destructive hover:text-destructive/80"
                                >
                                  <PlusCircle className="h-4 w-4 rotate-45" />
                                </button>
                              )}
                            </div>
                          ))}
                          <Button 
                            type="button" 
                            variant="ghost" 
                            size="sm" 
                            className="w-fit text-xs h-7 gap-1"
                            onClick={() => {
                              const newAvail = [...availability];
                              newAvail[i].slots.push({ startTime: '05:00', endTime: '23:00' });
                              setAvailability(newAvail);
                            }}
                          >
                            <PlusCircle className="h-3 w-3" /> Add Slot
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Select the days and times you are generally available for demo sessions. You can fine-tune this later in your dashboard.</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="hearAboutUs">Where did you hear about us? <span className="text-destructive">*</span></Label>
                <Input
                  id="hearAboutUs"
                  required
                  maxLength={200}
                  placeholder="e.g. Facebook, Naukri, Instagram, Google, Friend"
                  value={hearAboutUs}
                  onChange={(e) => setHearAboutUs(e.target.value.replace(/[^a-zA-Z\s,-]/g, ''))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bio">Bio</Label>
                <Textarea id="bio" rows={4} maxLength={500} placeholder="Tell students about yourself and your teaching style..." required value={bio} onChange={(e) => setBio(e.target.value)} />
              </div>

              <div className="space-y-3">
                <Label htmlFor="photo" className="text-sm font-semibold">Profile Photo</Label>
                <div className="flex flex-col sm:flex-row items-center gap-4 p-4 border rounded-xl bg-secondary/5">
                  <div className="relative w-24 h-24 rounded-full overflow-hidden border-2 border-primary/20 bg-secondary/30 flex items-center justify-center shrink-0">
                    {photoPreview ? (
                      <img
                        src={photoPreview}
                        alt="Profile Preview"
                        className="w-full h-full object-cover animate-in fade-in zoom-in-95 duration-200"
                      />
                    ) : (
                      <div className="text-center p-2 text-[10px] text-muted-foreground font-medium">
                        No Photo
                      </div>
                    )}
                  </div>
                  <div className="flex-1 space-y-2 w-full">
                    <Input
                      id="photo"
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                      onChange={handlePhotoChange}
                      className="cursor-pointer file:mr-4 file:rounded-lg file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-medium file:text-primary-foreground"
                    />
                    <p className="text-xs text-muted-foreground">Upload a photo from your device (JPEG, PNG, GIF or WebP, max 5MB). Shown when students browse tutors.</p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <Label htmlFor="document" className="text-sm font-semibold">Resume / CV <span className="text-destructive">*</span></Label>
                <div className="flex flex-col sm:flex-row items-center gap-4 p-4 border rounded-xl bg-secondary/5">
                  <div className="flex-1 space-y-2 w-full">
                    <Input
                      id="document"
                      type="file"
                      accept="application/pdf,image/jpeg,image/jpg,image/png"
                      required
                      onChange={handleDocChange}
                      className="cursor-pointer file:mr-4 file:rounded-lg file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-medium file:text-primary-foreground"
                    />
                    <p className="text-xs text-muted-foreground">Upload your resume or CV in PDF, PNG, or JPEG format (Max 10MB).</p>
                    {docName && (
                      <p className="text-xs text-emerald-600 font-semibold mt-1">✓ File selected: {docName}</p>
                    )}
                  </div>
                </div>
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

              <div className="flex items-start gap-2.5 pt-3 pb-1">
                <Checkbox 
                  id="agreeTermsTutor" 
                  checked={agreeTerms} 
                  onCheckedChange={(checked) => setAgreeTerms(checked === true)} 
                />
                <Label htmlFor="agreeTermsTutor" className="text-xs text-muted-foreground leading-snug cursor-pointer">
                  I have read and agree to the{" "}
                  <Link to="/terms" target="_blank" className="text-primary font-semibold underline hover:text-primary/80">
                    Terms & Conditions
                  </Link>{" "}
                  (including the 30% platform commission policy) and Privacy Policy. <span className="text-destructive">*</span>
                </Label>
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Submitting..." : "Submit Application"}
              </Button>
            </form>
            <div className="mt-6 text-center text-sm text-muted-foreground">
              Already have an account? <Link to="/login" className="text-primary hover:underline">Log in</Link>
              <br />
              Want to learn? <Link to="/register/student" className="text-primary hover:underline">Register as Student</Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </PageLayout>
  );
};

export default RegisterTutor;
