import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import "../../styles/account.css";
import {
  UserCheck,
  Stethoscope,
  ArrowRight,
  ArrowLeft,
  Lock,
  Mail,
  Eye,
  EyeOff,
  Loader2,
  KeyRound,
} from "lucide-react";
import { toast } from "sonner";
import { getAuthRequestErrorMessage, getSignInErrorMessage } from "../../lib/authErrors";
import { getAuthEmailRedirectUrl, getSupabase, isSupabaseConfigured, withAuthTimeout } from "../../lib/supabase";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

import { useAuth } from "../../auth/AuthContext";

interface GlassmorphicLoginCardProps {
  initialTab?: "patient" | "doctor";
  onBack?: () => void;
  clinicianLabel?: "Doctor" | "Clinician";
}

export function GlassmorphicLoginCard({
  initialTab = "patient",
  onBack,
  clinicianLabel = "Doctor",
}: GlassmorphicLoginCardProps) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setDemoSession } = useAuth();
  const [activeTab, setActiveTab] = useState<"patient" | "doctor">(initialTab);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [sendingReset, setSendingReset] = useState(false);

  const isPatient = activeTab === "patient";

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailTrimmed = email.trim();
    if (!emailTrimmed || !password) {
      toast.error("Please enter both email and password.");
      return;
    }

    setIsLoading(true);

    if (!isSupabaseConfigured()) {
      setTimeout(() => {
        setIsLoading(false);
        setDemoSession(isPatient ? "patient" : "doctor", emailTrimmed);
        toast.success(`Welcome back! Logged in as ${isPatient ? "Patient" : "Clinician"}.`);
        if (isPatient) {
          navigate("/patient");
        } else {
          navigate("/doctor");
        }
      }, 400);
      return;
    }

    const sb = getSupabase();
    if (!sb) {
      setIsLoading(false);
      return;
    }

    try {
      const { data, error } = await withAuthTimeout(
        sb.auth.signInWithPassword({
          email: emailTrimmed,
          password,
        }),
        8000,
        "Sign in request timed out. Please check your connection."
      );

      if (error) {
        toast.error(getSignInErrorMessage(error));
        return;
      }

      const user = data.user;
      if (!user) {
        setDemoSession(isPatient ? "patient" : "doctor", emailTrimmed);
        if (isPatient) navigate("/patient");
        else navigate("/doctor");
        return;
      }

      const { data: row, error: profErr } = await withAuthTimeout(
        sb
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle(),
        6000,
        "Profile fetch timed out."
      );

      if (profErr) {
        toast.error(profErr.message);
        return;
      }

      if (!row) {
        toast.error("No profile record found. Redirecting to workspace...");
        if (isPatient) navigate("/patient");
        else navigate("/doctor");
        return;
      }

      if (isPatient && row.role === "doctor") {
        await sb.auth.signOut();
        toast.error("This account is registered as a Clinician. Switched to Doctor portal.");
        setActiveTab("doctor");
        return;
      }

      if (!isPatient && row.role === "patient") {
        await sb.auth.signOut();
        toast.error("This account is registered as a Patient. Switched to Patient portal.");
        setActiveTab("patient");
        return;
      }

      toast.success(`Welcome back! Logged in as ${isPatient ? "Patient" : "Clinician"}.`);

      if (isPatient) {
        navigate("/patient");
      } else {
        navigate("/doctor");
      }
    } catch (error) {
      toast.error(getAuthRequestErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = (forgotEmail || email).trim();
    if (!trimmed) {
      toast.error("Please enter your registered email address.");
      return;
    }

    const sb = getSupabase();
    if (!sb) {
      toast.error("Password recovery is unavailable while offline.");
      return;
    }
    setSendingReset(true);
    try {
      const emailRedirectTo = getAuthEmailRedirectUrl(
        isPatient ? "/login/patient" : "/login/doctor"
      );
      const { error } = await sb.auth.resetPasswordForEmail(trimmed, {
        redirectTo: emailRedirectTo,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(`Password reset email sent to ${trimmed}`);
      setForgotModalOpen(false);
    } catch (err) {
      toast.error(getAuthRequestErrorMessage(err));
    } finally {
      setSendingReset(false);
    }
  };

  const emailPlaceholder = isPatient ? "patient@zebrasynapse.io" : "dr.smith@zebrasynapse.io";
  return (
    <section className="account-card" aria-labelledby="login-title">
      {onBack && (
        <button type="button" onClick={onBack} className="account-back">
          <ArrowLeft size={16} /> Back to overview
        </button>
      )}
      <h2 className="account-title" id="login-title">
        {clinicianLabel === "Clinician" ? "Sign in to your workspace" : "Welcome back"}
      </h2>
      <p className="account-subtitle">Choose a portal to continue.</p>
      <div className="account-roles" data-selected={activeTab} role="group" aria-label="Portal">
        <button type="button" aria-pressed={isPatient} onClick={() => setActiveTab("patient")} disabled={isLoading}>
          <UserCheck size={17} /> Patient
        </button>
        <button type="button" aria-pressed={!isPatient} onClick={() => setActiveTab("doctor")} disabled={isLoading}>
          <Stethoscope size={17} /> {clinicianLabel}
        </button>
      </div>
      {searchParams.get("confirm") === "1" && (
        <p role="status" className="account-note">Check your email to confirm your account before signing in.</p>
      )}
      <form onSubmit={handleLogin} className="account-form">
        <div>
          <label htmlFor="login-email">Email address</label>
          <div className="account-control">
            <Mail size={17} aria-hidden="true" />
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={emailPlaceholder}
            />
          </div>
        </div>
        <div>
          <div className="account-label-row">
            <label htmlFor="login-password">Password</label>
            <button
              type="button"
              className="account-link"
              onClick={() => {
                setForgotEmail(email);
                setForgotModalOpen(true);
              }}
            >
              Forgot password?
            </button>
          </div>
          <div className="account-control">
            <Lock size={17} aria-hidden="true" />
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••••••"
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>
        <button type="submit" disabled={isLoading} className="account-action">
          {isLoading ? <>Signing in… <Loader2 size={17} className="animate-spin" /></> : <>Sign in <ArrowRight size={17} /></>}
        </button>
      </form>
      <p className="account-switch">
        New to Zebra Synapse? <Link to={`/signup/${activeTab}`} className="account-link">Create account</Link>
      </p>
      <Dialog open={forgotModalOpen} onOpenChange={setForgotModalOpen}>
        <DialogContent className="account-dialog account-recovery">
          <DialogHeader>
            <span className="account-symbol"><KeyRound size={21} /></span>
            <DialogTitle className="account-title">Reset your password</DialogTitle>
            <DialogDescription>Enter the email you use to sign in. We’ll send you a password reset link.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleForgotPasswordSubmit} className="account-form">
            <label>
              Email address
              <input
                type="email"
                required
                autoComplete="email"
                value={forgotEmail}
                onChange={(event) => setForgotEmail(event.target.value)}
                placeholder={emailPlaceholder}
              />
            </label>
            <button type="submit" disabled={sendingReset} className="account-action">
              {sendingReset ? <>Sending… <Loader2 size={17} className="animate-spin" /></> : <>Send reset link <ArrowRight size={17} /></>}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
