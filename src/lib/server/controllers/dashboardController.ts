import db from "../db/db.js";
import { GetMinuteStartNowTimestampUTC, BeginningOfMinute, BeginningOfDay } from "../tool.js";
import { GetPageByPathWithMonitors, GetLatestMonitoringDataAllActive } from "./controller.js";
import { GetPageShownMonitorContext } from "./pagesController.js";
import { GetMonitorsParsed } from "./monitorsController.js";
import { GetStatusSummary, GetStatusBgColor, CollapseStatusCounts, ResolveGroupMemberDisplay } from "../../clientTools";
import { IsCurrentResult } from "../services/statusFreshness.js";

import type {
  IncidentRecord,
  IncidentCommentRecord,
  IncidentForMonitorListWithComments,
  MaintenanceEventsMonitorList,
  PageRecordTyped,
  TimestampStatusCount,
  PageSettingsType,
  IncidentMonitorDetailRecord,
} from "../types/db.js";
import type { GroupMemberDisplay, GroupMonitorTypeData } from "../types/monitor.js";
import GC, { PAGE_STATUS_MESSAGES } from "../../global-constants.js";
import type { LayoutServerData } from "./layoutController.js";
import type { NotificationEvent } from "../../types/notifications.js";

export type { NotificationEvent };

// Default page settings
const defaultPageSettings: PageSettingsType = {
  monitor_status_history_days: {
    desktop: GC.DEFAULT_STATUS_HISTORY_DAYS_DESKTOP,
    mobile: GC.DEFAULT_STATUS_HISTORY_DAYS_MOBILE,
  },
  monitor_layout_style: GC.DEFAULT_MONITOR_LAYOUT_STYLE,
};

export interface NotificationPayload {
  notifications: NotificationEvent[];
}

// Type for incident with comments
export type IncidentWithComments = IncidentRecord & {
  comments: IncidentCommentRecord[];
};

//ongoing maintenance function using maintenance tables
const GetOngoingMaintenances = async (
  monitor_tags: string[],
  nowTs: number,
): Promise<MaintenanceEventsMonitorList[]> => {
  const ongoingMaintenances = await db.getOngoingMaintenanceEventsForMonitorList(nowTs, monitor_tags);
  return ongoingMaintenances;
};

//given array of monitor tags, get ongoing incidents for dashboard
export const GetOngoingIncidentsForMonitorList = async (
  monitor_tags: string[],
): Promise<IncidentForMonitorListWithComments[]> => {
  const now = GetMinuteStartNowTimestampUTC();
  const ongoingIncidents = await db.getOngoingIncidentsForMonitorListWithComments(now, monitor_tags);
  return ongoingIncidents;
};

//given array of monitor tags, get recently resolved incidents for dashboard
export const GetResolvedIncidentsForMonitorList = async (
  monitor_tags: string[],
  limit: number = 5,
  daysInPast: number = 7,
): Promise<IncidentForMonitorListWithComments[]> => {
  const now = GetMinuteStartNowTimestampUTC();
  return await db.getResolvedIncidentsForMonitorListWithComments(now, monitor_tags, limit, daysInPast);
};

// ============ Maintenance Events for Monitor List ============

/**
 * Get ongoing maintenance events for a list of monitors
 * Returns maintenance events that are currently in progress
 */
export const GetOngoingMaintenanceEventsForMonitorList = async (
  monitor_tags: string[],
): Promise<MaintenanceEventsMonitorList[]> => {
  const now = GetMinuteStartNowTimestampUTC();
  const ongoingMaintenances = await db.getOngoingMaintenanceEventsForMonitorList(now, monitor_tags);
  return ongoingMaintenances;
};

/**
 * Get past/completed maintenance events for a list of monitors
 * Returns maintenance events that ended within the specified days
 */
export const GetPastMaintenanceEventsForMonitorList = async (
  monitor_tags: string[],
  limit: number = 5,
  daysInPast: number = 7,
): Promise<MaintenanceEventsMonitorList[]> => {
  const now = GetMinuteStartNowTimestampUTC();
  const pastMaintenances = await db.getPastMaintenanceEventsForMonitorList(now, monitor_tags, limit, daysInPast);
  return pastMaintenances;
};

/**
 * Get upcoming maintenance events for a list of monitors
 * Returns scheduled maintenance events within the specified days
 */
export const GetUpcomingMaintenanceEventsForMonitorList = async (
  monitor_tags: string[],
  limit: number = 5,
  daysInFuture: number = 7,
): Promise<MaintenanceEventsMonitorList[]> => {
  const now = GetMinuteStartNowTimestampUTC();
  const upcomingMaintenances = await db.getUpcomingMaintenanceEventsForMonitorList(
    now,
    monitor_tags,
    limit,
    daysInFuture,
  );
  return upcomingMaintenances;
};

