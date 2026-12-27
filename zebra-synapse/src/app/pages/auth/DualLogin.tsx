import { useSearchParams } from "react-router";
import AuthExperienceShell from "../../components/auth/AuthExperienceShell";
import { GlassmorphicLoginCard } from "../../components/GlassmorphicLoginCard";

interface DualLoginProps {
  defaultPortal?: "patient" | "doctor";
}

export default function DualLogin({ defaultPortal }: DualLoginProps) {
  const [params] = useSearchParams();
  const portal = defaultPortal ?? (params.get("portal") === "doctor" ? "doctor" : "patient");

  return (
    <AuthExperienceShell
      title={<>Care, in <em>one place.</em></>}
      description="Open your patient or clinician portal to review lab reports, follow up on visits, and stay in touch."
    >
      <GlassmorphicLoginCard initialTab={portal} clinicianLabel="Clinician" />
    </AuthExperienceShell>
  );
}
