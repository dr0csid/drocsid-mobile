import React, { createContext, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useSocket } from './SocketContext';
import { useSupabase } from './SupabaseContext';

export interface VoiceParticipant {
  id: string;
  name: string;
  avatarUrl: string | null;
  isMuted: boolean;
  isDeafened: boolean;
  isStreaming: boolean;
}

interface VoicePresenceContextType {
  voiceStates: Record<string, VoiceParticipant[]>; // Map of channelId to participants
  refreshVoiceStates: () => void;
}

const VoicePresenceContext = createContext<VoicePresenceContextType | undefined>(undefined);

export const VoicePresenceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { socket } = useSocket();
  const { authUser } = useSupabase();
  const [voiceStates, setVoiceStates] = useState<Record<string, VoiceParticipant[]>>({});

  // Keep a stable ref to authUser so that our socket event handlers can always read the latest user without requiring a re-render / re-registration of listeners
  const authUserRef = React.useRef(authUser);
  useEffect(() => {
    authUserRef.current = authUser;
    console.log('👥 [DROCSID_VOICE_STORE] authUser updated in ref:', authUser?.id || 'none');
  }, [authUser]);

  useEffect(() => {
    console.log('💾 [DROCSID_VOICE_STORE] voiceStates dictionary updated! Keys:', Object.keys(voiceStates), 'Value details:', JSON.stringify(voiceStates));
  }, [voiceStates]);

  const emitIdentifyAndRequest = React.useCallback((sock: any) => {
    if (!sock) return;
    const currentUserId = authUserRef.current?.id;
    if (currentUserId) {
      console.log('🍎 [DROCSID_SOCKET_STATE] IDENTIFYING socket client with user ID:', currentUserId);
      sock.emit('identify', currentUserId);
    } else {
      console.log('🍎 [DROCSID_SOCKET_STATE] IDENTIFYING socket client (No user logged in yet)');
    }
    console.log('🍎 [DROCSID_SOCKET_STATE] REQUESTING active voice states...');
    sock.emit('request-voice-states');
  }, []);

  const refreshVoiceStates = React.useCallback(() => {
    if (socket) {
      console.log('🍎 [DROCSID_SOCKET_STATE] Manual refresh of voice states triggered');
      emitIdentifyAndRequest(socket);
    } else {
      console.log('❌ [DROCSID_SOCKET_STATE] Cannot refresh voice states - socket is null');
    }
  }, [socket, emitIdentifyAndRequest]);

  useEffect(() => {
    if (!socket) {
      console.log('📡 [DROCSID_SOCKET_STATE] VoicePresenceProvider: socket is not available yet.');
      return;
    }

    console.log('📡 [DROCSID_SOCKET_STATE] VoicePresenceProvider: Setting up direct socket listeners. Current connection status:', socket.connected);

    // 1. If already connected, perform identification and request immediately
    if (socket.connected) {
      console.log('🍎 [DROCSID_SOCKET_STATE] Socket is already connected on mount. Initializing sync.');
      emitIdentifyAndRequest(socket);
    }

    // 2. Listen to the connect event directly from the socket instance to handle reconnection
    const handleConnectEvent = () => {
      console.log('🍎 [DROCSID_SOCKET_STATE] Socket "connect" event triggered. Initializing sync.');
      emitIdentifyAndRequest(socket);
    };
    socket.on('connect', handleConnectEvent);

    // 3. Setup a background periodic sync interval as a safeguard (every 30 seconds)
    const syncInterval = setInterval(() => {
      if (socket.connected) {
        console.log('🍎 [DROCSID_SOCKET_STATE] Periodic sync guard running...');
        emitIdentifyAndRequest(socket);
      } else {
        console.log('🔌 [DROCSID_SOCKET_STATE] Periodic sync guard: socket is currently disconnected.');
      }
    }, 30000);

    // 4. Listen to updates with strict format resilience
    const handleAnyVoiceUpdate = (event: string) => (data: any) => {
      console.log(`🔊 [DROCSID_VOICE_EVENT] Received real-time socket event "${event}":`, JSON.stringify(data));
      if (!data) return;

      const isTechnicalParticipant = (id?: string) => !!id && id.endsWith('-appaudio');

      const normalizeParticipant = (p: any): VoiceParticipant | null => {
        if (!p) return null;
        const id = p.id || p.userId || p.user_id || p.identity || (p.user && (p.user.id || p.user.userId || p.user.user_id));
        if (!id) return null;
        return {
          id,
          name: p.name || p.username || p.display_name || (p.user && (p.user.name || p.user.username || p.user.display_name)) || 'Utilisateur',
          avatarUrl: p.avatarUrl || p.avatar_url || (p.user && (p.user.avatarUrl || p.user.avatar_url)) || null,
          isMuted: p.isMuted ?? p.muted ?? !p.isMicrophoneEnabled ?? (p.user && (p.user.isMuted ?? p.user.muted)) ?? false,
          isDeafened: p.isDeafened ?? p.deafened ?? (p.user && (p.user.isDeafened ?? p.user.deafened)) ?? false,
          isStreaming: p.isStreaming ?? p.streaming ?? (p.user && (p.user.isStreaming ?? p.user.streaming)) ?? false,
        };
      };

      // Extract channel ID and participants where possible
      const cid = data.channelId || data.channel_id;

      // A. Handle leave events directly
      if (event === 'user-left-voice' || event === 'leave-voice-channel' || data.left === true || data.action === 'leave') {
        const userId = data.userId || data.user_id || data.id;
        if (cid && userId) {
          setVoiceStates((prev) => {
            const current = prev[cid] || [];
            return {
              ...prev,
              [cid]: current.filter(p => p.id !== userId),
            };
          });
          return;
        }
      }

      // B. Handle join events directly
      if (event === 'user-joined-voice' || event === 'join-voice-channel' || data.action === 'join') {
        const rawUser = data.user || data;
        const participant = normalizeParticipant(rawUser);
        if (cid && participant) {
          setVoiceStates((prev) => {
            const current = prev[cid] || [];
            const exists = current.some(p => p.id === participant.id);
            const nextList = exists
              ? current.map(p => p.id === participant.id ? participant : p)
              : [...current, participant];
            return {
              ...prev,
              [cid]: nextList.filter(p => !isTechnicalParticipant(p.id)),
            };
          });
          return;
        }
      }

      // C. Shape 1: Batch/Single channel list update { channelId, participants }
      const participantsList = data.participants || data.users;
      if (cid && Array.isArray(participantsList)) {
        const normalized = participantsList
          .map(normalizeParticipant)
          .filter((p): p is VoiceParticipant => p !== null && !isTechnicalParticipant(p.id));
        setVoiceStates((prev) => ({
          ...prev,
          [cid]: normalized,
        }));
        return;
      }

      // D. Shape 2: Array of channel updates [{ channelId, participants }]
      if (Array.isArray(data)) {
        setVoiceStates((prev) => {
          const next = { ...prev };
          data.forEach((item) => {
            const itemCid = item && (item.channelId || item.channel_id);
            const itemParticipants = item && (item.participants || item.users);
            if (item && itemCid && Array.isArray(itemParticipants)) {
              next[itemCid] = itemParticipants
                .map(normalizeParticipant)
                .filter((p): p is VoiceParticipant => p !== null && !isTechnicalParticipant(p.id));
            }
          });
          return next;
        });
        return;
      }

      // E. Shape 3: Direct dictionary map of UUID -> VoiceParticipant[]
      const keys = Object.keys(data);
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const isMap = keys.length > 0 && keys.some(k => uuidRegex.test(k) && Array.isArray(data[k]));
      if (isMap) {
        setVoiceStates((prev) => {
          const next = { ...prev };
          keys.forEach((channelId) => {
            const list = Array.isArray(data[channelId]) ? data[channelId] : [];
            next[channelId] = list
              .map(normalizeParticipant)
              .filter((p: any): p is VoiceParticipant => p !== null && !isTechnicalParticipant(p.id));
          });
          return next;
        });
        return;
      }

      // F. Shape 4: Individual user state updates/modifications
      if (cid) {
        const userId = data.userId || data.user_id || data.id || (data.user && (data.user.id || data.user.userId || data.user.user_id));
        if (userId) {
          setVoiceStates((prev) => {
            const currentParticipants = prev[cid] || [];
            const exists = currentParticipants.some(p => p.id === userId);
            
            let newParticipants;
            if (exists) {
              newParticipants = currentParticipants.map(p => {
                if (p.id === userId) {
                  const rawUpdates = data.updates || data.user || data;
                  return {
                    ...p,
                    isMuted: rawUpdates.isMuted ?? rawUpdates.muted ?? p.isMuted,
                    isDeafened: rawUpdates.isDeafened ?? rawUpdates.deafened ?? p.isDeafened,
                    isStreaming: rawUpdates.isStreaming ?? rawUpdates.streaming ?? p.isStreaming,
                    avatarUrl: rawUpdates.avatarUrl || rawUpdates.avatar_url || p.avatarUrl,
                    name: rawUpdates.name || rawUpdates.username || p.name,
                  };
                }
                return p;
              });
            } else {
              const rawUpdates = data.user || data.updates || data;
              const newParticipant: VoiceParticipant = {
                id: userId,
                name: rawUpdates.name || rawUpdates.username || rawUpdates.display_name || 'Utilisateur',
                avatarUrl: rawUpdates.avatarUrl || rawUpdates.avatar_url || null,
                isMuted: rawUpdates.isMuted ?? rawUpdates.muted ?? false,
                isDeafened: rawUpdates.isDeafened ?? rawUpdates.deafened ?? false,
                isStreaming: rawUpdates.isStreaming ?? rawUpdates.streaming ?? false,
              };
              newParticipants = [...currentParticipants, newParticipant];
            }
            
            return {
              ...prev,
              [cid]: newParticipants.filter(p => !isTechnicalParticipant(p.id)),
            };
          });
        }
      }
    };

    // Create stable references for event listeners to avoid cleanup reference comparison issues
    const handleVoiceParticipantsUpdate = (data: any) => handleAnyVoiceUpdate('voice-participants-update')(data);
    const handleVoiceStateUpdate = (data: any) => handleAnyVoiceUpdate('voice-state-update')(data);
    const handleVoiceStateUpdated = (data: any) => handleAnyVoiceUpdate('voice-state-updated')(data);
    const handleUserJoinedVoice = (data: any) => handleAnyVoiceUpdate('user-joined-voice')(data);
    const handleUserLeftVoice = (data: any) => handleAnyVoiceUpdate('user-left-voice')(data);
    const handleJoinVoiceChannel = (data: any) => handleAnyVoiceUpdate('join-voice-channel')(data);
    const handleLeaveVoiceChannel = (data: any) => handleAnyVoiceUpdate('leave-voice-channel')(data);

    // Listen to all voice related events to guarantee sync
    socket.on('voice-participants-update', handleVoiceParticipantsUpdate);
    socket.on('voice-state-update', handleVoiceStateUpdate);
    socket.on('voice-state-updated', handleVoiceStateUpdated);
    socket.on('user-joined-voice', handleUserJoinedVoice);
    socket.on('user-left-voice', handleUserLeftVoice);
    socket.on('join-voice-channel', handleJoinVoiceChannel);
    socket.on('leave-voice-channel', handleLeaveVoiceChannel);

    // Listen to AppState changes (e.g. locking/unlocking phone, leaving/returning to app)
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active' && socket.connected) {
        console.log('🍎 [DROCSID_SOCKET_STATE] App brought to foreground. Re-syncing voice states...');
        emitIdentifyAndRequest(socket);
      }
    });

    return () => {
      console.log('📡 [DROCSID_SOCKET_STATE] Cleaning up socket listeners...');
      clearInterval(syncInterval);
      socket.off('connect', handleConnectEvent);
      socket.off('voice-participants-update', handleVoiceParticipantsUpdate);
      socket.off('voice-state-update', handleVoiceStateUpdate);
      socket.off('voice-state-updated', handleVoiceStateUpdated);
      socket.off('user-joined-voice', handleUserJoinedVoice);
      socket.off('user-left-voice', handleUserLeftVoice);
      socket.off('join-voice-channel', handleJoinVoiceChannel);
      socket.off('leave-voice-channel', handleLeaveVoiceChannel);
      subscription.remove();
    };
  }, [socket, emitIdentifyAndRequest]);

  return (
    <VoicePresenceContext.Provider value={{ voiceStates, refreshVoiceStates }}>
      {children}
    </VoicePresenceContext.Provider>
  );
};

export const useVoicePresence = () => {
  const context = useContext(VoicePresenceContext);
  if (context === undefined) {
    throw new Error('useVoicePresence must be used within a VoicePresenceProvider');
  }
  return context;
};
