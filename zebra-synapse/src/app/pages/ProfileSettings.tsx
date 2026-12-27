import { useEffect, useMemo, useState } from "react";
import type { Profile } from "../../auth/types";
import { useAuth } from "../../auth/AuthContext";
import { calculateBmi, getBmiCategory } from "../../lib/careRelationships";
import { Copy, Check, HeartPulse, Utensils, Save, UserRound, Loader2, IdCard } from "lucide-react";
import "../../styles/account.css";
import { toast } from "sonner";

type UnitSystem = "metric" | "imperial";
type SettingsTab = "identity" | "vitals" | "diet";

const TABS = [
  { id: "identity", label: "Profile & identity", compact: "Profile", icon: UserRound },
  { id: "vitals", label: "Body metrics & vitals", compact: "Vitals", icon: HeartPulse },
  { id: "diet", label: "Diet & health preferences", compact: "Diet", icon: Utensils },
] as const;

const DIET_TYPES = [
  { id: "omnivore", label: "Omnivore" },
  { id: "vegetarian", label: "Vegetarian" },
  { id: "vegan", label: "Vegan" },
  { id: "eggetarian", label: "Eggetarian" },
  { id: "pescatarian", label: "Pescatarian" },
  { id: "jain", label: "Jain vegetarian" },
  { id: "keto", label: "Keto / low carb" },
  { id: "halal", label: "Halal" },
  { id: "kosher", label: "Kosher" },
];

const FOOD_ALLERGIES = [
  { id: "lactose", label: "Lactose intolerance" },
  { id: "gluten", label: "Gluten / celiac" },
  { id: "peanuts", label: "Peanuts & tree nuts" },
  { id: "shellfish", label: "Shellfish" },
  { id: "soy", label: "Soy" },
  { id: "eggs", label: "Eggs" },
  { id: "sesame", label: "Sesame" },
];

const DIETARY_CONDITIONS = [
  { id: "gerd", label: "GERD / acid reflux" },
  { id: "ibs", label: "IBS / low FODMAP" },
  { id: "diabetes", label: "Diabetes / low glycemic" },
  { id: "hypertension", label: "Hypertension / low sodium" },
  { id: "kidney_disease", label: "Kidney support" },
  { id: "gout", label: "Gout / low purine" },
];

