import { PortalLoader } from "../components/layout/PortalLoader";
import { Navigate } from "react-router";
import { useAuth } from "../../auth/AuthContext";
import { ConfigRequired, ProfileMissing } from "../components/ConfigRequired";
import PatientDashboard from "../pages/patient/PatientDashboard";

export default function RequirePatientPortal() {
  const { user, profile, loading, configured } = useAuth();

  if (!configured) return <ConfigRequired />;
  if (loading) {
    return <PortalLoader />;
  }
  if (!user) return <Navigate to="/login/patient" replace />;
  if (!profile) return <ProfileMissing />;
  if (profile.role === "doctor") return <Navigate to="/doctor" replace />;
  if (profile.role !== "patient") return <Navigate to="/" replace />;

  return <PatientDashboard />;
}
