import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  makeSlotKey,
  parseSlotKey,
  type AvailabilitySlot,
  type HangoutEvent,
  type Participant,
  type SlotKey,
} from '../types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const LOCAL_DATA_KEY = 'free-time:local-db:v2';
const LEGACY_LOCAL_DATA_KEY = 'free-time:local-db:v1';
const SAVED_USER_KEY = 'free-time:saved-participant-id';

const DEFAULT_EVENT_TITLE = 'Weekend Hangout';

interface LocalDatabase {
  participants: Participant[];
  events: HangoutEvent[];
  availabilities: AvailabilitySlot[];
}

function generateLocalId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function readLocalDb(): LocalDatabase {
  try {
    const raw = window.localStorage.getItem(LOCAL_DATA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
      const participants = Array.isArray(parsed.participants)
        ? parsed.participants
        : [];
      const fallbackAuthor = participants[0] ?? null;
      const events: HangoutEvent[] = Array.isArray(parsed.events)
        ? parsed.events.map((evt) => ({
            id: evt.id,
            title: evt.title,
            createdByParticipantId:
              evt.createdByParticipantId ?? fallbackAuthor?.id ?? null,
            createdByName: evt.createdByName ?? fallbackAuthor?.name ?? null,
            createdAt: evt.createdAt,
          }))
        : [];
      const db: LocalDatabase = {
        participants,
        events,
        availabilities: Array.isArray(parsed.availabilities) ? parsed.availabilities : [],
      };
      if (db.events.length === 0) {
        db.events.push({
          id: generateLocalId('evt'),
          title: DEFAULT_EVENT_TITLE,
          createdByParticipantId: fallbackAuthor?.id ?? null,
          createdByName: fallbackAuthor?.name ?? null,
          createdAt: new Date().toISOString(),
        });
        writeLocalDb(db);
      }
      return db;
    }

    // Migrate v1 local data if present
    const legacyRaw = window.localStorage.getItem(LEGACY_LOCAL_DATA_KEY);
    const defaultEvent: HangoutEvent = {
      id: generateLocalId('evt'),
      title: DEFAULT_EVENT_TITLE,
      createdByParticipantId: null,
      createdByName: null,
      createdAt: new Date().toISOString(),
    };
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as {
        participants?: Participant[];
        availabilities?: Array<{ participantId: string; dayDate: string; hour: number }>;
      };
      const legacyParticipants = Array.isArray(legacy.participants)
        ? legacy.participants
        : [];
      if (legacyParticipants[0]) {
        defaultEvent.createdByParticipantId = legacyParticipants[0].id;
        defaultEvent.createdByName = legacyParticipants[0].name;
      }
      const migrated: LocalDatabase = {
        participants: legacyParticipants,
        events: [defaultEvent],
        availabilities: Array.isArray(legacy.availabilities)
          ? legacy.availabilities.map((slot) => ({
              eventId: defaultEvent.id,
              participantId: slot.participantId,
              dayDate: slot.dayDate,
              hour: slot.hour,
            }))
          : [],
      };
      writeLocalDb(migrated);
      return migrated;
    }

    const fresh: LocalDatabase = {
      participants: [],
      events: [defaultEvent],
      availabilities: [],
    };
    writeLocalDb(fresh);
    return fresh;
  } catch {
    return {
      participants: [],
      events: [
        {
          id: 'local-default-event',
          title: DEFAULT_EVENT_TITLE,
          createdByParticipantId: null,
          createdByName: null,
          createdAt: new Date().toISOString(),
        },
      ],
      availabilities: [],
    };
  }
}

function writeLocalDb(db: LocalDatabase): void {
  window.localStorage.setItem(LOCAL_DATA_KEY, JSON.stringify(db));
}

export function getSavedParticipantId(): string | null {
  try {
    return window.localStorage.getItem(SAVED_USER_KEY);
  } catch {
    return null;
  }
}

export function setSavedParticipantId(id: string | null): void {
  try {
    if (id) {
      window.localStorage.setItem(SAVED_USER_KEY, id);
    } else {
      window.localStorage.removeItem(SAVED_USER_KEY);
    }
  } catch {
    // Ignore storage errors (e.g., private browsing restrictions)
  }
}