function Choices({ title, items, selected, onSelect, single = false }: {
  title: string;
  items: Array<{ id: string; label: string }>;
  selected: string[];
  onSelect: (id: string) => void;
  single?: boolean;
}) {
  return (
    <fieldset>
      <legend>{title}</legend>
      <div className={single ? "settings-picks settings-diet" : "settings-picks"}>
        {items.map(({ id, label }) => (
          <button type="button" key={id} aria-pressed={selected.includes(id)} onClick={() => onSelect(id)}>
            {selected.includes(id) && <Check size={15} aria-hidden="true" />}<span>{label}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function IdArt() {
  return (
    <svg className="settings-id-art" viewBox="0 0 400 220" fill="none" aria-hidden="true">
      {Array.from({ length: 38 }, (_, i) => (
        <path key={i} d={`M -20 ${75 + 6 * i} Q 110 ${195 - i * 2} 208 ${90 + i * 3} T 430 ${-12 + 7 * i}`} stroke="currentColor" strokeWidth="1" />
      ))}
    </svg>
  );
}

export default function ProfileSettings() {
  const { user, profile, refreshProfile, updateProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<SettingsTab>("identity");

  const [fullName, setFullName] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [unitSystem, setUnitSystem] = useState<UnitSystem>("metric");

  // Metric states (source of truth for saving)
  const [heightCm, setHeightCm] = useState<string>("");
  const [weightKg, setWeightKg] = useState<string>("");

  // Imperial states
  const [heightFt, setHeightFt] = useState<string>("");
  const [heightIn, setHeightIn] = useState<string>("");
  const [weightLbs, setWeightLbs] = useState<string>("");

  // Demographics state
  const [age, setAge] = useState<string>("");
  const [gender, setGender] = useState<string>("");
  const [bloodType, setBloodType] = useState<string>("");

  // Dietary preferences states
  const [dietaryPreference, setDietaryPreference] = useState<string>("omnivore");
  const [foodAllergies, setFoodAllergies] = useState<string[]>([]);
  const [dietaryConditions, setDietaryConditions] = useState<string[]>([]);
  const [dietaryNotes, setDietaryNotes] = useState<string>("");

  // Diet & Metabolic Goals states
  const dietStorageKey = `zebra_diet_settings_${user?.id || "default"}`;
  const [activityLevel] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(`zebra_diet_settings_${user?.id || "default"}`);
      return saved ? JSON.parse(saved).activityLevel || "moderate" : "moderate";
    } catch {
      return "moderate";
    }
  });
  const [dietGoal] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(`zebra_diet_settings_${user?.id || "default"}`);
      return saved ? JSON.parse(saved).goal || "maintain_longevity" : "maintain_longevity";
    } catch {
      return "maintain_longevity";
    }
  });
  const [targetWeightKg] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(`zebra_diet_settings_${user?.id || "default"}`);
      return saved && JSON.parse(saved).targetWeightKg ? String(JSON.parse(saved).targetWeightKg) : "";
    } catch {
      return "";
    }
  });

  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name ?? "");
      setLicenseNumber(profile.license_number ?? "");

      let savedLocal: any = {};
      if (user?.id) {
        try {
          const raw = localStorage.getItem(`zebra_profile_${user.id}`);
          if (raw) savedLocal = JSON.parse(raw);
        } catch (e) {}
      }

      const effectiveH = profile.height_cm ?? savedLocal.height_cm;
      if (effectiveH != null && effectiveH > 0) {
        setHeightCm(effectiveH.toString());
        const totalInches = effectiveH / 2.54;
        const ft = Math.floor(totalInches / 12);
        const inch = Math.round((totalInches % 12) * 10) / 10;
        setHeightFt(ft.toString());
        setHeightIn(inch.toString());
      } else {
        setHeightCm("");
        setHeightFt("");
        setHeightIn("");
      }

      const effectiveW = profile.weight_kg ?? savedLocal.weight_kg;
      if (effectiveW != null && effectiveW > 0) {
        setWeightKg(effectiveW.toString());
        const lbs = Math.round(effectiveW * 2.20462 * 10) / 10;
        setWeightLbs(lbs.toString());
      } else {
        setWeightKg("");
        setWeightLbs("");
      }

      setDietaryPreference(profile.dietary_preference || savedLocal.dietary_preference || "omnivore");
      setFoodAllergies(profile.food_allergies || savedLocal.food_allergies || []);
      setDietaryConditions(profile.dietary_conditions || savedLocal.dietary_conditions || []);
      setDietaryNotes(profile.dietary_notes || savedLocal.dietary_notes || "");

      setAge(profile.age ? String(profile.age) : savedLocal.age ? String(savedLocal.age) : "");
      setGender(profile.gender || savedLocal.gender || "");
      setBloodType(profile.blood_type || savedLocal.blood_type || savedLocal.bloodType || "");
    }
  }, [profile, user]);

  const toggleAllergy = (id: string) => {
    setFoodAllergies((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleCondition = (id: string) => {
    setDietaryConditions((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleHeightCmChange = (val: string) => {
    setHeightCm(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      const totalInches = num / 2.54;
      const ft = Math.floor(totalInches / 12);
      const inch = Math.round((totalInches % 12) * 10) / 10;
      setHeightFt(ft.toString());
      setHeightIn(inch.toString());
    } else {
      setHeightFt("");
      setHeightIn("");
    }
  };

  const handleHeightImperialChange = (ftVal: string, inVal: string) => {
    setHeightFt(ftVal);
    setHeightIn(inVal);
    const ft = parseFloat(ftVal) || 0;
    const inch = parseFloat(inVal) || 0;
    const totalInches = ft * 12 + inch;
    if (totalInches > 0) {
      const cm = Math.round(totalInches * 2.54 * 10) / 10;
      setHeightCm(cm.toString());
    } else {
      setHeightCm("");
    }
  };

  const handleWeightKgChange = (val: string) => {
    setWeightKg(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      const lbs = Math.round(num * 2.20462 * 10) / 10;
      setWeightLbs(lbs.toString());
    } else {
      setWeightLbs("");
    }
  };

  const handleWeightLbsChange = (val: string) => {
    setWeightLbs(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      const kg = Math.round((num / 2.20462) * 10) / 10;
      setWeightKg(kg.toString());
    } else {
      setWeightKg("");
    }
  };

  const currentHeightNum = parseFloat(heightCm);
  const currentWeightNum = parseFloat(weightKg);

  const liveBmi = useMemo(() => {
    return calculateBmi(currentHeightNum, currentWeightNum);
  }, [currentHeightNum, currentWeightNum]);

  const bmiCategory = useMemo(() => {
    return getBmiCategory(liveBmi);
  }, [liveBmi]);

  const healthyWeightRange = useMemo(() => {
    if (!currentHeightNum || currentHeightNum <= 0) return null;
    const heightM = currentHeightNum / 100;
    const minKg = Math.round(18.5 * heightM * heightM * 10) / 10;
    const maxKg = Math.round(24.9 * heightM * heightM * 10) / 10;
    const minLbs = Math.round(minKg * 2.20462 * 10) / 10;
    const maxLbs = Math.round(maxKg * 2.20462 * 10) / 10;
    return {
      metric: `${minKg} – ${maxKg} kg`,
      imperial: `${minLbs} – ${maxLbs} lbs`,
    };
  }, [currentHeightNum]);

  const copyId = async () => {
    const id = user?.id;
    if (!id) return;
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      toast.success("Clinical ID copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user || !profile) {
      toast.error("Not signed in");
      return;
    }
    setSaving(true);
    const patch: Partial<Profile> = {
      full_name: fullName.trim() || null,
    };
    if (profile.role === "doctor") {
      patch.license_number = licenseNumber.trim() || null;
    } else if (profile.role === "patient") {
      const parsedH = parseFloat(heightCm);
      const parsedW = parseFloat(weightKg);
      const parsedAge = parseInt(age, 10);
      patch.height_cm = Number.isFinite(parsedH) && parsedH > 0 ? parsedH : null;
      patch.weight_kg = Number.isFinite(parsedW) && parsedW > 0 ? parsedW : null;
      patch.age = Number.isFinite(parsedAge) && parsedAge > 0 ? parsedAge : null;
      patch.gender = gender || null;
      patch.blood_type = bloodType || null;
      patch.dietary_preference = dietaryPreference || null;
      patch.food_allergies = foodAllergies;
      patch.dietary_conditions = dietaryConditions;
      patch.dietary_notes = dietaryNotes.trim() || null;

      try {
        const rawExisting = localStorage.getItem(`zebra_profile_${user.id}`);
        const parsedExisting = rawExisting ? JSON.parse(rawExisting) : {};
        localStorage.setItem(
          `zebra_profile_${user.id}`,
          JSON.stringify({
            ...profile,
            ...parsedExisting,
            ...patch,
          })
        );
      } catch (e) {
        console.warn("[settings] local profile backup error:", e);
      }

      try {
        const existing = localStorage.getItem(dietStorageKey);
        const parsed = existing ? JSON.parse(existing) : {};
        localStorage.setItem(
          dietStorageKey,
          JSON.stringify({
            ...parsed,
            currentWeightKg: Number.isFinite(parsedW) && parsedW > 0 ? parsedW : parsed.currentWeightKg,
            heightCm: Number.isFinite(parsedH) && parsedH > 0 ? parsedH : parsed.heightCm,
            age: Number.isFinite(parsedAge) && parsedAge > 0 ? parsedAge : parsed.age,
            gender: gender || parsed.gender,
            activityLevel,
            goal: dietGoal,
            targetWeightKg: parseFloat(targetWeightKg) || parsed.targetWeightKg || (parsedW > 0 ? parsedW : 70),
            dietaryPreference,
            foodAllergies,
            dietaryConditions,
            dietaryNotes,
          })
        );
      } catch {
        // ignore
      }
    }

    try {
      const { error } = await updateProfile(patch);
      if (error) {
        toast.error(error.message);
        return;
      }
      await refreshProfile();
      toast.success("Settings saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save your settings.");
    } finally {
      setSaving(false);
    }
  };

  if (!profile || !user) {
    return (
      <div className="flex h-full items-center justify-center gap-2 p-6 text-sm text-slate-600" role="status">
        <Loader2 className="size-4 animate-spin" /> Loading settings...
      </div>
    );
  }

  const isPatient = profile.role === "patient";
  const isMetric = unitSystem === "metric";
  const tab = isPatient ? activeTab : "identity";
  const displayName = fullName.trim() || (isPatient ? "Patient" : "Doctor");
  const initials = displayName.replace(/^Dr\.?\s+/i, "").split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();

  return (
    <form className="settings-page" onSubmit={handleSave}>
      <header className="settings-header">
        <div>
          <h1>Account settings</h1>
          <p>{isPatient ? "Manage your profile, measurements and dietary preferences." : "Manage your display name and medical license."}</p>
        </div>
      </header>

      {isPatient && (
        <div className="settings-tabs" role="group" aria-label="Settings sections">
          {TABS.map(({ id, icon: Icon, label, compact }) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setActiveTab(id)}
              aria-label={label}
            >
              <Icon size={17} />
              <span className="settings-tab-full">{label}</span>
              <span className="settings-tab-short">{compact}</span>
            </button>
          ))}
        </div>
      )}

      <div key={tab} className="settings-grid">
        {tab === "identity" && (
          <>
            <section className="settings-panel">
              <div className="settings-person">
                <span aria-hidden="true">{initials}</span>
                <div>
                  <h2>{displayName}</h2>
                  <p>{isPatient ? "Patient" : "Doctor"} account</p>
                </div>
              </div>
              <label>
                Full name
                <input id="full_name" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" placeholder="Your full name" />
              </label>
              {!isPatient && (
                <label>
                  Physician license number
                  <input id="license" value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value)} placeholder="MD-948201-CAL" />
                </label>
              )}
              {user.email && (
                <div>
                  <label>
                    Email address
                    <input type="email" value={user.email} readOnly />
                  </label>
                  <p className="account-hint">You use this address to sign in.</p>
                </div>
              )}
            </section>
            <aside className="settings-id">
              <IdArt />
              <div><IdCard size={22} /><h2>Clinical ID</h2></div>
              <p>{isPatient
                ? "Your doctor can use this ID to link your records to their account."
                : "This ID identifies your doctor profile in Zebra Synapse."}</p>
              <code>{user.id}</code>
              <button type="button" onClick={copyId} aria-live="polite">
                {copied ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy ID</>}
              </button>
            </aside>
          </>
        )}

        {tab === "vitals" && (
          <>
            <section className="settings-panel">
              <div className="settings-section-top">
                <h2>Measurements</h2>
                <div className="settings-units" role="group" aria-label="Measurement units">
                  <button type="button" aria-pressed={isMetric} onClick={() => setUnitSystem("metric")}>Metric</button>
                  <button type="button" aria-pressed={!isMetric} onClick={() => setUnitSystem("imperial")}>Imperial</button>
                </div>
              </div>
              <div className="settings-demographics">
                <label>
                  Age (years)
                  <input type="number" min="1" max="120" value={age} onChange={(e) => setAge(e.target.value)} placeholder="Age" />
                </label>
                <label>
                  Gender
                  <select value={gender} onChange={(e) => setGender(e.target.value)}>
                    <option value="">Select</option>
                    {["Female", "Male", "Non-binary", "Other"].map((option) => <option key={option}>{option}</option>)}
                  </select>
                </label>
                <label>
                  Blood group
                  <select value={bloodType} onChange={(e) => setBloodType(e.target.value)}>
                    <option value="">Select</option>
                    {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((option) => <option key={option}>{option}</option>)}
                  </select>
                </label>
              </div>
              {isMetric ? (
                <div className="account-pair">
                  <label>
                    Height (cm)
                    <input type="number" step="any" min="0" value={heightCm} onChange={(e) => handleHeightCmChange(e.target.value)} placeholder="Centimeters" />
                  </label>
                  <label>
                    Weight (kg)
                    <input type="number" step="any" min="0" value={weightKg} onChange={(e) => handleWeightKgChange(e.target.value)} placeholder="Kilograms" />
                  </label>
                </div>
              ) : (
                <div className="settings-demographics">
                  <label>
                    Height (ft)
                    <input type="number" min="0" value={heightFt} onChange={(e) => handleHeightImperialChange(e.target.value, heightIn)} placeholder="Feet" />
                  </label>
                  <label>
                    Height (in)
                    <input type="number" step="any" min="0" value={heightIn} onChange={(e) => handleHeightImperialChange(heightFt, e.target.value)} placeholder="Inches" />
                  </label>
                  <label>
                    Weight (lb)
                    <input type="number" step="any" min="0" value={weightLbs} onChange={(e) => handleWeightLbsChange(e.target.value)} placeholder="Pounds" />
                  </label>
                </div>
              )}
            </section>

            <aside className="settings-panel">
              <h2>Body mass index</h2>
              <div className="settings-bmi" aria-live="polite">
                <strong>{liveBmi ?? "—"} <span>kg/m²</span></strong>
                {liveBmi != null && <span>{bmiCategory.label}</span>}
              </div>
              <div className="settings-meter" aria-hidden="true">
                <div>
                  {liveBmi != null && <i style={{ left: `${Math.min(100, Math.max(0, (liveBmi - 10) / 30 * 100))}%` }} />}
                </div>
                <span style={{ left: "28.333%" }}>18.5</span><span style={{ left: "50%" }}>25</span><span style={{ left: "66.667%" }}>30</span>
              </div>
              {healthyWeightRange ? (
                <div>
                  <p className="account-hint">Weight range for BMI 18.5–24.9</p>
                  <strong>{healthyWeightRange[unitSystem]}</strong>
                </div>
              ) : (
                <p className="account-hint">Enter your height and weight to calculate your BMI.</p>
              )}
            </aside>
          </>
        )}

        {tab === "diet" && (
          <>
            <section className="settings-panel">
              <div>
                <h2>Dietary structure & allergies</h2>
                <p className="account-hint">Choose a diet style and any ingredients to avoid when planning meals.</p>
              </div>
              <Choices title="Primary diet style" items={DIET_TYPES} selected={[dietaryPreference]} onSelect={setDietaryPreference} single />
              <Choices title="Food allergies & intolerances" items={FOOD_ALLERGIES} selected={foodAllergies} onSelect={toggleAllergy} />
            </section>
            <section className="settings-panel">
              <h2>Health preferences</h2>
              <Choices title="Dietary considerations" items={DIETARY_CONDITIONS} selected={dietaryConditions} onSelect={toggleCondition} />
              <label>
                Additional notes
                <textarea
                  rows={4}
                  value={dietaryNotes}
                  onChange={(e) => setDietaryNotes(e.target.value)}
                  placeholder="Ingredients, meal times or preparation preferences"
                />
              </label>
            </section>
          </>
        )}
      </div>
      <div className="settings-save">
        <button type="submit" className="account-action" disabled={saving}>
          {saving ? <Loader2 className="animate-spin" size={17} /> : <Save size={17} />}
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
