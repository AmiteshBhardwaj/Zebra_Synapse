import { useState } from "react";
import { Link } from "react-router";
import {
  Activity, ArrowUpRight, Check, FileText, HeartPulse, MessageCircleMore,
  Plus, Stethoscope, Video, type LucideIcon,
} from "lucide-react";
import "../../styles/tour.css";

const steps = [
  {
    title: "Add your lab report",
    copy: "Upload a report from your device. Zebra Synapse organizes the test names, values and units so you can review them together.",
  },
  {
    title: "Explore your results",
    copy: "See how a marker has changed between reports. Ask the lab assistant about a term or use the body map to explore related results.",
  },
  {
    title: "Talk with your doctor",
    copy: "Send a question to your linked doctor or book a consultation. Keep your prescriptions and next appointments close at hand.",
  },
];

const questions = [
  ["Where do I start?", "Choose the patient or doctor portal. Sign in to an existing account, or select Create account and enter the details for your role."],
  ["Can I track more than one report?", "Yes. Add each report in Medical records. Select a report to review its results, or compare readings for the same marker over time."],
  ["How do I connect with a doctor?", "Open Messages in the patient portal to request access to a doctor. Once you're connected, you can exchange messages and plan a visit."],
  ["What can the AI lab assistant do?", "It can explain terms and summarize values from your reports. It can make mistakes. Check its answers against the original report and discuss care decisions with your doctor."],
];

function ReportIllustration({ step }: { step: number }) {
  return (
    <div className="tour-stage" aria-hidden="true">
      <div className="tour-orbit" />
      <div className="tour-figure" key={step}>
        {step === 0 && (
          <div className="tour-folder">
            <div className="tour-page">
              <span><FileText /> Lab report</span>
              <i /><i /><i /><i />
            </div>
            <div className="tour-pocket"><Plus size="42%" strokeWidth={3} /></div>
            <div className="tour-check"><Check size="56%" strokeWidth={2.5} /></div>
          </div>
        )}
        {step === 1 && (
          <div className="tour-chart">
            <span><Activity /> Biomarker history</span>
            <svg viewBox="0 0 300 123" fill="none">
              <defs>
                <linearGradient id="chart-tint" x2="0" y2="1">
                  <stop stopColor="#3473ff" stopOpacity=".32" />
                  <stop offset="1" stopColor="#3473ff" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M1 24H299M1 64H299M1 104H299" stroke="#87a5e8" strokeDasharray="4 6" />
              <path d="M5 99C53 99 47 46 96 46S146 74 190 74S249 22 294 22V120H5Z" fill="url(#chart-tint)" />
              <path className="tour-curve" pathLength={1} d="M5 99C53 99 47 46 96 46S146 74 190 74S249 22 294 22" stroke="#2856eb" strokeWidth="4" strokeLinecap="round" />
              {[[6,99],[96,46],[190,74],[294,22]].map(([x,y]) =>
                <circle key={x} cx={x} cy={y} r="5" fill="white" stroke="#2856eb" strokeWidth="3" />)}
            </svg>
          </div>
        )}
        {step === 2 && (
          <div className="tour-visit">
            <div><Video strokeWidth={1.6} size="57%" /></div>
            <span><MessageCircleMore strokeWidth={1.6} size="57%" /></span>
          </div>
        )}
      </div>
    </div>
  );
}

function PortalIntro({ doctor, icon: Icon }: { doctor?: boolean; icon: LucideIcon }) {
  const role = doctor ? "doctor" : "patient";
  return (
    <article className="tour-portal">
      <div className="tour-icon" aria-hidden><Icon size={32} strokeWidth={1.65} /></div>
      <h3>{doctor ? "For doctors" : "For patients"}</h3>
      <p>{doctor
        ? "Review patient histories, manage appointments, and follow up after each consultation."
        : "Keep your records together, explore your results, and stay in touch with your care team."}</p>
      <Link to={`/signup/${role}`}>Create a {role} account <ArrowUpRight size={18} /></Link>
    </article>
  );
}

export function PlatformTour() {
  const [step, setStep] = useState(0);
  return (
    <>
      <section id="how-it-works" className="home-width tour-section tour-steps">
        <div>
          <div className="home-kicker">How it works</div>
          <h2>From report to <em>visit.</em></h2>
          <div className="tour-items">
            {steps.map(({title, copy}, index) => (
              <div key={title} className="tour-step" data-active={step === index}>
                <button onClick={() => setStep(index)} aria-expanded={step === index}
                  aria-controls={`step-${index}`}>
                  <span>0{index + 1}</span>{title}
                </button>
                <div id={`step-${index}`} aria-hidden={step !== index}>
                  <p>{copy}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <ReportIllustration step={step} />
      </section>
      <section id="portals" className="tour-role-section" aria-label="Portals">
        <div className="home-width tour-roles">
          <PortalIntro icon={HeartPulse} />
          <PortalIntro icon={Stethoscope} doctor />
        </div>
      </section>
      <section id="faq" className="home-width tour-section tour-faq">
        <div>
          <div className="home-kicker">FAQ</div>
          <h2>Common <em>questions.</em></h2>
        </div>
        <div>
          {questions.map(([title, answer]) => (
            <details key={title}>
              <summary>{title}<Plus size={20} /></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
