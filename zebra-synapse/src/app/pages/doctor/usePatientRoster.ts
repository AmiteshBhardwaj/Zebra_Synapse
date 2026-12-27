import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../../auth/AuthContext";
import { getSupabase } from "../../../lib/supabase";
import {
  CARE_RELATIONSHIPS_FALLBACK_SELECT,
  CARE_RELATIONSHIPS_LIST_SELECT,
  mapRowToListItem,
  type CareRelationshipListRow,
  type DoctorPatientListItem,
} from "../../../lib/careRelationships";

/** Keep chart identities and the booking picker in sync with the same roster. */
export function usePatientRoster() {
  const doctorId = useAuth().user?.id;
  const [patients, setPatients] = useState<DoctorPatientListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision(value => value + 1), []);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setPatients([]);
    const sb = getSupabase();
    if (!sb || !doctorId || doctorId === "demo-doctor-id") {
      setLoading(false);
      return;
    }

    setLoading(true);
    const fetchRows = (fields: string) => sb.from("care_relationships")
      .select(fields)
      .eq("doctor_id", doctorId)
      .order("created_at", { ascending: false });

    async function load() {
      try {
        let result = await fetchRows(CARE_RELATIONSHIPS_LIST_SELECT);
        if (result.error && /height_cm|does not exist/.test(result.error.message)) {
          result = await fetchRows(CARE_RELATIONSHIPS_FALLBACK_SELECT);
        }
        if (cancelled) return;
        if (result.error) throw result.error;
        const rows = (result.data ?? []) as unknown as CareRelationshipListRow[];
        setPatients(rows.map(mapRowToListItem));
      } catch {
        if (!cancelled) setError("Check your connection and try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [doctorId, revision]);

  return { patients, loading, error, reload };
}
