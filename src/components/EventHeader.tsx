import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { HangoutEvent } from '../types';

interface EventHeaderProps {
  events: HangoutEvent[];
  activeEvent: HangoutEvent | null;
  disabled: boolean;
  onSelectEvent: (eventId: string) => void;
  onCreateEvent: (title: string) => Promise<void>;
  onRenameEvent: (eventId: string, title: string) => Promise<void>;
  onDeleteEvent: (eventId: string) => Promise<void>;
}

export function EventHeader({
  events,
  activeEvent,
  disabled,
  onSelectEvent,
  onCreateEvent,
  onRenameEvent,
  onDeleteEvent,
}: EventHeaderProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const createInputRef = useRef<HTMLInputElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isCreating) {
      requestAnimationFrame(() => createInputRef.current?.focus());
    }
  }, [isCreating]);

  useEffect(() => {
    if (isRenaming) {
      requestAnimationFrame(() => {
        renameInputRef.current?.focus();
        renameInputRef.current?.select();
      });
    }
  }, [isRenaming]);

  // Reset inline states when switching events or entering edit mode
  useEffect(() => {
    setIsRenaming(false);
    setConfirmingDelete(false);
    setLocalError(null);
  }, [activeEvent?.id, disabled]);

  const handleCreateSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed || isBusy) return;
    setIsBusy(true);
    setLocalError(null);
    try {
      await onCreateEvent(trimmed);
      setNewTitle('');
      setIsCreating(false);
    } catch (error) {
      setLocalError(
        error instanceof Error ? error.message : 'Could not create event.',
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleStartRename = () => {
    if (!activeEvent || disabled) return;
    setRenameValue(activeEvent.title);
    setConfirmingDelete(false);
    setLocalError(null);
    setIsRenaming(true);
  };

  const handleRenameSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeEvent || isBusy) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setLocalError('Event title cannot be empty.');
      return;
    }
    if (trimmed === activeEvent.title) {
      setIsRenaming(false);
      return;
    }
    setIsBusy(true);
    setLocalError(null);
    try {
      await onRenameEvent(activeEvent.id, trimmed);
      setIsRenaming(false);
    } catch (error) {
      setLocalError(
        error instanceof Error ? error.message : 'Could not rename event.',
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!activeEvent || events.length <= 1 || isBusy) return;
    setIsBusy(true);
    setLocalError(null);
    try {
      await onDeleteEvent(activeEvent.id);
      setConfirmingDelete(false);
    } catch (error) {
      setLocalError(
        error instanceof Error ? error.message : 'Could not delete event.',
      );
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section className="mb-3.5 space-y-2.5" aria-label="Event selector and title">
      {/* Event Switcher Pills */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {events.map((item) => {
          const isActive = item.id === activeEvent?.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled || isBusy}
              onClick={() => onSelectEvent(item.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
                isActive
                  ? 'bg-violet-600 text-white shadow-[0_2px_6px_rgba(109,40,217,0.32)]'
                  : 'border border-violet-200/80 bg-white text-slate-600 shadow-[0_1px_2px_rgba(46,16,101,0.04)] hover:border-violet-300 hover:bg-violet-50/70 hover:text-violet-900'
              }`}
            >
              {item.title}
            </button>
          );
        })}

        {isCreating ? (
          <form
            onSubmit={handleCreateSubmit}
            className="flex shrink-0 items-center gap-1 rounded-full border border-violet-300 bg-white py-0.5 pl-3 pr-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
          >
            <input
              ref={createInputRef}
              type="text"
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setIsCreating(false);
                  setNewTitle('');
                  setLocalError(null);
                }
              }}
              placeholder="Event title…"
              maxLength={60}
              enterKeyHint="done"
              disabled={isBusy}
              className="w-36 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none sm:w-44"
            />
            <button
              type="submit"
              disabled={!newTitle.trim() || isBusy}
              aria-label="Create event"
              className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-600 text-white transition-colors hover:bg-violet-700 disabled:bg-violet-300"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsCreating(false);
                setNewTitle('');
                setLocalError(null);
              }}
              disabled={isBusy}
              aria-label="Cancel new event"
              className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </form>
        ) : (
          <button
            type="button"
            disabled={disabled || isBusy}
            onClick={() => {
              setIsRenaming(false);
              setConfirmingDelete(false);
              setLocalError(null);
              setIsCreating(true);
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-dashed border-violet-300 bg-violet-50/50 px-3 py-1 text-xs font-medium text-violet-700 transition-colors hover:border-violet-400 hover:bg-violet-100/70 hover:text-violet-900 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New event</span>
          </button>
        )}
      </div>

      {/* Active Event Title Bar */}
      {activeEvent && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {isRenaming ? (
            <form
              onSubmit={handleRenameSubmit}
              className="flex w-full max-w-md items-center gap-1.5"
            >
              <input
                ref={renameInputRef}
                type="text"
                value={renameValue}
                onChange={(event) => setRenameValue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    setIsRenaming(false);
                    setLocalError(null);
                  }
                }}
                maxLength={60}
                enterKeyHint="done"
                disabled={isBusy}
                aria-label="Rename event title"
                className="min-w-0 flex-1 rounded-lg border border-violet-400 bg-white px-2.5 py-1 text-base font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
              <button
                type="submit"
                disabled={!renameValue.trim() || isBusy}
                className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-violet-700 disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsRenaming(false);
                  setLocalError(null);
                }}
                disabled={isBusy}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50"
              >
                Cancel
              </button>
            </form>
          ) : (
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={handleStartRename}
                title={disabled ? undefined : 'Click to rename event'}
                className="group flex min-w-0 items-center gap-2 rounded-lg text-left transition-colors focus-visible:outline-2 focus-visible:outline-violet-600 disabled:cursor-default"
              >
                <h2 className="truncate text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
                  {activeEvent.title}
                </h2>
                {!disabled && (
                  <span className="rounded-md p-1 text-slate-400 transition-colors group-hover:bg-violet-100/70 group-hover:text-violet-700">
                    <Pencil className="h-3.5 w-3.5" />
                  </span>
                )}
              </button>

              {!disabled && events.length > 1 && (
                <div className="ml-1 flex items-center">
                  {confirmingDelete ? (
                    <div className="flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs">
                      <span className="font-medium text-rose-700">Delete?</span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={handleConfirmDelete}
                        className="rounded px-1.5 py-0.5 font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmingDelete(false)}
                        className="rounded px-1.5 py-0.5 text-slate-500 hover:bg-white"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(true)}
                      aria-label={`Delete ${activeEvent.title}`}
                      className="rounded-md p-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 active:scale-95"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {localError && (
        <p className="text-xs font-medium text-rose-600" role="alert">
          {localError}
        </p>
      )}
    </section>
  );
}
