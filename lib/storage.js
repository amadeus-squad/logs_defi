import { randomUUID } from "node:crypto";
import { key, redis } from "./redis.js";
import { LEVELS, MAX_AGE, RETENTION, eventReference, normalizeEvent, record } from "./events.js";

const names = ["events", "event-records", "references", "incidents"];
const keys = () => names.map(key);
export const summary = ({ stack, componentStack, breadcrumbs, userAgent, ...event }) => event;
const appendHistory = `
local function history(audit, id, action)
  local stored = redis.call('HGET', audit, id)
  local entries = stored and cjson.decode(stored) or {}
  table.insert(entries, 1, action)
  if #entries > 25 then table.remove(entries) end
  redis.call('HSET', audit, id, cjson.encode(entries))
end
`;

const insert = appendHistory + `
local event = cjson.decode(ARGV[1])
local previous = redis.call('HGET', KEYS[2], event.id)
if previous then return {'duplicate', cjson.decode(previous).reference} end
if redis.call('EXISTS', KEYS[5]) == 1 then return {'expired'} end
if redis.call('HEXISTS', KEYS[3], event.reference) == 1 then return {'collision'} end
local value = redis.call('HGET', KEYS[4], event.incidentId)
local incident = value and cjson.decode(value) or cjson.decode(ARGV[2])
local priorSeverity = incident.rank
local priority = ''
if incident.occurrenceCount == 0 and ARGV[4] == '4' then priority = 'nouveau' end
if incident.status == 'RESOLVED' and event.timestamp > incident.resolvedAt and event.ingestedAt > incident.resolvedAt then
  incident.status = 'REOPENED'
  incident.reopenCount = incident.reopenCount + 1
  history(KEYS[6], event.incidentId, { timestamp = event.ingestedAt, status = 'REOPENED', kind = 'automatic', reference = event.reference })
  priority = 'récurrence'
end
local rank = tonumber(ARGV[4])
if rank > priorSeverity then
  incident.rank = rank
  incident.severity = event.level
  if incident.occurrenceCount > 0 and priority == '' then priority = 'escalade' end
end
incident.occurrenceCount = incident.occurrenceCount + 1
incident.retained = incident.retained + 1
incident.updatedAt = event.ingestedAt
if event.timestamp < incident.firstSeen then incident.firstSeen = event.timestamp end
if event.timestamp >= incident.lastSeen then
  incident.lastSeen = event.timestamp
  incident.latestEventId = event.id
end
if priority == '' and incident.occurrenceCount % tonumber(ARGV[5]) == 0 then priority = 'seuil' end
redis.call('HSET', KEYS[4], event.incidentId, cjson.encode(incident))
redis.call('SET', KEYS[5], '1', 'PX', ARGV[6])
redis.call('HSET', KEYS[2], event.id, ARGV[1])
redis.call('HSET', KEYS[3], event.reference, event.id)
redis.call('LPUSH', KEYS[1], ARGV[7])
if redis.call('LLEN', KEYS[1]) > tonumber(ARGV[3]) then
  local old = cjson.decode(redis.call('RPOP', KEYS[1]))
  redis.call('HDEL', KEYS[2], old.id)
  redis.call('HDEL', KEYS[3], old.reference)
  local group = cjson.decode(redis.call('HGET', KEYS[4], old.incidentId))
  group.retained = group.retained - 1
  if group.retained == 0 and not group.legacy then
    redis.call('HDEL', KEYS[4], old.incidentId)
    redis.call('HDEL', KEYS[6], old.incidentId)
  else
    redis.call('HSET', KEYS[4], old.incidentId, cjson.encode(group))
  end
end
return {'inserted', event.reference, priority}
`;

function initial(e) {
  return {
    id: e.incidentId, fingerprint: e.fingerprint, title: e.message, component: e.component,
    source: e.source, severity: e.level, rank: 0, status: "OPEN",
    occurrenceCount: 0, retained: 0, firstSeen: e.timestamp, lastSeen: e.timestamp, latestEventId: e.id,
    resolvedAt: null, resolutionNote: null, reopenCount: 0, checklist: {},
  };
}

export async function save(event) {
  const threshold = Math.max(2, Math.min(1000, Math.floor(Number(process.env.ALERT_THRESHOLD) || 10)));
  for (let attempt = 0; attempt < 3; attempt++) {
    const [state, reference, priority] = await redis().eval(insert, [...keys(), key(`seen:${event.id}`), key("audit")],
      [JSON.stringify(event), JSON.stringify(initial(event)), RETENTION, LEVELS.indexOf(event.level) + 1,
        threshold, MAX_AGE * 2, JSON.stringify(summary(event))]);
    if (state !== "collision") return { state, reference, priority };
    event.reference = eventReference(randomUUID());
  }
  return { state: "collision" };
}

