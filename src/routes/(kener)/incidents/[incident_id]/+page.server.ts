import type { PageServerLoad } from "./$types";
import { error } from "@sveltejs/kit";
import {
  GetIncidentById,
  GetIncidentCommentsByIncidentId,
  GetAffectedMonitorsByIncidentId,
} from "$lib/server/controllers/dashboardController.js";
import db from "$lib/server/db/db";
import { GuardAdmittedEvent } from "$lib/server/publicOrigins.js";

export const load: PageServerLoad = async ({ params, parent, locals, url }) => {
  const { incident_id } = params;
  const incidentIdNum = Number(incident_id);
  if (isNaN(incidentIdNum)) {
    throw error(400, { message: "Invalid incident ID" });
  }

  // Fetch incident details
  const incident = await GetIncidentById(incidentIdNum);
  if (!incident) {
    throw error(404, { message: "Incident not found" });
  }
  if (locals.publicOrigin) {
    const monitorTags = (await db.getMonitorsByIncidentId(incidentIdNum, true)).map((m) => m.monitor_tag);
    await GuardAdmittedEvent(
      locals.publicOrigin,
      incident.is_global === "YES",
      monitorTags,
      `/incidents/${incidentIdNum}`,
      url.search,
    );
  }
  const { canSeeHiddenMonitors } = await parent();
  const affectedMonitors = await GetAffectedMonitorsByIncidentId(incidentIdNum, canSeeHiddenMonitors);
  if (incident.is_global !== "YES" && affectedMonitors.length === 0) {
    throw error(404, { message: "Incident not found" });
  }
  const comments = await GetIncidentCommentsByIncidentId(incidentIdNum);

  return {
    ...{ incident, comments, affectedMonitors },
  };
};