// ============ Incident Detail Functions ============

/**
 * Get incident by ID
 */
export const GetIncidentById = async (id: number): Promise<Omit<IncidentRecord, "incident_source"> | undefined> => {
  return await db.getIncidentById(id);
};

/**
 * Get incident comments by incident ID
 */
export const GetIncidentCommentsByIncidentId = async (incident_id: number): Promise<IncidentCommentRecord[]> => {
  return await db.getActiveIncidentComments(incident_id);
};

/**
 * Get affected monitors by incident ID
 */
export const GetAffectedMonitorsByIncidentId = async (
  incident_id: number,
  includeHidden = false,
): Promise<Array<IncidentMonitorDetailRecord>> => {
  return await db.getMonitorsByIncidentId(incident_id, includeHidden);
};

// ============ Page Dashboard Data ============

export interface PageNavItem {
  page_title: string;
  page_path: string;
  page_header: string;
  page_logo: string | null;
}

export interface PageDashboardData {
  pageStatus: { statusSummary: string; statusClass: string };
  ongoingIncidents: IncidentForMonitorListWithComments[];
  ongoingMaintenances: MaintenanceEventsMonitorList[];
  upcomingMaintenances: MaintenanceEventsMonitorList[];
  monitorTags: string[];
  /** The page's monitors and the members of its groups, whose events the page lists. */
  eventMonitorTags: string[];
  /** For each of eventMonitorTags, the names of the groups leading to it from a page row, for event chips. */
  eventMonitorContext: Record<string, string[]>;
  monitorGroupMembersByTag: Record<string, string[]>;
  monitorGroupMemberDisplayByTag: Record<string, GroupMemberDisplay>;
  pageDetails: PageRecordTyped;
  socialPagePreviewImage?: string;
  metaPageTitle?: string;
  metaPageDescription?: string;
}

/**
 * Summarize a page from each of its monitors' latest result. A monitor with no result, a NO_DATA result, or only a
 * last-known result from before its previous scheduled run is unknown. Unknown monitors never count as up: a page
 * whose known monitors are all up but which cannot see some of the rest says so instead of claiming everything is
 * operational. Outage, degradation and maintenance read as before from the monitors that are known.
 */
export const BuildPageStatus = (
  monitorTags: string[],
  latestData: Array<{ monitor_tag: string; timestamp: number; status?: string | null; latency?: number | null }>,
  cronByTag: Map<string, string | null | undefined>,
  nowTs: number,
) => {
  let upsInLatestData = 0;
  let downsInLatestData = 0;
  let degradedsInLatestData = 0;
  let maintenancesInLatestData = 0;
  let unknownMonitors = 0;
  let latencySum = 0;
  let maxLatency = 0;
  let minLatency = Infinity;

  const latestByTag = new Map(latestData.map((data) => [data.monitor_tag, data]));
  for (const tag of new Set(monitorTags)) {
    const data = latestByTag.get(tag);
    if (!data || !IsCurrentResult(cronByTag.get(tag), data.timestamp, nowTs)) {
      unknownMonitors++;
      continue;
    }

    if (data.status === GC.UP) {
      upsInLatestData++;
    } else if (data.status === GC.DOWN) {
      downsInLatestData++;
    } else if (data.status === GC.DEGRADED) {
      degradedsInLatestData++;
    } else if (data.status === GC.MAINTENANCE) {
      maintenancesInLatestData++;
    } else {
      unknownMonitors++;
    }

    const latency = data.latency || 0;
    latencySum += latency;
    if (latency > maxLatency) {
      maxLatency = latency;
    }
    if (latency < minLatency) {
      minLatency = latency;
    }
  }

  const item: TimestampStatusCount = {
    ts: nowTs,
    countOfUp: upsInLatestData,
    countOfDown: downsInLatestData,
    countOfDegraded: degradedsInLatestData,
    countOfMaintenance: maintenancesInLatestData,
    avgLatency: latencySum / (latestData.length || 1),
    maxLatency,
    minLatency: minLatency === Infinity ? 0 : minLatency,
  };

  if (unknownMonitors > 0 && CollapseStatusCounts(item) === GC.UP) {
    return { statusSummary: PAGE_STATUS_MESSAGES.PARTIAL_NO_DATA, statusClass: "bg-muted-foreground" };
  }
  return {
    statusSummary: GetStatusSummary(item),
    statusClass: GetStatusBgColor(item),
  };
};

