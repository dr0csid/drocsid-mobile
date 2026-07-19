import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { Room, RoomEvent, AudioPresets, Track, RemoteTrack, RemoteVideoTrack, RemoteAudioTrack, RemoteTrackPublication, RemoteParticipant } from 'livekit-client';
import { Platform } from 'react-native';
import { AudioSession } from '@livekit/react-native';
import { Audio, InterruptionModeIOS, InterruptionModeAndroid } from 'expo-av';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import Constants from 'expo-constants';
import { useSupabase, supabase } from './SupabaseContext';
import { useSocket } from './SocketContext';

import notifee, { EventType } from '@notifee/react-native';
import { startForegroundService, updateForegroundService, stopForegroundService } from '../services/ForegroundService';
import { playSound } from '../utils/audio';
import { getConfig } from '../config';

export interface VoiceParticipant {
  identity: string;
  name?: string;
  sid?: string;
  isLocal: boolean;
  isSpeaking: boolean;
  isMicrophoneEnabled: boolean;
}

interface LiveKitContextType {
  room: Room | null;
  isConnecting: boolean;
  connect: (channelId: string) => Promise<void>;
  disconnect: () => void;
  isMuted: boolean;
  toggleMute: () => void;
  isDeafened: boolean;
  toggleDeafen: () => void;
  participants: VoiceParticipant[];
  remoteScreenShareVideoTracks: Record<string, RemoteVideoTrack>;
  remoteScreenShareAudioTracks: Record<string, RemoteAudioTrack>;
  viewingScreenShares: string[];
  mutedStreamSounds: string[];
  streamVolumes: Record<string, number>;
  toggleWatchStream: (userId: string) => void;
  toggleMuteStreamSound: (userId: string) => void;
  setStreamVolume: (userId: string, volume: number) => void;
  isAfkRoomConnected: boolean;
}

const LiveKitContext = createContext<LiveKitContextType | undefined>(undefined);

