import { useEffect, useRef } from 'react';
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

function getHeatmapCellStyle(count: number, maxDenominator: number): string {
  if (count === 0) {
    return 'bg-white text-transparent hover:bg-slate-50';
  }
  const ratio = count / Math.max(1, maxDenominator);
  if (ratio <= 0.25) {
    return 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200/80';
  }
  if (ratio <= 0.5) {
    return 'bg-emerald-200 text-emerald-950 hover:bg-emerald-300/80';
  }
  if (ratio <= 0.75) {
    return 'bg-emerald-400 text-white hover:bg-emerald-500';
  }
  return 'bg-emerald-600 text-white hover:bg-emerald-700';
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

  // Track if a mouse pointerDown already handled the toggle so onClick doesn't double-toggle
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

    // Only start drag-painting for mouse primary button so touch scrolling is never hijacked.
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

    // Interpolate vertical range when dragging quickly within the same day column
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

    // Touch tap or keyboard activation in Edit mode
    const action: 'add' | 'remove' = draftSlots.has(slotKey) ? 'remove' : 'add';
    onApplyDraftChange([slotKey], action);
  };

  return (
    <div
      className="overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
      onPointerLeave={() => {
        if (mode === 'view') onHoverSlot(null);
      }}
    >
      <div className="min-w-[540px]">
        {/* Sticky Mon–Sun Column Header */}
        <div className="grid grid-cols-[60px_repeat(7,minmax(0,1fr))] border-b border-slate-200 bg-slate-50/80">
          <div className="sticky left-0 z-20 flex items-center justify-end border-r border-slate-200 bg-slate-50/95 px-2.5 py-2.5 text-[11px] font-medium text-slate-400 backdrop-blur-xs">
            Time
          </div>
          {weekDays.map((day) => (
            <div
              key={day.dateKey}
              className="flex flex-col items-center justify-center border-r border-slate-200/70 py-2 last:border-r-0"
            >
              <span
                className={`text-[11px] font-medium uppercase tracking-wide ${
                  day.isToday ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                {day.dayShort}
              </span>
              <span
                className={`mt-0.5 flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                  day.isToday
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-800'
                }`}
              >
                {day.dayNum}
              </span>
            </div>
          ))}
        </div>

        {/* 8 AM – 11 PM Rows */}
        <div className="divide-y divide-slate-100">
          {HOURS.map((hour, hourIndex) => (
            <div
              key={hour}
              className="grid grid-cols-[60px_repeat(7,minmax(0,1fr))]"
            >
              {/* Sticky Left Time Axis */}
              <div className="sticky left-0 z-10 flex items-center justify-end border-r border-slate-200 bg-white/95 px-2.5 text-[11px] font-medium tabular-nums text-slate-400 backdrop-blur-xs">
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
                      className={`grid-cell relative h-10 border-r border-slate-100 transition-colors duration-75 last:border-r-0 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-emerald-600 sm:h-9 ${
                        isSelected
                          ? 'bg-emerald-500 text-white hover:bg-emerald-600 active:bg-emerald-600'
                          : 'bg-white hover:bg-emerald-50/70 active:bg-emerald-100/70'
                      }`}
                    >
                      {!isSelected && count > 0 && (
                        <span
                          aria-hidden="true"
                          className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-emerald-300"
                        />
                      )}
                    </button>
                  );
                }

                const isPinned = pinnedSlotKey === slotKey;
                const isInspected = inspectedSlotKey === slotKey;
                const heatClass = getHeatmapCellStyle(count, totalActivePeople);

                return (
                  <button
                    key={slotKey}
                    type="button"
                    aria-label={`${day.dayFull} ${day.monthShort} ${day.dayNum} at ${formatHour(hour)}, ${count} ${count === 1 ? 'person' : 'people'} free`}
                    onPointerEnter={(event) =>
                      handleCellPointerEnter(event, dayIndex, hourIndex, slotKey)
                    }
                    onClick={() => handleCellClick(slotKey)}
                    className={`grid-cell relative flex h-10 items-center justify-center border-r border-slate-100 text-xs font-semibold tabular-nums transition-colors duration-100 last:border-r-0 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-emerald-600 active:brightness-95 sm:h-9 ${heatClass} ${
                      isPinned
                        ? 'z-10 ring-2 ring-inset ring-slate-900'
                        : isInspected
                          ? 'z-10 ring-1 ring-inset ring-slate-900/40'
                          : ''
                    }`}
                  >
                    {count > 0 ? count : ''}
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
