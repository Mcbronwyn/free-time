import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Users,
  X,
} from 'lucide-react';
import { EventHeader } from './components/EventHeader';
import { NameModal } from './components/NameModal';
import {
  RightSidebar,
  type FriendSummary,
  type InspectedSlotInfo,
} from './components/RightSidebar';
import { ScheduleGrid } from './components/ScheduleGrid';
import { getAvatarTone, getInitial } from './lib/avatars';
import {
  addDays,
  formatHourRange,
  formatWeekRange,
  getMondayOfWeek,
  getWeekDays,
  isSameWeek,
} from './lib/dates';
import {
  joinOnlinePresence,
  type OnlinePresenceState,
  type PresenceController,
} from './lib/presence';
import {
  createEvent,
  deleteEvent,
  findOrCreateParticipant,
  getSavedParticipantId,
  isSupabaseConfigured,
  listEvents,
  listParticipants,
  listWeekAvailability,
  renameEvent,
  saveParticipantWeekAvailability,
  setSavedParticipantId,
  subscribeToChanges,
} from './lib/storage';
import {
  makeSlotKey,
  parseSlotKey,
  type AvailabilitySlot,
  type HangoutEvent,
  type Participant,
  type SlotKey,
} from './types';

function readEventIdFromUrl(): string | null {
  try {
    return new URLSearchParams(window.location.search).get('event');
  } catch {
    return null;
  }
}

function writeEventIdToUrl(eventId: string | null): void {
  try {
    const url = new URL(window.location.href);
    if (eventId) {
      url.searchParams.set('event', eventId);
    } else {
      url.searchParams.delete('event');
    }
    window.history.replaceState({}, '', url.toString());
  } catch {
    // Ignore history API restrictions
  }
}

