import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  makeSlotKey,
  parseSlotKey,
  type AvailabilitySlot,
  type Participant,
  type SlotKey,
} from '../types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const LOCAL_DATA_KEY = 'free-time:local-db:v1';
const SAVED_USER_KEY = 'free-time:saved-participant-id';

interface LocalDatabase {
  participants: Participant[];
  availabilities: AvailabilitySlot[];
}

function readLocalDb(): LocalDatabase {
  try {
    const raw = window.localStorage.getItem(LOCAL_DATA_KEY);
    if (!raw) return { participants: [], availabilities: [] };
    const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
    return {
      participants: Array.isArray(parsed.participants) ? parsed.participants : [],
      availabilities: Array.isArray(parsed.availabilities) ? parsed.availabilities : [],
    };
  } catch {
    return { participants: [], availabilities: [] };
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
      id:
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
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
    // Handle race condition if two devices insert the same name simultaneously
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
  startDate: string,
  endDate: string,
): Promise<AvailabilitySlot[]> {
  if (!supabase) {
    const db = readLocalDb();
    return db.availabilities.filter(
      (slot) => slot.dayDate >= startDate && slot.dayDate <= endDate,
    );
  }

  const { data, error } = await supabase
    .from('availabilities')
    .select('participant_id, day_date, hour')
    .gte('day_date', startDate)
    .lte('day_date', endDate);

  if (error) throw error;
  return (data ?? []).map((row) => ({
    participantId: row.participant_id as string,
    dayDate: row.day_date as string,
    hour: Number(row.hour),
  }));
}

export async function saveParticipantWeekAvailability(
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
        slot.participantId !== participantId ||
        slot.dayDate < startDate ||
        slot.dayDate > endDate,
    );
    const additions: AvailabilitySlot[] = Array.from(filteredNext).map((key) => {
      const { dayDate, hour } = parseSlotKey(key);
      return { participantId, dayDate, hour };
    });
    db.availabilities = [...kept, ...additions];
    writeLocalDb(db);
    return;
  }

  // Fetch current week slots for this participant and apply minimal diff
  const { data: existingRows, error: fetchError } = await supabase
    .from('availabilities')
    .select('id, day_date, hour')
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
    participant_id: string;
    day_date: string;
    hour: number;
  }> = [];
  for (const key of filteredNext) {
    if (!existingByKey.has(key)) {
      const { dayDate, hour } = parseSlotKey(key);
      rowsToInsert.push({
        participant_id: participantId,
        day_date: dayDate,
        hour,
      });
    }
  }

  if (idsToDelete.length > 0) {
    const { error: deleteError } = await supabase
      .from('availabilities')
      .delete()
      .in('id', idsToDelete);
    if (deleteError) throw deleteError;
  }

  if (rowsToInsert.length > 0) {
    const { error: insertError } = await supabase
      .from('availabilities')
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
    .channel('free-time-board')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'availabilities' },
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