export const LiveKitProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [room, setRoom] = useState<Room | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [participants, setParticipants] = useState<VoiceParticipant[]>([]);
  const [isDeafened, setIsDeafened] = useState(false);
  const [isAfkRoomConnected, setIsAfkRoomConnected] = useState(false);

  // Keep screen awake while a voice room is active
  useEffect(() => {
    if (room) {
      activateKeepAwakeAsync().catch(err => console.warn('KeepAwake error:', err));
      return () => {
        deactivateKeepAwake();
      };
    }
  }, [room]);

  // Sync notification state on change
  useEffect(() => {
    if (room && room.name) {
      updateForegroundService(room.name, isMuted, isDeafened);
    }
  }, [isMuted, isDeafened, room?.name]);
  
  const [remoteScreenShareVideoTracks, setRemoteScreenShareVideoTracks] = useState<Record<string, RemoteVideoTrack>>({});
  const [remoteScreenShareAudioTracks, setRemoteScreenShareAudioTracks] = useState<Record<string, RemoteAudioTrack>>({});
  const [viewingScreenShares, setViewingScreenShares] = useState<string[]>([]);
  const [mutedStreamSounds, setMutedStreamSounds] = useState<string[]>([]);
  const [streamVolumes, setStreamVolumes] = useState<Record<string, number>>({});
  
  const { authUser, profile } = useSupabase();
  const { socket } = useSocket();

  const getParticipants = (room: Room): VoiceParticipant[] => {
    const list = [room.localParticipant, ...Array.from(room.remoteParticipants.values())];
    const isTechnicalParticipant = (id?: string) => !!id && id.endsWith('-appaudio');
    return list
      .filter(p => !isTechnicalParticipant(p.identity))
      .map(p => ({
      identity: p.identity,
      name: p.name,
      sid: p.sid,
      isLocal: p.isLocal,
      isSpeaking: p.isSpeaking,
      isMicrophoneEnabled: p.isMicrophoneEnabled
    }));
  };

  // Handle global deafen state locally to silence incoming audio
  useEffect(() => {
    if (!room) return;
    
    // Mute or unmute all remote participants' audio tracks and screen share audio tracks
    room.remoteParticipants.forEach(participant => {
      participant.audioTrackPublications.forEach(pub => {
        if (pub.track) {
          const track = pub.track as RemoteAudioTrack;
          let volume = isDeafened ? 0 : 1;

          // Check if this track is a screen share audio
          const isScreenAudio = pub.source === Track.Source.ScreenShareAudio;
          
          // Or if the participant is a virtual appaudio participant
          const isAppAudio = participant.identity.endsWith('-appaudio');
          const ownerId = isAppAudio ? participant.identity.replace(/-appaudio$/, '') : participant.identity;

          if (isScreenAudio || isAppAudio) {
            // Only play stream audio if we are watching this stream
            if (!viewingScreenShares.includes(ownerId)) {
              volume = 0;
            } else {
              // Read specific stream volume if configured, otherwise use default
              const userVolume = streamVolumes[ownerId];
              const maxDefault = Platform.OS === 'web' ? 1 : 8;
              volume = isDeafened ? 0 : (userVolume !== undefined ? userVolume : maxDefault);
              
              if (mutedStreamSounds.includes(ownerId)) {
                volume = 0;
              }
            }
          }

          // livekit web/react-native supports setVolume
          if (typeof track.setVolume === 'function') {
             track.setVolume(volume);
          }
        }
      });
    });
    
  }, [isDeafened, room, participants, remoteScreenShareAudioTracks, viewingScreenShares, mutedStreamSounds, streamVolumes]);

  const toggleWatchStream = useCallback(async (userId: string) => {
    setViewingScreenShares(prev => {
      const isWatching = prev.includes(userId);
      const newWatching = isWatching ? prev.filter(id => id !== userId) : [...prev, userId];
      
      if (isWatching) {
        playSound('screen_leave');
      } else {
        playSound('screen_join');
      }

      if (socket && authUser?.id && room?.name) {
        socket.emit('voice-state-update', {
          channelId: room.name,
          userId: authUser.id,
          updates: { 
            viewingStreams: newWatching 
          }
        });
      }
      
      return newWatching;
    });
  }, [socket, authUser, room]);

  const toggleMuteStreamSound = useCallback((userId: string) => {
    setMutedStreamSounds(prev => 
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  }, []);

  const setStreamVolume = useCallback((userId: string, volume: number) => {
    setStreamVolumes(prev => ({
      ...prev,
      [userId]: volume
    }));
  }, []);

  const connect = useCallback(async (channelId: string) => {
    try {
      if (room && room.name === channelId) {
        console.log('Already connected to this voice channel:', channelId);
        return;
      }
      setIsConnecting(true);

      const config = getConfig();
      const url = config.livekitUrl;
      const endpoint = config.livekitTokenEndpoint;
      
      // Force cache invalidation since .env was missing initially
      if (!url || !endpoint) {
        console.error('LiveKit config missing');
        setIsConnecting(false);
        return;
      }

      let token: string | null = null;
      const { data: { session } } = await supabase.auth.getSession();
      
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }

      console.log('Fetching LiveKit token from:', endpoint, 'for channel:', channelId);

      // Fetch token from backend using the exact schema matching the backend API and extract participantToken
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            roomName: channelId,
            participantIdentity: authUser?.id || 'anonymous',
            participantName: authUser?.user_metadata?.username || 'Guest'
          })
        });

        if (response.ok) {
          const text = await response.text();
          console.log('LiveKit token POST raw response received.');
          try {
            const data = JSON.parse(text);
            token = data.participantToken || data.token || data.jwt || data.accessToken || data.access_token || null;
            if (!token && typeof data === 'string' && data.length > 50) {
              token = data;
            }
          } catch {
            if (text && text.trim().length > 50) {
              token = text.trim();
              console.log('POST returned raw text which looks like a JWT token');
            }
          }
        } else {
          console.log('LiveKit token POST failed with status:', response.status);
          try {
            const errText = await response.text();
            console.log('Error details from backend:', errText);
          } catch {}
        }
      } catch (err) {
        console.error('Error in fetching LiveKit token:', err);
      }

      if (!token) {
        console.error('Could not construct any LiveKit authorization token from endpoint.');
        setIsConnecting(false);
        return;
      }

      const newRoom = new Room({
        adaptiveStream: true,
        dynacast: true,
        publishDefaults: {
          audioPreset: AudioPresets.speech,
        }
      });
      
      // Setup listeners
      const updateParticipants = () => {
        setParticipants(getParticipants(newRoom));
      };

      newRoom.on(RoomEvent.ParticipantConnected, () => {
        updateParticipants();
        playSound('connect');
      });
      newRoom.on(RoomEvent.ParticipantDisconnected, () => {
        updateParticipants();
        playSound('disconnect');
      });
      newRoom.on(RoomEvent.TrackMuted, updateParticipants);
      newRoom.on(RoomEvent.TrackUnmuted, updateParticipants);
      newRoom.on(RoomEvent.TrackPublished, updateParticipants);
      newRoom.on(RoomEvent.TrackUnpublished, updateParticipants);
      newRoom.on(RoomEvent.LocalTrackPublished, updateParticipants);
      newRoom.on(RoomEvent.LocalTrackUnpublished, updateParticipants);
      newRoom.on(RoomEvent.ParticipantMetadataChanged, updateParticipants);
      newRoom.on(RoomEvent.ActiveSpeakersChanged, updateParticipants);

      newRoom.on(RoomEvent.TrackSubscribed, async (
        track: RemoteTrack,
        publication: RemoteTrackPublication,
        participant: RemoteParticipant
      ) => {
        if (participant.identity?.endsWith('-appaudio')) {
          const ownerId = participant.identity.replace(/-appaudio$/, '');
          if (track.kind === Track.Kind.Audio) {
            setRemoteScreenShareAudioTracks(prev => ({
              ...prev,
              [ownerId]: track as RemoteAudioTrack
            }));
          }
          return;
        }

        if (track.source === Track.Source.ScreenShare && track.kind === Track.Kind.Video) {
          setRemoteScreenShareVideoTracks(prev => ({ ...prev, [participant.identity]: track as RemoteVideoTrack }));
        } else if (track.source === Track.Source.ScreenShareAudio && track.kind === Track.Kind.Audio) {
          setRemoteScreenShareAudioTracks(prev => ({ ...prev, [participant.identity]: track as RemoteAudioTrack }));
        }
      });
      
      newRoom.on(RoomEvent.TrackUnsubscribed, (
        track: RemoteTrack,
        publication: RemoteTrackPublication,
        participant: RemoteParticipant
      ) => {
        if (participant.identity?.endsWith('-appaudio')) {
          const ownerId = participant.identity.replace(/-appaudio$/, '');
          if (track.kind === Track.Kind.Audio) {
            setRemoteScreenShareAudioTracks(prev => {
              const newTracks = { ...prev };
              delete newTracks[ownerId];
              return newTracks;
            });
          }
          return;
        }

        if (track.source === Track.Source.ScreenShare) {
          setRemoteScreenShareVideoTracks(prev => {
            const newTracks = { ...prev };
            delete newTracks[participant.identity];
            return newTracks;
          });
          // Cleanup viewing state natively without re-rendering loop
          setViewingScreenShares(prev => {
            if (prev.includes(participant.identity)) {
              const newWatching = prev.filter(id => id !== participant.identity);
              if (socket && authUser?.id) {
                 socket.emit('voice-state-update', {
                   channelId: channelId,
                   userId: authUser.id,
                   updates: { viewingStreams: newWatching }
                 });
              }
              return newWatching;
            }
            return prev;
          });
        } else if (track.source === Track.Source.ScreenShareAudio) {
          setRemoteScreenShareAudioTracks(prev => {
            const newTracks = { ...prev };
            delete newTracks[participant.identity];
            return newTracks;
          });
        }
      });

      newRoom.on(RoomEvent.Disconnected, () => {
        setRoom(null);
        setParticipants([]);
        setRemoteScreenShareVideoTracks({});
        setRemoteScreenShareAudioTracks({});
        setViewingScreenShares([]);
        setIsAfkRoomConnected(false);
        stopForegroundService();
        try {
          AudioSession.stopAudioSession().catch(console.error);
        } catch {}
        try {
          Audio.setAudioModeAsync({
            allowsRecordingIOS: false,
            playsInSilentModeIOS: true,
            staysActiveInBackground: false,
            playThroughEarpieceAndroid: false,
            interruptionModeIOS: InterruptionModeIOS.MixWithOthers,
            interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
          }).catch(console.error);
        } catch {}
      });

      // Force AudioSession configuration to use the loud speakerphone and set audio mode to interrupt background audio BEFORE connecting
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
          staysActiveInBackground: true,
          playThroughEarpieceAndroid: false, // Ensures speaker on android for expo-av
          interruptionModeIOS: InterruptionModeIOS.DoNotMix,
          interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
        });

        await AudioSession.configureAudio({
          android: {
            preferredOutputList: ['bluetooth', 'headset', 'speaker'],
            audioTypeOptions: {
              manageAudioFocus: true,
              audioMode: 'inCommunication',
              audioFocusMode: 'gain',
              audioStreamType: 'voiceCall',
              audioAttributesUsageType: 'voiceCommunication',
              audioAttributesContentType: 'speech',
              forceHandleAudioRouting: true,
            },
          },
          ios: {
            defaultOutput: 'speaker',
          },
        });
        await AudioSession.startAudioSession();

        if (Platform.OS === 'ios') {
          await AudioSession.setAppleAudioConfiguration({
            audioCategory: 'playAndRecord',
            audioMode: 'videoChat',
            audioCategoryOptions: ['allowBluetooth', 'allowBluetoothA2DP', 'defaultToSpeaker'],
          });
        }
      } catch (audioErr) {
        console.warn('Silently ignored AudioSession configuration error:', audioErr);
      }

      await newRoom.connect(url, token);

      // Fetch channel name using supabase to detect if this is an AFK channel
      let isAfkChannel = false;
      let fetchedChannelName = channelId;
      try {
        const { data } = await supabase
          .from('channels')
          .select('name')
          .eq('id', channelId)
          .maybeSingle();
        if (data && data.name) {
          fetchedChannelName = data.name;
          isAfkChannel = data.name.endsWith(' [AFK]');
        }
      } catch (e) {
        console.warn('Could not determine if channel is AFK', e);
      }
      setIsAfkRoomConnected(isAfkChannel);
      
      // Enable/mute audio by default based on AFK status
      if (isAfkChannel) {
        await newRoom.localParticipant.setMicrophoneEnabled(false);
        setIsMuted(true);
        setIsDeafened(true);
      } else {
        await newRoom.localParticipant.setMicrophoneEnabled(true);
        setIsMuted(false);
        setIsDeafened(false);
      }
      
      if (socket && authUser?.id) {
        socket.emit('join-voice-channel', {
          channelId: channelId,
          user: {
            id: authUser.id,
            name: authUser.user_metadata?.username || profile?.username || 'Utilisateur',
            avatarUrl: profile?.avatar_url || null,
            isMuted: isAfkChannel ? true : false,
            isDeafened: isAfkChannel ? true : false,
            isStreaming: false
          }
        });
      }

      setRoom(newRoom);
      setParticipants(getParticipants(newRoom));
      playSound('connect');
      setIsConnecting(false);
      startForegroundService(fetchedChannelName, isAfkChannel, isAfkChannel).catch(console.error);
    } catch (error) {
      console.error('Failed to connect to LiveKit:', error);
      setIsConnecting(false);
    }
  }, [authUser, profile, room, socket]);

  const disconnect = useCallback(async () => {
    if (room) {
      if (socket && authUser?.id) {
        socket.emit('leave-voice-channel', {
          channelId: room.name,
          userId: authUser.id
        });
      }
      room.disconnect();
      setRoom(null);
      setParticipants([]);
      setIsAfkRoomConnected(false);
      stopForegroundService();
      playSound('disconnect');
      try {
        await AudioSession.stopAudioSession();
      } catch {}
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
          playThroughEarpieceAndroid: false,
          interruptionModeIOS: InterruptionModeIOS.MixWithOthers,
          interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
        });
      } catch {}
    }
  }, [room, authUser, socket]);

  const toggleMute = useCallback(async () => {
    if (isAfkRoomConnected) {
      return;
    }
    if (room?.localParticipant) {
      const enabled = room.localParticipant.isMicrophoneEnabled;
      await room.localParticipant.setMicrophoneEnabled(!enabled);
      setIsMuted(enabled); // if it was enabled, it's now muted
      
      if (enabled) {
        playSound('mute');
      } else {
        playSound('unmute');
      }

      setParticipants(getParticipants(room));
      
      if (socket && authUser?.id) {
        socket.emit('voice-state-update', {
          channelId: room.name,
          userId: authUser.id,
          updates: { 
            isMuted: enabled, 
            isDeafened: isDeafened 
          }
        });
      }
    }
  }, [room, socket, authUser, isDeafened, isAfkRoomConnected]);

  const toggleDeafen = useCallback(async () => {
    if (isAfkRoomConnected) {
      return;
    }
    if (room?.localParticipant) {
      const newDeafened = !isDeafened;
      setIsDeafened(newDeafened);
      
      if (newDeafened) {
        playSound('deafen');
      } else {
        playSound('undeafen');
      }

      if (socket && authUser?.id) {
        socket.emit('voice-state-update', {
          channelId: room.name,
          userId: authUser.id,
          updates: { 
            isMuted: isMuted, 
            isDeafened: newDeafened 
          }
        });
      }
    }
  }, [room, socket, authUser, isMuted, isDeafened, isAfkRoomConnected]);

  // Notifee background/foreground event listener
  const toggleMuteRef = useRef(toggleMute);
  const toggleDeafenRef = useRef(toggleDeafen);
  const disconnectRef = useRef(disconnect);

  useEffect(() => {
    toggleMuteRef.current = toggleMute;
    toggleDeafenRef.current = toggleDeafen;
    disconnectRef.current = disconnect;
  }); // runs on every render to sync the ref with the latest state

  useEffect(() => {
    const handleEvent = async ({ type, detail }: any) => {
      if (type === EventType.ACTION_PRESS && detail.pressAction) {
        const actionId = detail.pressAction.id;
        if (actionId === 'toggle-mute') {
          toggleMuteRef.current();
        } else if (actionId === 'toggle-deafen') {
          toggleDeafenRef.current();
        } else if (actionId === 'disconnect') {
          disconnectRef.current();
        }
      }
    };
    
    // Register for foreground
    const unsubscribeForeground = notifee.onForegroundEvent(handleEvent);

    // Subscribe to events coming from our background action dispatcher
    const { addForegroundActionListener } = require('../services/ForegroundService');
    const unsubscribeBackground = addForegroundActionListener((actionId: string) => {
      if (actionId === 'toggle-mute') {
        toggleMuteRef.current();
      } else if (actionId === 'toggle-deafen') {
        toggleDeafenRef.current();
      } else if (actionId === 'disconnect') {
        disconnectRef.current();
      }
    });
    
    return () => {
      unsubscribeForeground();
      unsubscribeBackground();
    };
  }, []);

  return (
    <LiveKitContext.Provider value={{ 
      room, 
      isConnecting,
      connect, 
      disconnect, 
      isMuted, 
      toggleMute, 
      isDeafened, 
      toggleDeafen, 
      participants,
      remoteScreenShareVideoTracks,
      remoteScreenShareAudioTracks,
      viewingScreenShares,
      mutedStreamSounds,
      streamVolumes,
      toggleWatchStream,
      toggleMuteStreamSound,
      setStreamVolume,
      isAfkRoomConnected
    }}>
      {children}
    </LiveKitContext.Provider>
  );
};

export const useLiveKit = () => {
  const context = useContext(LiveKitContext);
  if (context === undefined) {
    throw new Error('useLiveKit must be used within a LiveKitProvider');
  }
  return context;
};