export function App() {
  const [weekStart, setWeekStart] = useState<Date>(() => getMondayOfWeek(new Date()));
  const [weekTransition, setWeekTransition] = useState<{
    id: number;
    direction: 1 | -1 | 0;
  }>({ id: 0, direction: 0 });
  const [events, setEvents] = useState<HangoutEvent[]>([]);
  const [activeEventId, setActiveEventId] = useState<string | null>(() =>
    readEventIdFromUrl(),
  );
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [availabilities, setAvailabilities] = useState<AvailabilitySlot[]>([]);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const hasLoadedOnceRef = useRef(false);
  const requestSeqRef = useRef(0);
  const weekCacheRef = useRef<Map<string, AvailabilitySlot[]>>(new Map());
  const weekLabelRef = useRef<HTMLSpanElement>(null);
  const weekLabelAnimRef = useRef<Animation | null>(null);

  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [currentParticipantId, setCurrentParticipantId] = useState<string | null>(() =>
    getSavedParticipantId(),
  );
  const [draftSlots, setDraftSlots] = useState<Set<SlotKey>>(new Set());
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [isNameModalOpen, setIsNameModalOpen] = useState(false);
  const [nameModalIntent, setNameModalIntent] = useState<
    'edit' | 'identify' | 'create-event'
  >('edit');
  const [openCreateTrigger, setOpenCreateTrigger] = useState(0);
  const [isJoiningName, setIsJoiningName] = useState(false);
  const [nameModalError, setNameModalError] = useState<string | null>(null);

  const [onlinePresence, setOnlinePresence] = useState<OnlinePresenceState>({
    namedFriends: [],
    anonymousCount: 0,
    totalOnline: 0,
    isConnected: false,
  });

  const [hoveredSlotKey, setHoveredSlotKey] = useState<SlotKey | null>(null);
  const [pinnedSlotKey, setPinnedSlotKey] = useState<SlotKey | null>(null);

  const presenceRef = useRef<PresenceController | null>(null);

  const weekDays = useMemo(() => getWeekDays(weekStart), [weekStart]);
  const startDate = weekDays[0].dateKey;
  const endDate = weekDays[6].dateKey;
  const isCurrentWeek = isSameWeek(weekStart, new Date());

  const activeEvent = useMemo(() => {
    if (events.length === 0) return null;
    if (activeEventId) {
      const found = events.find((evt) => evt.id === activeEventId);
      if (found) return found;
    }
    return events[0];
  }, [events, activeEventId]);

  const resolvedEventId = activeEvent?.id ?? null;

  const participantsById = useMemo(() => {
    const map = new Map<string, Participant>();
    for (const person of participants) {
      map.set(person.id, person);
    }
    return map;
  }, [participants]);

  const currentParticipant = currentParticipantId
    ? participantsById.get(currentParticipantId) ?? null
    : null;

  const refreshAll = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    try {
      const [fetchedEvents, fetchedParticipants] = await Promise.all([
        listEvents(),
        listParticipants(),
      ]);

      const chosenEventId =
        activeEventId && fetchedEvents.some((evt) => evt.id === activeEventId)
          ? activeEventId
          : fetchedEvents[0]?.id ?? null;

      const fetchedSlots = chosenEventId
        ? await listWeekAvailability(chosenEventId, startDate, endDate)
        : [];

      if (seq !== requestSeqRef.current) return;

      if (chosenEventId) {
        weekCacheRef.current.set(`${chosenEventId}|${startDate}`, fetchedSlots);
      }

      setEvents(fetchedEvents);
      setParticipants(fetchedParticipants);
      setAvailabilities(fetchedSlots);
      if (chosenEventId && chosenEventId !== activeEventId) {
        setActiveEventId(chosenEventId);
      }
      setLoadError(null);
    } catch (error) {
      if (seq !== requestSeqRef.current) return;
      const message =
        error instanceof Error ? error.message : 'Could not load schedule data.';
      setLoadError(message);
    } finally {
      if (seq === requestSeqRef.current) {
        hasLoadedOnceRef.current = true;
        setHasLoadedOnce(true);
      }
    }
  }, [activeEventId, startDate, endDate]);

  useEffect(() => {
    setHoveredSlotKey(null);
    setPinnedSlotKey(null);
    const cacheKey = resolvedEventId ? `${resolvedEventId}|${startDate}` : null;
    if (cacheKey && weekCacheRef.current.has(cacheKey)) {
      setAvailabilities(weekCacheRef.current.get(cacheKey)!);
    } else if (hasLoadedOnceRef.current) {
      setAvailabilities([]);
    }
    void refreshAll();
  }, [refreshAll, resolvedEventId, startDate]);

  // Directional label glide in lockstep with the 7-day calendar pane
  useLayoutEffect(() => {
    if (weekTransition.id === 0 || weekTransition.direction === 0) return;
    const node = weekLabelRef.current;
    if (!node || typeof node.animate !== 'function') return;

    weekLabelAnimRef.current?.cancel();

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    if (prefersReducedMotion) {
      weekLabelAnimRef.current = node.animate(
        [{ opacity: 0.45 }, { opacity: 1 }],
        { duration: 150, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
      );
      return;
    }

    const offsetPx = weekTransition.direction > 0 ? 12 : -12;
    weekLabelAnimRef.current = node.animate(
      [
        { transform: `translateX(${offsetPx}px)`, opacity: 0.25 },
        { transform: 'translateX(0px)', opacity: 1 },
      ],
      { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    );
  }, [weekTransition]);

  useEffect(() => {
    if (resolvedEventId) {
      writeEventIdToUrl(resolvedEventId);
    }
  }, [resolvedEventId]);

  useEffect(() => {
    return subscribeToChanges(() => {
      void refreshAll();
    });
  }, [refreshAll]);

  // Join live online presence once on mount
  useEffect(() => {
    const controller = joinOnlinePresence(
      {
        participantId: null,
        name: null,
        isEditing: false,
      },
      setOnlinePresence,
    );
    presenceRef.current = controller;
    return () => {
      controller.leave();
      presenceRef.current = null;
    };
  }, []);

  // Keep presence payload synced with active participant & editing mode
  useEffect(() => {
    presenceRef.current?.update({
      participantId: currentParticipant?.id ?? null,
      name: currentParticipant?.name ?? null,
      isEditing: mode === 'edit',
    });
  }, [currentParticipant?.id, currentParticipant?.name, mode]);

  useEffect(() => {
    if (!pinnedSlotKey) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPinnedSlotKey(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pinnedSlotKey]);

  // Clear stale saved ID if participant no longer exists after load
  useEffect(() => {
    if (hasLoadedOnce && currentParticipantId && !participantsById.has(currentParticipantId)) {
      setCurrentParticipantId(null);
      setSavedParticipantId(null);
    }
  }, [hasLoadedOnce, currentParticipantId, participantsById]);

  const slotToParticipants = useMemo(() => {
    const map = new Map<SlotKey, Participant[]>();
    for (const slot of availabilities) {
      const person = participantsById.get(slot.participantId);
      if (!person) continue;
      const key = makeSlotKey(slot.dayDate, slot.hour);
      const list = map.get(key);
      if (list) {
        list.push(person);
      } else {
        map.set(key, [person]);
      }
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return map;
  }, [availabilities, participantsById]);

  const friendsThisWeek: FriendSummary[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const slot of availabilities) {
      if (!participantsById.has(slot.participantId)) continue;
      counts.set(slot.participantId, (counts.get(slot.participantId) ?? 0) + 1);
    }
    const list: FriendSummary[] = [];
    for (const [id, hoursCount] of counts.entries()) {
      const participant = participantsById.get(id);
      if (participant) {
        list.push({ participant, hoursCount });
      }
    }
    list.sort((a, b) => a.participant.name.localeCompare(b.participant.name));
    return list;
  }, [availabilities, participantsById]);

  const totalActivePeople = friendsThisWeek.length;

  const loadDraftForParticipant = useCallback(
    (participantId: string) => {
      const next = new Set<SlotKey>();
      for (const slot of availabilities) {
        if (slot.participantId === participantId) {
          next.add(makeSlotKey(slot.dayDate, slot.hour));
        }
      }
      setDraftSlots(next);
    },
    [availabilities],
  );

  useEffect(() => {
    if (mode === 'edit' && currentParticipantId) {
      loadDraftForParticipant(currentParticipantId);
    }
  }, [mode, currentParticipantId, loadDraftForParticipant]);

  const enterEditModeAs = (participant: Participant) => {
    setCurrentParticipantId(participant.id);
    setSavedParticipantId(participant.id);
    loadDraftForParticipant(participant.id);
    setSaveError(null);
    setPinnedSlotKey(null);
    setHoveredSlotKey(null);
    setMode('edit');
    setIsNameModalOpen(false);
  };

  const handleSelectParticipantFromModal = (participant: Participant) => {
    if (nameModalIntent === 'identify') {
      setCurrentParticipantId(participant.id);
      setSavedParticipantId(participant.id);
      setIsNameModalOpen(false);
      return;
    }
    if (nameModalIntent === 'create-event') {
      setCurrentParticipantId(participant.id);
      setSavedParticipantId(participant.id);
      setIsNameModalOpen(false);
      setOpenCreateTrigger((prev) => prev + 1);
      return;
    }
    enterEditModeAs(participant);
  };

  const handleEditButtonClick = () => {
    if (!resolvedEventId) return;
    setNameModalError(null);
    if (currentParticipant) {
      enterEditModeAs(currentParticipant);
    } else {
      setNameModalIntent('edit');
      setIsNameModalOpen(true);
    }
  };

  const handleSubmitNewName = async (rawName: string) => {
    setIsJoiningName(true);
    setNameModalError(null);
    try {
      const participant = await findOrCreateParticipant(rawName);
      setParticipants((prev) => {
        if (prev.some((p) => p.id === participant.id)) return prev;
        return [...prev, participant].sort((a, b) => a.name.localeCompare(b.name));
      });
      handleSelectParticipantFromModal(participant);
    } catch (error) {
      setNameModalError(
        error instanceof Error ? error.message : 'Could not save your name.',
      );
    } finally {
      setIsJoiningName(false);
    }
  };

  const handleApplyDraftChange = useCallback(
    (slotKeys: SlotKey[], action: 'add' | 'remove') => {
      setDraftSlots((prev) => {
        const next = new Set(prev);
        for (const key of slotKeys) {
          if (action === 'add') {
            next.add(key);
          } else {
            next.delete(key);
          }
        }
        return next;
      });
    },
    [],
  );

  const handleSave = async () => {
    if (!currentParticipant || !resolvedEventId) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      await saveParticipantWeekAvailability(
        resolvedEventId,
        currentParticipant.id,
        startDate,
        endDate,
        draftSlots,
      );
      await refreshAll();
      setMode('view');
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : 'Failed to save your times.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setSaveError(null);
    setMode('view');
  };

  const handleSelectEvent = (eventId: string) => {
    if (mode === 'edit' || eventId === activeEventId) return;
    setActiveEventId(eventId);
  };

  const handleCreateEvent = async (title: string) => {
    const created = await createEvent(title, currentParticipant);
    setEvents((prev) => [...prev, created]);
    setActiveEventId(created.id);
    setAvailabilities([]);
  };

  const handleRenameEvent = async (eventId: string, title: string) => {
    const updated = await renameEvent(eventId, title);
    setEvents((prev) =>
      prev.map((evt) => (evt.id === updated.id ? updated : evt)),
    );
  };

  const handleDeleteEvent = async (eventId: string) => {
    await deleteEvent(eventId);
    const remaining = events.filter((evt) => evt.id !== eventId);
    setEvents(remaining);
    setActiveEventId(remaining[0]?.id ?? null);
  };

  const handleChangeWeek = (deltaDays: number) => {
    if (mode === 'edit') return;
    const direction: 1 | -1 = deltaDays >= 0 ? 1 : -1;
    setWeekTransition((prev) => ({ id: prev.id + 1, direction }));
    setWeekStart((prev) => addDays(prev, deltaDays));
  };

  const handleGoToday = () => {
    if (mode === 'edit') return;
    const targetMonday = getMondayOfWeek(new Date());
    const direction: 1 | -1 = targetMonday.getTime() >= weekStart.getTime() ? 1 : -1;
    setWeekTransition((prev) => ({ id: prev.id + 1, direction }));
    setWeekStart(targetMonday);
  };

  const inspectedSlotKey = hoveredSlotKey ?? pinnedSlotKey;

  const inspectedInfo: InspectedSlotInfo | null = useMemo(() => {
    if (!inspectedSlotKey) return null;
    const { dayDate, hour } = parseSlotKey(inspectedSlotKey);
    const day = weekDays.find((d) => d.dateKey === dayDate);
    if (!day) return null;
    const people = slotToParticipants.get(inspectedSlotKey) ?? [];
    return {
      day,
      hour,
      people,
      isPinned: pinnedSlotKey === inspectedSlotKey,
    };
  }, [inspectedSlotKey, pinnedSlotKey, slotToParticipants, weekDays]);

  return (
    <div className="app-shell flex flex-col text-slate-900">
      {/* Slim Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-violet-200/70 bg-white/90 shadow-[0_1px_3px_rgba(46,16,101,0.05)] backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6">
          {/* Brand + Live Online Pill */}
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-600 text-white shadow-[0_1px_2px_rgba(109,40,217,0.3)]">
                <Calendar className="h-4 w-4" />
              </span>
              <h1 className="text-base font-semibold tracking-tight text-slate-900">
                Free Time
              </h1>
            </div>

            {onlinePresence.totalOnline > 0 && (
              <div
                title={
                  onlinePresence.namedFriends.length > 0
                    ? `Online: ${onlinePresence.namedFriends.map((f) => f.name).join(', ')}${onlinePresence.anonymousCount > 0 ? ` + ${onlinePresence.anonymousCount} guest${onlinePresence.anonymousCount > 1 ? 's' : ''}` : ''}`
                    : `${onlinePresence.totalOnline} online`
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/80 px-2.5 py-0.5 text-xs font-medium text-emerald-900"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 ring-2 ring-emerald-500/20" />
                {onlinePresence.namedFriends.length > 0 && (
                  <span className="hidden items-center -space-x-1 sm:flex">
                    {onlinePresence.namedFriends.slice(0, 3).map((friend) => (
                      <span
                        key={friend.participantId}
                        className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-semibold leading-none ring-1 ring-white ${
                          getAvatarTone(friend.participantId).badgeClass
                        }`}
                      >
                        {getInitial(friend.name)}
                      </span>
                    ))}
                  </span>
                )}
                <span className="tabular-nums">
                  {onlinePresence.totalOnline} online
                </span>
              </div>
            )}
          </div>

          {/* Week Switcher */}
          <div className="order-3 flex w-full items-center justify-between gap-2 sm:order-2 sm:w-auto sm:justify-center">
            <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50/70 p-0.5">
              <button
                type="button"
                onClick={() => handleChangeWeek(-7)}
                disabled={mode === 'edit'}
                aria-label="Previous week"
                className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-white hover:text-violet-900 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="min-w-[144px] overflow-hidden px-2 text-center">
                <span
                  ref={weekLabelRef}
                  className="inline-block text-sm font-medium tabular-nums text-slate-800"
                >
                  {formatWeekRange(weekStart)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleChangeWeek(7)}
                disabled={mode === 'edit'}
                aria-label="Next week"
                className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-white hover:text-violet-900 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {!isCurrentWeek && mode === 'view' && (
              <button
                type="button"
                onClick={handleGoToday}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-violet-200 hover:bg-violet-50/60 hover:text-violet-900 active:scale-95"
              >
                This Week
              </button>
            )}
          </div>

          {/* Mode Actions */}
          <div className="order-2 flex items-center gap-2 sm:order-3">
            {mode === 'view' ? (
              <button
                type="button"
                onClick={handleEditButtonClick}
                disabled={!resolvedEventId}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-1.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(109,40,217,0.3)] transition-[background-color,transform] duration-150 hover:bg-violet-700 active:scale-[0.98] disabled:opacity-50"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit My Times</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  disabled={isSaving}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-1.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(109,40,217,0.3)] transition-[background-color,transform] duration-150 hover:bg-violet-700 active:scale-[0.98] disabled:opacity-60"
                >
                  <Check className="h-4 w-4" />
                  <span>{isSaving ? 'Saving…' : 'Done'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Mobile/Tablet Contextual Edit Sub-Bar (desktop shows this in RightSidebar) */}
        {mode === 'edit' && currentParticipant && (
          <div className="border-t border-violet-100 bg-violet-50/85 lg:hidden">
            <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
              <div className="flex items-center gap-2 text-violet-950">
                <span>
                  Editing as{' '}
                  <strong className="font-semibold">{currentParticipant.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setNameModalError(null);
                    setNameModalIntent('edit');
                    setIsNameModalOpen(true);
                  }}
                  disabled={isSaving}
                  className="rounded-md bg-white/85 px-2 py-0.5 font-medium text-violet-700 ring-1 ring-violet-200 transition-colors hover:bg-white active:scale-95"
                >
                  Switch
                </button>
              </div>
              <div className="flex items-center gap-3 text-violet-800">
                <span className="hint-desktop">Click &amp; drag to paint</span>
                <span className="hint-touch">Tap cells to toggle</span>
                {draftSlots.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setDraftSlots(new Set())}
                    disabled={isSaving}
                    className="font-medium text-violet-700 underline underline-offset-2 hover:text-violet-950"
                  >
                    Clear week
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Workspace */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-24 pt-3 sm:px-6 lg:pb-6">
        <EventHeader
          events={events}
          activeEvent={activeEvent}
          participantsById={participantsById}
          currentParticipant={currentParticipant}
          openCreateTrigger={openCreateTrigger}
          disabled={mode === 'edit'}
          onSelectEvent={handleSelectEvent}
          onRequestIdentifyForCreate={() => {
            setNameModalError(null);
            setNameModalIntent('create-event');
            setIsNameModalOpen(true);
          }}
          onCreateEvent={handleCreateEvent}
          onRenameEvent={handleRenameEvent}
          onDeleteEvent={handleDeleteEvent}
        />

        {(loadError || saveError) && (
          <div
            role="alert"
            className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {saveError ?? loadError}
          </div>
        )}

        {/* 72 / 28 Desktop Split: Compact Calendar Left + Minimal Info Sidebar Right */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_296px] lg:items-start lg:gap-5">
          <div className="min-w-0">
            <div className={!hasLoadedOnce ? 'opacity-60 transition-opacity' : ''}>
              <ScheduleGrid
                weekDays={weekDays}
                weekTransitionId={weekTransition.id}
                weekDirection={weekTransition.direction}
                mode={mode}
                slotToParticipants={slotToParticipants}
                totalActivePeople={totalActivePeople}
                draftSlots={draftSlots}
                inspectedSlotKey={inspectedSlotKey}
                pinnedSlotKey={pinnedSlotKey}
                onHoverSlot={setHoveredSlotKey}
                onPinSlot={(slotKey) => {
                  setPinnedSlotKey((prev) => (prev === slotKey ? null : slotKey));
                }}
                onApplyDraftChange={handleApplyDraftChange}
              />
            </div>

            {/* Minimal Purple Heatmap Legend & Sync Status */}
            <footer className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <div className="flex items-center gap-2">
                <span>Less</span>
                <div className="flex items-center gap-1" aria-hidden="true">
                  <span className="h-3 w-3 rounded-sm border border-slate-200 bg-white" />
                  <span className="h-3 w-3 rounded-sm border border-violet-200 bg-violet-100" />
                  <span className="h-3 w-3 rounded-sm border border-violet-300 bg-violet-200" />
                  <span className="h-3 w-3 rounded-sm border border-violet-400 bg-violet-300" />
                </div>
                <span>More free</span>
              </div>

              {!isSupabaseConfigured && (
                <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-medium text-violet-700">
                  Local mode · Add Supabase keys in .env to sync
                </span>
              )}
            </footer>
          </div>

          <RightSidebar
            mode={mode}
            eventTitle={activeEvent?.title ?? 'this event'}
            inspectedInfo={inspectedInfo}
            friendsThisWeek={friendsThisWeek}
            onlinePresence={onlinePresence}
            currentParticipant={currentParticipant}
            draftCount={draftSlots.size}
            isSaving={isSaving}
            onUnpinSlot={() => setPinnedSlotKey(null)}
            onSwitchParticipant={() => {
              setNameModalError(null);
              setNameModalIntent('edit');
              setIsNameModalOpen(true);
            }}
            onIdentifySelf={() => {
              setNameModalError(null);
              setNameModalIntent('identify');
              setIsNameModalOpen(true);
            }}
            onClearWeek={() => setDraftSlots(new Set())}
          />
        </div>
      </main>

      {/* Mobile / Tablet Bottom Inspector Card (hidden on desktop where RightSidebar shows details) */}
      {mode === 'view' && inspectedInfo && (
        <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 lg:hidden">
          <div className="pointer-events-auto flex w-full max-w-lg items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-lg shadow-slate-900/10 backdrop-blur-md">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-sm font-semibold text-slate-900">
                  {inspectedInfo.day.dayShort}, {inspectedInfo.day.monthShort}{' '}
                  {inspectedInfo.day.dayNum}
                </span>
                <span className="text-xs font-medium tabular-nums text-violet-700">
                  {formatHourRange(inspectedInfo.hour)}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {inspectedInfo.people.length === 0 ? (
                  <span className="text-xs text-slate-400">No one free yet</span>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-violet-700">
                      <Users className="h-3.5 w-3.5" />
                      {inspectedInfo.people.length} free:
                    </span>
                    {inspectedInfo.people.map((person) => (
                      <span
                        key={person.id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 py-0.5 pl-1 pr-2.5 text-xs font-medium text-violet-950 ring-1 ring-violet-200/70"
                      >
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-semibold ${
                            getAvatarTone(person.id).badgeClass
                          }`}
                        >
                          {getInitial(person.name)}
                        </span>
                        <span>{person.name}</span>
                      </span>
                    ))}
                  </>
                )}
              </div>
            </div>

            {inspectedInfo.isPinned && (
              <button
                type="button"
                onClick={() => setPinnedSlotKey(null)}
                aria-label="Close slot details"
                className="shrink-0 rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Name Picker / Entry Modal */}
      <NameModal
        isOpen={isNameModalOpen}
        participants={participants}
        currentParticipantId={currentParticipantId}
        isSubmitting={isJoiningName}
        error={nameModalError}
        onSelectExisting={handleSelectParticipantFromModal}
        onSubmitName={handleSubmitNewName}
        onClose={() => setIsNameModalOpen(false)}
      />
    </div>
  );
}

export default App;
