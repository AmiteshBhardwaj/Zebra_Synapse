import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import { Menu } from "lucide-react";
import { useAuth } from "../../../auth/AuthContext";
import type { UserRole } from "../../../auth/types";
import { safeLocalStorage } from "../../../lib/safeStorage";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "../ui/sheet";
import { Brand } from "../Brand";
import { PortalLoader } from "./PortalLoader";
import LeftSidebar from "./LeftSidebar";
import "../../../styles/portal.css";

const preference = "zebra-synapse.sidebar";

export default function PortalAppShell({ role }: { role: UserRole }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const mainRef = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() =>
    window.matchMedia("(max-width: 1049px)").matches || safeLocalStorage.getItem(preference) === "compact"
  );

  useEffect(() => {
    const tablet = window.matchMedia("(max-width: 1049px)");
    const phone = window.matchMedia("(max-width: 767px)");
    const reset = () => {
      setCollapsed(tablet.matches || safeLocalStorage.getItem(preference) === "compact");
      setOpen(false);
    };
    tablet.addEventListener("change", reset);
    phone.addEventListener("change", reset);
    return () => {
      tablet.removeEventListener("change", reset);
      phone.removeEventListener("change", reset);
    };
  }, []);

  useLayoutEffect(() => {
    setOpen(false);
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [pathname]);

  const logout = async () => {
    await signOut();
    navigate("/", { replace: true });
  };
  const toggle = () => {
    if (!window.matchMedia("(max-width: 1049px)").matches) {
      safeLocalStorage.setItem(preference, collapsed ? "full" : "compact");
    }
    setCollapsed(!collapsed);
  };

  return (
    <div className={`portal-shell portal-${role}`}>
      <aside className="portal-side" data-compact={collapsed}>
        <LeftSidebar role={role} onToggle={toggle} collapsed={collapsed} onSignOut={logout} />
      </aside>
      <header className="portal-mobile">
        <Link to="/" aria-label="Zebra Synapse home"><Brand /></Link>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger aria-label="Open navigation"><Menu size={22} /></SheetTrigger>
          <SheetContent side="left" className="portal-drawer" aria-describedby={undefined}>
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <LeftSidebar role={role} onNavigate={() => setOpen(false)} onSignOut={logout} />
          </SheetContent>
        </Sheet>
      </header>
      <main ref={mainRef} className="portal-main">
        <div key={pathname} className="portal-view"><Suspense fallback={<PortalLoader />}><Outlet /></Suspense></div>
      </main>
    </div>
  );
}
