import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Participant } from '../types';

interface NameModalProps {
  isOpen: boolean;
  participants: Participant[];
  currentParticipantId: string | null;
  isSubmitting: boolean;
  error: string | null;
  onSelectExisting: (participant: Participant) => void;
  onSubmitName: (name: string) => void;
  onClose: () => void;
}

export function NameModal({
  isOpen,
  participants,
  currentParticipantId,
  isSubmitting,
  error,
  onSelectExisting,
  onSubmitName,
  onClose,
}: NameModalProps) {
  const [nameInput, setNameInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setNameInput('');
      // Focus on desktop; avoid forced keyboard pop on initial open if existing names exist?
      // Focusing when list is empty feels natural everywhere.
      if (participants.length === 0) {
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    }
  }, [isOpen, participants.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed || isSubmitting) return;
    onSubmitName(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/35 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="name-modal-title"
    >
      <div
        className="safe-bottom w-full max-w-md rounded-t-2xl border border-slate-200 bg-white px-5 pt-5 shadow-xl sm:rounded-2xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="name-modal-title"
              className="text-base font-semibold tracking-tight text-slate-900"
            >
              Who are you?
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              No login needed — just pick or enter your name.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 active:scale-95 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={nameInput}
            onChange={(event) => setNameInput(event.target.value)}
            placeholder="Your name (e.g. Alex)"
            maxLength={40}
            autoComplete="given-name"
            enterKeyHint="done"
            disabled={isSubmitting}
            className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:bg-slate-50"
          />
          <button
            type="submit"
            disabled={!nameInput.trim() || isSubmitting}
            className="shrink-0 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-emerald-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-emerald-600/40"
          >
            {isSubmitting ? 'Joining…' : 'Continue'}
          </button>
        </form>

        {error && (
          <p className="mt-2.5 text-xs font-medium text-rose-600" role="alert">
            {error}
          </p>
        )}

        {participants.length > 0 && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Or pick your name
            </p>
            <div className="mt-2.5 flex max-h-44 flex-wrap gap-2 overflow-y-auto overscroll-contain">
              {participants.map((person) => {
                const isCurrent = person.id === currentParticipantId;
                return (
                  <button
                    key={person.id}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => onSelectExisting(person)}
                    className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all active:scale-95 disabled:opacity-50 ${
                      isCurrent
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-900'
                    }`}
                  >
                    {person.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
