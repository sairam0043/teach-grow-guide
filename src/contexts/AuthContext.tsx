import { createContext, useContext, ReactNode } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import { loginUser, registerUser, logout, googleLogin } from "@/redux/slices/authSlice";

type AppRole = "admin" | "hr" | "coordinator" | "student" | "tutor";

interface AppUser {
  id: string;
  _id?: string;
  email: string;
  full_name?: string;
  phone?: string;
  student_class?: string;
  student_board?: string;
  student_state?: string;
  student_name?: string;
  student_or_parent?: string;
  interested_subject?: string;
  subject_interests?: string[];
  referralCode?: string;
  timezone?: string;
  role?: AppRole;
  user_metadata: Record<string, any>;
}

interface AuthContextType {
  user: AppUser | null;
  session: unknown | null;
  role: AppRole | null;
  loading: boolean;
  signUp: (email: string, password: string, meta: Record<string, string>) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  googleSignIn: (idToken: string, role?: string, action?: 'login' | 'signup', meta?: { referredBy?: string; timezone?: string }) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const dispatch = useDispatch<AppDispatch>();
  const { user: authUser, token, loading } = useSelector((state: RootState) => state.auth);

  let formattedUser: AppUser | null = null;
  if (authUser) {
    const userId = authUser.id || (authUser as any)._id || (authUser as any).userId;
    formattedUser = {
      id: userId ? String(userId) : "",
      email: authUser.email,
      full_name: authUser.full_name,
      phone: authUser.phone,
      student_class: authUser.student_class,
      student_board: authUser.student_board,
      student_state: authUser.student_state,
      student_name: authUser.student_name,
      student_or_parent: authUser.student_or_parent,
      interested_subject: authUser.interested_subject,
      subject_interests: authUser.subject_interests,
      referralCode: authUser.referralCode || (authUser as any).referral_code,
      timezone: authUser.timezone,
      role: authUser.role,
      user_metadata: { full_name: authUser.full_name, ...authUser }
    };
  }

  const role = authUser ? authUser.role : null;
  const session = token ? { token } : null;

  const signUp = async (email: string, password: string, meta: Record<string, string>) => {
    try {
      const resultAction = await dispatch(registerUser({ email, password, ...meta }));
      if (registerUser.fulfilled.match(resultAction)) {
        return { error: null };
      } else {
        return { error: new Error(resultAction.payload as string) };
      }
    } catch (e: any) {
      return { error: e };
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const resultAction = await dispatch(loginUser({ email, password }));
      if (loginUser.fulfilled.match(resultAction)) {
        return { error: null };
      } else {
        return { error: new Error(resultAction.payload as string) };
      }
    } catch (e: any) {
      return { error: e };
    }
  };

  const googleSignIn = async (idToken: string, role?: string, action: 'login' | 'signup' = 'login', meta?: { referredBy?: string; timezone?: string }) => {
    try {
      const savedRef = meta?.referredBy || (typeof window !== 'undefined' ? sessionStorage.getItem('student_referral_code') || undefined : undefined);
      const resultAction = await dispatch(googleLogin({ idToken, role, action, referredBy: savedRef, timezone: meta?.timezone }));
      if (googleLogin.fulfilled.match(resultAction)) {
        return { error: null };
      } else {
        return { error: new Error(resultAction.payload as string) };
      }
    } catch (e: any) {
      return { error: e };
    }
  };

  const signOutMethod = async () => {
    dispatch(logout());
  };

  return (
    <AuthContext.Provider value={{ user: formattedUser, session, role, loading, signUp, signIn, googleSignIn, signOut: signOutMethod }}>
      {children}
    </AuthContext.Provider>
  );
};