export async function listEvents(): Promise<HangoutEvent[]> {
  if (!supabase) {
    const db = readLocalDb();
    return [...db.events];
  }

  const { data, error } = await supabase
    .from('events')
    .select('id, title, created_by_participant_id, created_by_name, created_at')
    .order('created_at', { ascending: true });

  if (error) throw error;

  if (!data || data.length === 0) {
    const created = await createEvent(DEFAULT_EVENT_TITLE, null);
    return [created];
  }

  return data.map((row) => ({
    id: row.id as string,
    title: row.title as string,
    createdByParticipantId: (row.created_by_participant_id as string | null) ?? null,
    createdByName: (row.created_by_name as string | null) ?? null,
    createdAt: row.created_at as string,
  }));
}

export async function createEvent(
  rawTitle: string,
  author: Participant | null = null,
): Promise<HangoutEvent> {
  const cleaned = rawTitle.trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    throw new Error('Please enter an event title.');
  }
  if (cleaned.length > 60) {
    throw new Error('Event title must be 60 characters or fewer.');
  }

  if (!supabase) {
    const db = readLocalDb();
    const created: HangoutEvent = {
      id: generateLocalId('evt'),
      title: cleaned,
      createdByParticipantId: author?.id ?? null,
      createdByName: author?.name ?? null,
      createdAt: new Date().toISOString(),
    };
    db.events.push(created);
    writeLocalDb(db);
    return created;
  }

  const { data, error } = await supabase
    .from('events')
    .insert({
      title: cleaned,
      created_by_participant_id: author?.id ?? null,
      created_by_name: author?.name ?? null,
    })
    .select('id, title, created_by_participant_id, created_by_name, created_at')
    .single();

  if (error) throw error;
  return {
    id: data.id as string,
    title: data.title as string,
    createdByParticipantId: (data.created_by_participant_id as string | null) ?? null,
    createdByName: (data.created_by_name as string | null) ?? null,
    createdAt: data.created_at as string,
  };
}

export async function renameEvent(
  eventId: string,
  rawTitle: string,
): Promise<HangoutEvent> {
  const cleaned = rawTitle.trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    throw new Error('Event title cannot be empty.');
  }
  if (cleaned.length > 60) {
    throw new Error('Event title must be 60 characters or fewer.');
  }

  if (!supabase) {
    const db = readLocalDb();
    const target = db.events.find((evt) => evt.id === eventId);
    if (!target) throw new Error('Event not found.');
    target.title = cleaned;
    writeLocalDb(db);
    return { ...target };
  }

  const { data, error } = await supabase
    .from('events')
    .update({ title: cleaned })
    .eq('id', eventId)
    .select('id, title, created_by_participant_id, created_by_name, created_at')
    .single();

  if (error) throw error;
  return {
    id: data.id as string,
    title: data.title as string,
    createdByParticipantId: (data.created_by_participant_id as string | null) ?? null,
    createdByName: (data.created_by_name as string | null) ?? null,
    createdAt: data.created_at as string,
  };
}

export async function deleteEvent(eventId: string): Promise<void> {
  if (!supabase) {
    const db = readLocalDb();
    db.events = db.events.filter((evt) => evt.id !== eventId);
    db.availabilities = db.availabilities.filter((slot) => slot.eventId !== eventId);
    writeLocalDb(db);
    return;
  }

  const { error } = await supabase.from('events').delete().eq('id', eventId);
  if (error) throw error;
}

export async function listParticipants(): Promise<Participant[]> {
  if (!supabase) {
    const db = readLocalDb();
    return [...db.participants].sort((a, b) => a.name.localeCompare(b.name));
  }

  const { data, error } = await supabase
    .from('participants')
    .select('id, name')
    .order('name', { ascending: true });

  if (error) throw error;
  return (data ?? []) as Participant[];
}

export async function findOrCreateParticipant(rawName: string): Promise<Participant> {
  const cleaned = rawName.trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    throw new Error('Please enter your name.');
  }
  if (cleaned.length > 40) {
    throw new Error('Name must be 40 characters or fewer.');
  }
  const lowered = cleaned.toLowerCase();

  if (!supabase) {
    const db = readLocalDb();
    const existing = db.participants.find(
      (person) => person.name.trim().toLowerCase() === lowered,
    );
    if (existing) return existing;

    const created: Participant = {
      id: generateLocalId('user'),
      name: cleaned,
    };
    db.participants.push(created);
    writeLocalDb(db);
    return created;
  }

  const { data: existing, error: selectError } = await supabase
    .from('participants')
    .select('id, name')
    .eq('name_lower', lowered)
    .maybeSingle();

  if (selectError) throw selectError;
  if (existing) return existing as Participant;

  const { data: inserted, error: insertError } = await supabase
    .from('participants')
    .insert({ name: cleaned })
    .select('id, name')
    .single();

  if (insertError) {
    if (insertError.code === '23505') {
      const { data: retry, error: retryError } = await supabase
        .from('participants')
        .select('id, name')
        .eq('name_lower', lowered)
        .single();
      if (retryError) throw retryError;
      return retry as Participant;
    }
    throw insertError;
  }

  return inserted as Participant;
}

