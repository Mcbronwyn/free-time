import { supabase } from './storage';

export interface PresencePayload {
  participantId: string | null;
  name: string | null;
  isEditing: boolean;
}

export interface OnlineFriend {
  participantId: string;
  name: string;
  isEditing: boolean;
  isSelf: boolean;
}

export interface OnlinePresenceState {
  namedFriends: OnlineFriend[];
  anonymousCount: number;
  totalOnline: number;
  isConnected: boolean;
}

interface TrackedPresence extends PresencePayload {
  sessionId: string;
  onlineAt: string;
}

export interface PresenceController {
  update: (payload: PresencePayload) => void;
  leave: () => void;
}

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function buildPresenceSummary(
  entries: TrackedPresence[],
  selfSessionId: string,
  selfParticipantId: string | null,
  isConnected: boolean,
): OnlinePresenceState {
  const byParticipant = new Map<string, OnlineFriend>();
  const anonymousSessions = new Set<string>();

  for (const entry of entries) {
    if (entry.participantId && entry.name) {
      const existing = byParticipant.get(entry.participantId);
      const isSelf =
        entry.sessionId === selfSessionId ||
        (selfParticipantId !== null && entry.participantId === selfParticipantId);

      if (existing) {
        existing.isEditing = existing.isEditing || Boolean(entry.isEditing);
        existing.isSelf = existing.isSelf || isSelf;
      } else {
        byParticipant.set(entry.participantId, {
          participantId: entry.participantId,
          name: entry.name,
          isEditing: Boolean(entry.isEditing),
          isSelf,
        });
      }
    } else if (entry.sessionId) {
      anonymousSessions.add(entry.sessionId);
    }
  }

  const namedFriends = Array.from(byParticipant.values()).sort((a, b) => {
    if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const anonymousCount = anonymousSessions.size;
  return {
    namedFriends,
    anonymousCount,
    totalOnline: namedFriends.length + anonymousCount,
    isConnected,
  };
}

export function joinOnlinePresence(
  initialPayload: PresencePayload,
  onChange: (state: OnlinePresenceState) => void,
): PresenceController {
  const sessionId = createSessionId();
  const onlineAt = new Date().toISOString();
  let latestPayload: PresencePayload = { ...initialPayload };

  // Local fallback mode (cross-tab BroadcastChannel when Supabase isn't configured)
  if (!supabase) {
    const peers = new Map<string, TrackedPresence>();
    peers.set(sessionId, { ...latestPayload, sessionId, onlineAt });

    const emitLocal = () => {
      onChange(
        buildPresenceSummary(
          Array.from(peers.values()),
          sessionId,
          latestPayload.participantId,
          true,
        ),
      );
    };

    const bc =
      typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel('free-time:local-presence')
        : null;

    if (bc) {
      bc.onmessage = (event: MessageEvent) => {
        const msg = event.data as
          | { type: 'hello' | 'update'; entry: TrackedPresence }
          | { type: 'bye'; sessionId: string }
          | undefined;
        if (!msg) return;
        if (msg.type === 'hello') {
          peers.set(msg.entry.sessionId, msg.entry);
          bc.postMessage({
            type: 'update',
            entry: { ...latestPayload, sessionId, onlineAt },
          });
          emitLocal();
        } else if (msg.type === 'update') {
          peers.set(msg.entry.sessionId, msg.entry);
          emitLocal();
        } else if (msg.type === 'bye') {
          peers.delete(msg.sessionId);
          emitLocal();
        }
      };

      bc.postMessage({
        type: 'hello',
        entry: { ...latestPayload, sessionId, onlineAt },
      });
    }

    emitLocal();

    const handleBeforeUnload = () => {
      bc?.postMessage({ type: 'bye', sessionId });
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return {
      update(nextPayload: PresencePayload) {
        latestPayload = { ...nextPayload };
        const entry: TrackedPresence = { ...latestPayload, sessionId, onlineAt };
        peers.set(sessionId, entry);
        bc?.postMessage({ type: 'update', entry });
        emitLocal();
      },
      leave() {
        window.removeEventListener('beforeunload', handleBeforeUnload);
        bc?.postMessage({ type: 'bye', sessionId });
        bc?.close();
      },
    };
  }

  const client = supabase;
  let isSubscribed = false;
  let isDisposed = false;

  const channel = client.channel('free-time-online-presence', {
    config: {
      presence: {
        key: sessionId,
      },
    },
  });

  const emitSupabasePresence = () => {
    if (isDisposed) return;
    const rawState = channel.presenceState<TrackedPresence>();
    const flattened: TrackedPresence[] = [];
    for (const metas of Object.values(rawState)) {
      for (const meta of metas) {
        flattened.push(meta);
      }
    }
    onChange(
      buildPresenceSummary(
        flattened,
        sessionId,
        latestPayload.participantId,
        isSubscribed,
      ),
    );
  };

  channel
    .on('presence', { event: 'sync' }, emitSupabasePresence)
    .on('presence', { event: 'join' }, emitSupabasePresence)
    .on('presence', { event: 'leave' }, emitSupabasePresence)
    .subscribe((status) => {
      if (isDisposed) return;
      if (status === 'SUBSCRIBED') {
        isSubscribed = true;
        void channel.track({
          ...latestPayload,
          sessionId,
          onlineAt,
        } satisfies TrackedPresence);
      } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
        isSubscribed = false;
        emitSupabasePresence();
      }
    });

  const handleBeforeUnload = () => {
    void channel.untrack();
  };
  window.addEventListener('beforeunload', handleBeforeUnload);

  return {
    update(nextPayload: PresencePayload) {
      latestPayload = { ...nextPayload };
      if (isSubscribed && !isDisposed) {
        void channel.track({
          ...latestPayload,
          sessionId,
          onlineAt,
        } satisfies TrackedPresence);
      }
    },
    leave() {
      isDisposed = true;
      window.removeEventListener('beforeunload', handleBeforeUnload);
      void channel.untrack();
      void client.removeChannel(channel);
    },
  };
}
