import { useId, useLayoutEffect, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import { Brand } from "../Brand";
import FooterLegalModals from "./FooterLegalModals";
import "../../../styles/account.css";

type AuthExperienceShellProps = {
  title: ReactNode;
  description: string;
  children: ReactNode;
};

const cross = "M83 7Q72 7 72 18V60Q72 72 60 72H18Q7 72 7 83V117Q7 128 18 128H60Q72 128 72 140V182Q72 193 83 193H117Q128 193 128 182V140Q128 128 140 128H182Q193 128 193 117V83Q193 72 182 72H140Q128 72 128 60V18Q128 7 117 7Z";

function MedicalCross() {
  const uid = useId();
  return (
    <div className="account-art" aria-hidden="true">
      <div className="account-crystal">
        {[0, 1, 2, 3].map((layer) => {
          const gradient = `${uid}-surface-${layer}`;
          return (
            <svg key={layer} viewBox="0 0 200 200" className="account-crystal-layer">
              <defs>
                <linearGradient id={gradient} x1="0" y1="0" x2=".84" y2="1">
                  <stop stopColor="#ffffff" />
                  <stop offset=".24" stopColor="#91d2ff" />
                  <stop offset=".6" stopColor="#448bff" />
                  <stop offset="1" stopColor="#2450ec" />
                </linearGradient>
              </defs>
              <path d={cross} transform="translate(-2 4)" fill="#2856eb" stroke="#1944c4" />
              <path d={cross} fill={`url(#${gradient})`} stroke="white" strokeWidth="1.25" />
            </svg>
          );
        })}
      </div>
    </div>
  );
}

export default function AuthExperienceShell({ title, description, children }: AuthExperienceShellProps) {
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  return (
    <div className="account-screen">
      <header className="account-masthead">
        <Link to="/" aria-label="Zebra Synapse home"><Brand /></Link>
        <Link to="/" className="account-back"><ArrowLeft size={16} /> Back home</Link>
      </header>
      <main className="account-layout">
        <div className="account-intro">
          <MedicalCross />
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {children}
      </main>
      <footer className="account-footer">
        <span>© {new Date().getFullYear()} Zebra Synapse</span>
        <FooterLegalModals />
      </footer>
    </div>
  );
}
