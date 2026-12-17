import { Clock, Users, X } from 'lucide-react';
import { getAvatarTone, getInitial } from '../lib/avatars';
import { formatHourRange } from '../lib/dates';
import type { OnlinePresenceState } from '../lib/presence';
import type { Participant, WeekDay } from '../types';

export interface InspectedSlotInfo {
  day: WeekDay;
  hour: number;
  people: Participant[];
  isPinned: boolean;
}

export interface FriendSummary {
  participant: Participant;
  hoursCount: number;
}

interface RightSidebarProps {
  mode: 'view' | 'edit';
  eventTitle: string;
  inspectedInfo: InspectedSlotInfo | null;
  friendsThisWeek: FriendSummary[];
  onlinePresence: OnlinePresenceState;
  currentParticipant: Participant | null;
  draftCount: number;
  isSaving: boolean;
  onUnpinSlot: () => void;
  onSwitchParticipant: () => void;
  onIdentifySelf: () => void;
  onClearWeek: () => void;
}

export function RightSidebar({
  mode,
  eventTitle,
  inspectedInfo,
  friendsThisWeek,
  onlinePresence,
  currentParticipant,
  draftCount,
  isSaving,
  onUnpinSlot,
  onSwitchParticipant,
  onIdentifySelf,
  onClearWeek,
}: RightSidebarProps) {
  const onlineParticipantIds = new Set(
    onlinePresence.namedFriends.map((friend) => friend.participantId),
  );

  return (
    <aside className="flex flex-col gap-3.5 lg:sticky lg:top-[68px]">
      {/* Slot Details / Edit Context (Desktop sidebar — mobile uses bottom sheet & top sub-bar) */}
      <div className="panel-surface hidden rounded-2xl border border-violet-200/75 bg-white p-4 ring-1 ring-slate-900/[0.03] lg:block">
        {mode === 'edit' && currentParticipant ? (
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Your Availability
              </h3>
              <button
                type="button"
                disabled={isSaving}
                onClick={onSwitchParticipant}
                className="rounded-md bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700 transition-colors hover:bg-violet-100 active:scale-95 disabled:opacity-50"
              >
                Switch
              </button>
            </div>

            <div className="mt-3 flex items-center gap-2.5 rounded-xl bg-violet-50/80 px-3 py-2.5">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  getAvatarTone(currentParticipant.id).badgeClass
                }`}
              >
                {getInitial(currentParticipant.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-violet-950">
                  {currentParticipant.name}
                </p>
                <p className="text-xs text-violet-700 tabular-nums">
                  {draftCount} {draftCount === 1 ? 'hour' : 'hours'} selected
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              <span className="hint-desktop">
                Click and drag across the grid to mark when you&apos;re free for{' '}
                <span className="font-medium text-slate-700">{eventTitle}</span>.
              </span>
              <span className="hint-touch">
                Tap cells on the grid to mark when you&apos;re free for{' '}
                <span className="font-medium text-slate-700">{eventTitle}</span>.
              </span>
            </p>

            {draftCount > 0 && (
              <button
                type="button"
                disabled={isSaving}
                onClick={onClearWeek}
                className="mt-3 text-xs font-medium text-violet-700 underline underline-offset-2 hover:text-violet-900 disabled:opacity-50"
              >
                Clear week
              </button>
            )}
          </div>
        ) : inspectedInfo ? (
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900">
                  {inspectedInfo.day.dayFull}, {inspectedInfo.day.monthShort}{' '}
                  {inspectedInfo.day.dayNum}
                </h3>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium tabular-nums text-violet-700">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>{formatHourRange(inspectedInfo.hour)}</span>
                </p>
              </div>

              {inspectedInfo.isPinned && (
                <button
                  type="button"
                  onClick={onUnpinSlot}
                  aria-label="Unpin slot"
                  className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 active:scale-95"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="mt-3.5 border-t border-slate-100 pt-3">
              {inspectedInfo.people.length === 0 ? (
                <p className="text-xs text-slate-400">No one free yet for this hour.</p>
              ) : (
                <>
                  <p className="mb-2 text-xs font-medium text-slate-500">
                    {inspectedInfo.people.length}{' '}
                    {inspectedInfo.people.length === 1 ? 'friend' : 'friends'} free
                  </p>
                  <ul className="space-y-1.5">
                    {inspectedInfo.people.map((person) => {
                      const isOnline = onlineParticipantIds.has(person.id);
                      return (
                        <li
                          key={person.id}
                          className="flex items-center gap-2 text-sm text-slate-800"
                        >
                          <span className="relative shrink-0">
                            <span
                              className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold ${
                                getAvatarTone(person.id).badgeClass
                              }`}
                            >
                              {getInitial(person.name)}
                            </span>
                            {isOnline && (
                              <span
                                aria-label="Online"
                                className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white"
                              />
                            )}
                          </span>
                          <span className="truncate font-medium">{person.name}</span>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          </div>
        ) : (
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Slot Details</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              Hover or click any hour on the calendar to inspect who is free.
            </p>
          </div>
        )}
      </div>

      {/* Friends & Online Presence Card */}
      <div className="panel-surface rounded-2xl border border-violet-200/75 bg-white p-4 ring-1 ring-slate-900/[0.03]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Users className="h-4 w-4 text-violet-600" />
            <span>Friends</span>
          </h3>
          {onlinePresence.totalOnline > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-800 ring-1 ring-emerald-200/80">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>{onlinePresence.totalOnline} online</span>
            </span>
          ) : (
            <span className="rounded-full bg-violet-50 px-2 py-0.5 text-xs font-semibold tabular-nums text-violet-700">
              {friendsThisWeek.length}
            </span>
          )}
        </div>

        {/* Live Online Now List */}
        {onlinePresence.totalOnline > 0 && (
          <div className="mt-3 rounded-xl bg-slate-50/90 p-2.5 ring-1 ring-slate-200/70">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-500">
                Online now
              </span>
              {!currentParticipant && (
                <button
                  type="button"
                  onClick={onIdentifySelf}
                  className="text-[11px] font-medium text-violet-700 hover:text-violet-900 hover:underline underline-offset-2"
                >
                  Set your name
                </button>
              )}
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {onlinePresence.namedFriends.map((friend) => (
                <span
                  key={friend.participantId}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white py-0.5 pl-1 pr-2 text-xs font-medium text-slate-800 ring-1 ring-slate-200/90"
                >
                  <span className="relative shrink-0">
                    <span
                      className={`flex h-4.5 w-4.5 items-center justify-center rounded-full text-[9px] font-semibold ${
                        getAvatarTone(friend.participantId).badgeClass
                      }`}
                    >
                      {getInitial(friend.name)}
                    </span>
                    <span className="absolute -bottom-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-emerald-500 ring-1 ring-white" />
                  </span>
                  <span className="truncate">
                    {friend.name}
                    {friend.isSelf ? (
                      <span className="ml-0.5 font-normal text-slate-400">(you)</span>
                    ) : null}
                  </span>
                  {friend.isEditing && (
                    <span className="rounded-full bg-violet-100 px-1.5 py-0.2 text-[10px] font-semibold text-violet-800">
                      editing
                    </span>
                  )}
                </span>
              ))}

              {onlinePresence.anonymousCount > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-500 ring-1 ring-slate-200/90 tabular-nums">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  <span>
                    {onlinePresence.namedFriends.length > 0 ? '+' : ''}
                    {onlinePresence.anonymousCount}{' '}
                    {onlinePresence.anonymousCount === 1 ? 'guest' : 'guests'}
                  </span>
                </span>
              )}
            </div>
          </div>
        )}

        {/* Responded This Week Roster */}
        <div className="mt-3 border-t border-slate-100 pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500">
              Responded this week
            </span>
            <span className="text-[11px] font-semibold tabular-nums text-violet-700">
              {friendsThisWeek.length}
            </span>
          </div>

          {friendsThisWeek.length === 0 ? (
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              No responses for this week yet. Tap{' '}
              <span className="font-medium text-slate-700">Edit My Times</span> to add
              yours.
            </p>
          ) : (
            <ul className="mt-2.5 space-y-2">
              {friendsThisWeek.map(({ participant, hoursCount }) => {
                const isOnline = onlineParticipantIds.has(participant.id);
                return (
                  <li
                    key={participant.id}
                    className="flex items-center justify-between gap-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="relative shrink-0">
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold ${
                            getAvatarTone(participant.id).badgeClass
                          }`}
                        >
                          {getInitial(participant.name)}
                        </span>
                        {isOnline && (
                          <span
                            title="Online now"
                            className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white"
                          />
                        )}
                      </span>
                      <span className="truncate text-sm font-medium text-slate-800">
                        {participant.name}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs font-medium tabular-nums text-slate-400">
                      {hoursCount}h
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </aside>
  );
}
