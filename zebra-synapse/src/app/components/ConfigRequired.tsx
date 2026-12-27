import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { AlertTriangle, Database, RefreshCw, type LucideIcon } from "lucide-react";
import { useAuth } from "../../auth/AuthContext";
import { Brand } from "./Brand";
import "../../styles/account.css";

function SetupState({ icon: Icon, title, description, action }: {
  icon: LucideIcon;
  title: string;
  description: ReactNode;
  action?: ReactNode;
}) {
  return (
    <main className="account-screen account-status">
      <Link to="/" aria-label="Zebra Synapse home"><Brand /></Link>
      <section className="account-card">
        <span className="account-symbol"><Icon size={23} /></span>
        <h1 className="account-title">{title}</h1>
        <div className="account-subtitle">{description}</div>
        <div className="account-contact-actions">
          {action}
          <Link to="/" className="account-secondary">Back home</Link>
        </div>
      </section>
    </main>
  );
}

export function ConfigRequired() {
  return (
    <SetupState
      icon={AlertTriangle}
      title="Supabase not configured"
      description={
        <>
          In the project root, copy <code>.env.example</code> to <code>.env</code>. Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>, then restart the development server.
        </>
      }
    />
  );
}

export function ProfileMissing() {
  const { refreshProfile } = useAuth();
  const [repairing, setRepairing] = useState(false);
  const navigate = useNavigate();

  const handleRepair = async () => {
    setRepairing(true);
    try {
      await refreshProfile();
      navigate("/patient");
    } catch {
      window.location.reload();
    } finally {
      setRepairing(false);
    }
  };

  return (
    <SetupState
      icon={Database}
      title="Finish setting up your profile"
      description="Your account is ready. Refresh your profile to open your dashboard."
      action={
        <button type="button" onClick={handleRepair} disabled={repairing} className="account-action">
          <RefreshCw className={repairing ? "animate-spin" : ""} size={17} />
          {repairing ? "Refreshing…" : "Refresh profile"}
        </button>
      }
    />
  );
}
