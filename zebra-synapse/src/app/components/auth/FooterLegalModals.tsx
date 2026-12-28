import { useState, type FormEvent } from "react";
import { ArrowUpRight, Copy, FileText, LockKeyhole, Mail, Shield } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import "../../../styles/account.css";

const sections = {
  privacy: {
    label: "Privacy",
    title: "Privacy & your data",
    description: "Your portal can hold personal details, medical records, appointments and care conversations.",
    icon: LockKeyhole,
    topics: [
      ["Your profile", "You can review and edit your profile in Account settings. This browser can retain a local copy of your profile and preferences."],
      ["Reports and messages", "Your care team may be able to see reports and messages linked to your account. Check who you’re connected with before sharing a record."],
      ["Questions about your information", "Ask your care provider for its privacy policy, data retention practices and options to request a copy or correction."],
    ],
  },
  terms: {
    label: "Terms",
    title: "Terms of use",
    description: "Zebra Synapse helps patients and clinicians organize records and coordinate care.",
    icon: FileText,
    topics: [
      ["Using your account", "Use your own credentials, enter accurate profile details and sign out on shared devices. Doctors should use their professional account for clinical work."],
      ["Reviewing insights", "Automated summaries and extracted results can contain errors. Review the original report and discuss decisions with the clinician responsible for your care."],
      ["Urgent care", "For emergencies, contact local emergency services directly. Portal messages and appointments are for routine care."],
    ],
  },
  hipaa: {
    label: "HIPAA",
    title: "HIPAA & privacy",
    description: "This interface does not establish the compliance status of a particular installation.",
    icon: Shield,
    topics: [
      ["Before sharing records", "Confirm with your provider that this portal is approved for the information you plan to share."],
      ["For clinical teams", "Your organization’s privacy team can explain the agreements, access controls and reporting procedures in place for this workspace."],
    ],
  },
  contact: {
    label: "Contact",
    title: "Contact support",
    description: "Prepare a message for your email app. Leave out passwords and medical information.",
    icon: Mail,
    topics: [],
  },
};

type Section = keyof typeof sections;
const support = "support@zebrasynapse.health";

function ContactForm() {
  const prepare = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const message = String(form.get("message") ?? "").trim();
    if (!name || !message) {
      toast.error("Enter your name and a message.");
      return;
    }
    const subject = String(form.get("category"));
    const body = `${message}\n\n${name}\n${form.get("email")}`;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    if (submitter?.getAttribute("value") === "copy") {
      try {
        await navigator.clipboard.writeText(`${subject}\n\n${body}`);
        toast.success("Draft copied.");
      } catch {
        toast.error("Couldn’t copy the draft. Select and copy your message instead.");
      }
      return;
    }
    window.location.href = `mailto:${support}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <form className="account-form" onSubmit={prepare}>
      <div className="account-pair">
        <label>Full name<input required autoComplete="name" name="name" /></label>
        <label>Email address<input required type="email" autoComplete="email" name="email" /></label>
      </div>
      <label>
        Topic
        <select name="category">
          <option>General inquiry</option>
          <option>Patient portal support</option>
          <option>Doctor onboarding</option>
          <option>HIPAA and privacy</option>
          <option>Report a problem</option>
        </select>
      </label>
      <label>Message<textarea name="message" required rows={4} placeholder="How can we help?" /></label>
      <div className="account-contact-actions">
        <button className="account-action" type="submit" value="compose">Open email app <ArrowUpRight size={16} /></button>
        <button className="account-secondary" type="submit" value="copy"><Copy size={16} /> Copy draft</button>
      </div>
      <p className="account-hint">Send your message to <a className="account-link" href={`mailto:${support}`}>{support}</a>.</p>
    </form>
  );
}

export default function FooterLegalModals() {
  const [active, setActive] = useState<Section | null>(null);
  const section = active && sections[active];

  return (
    <>
      <nav aria-label="Information and support" className="account-legal">
        {(Object.keys(sections) as Section[]).map((id) => (
          <button key={id} type="button" aria-haspopup="dialog" onClick={() => setActive(id)}>
            {sections[id].label}
          </button>
        ))}
      </nav>
      <Dialog open={!!active} onOpenChange={(open) => !open && setActive(null)}>
        {section && (
          <DialogContent className="account-dialog">
            <DialogHeader>
              <span className="account-symbol"><section.icon size={21} /></span>
              <DialogTitle className="account-title">{section.title}</DialogTitle>
              <DialogDescription>{section.description}</DialogDescription>
            </DialogHeader>
            {section.topics.map(([title, body]) => (
              <section className="account-topic" key={title}>
                <h3>{title}</h3>
                <p>{body}</p>
              </section>
            ))}
            {active === "contact" && <ContactForm />}
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