export const BuildNotificationPayload = (
  ongoingIncidents: IncidentForMonitorListWithComments[],
  ongoingMaintenances: MaintenanceEventsMonitorList[],
  pastResolvedIncidents: IncidentForMonitorListWithComments[],
  upcomingMaintenances: MaintenanceEventsMonitorList[],
  pastMaintenances: MaintenanceEventsMonitorList[],
  nowTs: number,
): NotificationPayload => {
  const notifications: Array<NotificationEvent & { sortTs: number }> = [];

  for (const incident of ongoingIncidents) {
    const ts = incident.start_date_time;
    notifications.push({
      sortTs: ts,
      eventURL: `/incidents/${incident.id}`,
      eventTitle: incident.title,
      eventDate: new Date(ts * 1000).toISOString(),
      eventType: "incident",
      eventStartDateTime: incident.start_date_time,
      eventEndDateTime: incident.end_date_time,
      eventStatus: incident.state,
    });
  }

  for (const incident of pastResolvedIncidents) {
    const ts = incident.end_date_time ?? incident.start_date_time;
    notifications.push({
      sortTs: ts,
      eventURL: `/incidents/${incident.id}`,
      eventTitle: incident.title,
      eventDate: new Date(ts * 1000).toISOString(),
      eventType: "incident",
      eventStartDateTime: incident.start_date_time,
      eventEndDateTime: incident.end_date_time,
      eventStatus: incident.state,
    });
  }

  for (const maintenance of ongoingMaintenances) {
    const ts = maintenance.start_date_time;
    notifications.push({
      sortTs: ts,
      eventURL: `/maintenances/${maintenance.id}`,
      eventTitle: maintenance.title,
      eventDate: new Date(ts * 1000).toISOString(),
      eventType: "maintenance",
      eventStartDateTime: maintenance.start_date_time,
      eventEndDateTime: maintenance.end_date_time,
      eventStatus: GC.ONGOING,
    });
  }

  for (const maintenance of upcomingMaintenances) {
    const ts = maintenance.start_date_time;
    notifications.push({
      sortTs: ts,
      eventURL: `/maintenances/${maintenance.id}`,
      eventTitle: maintenance.title,
      eventDate: new Date(ts * 1000).toISOString(),
      eventType: "maintenance",
      eventStartDateTime: maintenance.start_date_time,
      eventEndDateTime: maintenance.end_date_time,
      eventStatus: GC.SCHEDULED,
    });
  }

  for (const maintenance of pastMaintenances) {
    const ts = maintenance.end_date_time;
    notifications.push({
      sortTs: ts,
      eventURL: `/maintenances/${maintenance.id}`,
      eventTitle: maintenance.title,
      eventDate: new Date(ts * 1000).toISOString(),
      eventType: "maintenance",
      eventStartDateTime: maintenance.start_date_time,
      eventEndDateTime: maintenance.end_date_time,
      eventStatus: GC.COMPLETED,
    });
  }

  return {
    notifications: notifications.sort((a, b) => a.sortTs - b.sortTs).map(({ sortTs, ...item }) => item),
  };
};

/**
 * Get all dashboard data for a status page
 * @param pagePath - The URL path of the page (e.g., "/" or "/api")
 * @returns Dashboard data or null if page not found
 */
