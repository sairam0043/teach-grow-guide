import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import axios from "axios";
import API_URL from "@/config/api";
import TagManager from "react-gtm-module";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/contexts/AuthContext";
import { CurrencyProvider } from "@/contexts/CurrencyContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import InternetConnectionAlert from "@/components/InternetConnectionAlert";
import Index from "./pages/Index";
import BrowseTutors from "./pages/BrowseTutors";
import GroupBatches from "./pages/GroupBatches";
import TutorProfile from "./pages/TutorProfile";
import About from "./pages/About";
import Contact from "./pages/Contact";
import AIFutureSkills from "./pages/AIFutureSkills";
import AIFullCourseEnrollment from "./pages/AIFullCourseEnrollment";
import AIAssessment from "./pages/AIAssessment";
import Terms from "./pages/Terms";
import Login from "./pages/Login";
import RegisterStudent from "./pages/RegisterStudent";
import RegisterTutor from "./pages/RegisterTutor";
import StudentDashboard from "./pages/dashboard/StudentDashboard";
import TutorDashboard from "./pages/dashboard/TutorDashboard";
import AdminDashboard from "./pages/dashboard/AdminDashboard";
import HRDashboard from "./pages/dashboard/HRDashboard";
import CoordinatorDashboard from "./pages/dashboard/CoordinatorDashboard";
import RecentlyViewed from "./pages/RecentlyViewed";
import NotFound from "./pages/NotFound";
import ApproveBooking from "./pages/ApproveBooking";
import TutorWelcome from "./pages/TutorWelcome";
import GoogleCallback from "./pages/GoogleCallback";
import CustomServiceChatbot from "@/components/CustomServiceChatbot";
import PromoVideoGenerator from "./pages/PromoVideoGenerator";

const queryClient = new QueryClient();

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function TrackPageViews() {
  const location = useLocation();

  useEffect(() => {
    TagManager.dataLayer({
      dataLayer: {
        event: "page_view",
        page_path: location.pathname,
      },
    });
  }, [location]);

  return null;
}

const App = () => {
  const [showNetworkAlert, setShowNetworkAlert] = useState(false);

  useEffect(() => {
    // 1. Initial health check
    const checkHealth = async () => {
      try {
        await axios.get(`${API_URL}/health`);
        setShowNetworkAlert(false);
      } catch (error) {
        setShowNetworkAlert(true);
      }
    };
    checkHealth();

    // 2. Response interceptor for critical network/server failures
    const interceptor = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        const config = error?.config;
        const isBackgroundOrSilent =
          config?.headers?.['x-skip-network-alert'] === 'true' ||
          (typeof config?.url === 'string' && (
            config.url.includes('/messages/inbox') ||
            config.url.includes('/messages/chat')
          ));

        // Only show the blocking modal for critical application failures
        if (!isBackgroundOrSilent && (!error.response || error.response.status >= 500)) {
          setShowNetworkAlert(true);
        }
        return Promise.reject(error);
      }
    );

    return () => {
      axios.interceptors.response.eject(interceptor);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider
        attribute="class"
        defaultTheme="light"
        themes={[
          "light",
          "dark-midnight",
          "dark-oled",
          "dark-forest",
          "dark-purple",
          "dark-sunset",
          "dark-ocean",
          "dark-nordic",
          "dark-neon",
          "dark-sakura",
          "dark-mocha",
          "dark-crimson",
          "dark-nebula",
          "light-blue",
          "light-rose",
          "light-amber",
          "light-lavender",
          "light-slate",
          "dark-gold",
          "dark-coral",
          "dark-mint",
          "dark-indigo",
          "dark-steel"
        ]}
        enableSystem={false}
      >
        <TooltipProvider>
          <InternetConnectionAlert
            forceShow={showNetworkAlert}
            onStatusChange={(isOnline) => setShowNetworkAlert(!isOnline)}
            position="top"
          />
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <ScrollToTop />
            <TrackPageViews />
            <AuthProvider>
              <CurrencyProvider>
                <Routes>
                  <Route path="/" element={<Index />} />
                  <Route path="/tutors" element={<BrowseTutors />} />
                  <Route path="/batches" element={<GroupBatches />} />
                  <Route path="/tutors/:id" element={<TutorProfile />} />
                  <Route path="/about" element={<About />} />
                  <Route path="/contact" element={<Contact />} />
                  <Route path="/promo-video" element={<PromoVideoGenerator />} />
                  <Route path="/create-video" element={<PromoVideoGenerator />} />
                  <Route path="/ai-program" element={<Navigate to="/" replace />} />
                  <Route
                    path="/ai-program/enroll"
                    element={<Navigate to="/" replace />}
                  />
                  <Route
                    path="/ai-program/take-assessment/:paymentId"
                    element={<Navigate to="/" replace />}
                  />
                  <Route path="/terms" element={<Terms />} />
                  <Route path="/privacy" element={<Terms />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/register/student" element={<RegisterStudent />} />
                  <Route path="/register/tutor" element={<RegisterTutor />} />
                  <Route
                    path="/dashboard/student"
                    element={<ProtectedRoute allowedRoles={["student"]}><StudentDashboard /></ProtectedRoute>}
                  />
                  <Route
                    path="/recently-viewed"
                    element={<ProtectedRoute allowedRoles={["student"]}><RecentlyViewed /></ProtectedRoute>}
                  />
                  <Route
                    path="/dashboard/tutor"
                    element={<ProtectedRoute allowedRoles={["tutor"]}><TutorDashboard /></ProtectedRoute>}
                  />
                  <Route
                    path="/tutor/welcome"
                    element={<ProtectedRoute allowedRoles={["tutor"]}><TutorWelcome /></ProtectedRoute>}
                  />
                  <Route
                    path="/dashboard/admin"
                    element={<ProtectedRoute allowedRoles={["admin"]}><AdminDashboard /></ProtectedRoute>}
                  />
                  <Route
                    path="/dashboard/hr"
                    element={<ProtectedRoute allowedRoles={["admin", "hr"]}><HRDashboard /></ProtectedRoute>}
                  />
                  <Route
                    path="/dashboard/coordinator"
                    element={<ProtectedRoute allowedRoles={["coordinator"]}><CoordinatorDashboard /></ProtectedRoute>}
                  />
                  <Route
                    path="/hr/payouts"
                    element={<ProtectedRoute allowedRoles={["admin", "hr"]}><HRDashboard /></ProtectedRoute>}
                  />
                  <Route path="/approve-booking/:bookingId" element={<ApproveBooking />} />
                  <Route path="/google-callback" element={<GoogleCallback />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
                <CustomServiceChatbot />
              </CurrencyProvider>
            </AuthProvider>
          </BrowserRouter>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
