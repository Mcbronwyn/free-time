import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { getAvatarTone, getInitial } from '../lib/avatars';
import { HOURS, formatCompactRange, formatHour } from '../lib/dates';
import { makeSlotKey, type Participant, type SlotKey, type WeekDay } from '../types';

const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';

interface ScheduleGridProps {
  weekDays: WeekDay[];
  weekTransitionId: number;
  weekDirection: 1 | -1 | 0;
  mode: 'view' | 'edit';
  slotToParticipants: Map<SlotKey, Participant[]>;
  totalActivePeople: number;
  draftSlots: Set<SlotKey>;
  inspectedSlotKey: SlotKey | null;
  pinnedSlotKey: SlotKey | null;
  onHoverSlot: (slotKey: SlotKey | null) => void;
  onPinSlot: (slotKey: SlotKey) => void;
  onApplyDraftChange: (slotKeys: SlotKey[], action: 'add' | 'remove') => void;
}

interface ViewRun {
  startIndex: number;
  length: number;
  people: Participant[];
  signature: string;
  touchPrev: boolean;
  touchNext: boolean;
}

interface EditRun {
  startIndex: number;
  length: number;
}

function getHeatmapBlockStyle(count: number, maxDenominator: number): string {
  const ratio = count / Math.max(1, maxDenominator);
  if (ratio <= 0.25) {
    return 'bg-violet-100/95 border-violet-200/90 text-violet-900';
  }
  if (ratio <= 0.5) {
    return 'bg-violet-200/90 border-violet-300/90 text-violet-950';
  }
  if (ratio <= 0.75) {
    return 'bg-violet-300/85 border-violet-400/80 text-violet-950';
  }
  return 'bg-violet-300 border-violet-400 text-violet-950';
}

function buildViewRuns(
  dayDate: string,
  slotToParticipants: Map<SlotKey, Participant[]>,
): ViewRun[] {
  const rawRuns: Array<{
    startIndex: number;
    length: number;
    people: Participant[];
    signature: string;
  }> = [];

  for (let i = 0; i < HOURS.length; i += 1) {
    const people = slotToParticipants.get(makeSlotKey(dayDate, HOURS[i])) ?? [];
    if (people.length === 0) continue;

    const signature = people.map((p) => p.id).join(',');
    const prev = rawRuns[rawRuns.length - 1];
    if (
      prev &&
      prev.startIndex + prev.length === i &&
      prev.signature === signature
    ) {
      prev.length += 1;
    } else {
      rawRuns.push({
        startIndex: i,
        length: 1,
        people,
        signature,
      });
    }
  }

  return rawRuns.map((run, idx) => {
    const prevRun = rawRuns[idx - 1];
    const nextRun = rawRuns[idx + 1];
    const touchPrev = Boolean(
      prevRun && prevRun.startIndex + prevRun.length === run.startIndex,
    );
    const touchNext = Boolean(
      nextRun && run.startIndex + run.length === nextRun.startIndex,
    );
    return { ...run, touchPrev, touchNext };
  });
}

function buildEditRuns(dayDate: string, draftSlots: Set<SlotKey>): EditRun[] {
  const runs: EditRun[] = [];
  for (let i = 0; i < HOURS.length; i += 1) {
    if (!draftSlots.has(makeSlotKey(dayDate, HOURS[i]))) continue;
    const prev = runs[runs.length - 1];
    if (prev && prev.startIndex + prev.length === i) {
      prev.length += 1;
    } else {
      runs.push({ startIndex: i, length: 1 });
    }
  }
  return runs;
}