export async function listWeekAvailability(
  eventId: string,
  startDate: string,
  endDate: string,
): Promise<AvailabilitySlot[]> {
  if (!supabase) {
    const db = readLocalDb();
    return db.availabilities.filter(
      (slot) =>
        slot.eventId === eventId &&
        slot.dayDate >= startDate &&
        slot.dayDate <= endDate,
    );
  }

  const { data, error } = await supabase
    .from('event_availabilities')
    .select('event_id, participant_id, day_date, hour')
    .eq('event_id', eventId)
    .gte('day_date', startDate)
    .lte('day_date', endDate);

  if (error) throw error;
  return (data ?? []).map((row) => ({
    eventId: row.event_id as string,
    participantId: row.participant_id as string,
    dayDate: row.day_date as string,
    hour: Number(row.hour),
  }));
}

export async function saveParticipantWeekAvailability(
  eventId: string,
  participantId: string,
  startDate: string,
  endDate: string,
  nextSlots: Set<SlotKey>,
): Promise<void> {
  const filteredNext = new Set<SlotKey>();
  for (const key of nextSlots) {
    const { dayDate } = parseSlotKey(key);
    if (dayDate >= startDate && dayDate <= endDate) {
      filteredNext.add(key);
    }
  }

  if (!supabase) {
    const db = readLocalDb();
    const kept = db.availabilities.filter(
      (slot) =>
        slot.eventId !== eventId ||
        slot.participantId !== participantId ||
        slot.dayDate < startDate ||
        slot.dayDate > endDate,
    );
    const additions: AvailabilitySlot[] = Array.from(filteredNext).map((key) => {
      const { dayDate, hour } = parseSlotKey(key);
      return { eventId, participantId, dayDate, hour };
    });
    db.availabilities = [...kept, ...additions];
    writeLocalDb(db);
    return;
  }

  const { data: existingRows, error: fetchError } = await supabase
    .from('event_availabilities')
    .select('id, day_date, hour')
    .eq('event_id', eventId)
    .eq('participant_id', participantId)
    .gte('day_date', startDate)
    .lte('day_date', endDate);

  if (fetchError) throw fetchError;

  const existingByKey = new Map<SlotKey, string>();
  for (const row of existingRows ?? []) {
    existingByKey.set(
      makeSlotKey(row.day_date as string, Number(row.hour)),
      row.id as string,
    );
  }

  const idsToDelete: string[] = [];
  for (const [key, id] of existingByKey.entries()) {
    if (!filteredNext.has(key)) {
      idsToDelete.push(id);
    }
  }

  const rowsToInsert: Array<{
    event_id: string;
    participant_id: string;
    day_date: string;
    hour: number;
  }> = [];
  for (const key of filteredNext) {
    if (!existingByKey.has(key)) {
      const { dayDate, hour } = parseSlotKey(key);
      rowsToInsert.push({
        event_id: eventId,
        participant_id: participantId,
        day_date: dayDate,
        hour,
      });
    }
  }

  if (idsToDelete.length > 0) {
    const { error: deleteError } = await supabase
      .from('event_availabilities')
      .delete()
      .in('id', idsToDelete);
    if (deleteError) throw deleteError;
  }

  if (rowsToInsert.length > 0) {
    const { error: insertError } = await supabase
      .from('event_availabilities')
      .insert(rowsToInsert);
    if (insertError) throw insertError;
  }
}

export function subscribeToChanges(onChange: () => void): () => void {
  if (!supabase) {
    const handler = (event: StorageEvent) => {
      if (event.key === LOCAL_DATA_KEY) onChange();
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }

  const channel = supabase
    .channel('free-time-board-v2')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'events' },
      () => onChange(),
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'event_availabilities' },
      () => onChange(),
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'participants' },
      () => onChange(),
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