export const GetPageDashboardData = async (
  pagePath: string,
  layoutData: LayoutServerData,
): Promise<PageDashboardData | null> => {
  const pageData = await GetPageByPathWithMonitors(pagePath, layoutData.canSeeHiddenMonitors);
  if (!pageData) {
    return null;
  }

  const { page: pageDetails, monitors: pageMonitors } = pageData;
  const monitorTags = pageMonitors.map((pm) => pm.monitor_tag);

  // Parse page settings with defaults
  let settings: PageSettingsType = defaultPageSettings;
  if (pageDetails.page_settings_json) {
    try {
      const parsed =
        typeof pageDetails.page_settings_json === "string"
          ? JSON.parse(pageDetails.page_settings_json)
          : pageDetails.page_settings_json;
      settings = { ...defaultPageSettings, ...parsed };
    } catch {
      settings = defaultPageSettings;
    }
  }
  const nowTs = GetMinuteStartNowTimestampUTC();

  // Convert to PageRecordTyped with parsed settings
  const pageDetailsTyped: PageRecordTyped = {
    id: pageDetails.id,
    page_path: pageDetails.page_path,
    page_title: pageDetails.page_title,
    page_header: pageDetails.page_header,
    page_subheader: pageDetails.page_subheader,
    page_logo: pageDetails.page_logo,
    page_settings: settings,
    created_at: pageDetails.created_at,
    updated_at: pageDetails.updated_at,
  };

  let socialPagePreviewImage: string | undefined = layoutData.socialPreviewImage;
  let metaPageTitle: string | undefined = layoutData.metaSiteTitle;
  let metaPageDescription: string | undefined = layoutData.metaSiteDescription;
  if (!!pageDetails.page_settings_json) {
    try {
      const pageSettings = JSON.parse(pageDetails.page_settings_json);
      if (pageSettings) {
        socialPagePreviewImage = pageSettings.socialPagePreviewImage || layoutData.socialPreviewImage;
        metaPageTitle = pageSettings.metaPageTitle || layoutData.metaSiteTitle;
        metaPageDescription = pageSettings.metaPageDescription || layoutData.metaSiteDescription;
      }
    } catch (e) {
      // Ignore JSON parsing errors and fallback to layout data or defaults
    }
  }

  if (monitorTags.length === 0) {
    return {
      pageStatus: BuildPageStatus([], [], new Map(), nowTs),
      ongoingIncidents: [],
      ongoingMaintenances: [],
      upcomingMaintenances: [],
      monitorTags,
      eventMonitorTags: [],
      eventMonitorContext: {},
      monitorGroupMembersByTag: {},
      monitorGroupMemberDisplayByTag: {},
      pageDetails: pageDetailsTyped,
      socialPagePreviewImage,
      metaPageTitle,
      metaPageDescription,
    };
  }
  // An event on a group member belongs to the page that shows its group. Events leave out hidden monitors
  // for every viewer, so the signed-in view lists the same ones.
  const eventMonitorContext = await GetPageShownMonitorContext(pageDetails.id);
  const eventMonitorTags = [...eventMonitorContext.keys()];
  const eventSettings = layoutData.eventDisplaySettings;
  const showInlineEvents = eventSettings.showInlineEvents === true;
  // Fetch all dashboard data in parallel (respecting feature toggles)
  const [latestData, parsedMonitors, ongoingIncidents, ongoingMaintenances, upcomingMaintenances] = await Promise.all([
    GetLatestMonitoringDataAllActive(monitorTags),
    GetMonitorsParsed({
      tags: monitorTags,
      status: "ACTIVE",
      is_hidden: layoutData.canSeeHiddenMonitors ? undefined : "NO",
    }),
    showInlineEvents && eventSettings.incidents.enabled && eventSettings.incidents.ongoing.show
      ? GetOngoingIncidentsForMonitorList(eventMonitorTags)
      : Promise.resolve([] as IncidentForMonitorListWithComments[]),
    showInlineEvents && eventSettings.maintenances.enabled && eventSettings.maintenances.ongoing.show
      ? GetOngoingMaintenances(eventMonitorTags, nowTs)
      : Promise.resolve([] as MaintenanceEventsMonitorList[]),
    showInlineEvents && eventSettings.maintenances.enabled && eventSettings.maintenances.upcoming.show
      ? GetUpcomingMaintenanceEventsForMonitorList(
          eventMonitorTags,
          eventSettings.maintenances.upcoming.maxCount,
          eventSettings.maintenances.upcoming.daysInFuture,
        )
      : Promise.resolve([] as MaintenanceEventsMonitorList[]),
  ]);

  const pageStatus = BuildPageStatus(
    monitorTags,
    latestData,
    new Map(parsedMonitors.map((monitor) => [monitor.tag, monitor.cron])),
    nowTs,
  );
  const monitorGroupMembersByTag: Record<string, string[]> = {};
  const monitorGroupMemberDisplayByTag: Record<string, GroupMemberDisplay> = {};

  for (const monitor of parsedMonitors) {
    if (monitor.monitor_type !== "GROUP") continue;

    const groupData = monitor.type_data as GroupMonitorTypeData;
    if (!groupData?.monitors || !Array.isArray(groupData.monitors)) continue;

    monitorGroupMembersByTag[monitor.tag] = groupData.monitors.map((member) => member.tag);
    monitorGroupMemberDisplayByTag[monitor.tag] = ResolveGroupMemberDisplay(groupData.memberDisplay);
  }

  // Groups nested inside a page's groups expand in place too, so their members travel with the page data.
  if (Object.keys(monitorGroupMembersByTag).length > 0) {
    const membersByGroupTag = new Map<string, string[]>();
    for (const group of await GetMonitorsParsed({ monitor_type: "GROUP", status: "ACTIVE" })) {
      const groupData = group.type_data as GroupMonitorTypeData;
      if (Array.isArray(groupData?.monitors))
        membersByGroupTag.set(
          group.tag,
          groupData.monitors.map((m) => m.tag),
        );
    }
    const pending = Object.values(monitorGroupMembersByTag).flat();
    while (pending.length > 0) {
      const tag = pending.pop() as string;
      const members = membersByGroupTag.get(tag);
      if (!members || monitorGroupMembersByTag[tag]) continue;
      monitorGroupMembersByTag[tag] = members;
      pending.push(...members);
    }
  }

  return {
    pageStatus,
    ongoingIncidents,
    ongoingMaintenances,
    upcomingMaintenances,
    monitorTags,
    eventMonitorTags,
    eventMonitorContext: Object.fromEntries(eventMonitorContext),
    monitorGroupMembersByTag,
    monitorGroupMemberDisplayByTag,
    pageDetails: pageDetailsTyped,
    socialPagePreviewImage,
    metaPageTitle,
    metaPageDescription,
  };
};
