import { useId } from "react";
import { Link, useLocation } from "react-router";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import {
  BookHeart, CalendarDays, ChartNoAxesCombined, FileText, FlaskConical,
  LayoutDashboard, LogOut, MessageCircle, MessagesSquare, PanelLeftClose,
  PanelLeftOpen, Pill, Salad, Settings2, UsersRound, Video, type LucideIcon,
} from "lucide-react";
import { useAuth } from "../../../auth/AuthContext";
import type { UserRole } from "../../../auth/types";
import { Brand } from "../Brand";

type Destination = [path: string, label: string, icon: LucideIcon, ...aliases: string[]];
type Group = { title: string; links: Destination[] };

const patient: Group[] = [
  { title: "My health", links: [
    ["", "Health Overview", LayoutDashboard],
    ["/medical-records", "Medical Records", FileText, "/records"],
    ["/ai-chat", "AI Lab Assistant", MessagesSquare, "/lab-chat"],
    ["/disease-prediction", "Disease Prediction", ChartNoAxesCombined, "/predictions"],
  ] },
  { title: "Care", links: [
    ["/appointments", "Appointments", CalendarDays],
    ["/messages", "Messages", MessageCircle, "/chat"],
    ["/teleconsult", "Teleconsultation", Video],
    ["/prescription", "Prescription", Pill],
  ] },
  { title: "Explore", links: [
    ["/diet-fitness", "Diet & Fitness", Salad, "/lifestyle", "/diet", "/nutrition", "/exercise", "/workout", "/diet-chat"],
    ["/clinical-trials", "Clinical Trials", FlaskConical],
    ["/wellness-tips", "Wellness Tips", BookHeart],
  ] },
];

const doctor: Group[] = [
  { title: "Practice", links: [
    ["", "Home", LayoutDashboard],
    ["/patients", "Patients", UsersRound, "/patient"],
    ["/appointments", "Appointments", CalendarDays],
  ] },
  { title: "Consultations", links: [
    ["/messages", "Patient Messages", MessageCircle, "/chat"],
    ["/teleconsult", "Teleconsultations", Video],
  ] },
];

type Props = {
  role: UserRole;
  collapsed?: boolean;
  onToggle?: () => void;
  onNavigate?: () => void;
  onSignOut: () => void;
};

export default function LeftSidebar({ role, collapsed, onToggle, onNavigate, onSignOut }: Props) {
  const { pathname } = useLocation();
  const { profile, user } = useAuth();
  const layoutId = useId();
  const reduced = useReducedMotion();
  const label = role === "doctor" ? "Doctor Portal" : "Patient Portal";
  const name = profile?.full_name?.trim() || user?.email || label;
  const initials = name.replace(/^dr\.?\s+/i, "").split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
  const base = "/" + role;
  const subpath = pathname.slice(base.length).replace(/\/$/, "");

  function renderItem([path, text, Icon, ...aliases]: Destination) {
    const active = [path, ...aliases].some(p => subpath === p || (p && subpath.startsWith(p + "/")));
    return (
      <Link key={path} to={base + path} onClick={onNavigate} title={text}
        aria-current={active ? "page" : undefined} className="portal-link">
        {active && (
          <motion.span
            aria-hidden className="portal-marker" layoutId="current"
            transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 470, damping: 40 }}
          />
        )}
        <Icon size={19} strokeWidth={active ? 2 : 1.7} />
        <span className="portal-label">{text}</span>
      </Link>
    );
  }

  return (
    <LayoutGroup id={layoutId}>
      <div className="portal-menu">
        <div className="portal-logo">
          <Link to="/" aria-label="Zebra Synapse home"><Brand /></Link>
          {onToggle && (
            <button className="portal-toggle" type="button" onClick={onToggle}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}>
              {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
            </button>
          )}
        </div>
        <Link className="portal-identity" to={base + "/settings"} onClick={onNavigate} title="View profile">
          <span className="portal-avatar">{initials}</span>
          <span className="portal-label">
            <strong>{name}</strong>
            <span>{label}</span>
          </span>
        </Link>
        <nav className="portal-sections" aria-label={label}>
          {(role === "patient" ? patient : doctor).map(({ title, links }) => (
            <div key={title} className="portal-section">
              <p className="portal-label">{title}</p>
              {links.map(renderItem)}
            </div>
          ))}
        </nav>
        <div className="portal-account">
          {renderItem(["/settings", role === "doctor" ? "Account Settings" : "Account settings", Settings2])}
          <button type="button" onClick={onSignOut} title="Logout" className="portal-link portal-logout">
            <LogOut size={19} strokeWidth={1.7} /><span className="portal-label">Logout</span>
          </button>
        </div>
      </div>
    </LayoutGroup>
  );
}
