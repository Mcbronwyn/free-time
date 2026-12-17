import { useEffect, useRef } from 'react';
import { getAvatarTone, getInitial } from '../lib/avatars';
import { HOURS, formatHour } from '../lib/dates';
import { makeSlotKey, type Participant, type SlotKey, type WeekDay } from '../types';

interface ScheduleGridProps {
  weekDays: WeekDay[];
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

function getHeatmapBackground(count: number, maxDenominator: number): string {
  if (count === 0) {
    return 'bg-white hover:bg-violet-50/40';
  }
  const ratio = count / Math.max(1, maxDenominator);
  if (ratio <= 0.25) {
    return 'bg-violet-50 hover:bg-violet-100/80';
  }
  if (ratio <= 0.5) {
    return 'bg-violet-100/90 hover:bg-violet-200/70';
  }
  if (ratio <= 0.75) {
    return 'bg-violet-200/80 hover:bg-violet-200';
  }
  return 'bg-violet-300/75 hover:bg-violet-300/95';
}

export function ScheduleGrid({
  weekDays,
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
      className="overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
      onPointerLeave={() => {
        if (mode === 'view') onHoverSlot(null);
      }}
    >
      <div className="min-w-[520px]">
        {/* Mon–Sun Column Header */}
        <div className="grid grid-cols-[54px_repeat(7,minmax(0,1fr))] border-b border-slate-200 bg-violet-50/40">
          <div className="sticky left-0 z-20 flex items-center justify-end border-r border-slate-200 bg-violet-50/90 px-2 py-2 text-[11px] font-medium text-slate-400 backdrop-blur-xs">
            Time
          </div>
          {weekDays.map((day) => (
            <div
              key={day.dateKey}
              className="flex flex-col items-center justify-center border-r border-slate-200/60 py-1.5 last:border-r-0"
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
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-800'
                }`}
              >
                {day.dayNum}
              </span>
            </div>
          ))}
        </div>

        {/* 8 AM – 11 PM Rows (compact viewport-fit height) */}
        <div className="divide-y divide-slate-100">
          {HOURS.map((hour, hourIndex) => (
            <div
              key={hour}
              className="grid grid-cols-[54px_repeat(7,minmax(0,1fr))]"
            >
              {/* Sticky Left Time Axis */}
              <div className="sticky left-0 z-10 flex items-center justify-end border-r border-slate-200 bg-white/95 px-2 text-[11px] font-medium tabular-nums text-slate-400 backdrop-blur-xs">
                {formatHour(hour)}
              </div>

              {/* 7 Day Cells */}
              {weekDays.map((day, dayIndex) => {
                const slotKey = makeSlotKey(day.dateKey, hour);
                const people = slotToParticipants.get(slotKey) ?? [];
                const count = people.length;

                if (mode === 'edit') {
                  const isSelected = draftSlots.has(slotKey);
                  return (
                    <button
                      key={slotKey}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`${day.dayFull} ${day.monthShort} ${day.dayNum} at ${formatHour(hour)}, ${isSelected ? 'selected' : 'not selected'}`}
                      onPointerDown={(event) =>
                        handleCellPointerDown(event, dayIndex, hourIndex, slotKey)
                      }
                      onPointerEnter={(event) =>
                        handleCellPointerEnter(event, dayIndex, hourIndex, slotKey)
                      }
                      onClick={() => handleCellClick(slotKey)}
                      className={`grid-cell relative h-9 border-r border-slate-100 transition-colors duration-75 last:border-r-0 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-violet-600 lg:h-8 ${
                        isSelected
                          ? 'bg-violet-600 text-white hover:bg-violet-700 active:bg-violet-700'
                          : 'bg-white hover:bg-violet-50/70 active:bg-violet-100/80'
                      }`}
                    >
                      {!isSelected && count > 0 && (
                        <span
                          aria-hidden="true"
                          className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-violet-300"
                        />
                      )}
                    </button>
                  );
                }

                const isPinned = pinnedSlotKey === slotKey;
                const isInspected = inspectedSlotKey === slotKey;
                const heatClass = getHeatmapBackground(count, totalActivePeople);
                const maxVisibleAvatars = count > 3 ? 2 : 3;
                const visiblePeople = people.slice(0, maxVisibleAvatars);
                const overflowCount = count - visiblePeople.length;

                return (
                  <button
                    key={slotKey}
                    type="button"
                    aria-label={`${day.dayFull} ${day.monthShort} ${day.dayNum} at ${formatHour(hour)}, ${count} ${count === 1 ? 'person' : 'people'} free`}
                    onPointerEnter={(event) =>
                      handleCellPointerEnter(event, dayIndex, hourIndex, slotKey)
                    }
                    onClick={() => handleCellClick(slotKey)}
                    className={`grid-cell relative flex h-9 items-center justify-center border-r border-slate-100 px-1 transition-colors duration-100 last:border-r-0 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-violet-600 active:brightness-95 lg:h-8 ${heatClass} ${
                      isPinned
                        ? 'z-10 ring-2 ring-inset ring-violet-700'
                        : isInspected
                          ? 'z-10 ring-1 ring-inset ring-violet-400'
                          : ''
                    }`}
                  >
                    {count > 0 && (
                      <span className="flex items-center justify-center -space-x-1.5">
                        {visiblePeople.map((person) => (
                          <span
                            key={person.id}
                            className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold leading-none ring-1 ring-white ${
                              getAvatarTone(person.id).badgeClass
                            }`}
                          >
                            {getInitial(person.name)}
                          </span>
                        ))}
                        {overflowCount > 0 && (
                          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-violet-950 px-1 text-[9px] font-semibold leading-none text-white ring-1 ring-white tabular-nums">
                            +{overflowCount}
                          </span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
