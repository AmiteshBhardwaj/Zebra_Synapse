import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowRight, Eye, EyeOff, Loader2, Stethoscope, UserRound } from "lucide-react";
import { toast } from "sonner";
import { getAuthRequestErrorMessage } from "../../../lib/authErrors";
import { getAuthEmailRedirectUrl, getSupabase, isSupabaseConfigured } from "../../../lib/supabase";
import { getPasswordPolicyError } from "../../../lib/security";
import AuthExperienceShell from "./AuthExperienceShell";

export default function Signup({ role }: { role: "patient" | "doctor" }) {
  const navigate = useNavigate();
  const isDoctor = role === "doctor";
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSignup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    const license = String(form.get("license") ?? "").trim();

    if (!name || (isDoctor && !license)) {
      toast.error(name ? "Enter your medical license number." : "Enter your full name.");
      return;
    }
    if (password !== form.get("confirmation")) {
      toast.error("Passwords do not match.");
      return;
    }
    const passwordError = getPasswordPolicyError(password);
    if (passwordError) {
      toast.error(passwordError);
      return;
    }
    const sb = getSupabase();
    if (!sb) {
      toast.error("Sign up is unavailable until Supabase is configured.");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await sb.auth.signUp({
        email: String(form.get("email") ?? "").trim(),
        password,
        options: {
          emailRedirectTo: getAuthEmailRedirectUrl(`/login/${role}`),
          data: { role, full_name: name, ...(isDoctor && { license_number: license }) },
        },
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      if (data.session) {
        toast.success("Account created.");
        navigate(`/${role}`);
      } else {
        toast.success("Check your email to confirm your account, then sign in.");
        navigate(`/login/${role}?confirm=1`);
      }
    } catch (error) {
      toast.error(getAuthRequestErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const Icon = isDoctor ? Stethoscope : UserRound;
  return (
    <AuthExperienceShell
      title={isDoctor ? <>See the full <em>picture.</em></> : <>Keep your care <em>close.</em></>}
      description={isDoctor
        ? "Review patient records, schedule visits, and follow up with patients from your doctor portal."
        : "Review your lab reports, track changes over time, and bring your questions to your next visit."}
    >
      <section className="account-card account-signup" aria-labelledby="signup-title">
        <div className="account-card-top">
          <h2 className="account-title" id="signup-title">Create your account</h2>
          <span className="account-role"><Icon size={15} />{isDoctor ? "Doctor" : "Patient"}</span>
        </div>
        {!isSupabaseConfigured() && (
          <p className="account-note" role="status">Configure your Supabase URL and anon key in <code>.env</code> to enable sign up.</p>
        )}
        <form onSubmit={handleSignup} className="account-form">
          <label>
            Full name
            <input name="name" placeholder={isDoctor ? "Dr. Jane Smith" : "Your full name"} required autoComplete="name" />
          </label>
          <div className={isDoctor ? "account-pair" : undefined}>
            <label>
              Email address
              <input name="email" type="email" placeholder={isDoctor ? "doctor@example.com" : "patient@example.com"} required autoComplete="email" />
            </label>
            {isDoctor && (
              <label>
                Medical license number
                <input name="license" placeholder="MD123456" required />
              </label>
            )}
          </div>
          <div>
            <div className="account-pair">
              <div>
                <label htmlFor="signup-password">Password</label>
                <div className="account-control">
                  <input id="signup-password" type={showPassword ? "text" : "password"} name="password" placeholder="New password" required autoComplete="new-password" minLength={12} aria-describedby="signup-policy" />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide passwords" : "Show passwords"}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>
              <label>
                Confirm password
                <input type={showPassword ? "text" : "password"} name="confirmation" placeholder="Repeat password" required autoComplete="new-password" />
              </label>
            </div>
            <p className="account-hint" id="signup-policy">Use 12 or more characters, including upper and lowercase letters, a number and a symbol.</p>
          </div>
          <button type="submit" className="account-action" disabled={submitting}>
            {submitting ? <>Creating account… <Loader2 size={17} className="animate-spin" /></> : <>Create account <ArrowRight size={17} /></>}
          </button>
        </form>
        <p className="account-switch">
          Already have an account? <Link to={`/login/${role}`} className="account-link">Sign in</Link>
        </p>
      </section>
    </AuthExperienceShell>
  );
}
