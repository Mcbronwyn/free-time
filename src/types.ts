export interface Participant {
  id: string;
  name: string;
}

export interface HangoutEvent {
  id: string;
  title: string;
  createdByParticipantId: string | null;
  createdByName: string | null;
  createdAt: string;
}

export interface AvailabilitySlot {
  eventId: string;
  participantId: string;
  dayDate: string; // YYYY-MM-DD (local calendar date)
  hour: number; // 8..23 (8:00 AM to 11:00 PM)
}

export interface WeekDay {
  dateKey: string; // YYYY-MM-DD
  dayShort: string; // Mon..Sun
  dayFull: string; // Monday..Sunday
  dayNum: number; // 1..31
  monthShort: string; // Jan..Dec
  isToday: boolean;
}

export type SlotKey = `${string}|${number}`;

export function makeSlotKey(dayDate: string, hour: number): SlotKey {
  return `${dayDate}|${hour}`;
}

export function parseSlotKey(key: SlotKey): { dayDate: string; hour: number } {
  const [dayDate, hourStr] = key.split('|');
  return { dayDate, hour: Number(hourStr) };
}
