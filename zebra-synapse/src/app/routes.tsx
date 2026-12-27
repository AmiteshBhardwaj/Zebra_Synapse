import { lazy } from "react";
import { createBrowserRouter } from "react-router";
import WelcomePage from "./pages/WelcomePage";
import PatientLogin from "./pages/auth/PatientLogin";
import DoctorLogin from "./pages/auth/DoctorLogin";

const RequirePatientPortal = lazy(() => import("./layouts/RequirePatientPortal"));
const RequireDoctorPortal = lazy(() => import("./layouts/RequireDoctorPortal"));
const DualLogin = lazy(() => import("./pages/auth/DualLogin"));
const PatientSignup = lazy(() => import("./pages/auth/PatientSignup"));
const DoctorSignup = lazy(() => import("./pages/auth/DoctorSignup"));
const PatientHome = lazy(() => import("./pages/patient/PatientHome"));
const MedicalRecords = lazy(() => import("./pages/patient/MedicalRecordsInsights"));
const Appointments = lazy(() => import("./pages/patient/Appointments"));
const Prescription = lazy(() => import("./pages/patient/Prescription"));
const DiseasePrediction = lazy(() => import("./pages/patient/DiseasePredictionInsights"));
const ClinicalTrials = lazy(() => import("./pages/patient/ClinicalTrialsInsights"));
const WellnessTips = lazy(() => import("./pages/patient/WellnessTipsInsights"));
const ProfileSettings = lazy(() => import("./pages/ProfileSettings"));
const PatientsList = lazy(() => import("./pages/doctor/PatientsList"));
const DoctorPatientsDirectory = lazy(() => import("./pages/doctor/DoctorPatientsDirectory"));
const PatientDetail = lazy(() => import("./pages/doctor/PatientDetail"));
const PatientTeleconsult = lazy(() => import("./pages/patient/PatientTeleconsult"));
const DoctorTeleconsult = lazy(() => import("./pages/doctor/DoctorTeleconsult"));
const DoctorAppointments = lazy(() => import("./pages/doctor/DoctorAppointments"));
const PatientLabChat = lazy(() => import("./pages/patient/PatientLabChat"));
const PatientDietFitness = lazy(() => import("./pages/patient/PatientDietFitness"));
const PatientDoctorChat = lazy(() => import("./pages/patient/PatientDoctorChat"));
const DoctorPatientChat = lazy(() => import("./pages/doctor/DoctorPatientChat"));

export const router = createBrowserRouter([
  {
    path: "/",
    Component: WelcomePage,
  },
  {
    path: "/login",
    Component: PatientLogin,
  },
  {
    path: "/login/patient",
    Component: PatientLogin,
  },
  {
    path: "/login/doctor",
    Component: DoctorLogin,
  },
  {
    path: "/signup/patient",
    Component: PatientSignup,
  },
  {
    path: "/signup/doctor",
    Component: DoctorSignup,
  },
  {
    path: "/auth/duallogin",
    Component: DualLogin,
  },
  {
    path: "/patient",
    Component: RequirePatientPortal,
    children: [
      { index: true, Component: PatientHome },
      { path: "records", Component: MedicalRecords },
      { path: "medical-records", Component: MedicalRecords },
      { path: "lab-chat", Component: PatientLabChat },
      { path: "diet-chat", Component: PatientDietFitness },
      { path: "ai-chat", Component: PatientLabChat },
      { path: "appointments", Component: Appointments },
      { path: "teleconsult", Component: PatientTeleconsult },
      { path: "messages", Component: PatientDoctorChat },
      { path: "chat", Component: PatientDoctorChat },
      { path: "prescription", Component: Prescription },
      { path: "predictions", Component: DiseasePrediction },
      { path: "disease-prediction", Component: DiseasePrediction },
      { path: "lifestyle", Component: PatientDietFitness },
      { path: "diet-fitness", Component: PatientDietFitness },
      { path: "diet", Component: PatientDietFitness },
      { path: "nutrition", Component: PatientDietFitness },
      { path: "exercise", Component: PatientDietFitness },
      { path: "workout", Component: PatientDietFitness },
      { path: "clinical-trials", Component: ClinicalTrials },
      { path: "wellness-tips", Component: WellnessTips },
      { path: "settings", Component: ProfileSettings },
    ],
  },
  {
    path: "/doctor",
    Component: RequireDoctorPortal,
    children: [
      { index: true, Component: PatientsList },
      { path: "patients", Component: DoctorPatientsDirectory },
      { path: "appointments", Component: DoctorAppointments },
      { path: "teleconsult", Component: DoctorTeleconsult },
      { path: "messages", Component: DoctorPatientChat },
      { path: "chat", Component: DoctorPatientChat },
      { path: "settings", Component: ProfileSettings },
      { path: "patient/:patientId", Component: PatientDetail },
    ],
  },
]);
