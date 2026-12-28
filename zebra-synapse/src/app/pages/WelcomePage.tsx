import { useEffect, useLayoutEffect, useState } from "react";
import { Link } from "react-router";
import {
  Activity, ArrowDown, ArrowLeft, ArrowUpRight, Menu,
  Pause, Play, Rotate3D, Stethoscope, UserRound, X,
} from "lucide-react";
import { Brand } from "../components/Brand";
import { DnaCanvas3D } from "../components/DnaCanvas3D";
import { GlassmorphicLoginCard } from "../components/GlassmorphicLoginCard";
import FooterLegalModals from "../components/auth/FooterLegalModals";
import { PlatformTour } from "../components/PlatformTour";
import "../../styles/landing.css";

const links = [
  ["overview", "Overview"],
  ["how-it-works", "How it works"],
  ["portals", "Portals"],
  ["faq", "FAQ"],
];

function Masthead({ signIn }: { signIn: boolean }) {
  const [menu, setMenu] = useState(false);
  const [section, setSection] = useState("overview");
  const [raised, setRaised] = useState(false);
  useEffect(() => {
    const sections = links.map(([id]) => document.getElementById(id));
    const compact = window.matchMedia("(max-width: 800px)");
    function close() { setMenu(false); }
    function track() {
      const index = sections.filter(s => s && s.getBoundingClientRect().top < innerHeight * .45).length;
      const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
      setSection(atEnd ? "faq" : links[Math.max(0, index - 1)][0]);
      setRaised(scrollY > 24);
    }
    function escape(e: KeyboardEvent) { if (e.key === "Escape") setMenu(false); }
    track();
    compact.addEventListener("change", close);
    window.addEventListener("scroll", track, { passive: true });
    window.addEventListener("keydown", escape);
    return () => {
      compact.removeEventListener("change", close);
      window.removeEventListener("scroll", track);
      window.removeEventListener("keydown", escape);
    };
  }, []);
  return (
    <header className="home-head" data-raised={raised || menu}>
      <div className="home-width">
        {signIn ? <Link to="/" aria-label="Zebra Synapse home"><Brand /></Link> :
          <a href="#overview" aria-label="Zebra Synapse home" onClick={() => setMenu(false)}><Brand /></a>}
        {signIn ? (
          <Link className="home-back" to="/"><ArrowLeft size={16} /> Back home</Link>
        ) : <>
          <nav aria-label="Page sections" id="sections" data-open={menu}>
            {links.map(([id, title]) => (
              <a key={id} href={`#${id}`} aria-current={section === id ? "location" : undefined} onClick={() => setMenu(false)}>
                {title}
              </a>
            ))}
          </nav>
          <div className="home-tools">
            <Link to="/login" className="home-signin">Sign in <ArrowUpRight size={17} /></Link>
            <button className="home-toggle" aria-label={menu ? "Close menu" : "Open menu"}
              aria-expanded={menu} aria-controls="sections" onClick={() => setMenu(!menu)}>
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </>}
      </div>
    </header>
  );
}

function Helix({ signIn }: { signIn: boolean }) {
  const [paused, setPaused] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setPaused(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  return (
    <>
      <div className="helix-stage">
        <DnaCanvas3D paused={paused} />
      </div>
      <div className="home-width hero-foot">
        {!signIn && <a href="#how-it-works" className="scroll-cue">
          <span><ArrowDown size={17} /></span> Scroll to explore
        </a>}
        <div className="rotate-cue">
          <Rotate3D size={17} /> Drag to rotate
          <button onClick={() => setPaused(!paused)}
            aria-label={paused ? "Play animation" : "Pause animation"} title={paused ? "Play animation" : "Pause animation"}>
            {paused ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
          </button>
        </div>
      </div>
    </>
  );
}

interface WelcomePageProps {
  initialTab?: "patient" | "doctor";
  signIn?: boolean;
}

export default function WelcomePage({ initialTab = "patient", signIn = false }: WelcomePageProps) {
  useLayoutEffect(() => {
    const target = document.getElementById(window.location.hash.slice(1));
    if (target) target.scrollIntoView({ behavior: "instant" });
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  return (
    <div className="home" data-login={signIn}>
      <Masthead signIn={signIn} />
      <main>
        <section className="home-hero" id="overview">
          <Helix signIn={signIn} />
          <div className="home-width hero-inner">
            {signIn ? (
              <div className="hero-form">
                <GlassmorphicLoginCard initialTab={initialTab} />
              </div>
            ) : (
              <div className="hero-copy">
                <div className="home-kicker"><Activity size={21} /> AI-powered health insights</div>
                <h1>Your health,<br /><em>decoded.</em></h1>
                <p>Understand your lab results, track changes over time, and connect with your doctor in one place.</p>
                <div className="hero-actions">
                  <Link to="/login/patient" className="home-button solid">
                    <UserRound /> Patient portal <ArrowUpRight />
                  </Link>
                  <Link to="/login/doctor" className="home-button outline">
                    <Stethoscope /> Doctor portal <ArrowUpRight />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>
        {!signIn && <PlatformTour />}
      </main>
      <footer className="home-footer">
        <div className="home-width">
          <Link to="/" aria-label="Zebra Synapse home" onClick={() => window.scrollTo(0, 0)}><Brand /></Link>
          <FooterLegalModals />
          <span>© {new Date().getFullYear()} Zebra Synapse</span>
        </div>
      </footer>
    </div>
  );
}