export async function snapshot() {
  const [modern, stored] = await redis().multi()
    .lrange(key("events"), 0, RETENTION - 1).hgetall(key("incidents")).exec();
  const remaining = RETENTION - modern.length;
  const legacy = remaining ? await redis().lrange("logs", 0, remaining - 1) : [];
  const old = legacy.filter(record).filter((e) => typeof e.id === "string").map((e) => normalizeEvent(e, "legacy"));
  const events = modern.concat(old).slice(0, RETENTION);
  const groups = new Map();
  for (const event of events) {
    if (groups.has(event.incidentId)) continue;
    const current = stored?.[event.incidentId];
    groups.set(event.incidentId, current || { ...initial(event), legacy: true });
  }
  for (const event of events.slice(modern.length)) {
    const group = groups.get(event.incidentId);
    group.legacy = true;
    group.occurrenceCount += 1;
    if (event.timestamp < group.firstSeen) group.firstSeen = event.timestamp;
    if (event.timestamp >= group.lastSeen) {
      group.lastSeen = event.timestamp;
      group.latestEventId = event.id;
    }
    if (LEVELS.indexOf(event.level) + 1 > group.rank) {
      group.rank = LEVELS.indexOf(event.level) + 1;
      group.severity = event.level;
    }
  }
  return { events, incidents: [...groups.values()] };
}

const change = appendHistory + `
local old = redis.call('HGET', KEYS[1], ARGV[1])
if not old and ARGV[2] == '' then return 0 end
local i = cjson.decode(old or ARGV[2])
local action = cjson.decode(ARGV[3])
i.updatedAt = action.timestamp
if action.kind == 'checklist' then
  i.checklist[action.step] = action.checked
else
  if action.status and action.status ~= i.status then
    if action.status == 'REOPENED' and i.status ~= 'RESOLVED' then return -1 end
    if i.status == 'RESOLVED' and action.status ~= 'REOPENED' then return -1 end
    i.status = action.status
    if action.status == 'RESOLVED' then
      i.resolvedAt = action.timestamp
      i.resolutionNote = action.note or cjson.null
    elseif action.status == 'REOPENED' then
      i.reopenCount = i.reopenCount + 1
    end
  elseif not action.note then return -1
  end
  action.status = i.status
  history(KEYS[2], ARGV[1], action)
end
redis.call('HSET', KEYS[1], ARGV[1], cjson.encode(i))
return 1
`;

export async function updateIncident(id, action) {
  const { incidents } = await snapshot();
  const incident = incidents.find((item) => item.id === id);
  if (!incident) return 0;
  // A legacy group has no retained modern events and can be initialized without rewriting logs.
  const seed = incident.legacy && !incident.retained ? { ...incident, occurrenceCount: 0 } : null;
  return redis().eval(change, [key("incidents"), key("audit")], [id, seed ? JSON.stringify(seed) : "", JSON.stringify(action)]);
}

export async function auditHistory(id) {
  return await redis().hget(key("audit"), id) || [];
}

export function matches(event, search) {
  if (!search) return true;
  if (search.startsWith("err-")) return event.reference.toLowerCase() === search;
  return [event.reference, event.id, event.incidentId, event.traceId, event.component, event.message,
    event.route, event.httpStatus, event.fingerprint, event.metadata.endpoint]
    .some((value) => String(value ?? "").toLowerCase().includes(search));
}

export async function findReference(reference) {
  return redis().eval(
    "local id = redis.call('HGET', KEYS[1], ARGV[1]); if id then return redis.call('HGET', KEYS[2], id) end",
    [key("references"), key("event-records")], [reference],
  );
}

export async function fullEvents(events) {
  const modernIds = events.filter((event) => event.environment !== "historique").map((event) => event.id);
  const records = modernIds.length ? await redis().hmget(key("event-records"), ...modernIds) : {};
  return events.map((event) => event.environment === "historique" ? event : records?.[event.id]).filter(Boolean);
}

export async function exportEventsById(ids) {
  const records = await redis().hmget(key("event-records"), ...ids);
  if (ids.every((id) => records?.[id])) return ids.map((id) => records[id]);
  const { events } = await snapshot();
  const legacy = new Map(events.filter((event) => event.environment === "historique").map((event) => [event.id, event]));
  return ids.map((id) => records?.[id] || legacy.get(id)).filter(Boolean);
}