export function ScheduleGrid({
  weekDays,
  weekTransitionId,
  weekDirection,
  mode,
  slotToParticipants,
  totalActivePeople,
  draftSlots,
  inspectedSlotKey,
  pinnedSlotKey,
  onHoverSlot,
  onPinSlot,
  onApplyDraftChange,
}: ScheduleGridProps) {
  const daysPaneRef = useRef<HTMLDivElement>(null);
  const activeAnimRef = useRef<Animation | null>(null);

  const dragStateRef = useRef<{
    active: boolean;
    action: 'add' | 'remove';
    lastDayIndex: number;
    lastHourIndex: number;
  }>({
    active: false,
    action: 'add',
    lastDayIndex: -1,
    lastHourIndex: -1,
  });

  const handledByMouseDownRef = useRef(false);

  // Directional week-change animation on the 7-day pane (Time axis stays stationary)
  useLayoutEffect(() => {
    if (weekTransitionId === 0 || weekDirection === 0) return;
    const node = daysPaneRef.current;
    if (!node || typeof node.animate !== 'function') return;

    activeAnimRef.current?.cancel();

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    if (prefersReducedMotion) {
      activeAnimRef.current = node.animate(
        [{ opacity: 0.45 }, { opacity: 1 }],
        { duration: 150, easing: EASE_OUT },
      );
      return;
    }

    const offsetPx = weekDirection > 0 ? 28 : -28;
    activeAnimRef.current = node.animate(
      [
        { transform: `translateX(${offsetPx}px)`, opacity: 0.25 },
        { transform: 'translateX(0px)', opacity: 1 },
      ],
      { duration: 220, easing: EASE_OUT },
    );
  }, [weekTransitionId, weekDirection]);

  useEffect(() => {
    const endDrag = () => {
      dragStateRef.current.active = false;
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    return () => {
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };
  }, []);

  const dayColumnsData = useMemo(
    () =>
      weekDays.map((day) => ({
        day,
        viewRuns: buildViewRuns(day.dateKey, slotToParticipants),
        editRuns: buildEditRuns(day.dateKey, draftSlots),
      })),
    [weekDays, slotToParticipants, draftSlots],
  );

  const handleCellPointerDown = (
    event: React.PointerEvent<HTMLButtonElement>,
    dayIndex: number,
    hourIndex: number,
    slotKey: SlotKey,
  ) => {
    if (mode !== 'edit') return;

    if (event.pointerType === 'mouse' && event.button === 0) {
      event.preventDefault();
      const action: 'add' | 'remove' = draftSlots.has(slotKey) ? 'remove' : 'add';
      dragStateRef.current = {
        active: true,
        action,
        lastDayIndex: dayIndex,
        lastHourIndex: hourIndex,
      };
      handledByMouseDownRef.current = true;
      onApplyDraftChange([slotKey], action);
    } else {
      handledByMouseDownRef.current = false;
    }
  };

  const handleCellPointerEnter = (
    event: React.PointerEvent<HTMLButtonElement>,
    dayIndex: number,
    hourIndex: number,
    slotKey: SlotKey,
  ) => {
    if (mode === 'view') {
      if (event.pointerType === 'mouse') {
        onHoverSlot(slotKey);
      }
      return;
    }

    const drag = dragStateRef.current;
    if (!drag.active || event.pointerType !== 'mouse') return;

    if (drag.lastDayIndex === dayIndex && drag.lastHourIndex !== -1) {
      const minH = Math.min(drag.lastHourIndex, hourIndex);
      const maxH = Math.max(drag.lastHourIndex, hourIndex);
      const dayKey = weekDays[dayIndex].dateKey;
      const keys: SlotKey[] = [];
      for (let h = minH; h <= maxH; h += 1) {
        keys.push(makeSlotKey(dayKey, HOURS[h]));
      }
      onApplyDraftChange(keys, drag.action);
    } else {
      onApplyDraftChange([slotKey], drag.action);
    }

    drag.lastDayIndex = dayIndex;
    drag.lastHourIndex = hourIndex;
  };

  const handleCellClick = (slotKey: SlotKey) => {
    if (mode === 'view') {
      onPinSlot(slotKey);
      return;
    }

    if (handledByMouseDownRef.current) {
      handledByMouseDownRef.current = false;
      return;
    }

    const action: 'add' | 'remove' = draftSlots.has(slotKey) ? 'remove' : 'add';
    onApplyDraftChange([slotKey], action);
  };

  return (
    <div
      className="calendar-surface overflow-x-auto overscroll-x-contain rounded-2xl border border-violet-200/80 bg-white ring-1 ring-slate-900/[0.03]"
      onPointerLeave={() => {
        if (mode === 'view') onHoverSlot(null);
      }}
    >
      <div className="flex min-w-[520px]">
        {/* Stationary Sticky Left Time Column */}
        <div className="sticky left-0 z-30 flex w-[54px] shrink-0 flex-col border-r border-slate-200/90 bg-white/95 backdrop-blur-xs">
          <div className="flex h-[50px] items-center justify-end border-b border-violet-200/75 bg-gradient-to-b from-violet-50/90 to-violet-50/40 px-2 text-[11px] font-medium text-violet-400">
            Time
          </div>
          {HOURS.map((hour) => (
            <div
              key={hour}
              style={{ height: 'var(--row-h)' }}
              className="flex items-center justify-end border-b border-slate-200/60 px-2 text-[11px] font-medium tabular-nums text-slate-400 last:border-b-0"
            >
              {formatHour(hour)}
            </div>
          ))}
        </div>

        {/* Clipped Animated 7-Day Pane (Headers + Columns glide in lockstep) */}
        <div className="min-w-0 flex-1 overflow-hidden">
          <div ref={daysPaneRef} className="w-full">
            {/* Mon–Sun Column Header */}
            <div className="grid h-[50px] grid-cols-7 border-b border-violet-200/75 bg-gradient-to-b from-violet-50/90 to-violet-50/40">
              {weekDays.map((day) => (
                <div
                  key={day.dateKey}
                  className={`flex flex-col items-center justify-center border-r border-violet-200/50 last:border-r-0 ${
                    day.isToday ? 'bg-violet-100/45' : ''
                  }`}
                >
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-wider ${
                      day.isToday ? 'text-violet-700' : 'text-slate-500'
                    }`}
                  >
                    {day.dayShort}
                  </span>
                  <span
                    className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums ${
                      day.isToday
                        ? 'bg-violet-600 text-white shadow-[0_2px_6px_rgba(124,58,237,0.4)]'
                        : 'text-slate-800'
                    }`}
                  >
                    {day.dayNum}
                  </span>
                </div>
              ))}
            </div>

            {/* 7 Day Columns */}
            <div className="grid grid-cols-7">
              {dayColumnsData.map(({ day, viewRuns, editRuns }, dayIndex) => (
                <div
                  key={day.dateKey}
                  className={`relative flex flex-col border-r border-slate-200/75 last:border-r-0 ${
                    day.isToday ? 'bg-violet-50/25' : 'bg-white'
                  }`}
                >
                  {/* Layer 1: Interactive Hour Grid Slots */}
                  {HOURS.map((hour, hourIndex) => {
                    const slotKey = makeSlotKey(day.dateKey, hour);
                    const people = slotToParticipants.get(slotKey) ?? [];
                    const count = people.length;
                    const isSelected = draftSlots.has(slotKey);
                    const isPinned = mode === 'view' && pinnedSlotKey === slotKey;
                    const isInspected = mode === 'view' && inspectedSlotKey === slotKey;

                    return (
                      <button
                        key={slotKey}
                        type="button"
                        style={{ height: 'var(--row-h)' }}
                        aria-pressed={mode === 'edit' ? isSelected : undefined}
                        aria-label={
                          mode === 'edit'
                            ? `${day.dayFull} ${day.monthShort} ${day.dayNum} at ${formatHour(hour)}, ${isSelected ? 'selected' : 'not selected'}`
                            : `${day.dayFull} ${day.monthShort} ${day.dayNum} at ${formatHour(hour)}, ${count} ${count === 1 ? 'person' : 'people'} free`
                        }
                        onPointerDown={(event) =>
                          handleCellPointerDown(event, dayIndex, hourIndex, slotKey)
                        }
                        onPointerEnter={(event) =>
                          handleCellPointerEnter(event, dayIndex, hourIndex, slotKey)
                        }
                        onClick={() => handleCellClick(slotKey)}
                        className={`grid-cell relative z-0 w-full border-b border-slate-200/65 transition-colors duration-75 last:border-b-0 focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-violet-600 ${
                          mode === 'edit'
                            ? isSelected
                              ? 'bg-transparent'
                              : 'bg-transparent hover:bg-violet-100/50 active:bg-violet-200/50'
                            : count === 0
                              ? 'bg-transparent hover:bg-violet-100/45 active:bg-violet-100/75'
                              : 'bg-transparent hover:bg-violet-700/[0.06]'
                        } ${
                          isPinned
                            ? 'z-20 ring-2 ring-inset ring-violet-700'
                            : isInspected
                              ? 'z-20 ring-1 ring-inset ring-violet-500/70'
                              : ''
                        }`}
                      >
                        {mode === 'edit' && !isSelected && count > 0 && (
                          <span
                            aria-hidden="true"
                            className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-violet-400/70"
                          />
                        )}
                      </button>
                    );
                  })}

                  {/* Layer 2: Seamless Multi-Hour Visual Blocks */}
                  <div className="pointer-events-none absolute inset-0 z-10">
                    {mode === 'view'
                      ? viewRuns.map((run) => {
                          const count = run.people.length;
                          const maxVisibleAvatars = count > 3 ? 2 : 3;
                          const visiblePeople = run.people.slice(0, maxVisibleAvatars);
                          const overflowCount = count - visiblePeople.length;
                          const topInset = run.touchPrev ? 0 : 2;
                          const bottomInset = run.touchNext ? 0 : 2;
                          const roundedClass =
                            !run.touchPrev && !run.touchNext
                              ? 'rounded-lg'
                              : !run.touchPrev && run.touchNext
                                ? 'rounded-t-lg rounded-b-none'
                                : run.touchPrev && !run.touchNext
                                  ? 'rounded-b-lg rounded-t-none'
                                  : 'rounded-none';
                          const borderClass = `${run.touchPrev ? 'border-t-0' : 'border-t'} ${
                            run.touchNext ? 'border-b-0' : 'border-b'
                          } border-x`;
                          const heatBlockClass = getHeatmapBlockStyle(
                            count,
                            totalActivePeople,
                          );

                          return (
                            <div
                              key={`${day.dateKey}-v-${run.startIndex}`}
                              style={{
                                top: `calc(${run.startIndex} * var(--row-h) + ${topInset}px)`,
                                height: `calc(${run.length} * var(--row-h) - ${topInset + bottomInset}px)`,
                              }}
                              className={`absolute inset-x-1 flex flex-col items-center justify-center gap-0.5 px-1 shadow-[0_2px_6px_-1px_rgba(109,40,217,0.16),inset_0_1px_0_rgba(255,255,255,0.45)] ${roundedClass} ${borderClass} ${heatBlockClass}`}
                            >
                              <span className="flex items-center justify-center -space-x-1.5">
                                {visiblePeople.map((person) => (
                                  <span
                                    key={person.id}
                                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold leading-none ring-1 ring-white shadow-xs ${
                                      getAvatarTone(person.id).badgeClass
                                    }`}
                                  >
                                    {getInitial(person.name)}
                                  </span>
                                ))}
                                {overflowCount > 0 && (
                                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-violet-950 px-1 text-[9px] font-semibold leading-none text-white ring-1 ring-white tabular-nums shadow-xs">
                                    +{overflowCount}
                                  </span>
                                )}
                              </span>

                              {run.length >= 2 && (
                                <span className="text-[10px] font-semibold leading-none tracking-tight text-violet-900/75 tabular-nums">
                                  {formatCompactRange(
                                    HOURS[run.startIndex],
                                    HOURS[run.startIndex] + run.length,
                                  )}
                                </span>
                              )}
                            </div>
                          );
                        })
                      : editRuns.map((run) => (
                          <div
                            key={`${day.dateKey}-e-${run.startIndex}`}
                            style={{
                              top: `calc(${run.startIndex} * var(--row-h) + 2px)`,
                              height: `calc(${run.length} * var(--row-h) - 4px)`,
                            }}
                            className="absolute inset-x-1 flex flex-col items-center justify-center rounded-lg border border-violet-700/80 bg-gradient-to-b from-violet-500 to-violet-600 px-1 text-white shadow-[0_3px_10px_-2px_rgba(109,40,217,0.45),inset_0_1px_0_rgba(255,255,255,0.25)]"
                          >
                            {run.length >= 2 && (
                              <span className="text-[10px] font-semibold leading-none tracking-tight text-white/95 tabular-nums">
                                {formatCompactRange(
                                  HOURS[run.startIndex],
                                  HOURS[run.startIndex] + run.length,
                                )}
                              </span>
                            )}
                          </div>
                        ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
