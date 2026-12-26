import { useEffect, useState } from "react";
import { useFacility } from "@/context/FacilityContext";
import { useUser } from "@/context/UserContext";
import apiClient from "@/services/apiClient";

type Access = "none" | "viewer" | "editor";
type Decision = { actorId: string; facilityId: string; access: Access };

// No persisted grants. The server independently enforces every protected request.
export function useFinancialAccess() {
  const { user } = useUser();
  const { selectedFacilityId: facilityId } = useFacility();
  const actorId = user?._id || (user as { id?: string } | null)?.id;
  const [decision, setDecision] = useState<Decision>();
  useEffect(() => {
    let active = true;
    let revision = 0;
    async function refresh() {
      const current = ++revision;

      if (!actorId || !facilityId || user?.role === 'qa') return;
      try {
        const { data } = await apiClient.get<Decision>("/auth/financial-access", {
          headers: { "x-facility-id": facilityId },
        });
        if (active && current === revision && data.actorId === actorId && data.facilityId === facilityId &&
            (data.access === "viewer" || data.access === "editor")) setDecision(data);
        else if (active && current === revision) setDecision(undefined);
      } catch { if (active && current === revision) setDecision(undefined); }
    }
    setDecision(undefined);
    void refresh();
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [actorId, facilityId, user?.role]);
  const access = decision && decision.actorId === actorId && decision.facilityId === facilityId
    ? decision.access : "none";
  return { actorId, facilityId, canRead: access !== "none", canEdit: access === "editor" };
}
