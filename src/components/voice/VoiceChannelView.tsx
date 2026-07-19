import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, ActivityIndicator, Modal, SafeAreaView, Alert } from 'react-native';
import { Volume2, VolumeX, Mic, MicOff, PhoneOff, Menu, User as UserIcon, Radio, Headphones, MonitorPlay, MonitorOff, Maximize, Minimize, ChevronLeft } from 'lucide-react-native';
import Slider from '@react-native-community/slider';
import { useSupabase } from '../../contexts/SupabaseContext';
import { useLiveKit } from '../../contexts/LiveKitContext';
import { useVoicePresence } from '../../contexts/VoicePresenceContext';
import { Channel } from '../../types';
import { VideoView } from '@livekit/react-native';
import { StreamVolumeSlider } from './StreamVolumeSlider';
import { useKeepAwake } from 'expo-keep-awake';
import * as ScreenOrientation from 'expo-screen-orientation';

// Subcomponent to keep screen from going to sleep when viewing a stream
const KeepScreenAwake: React.FC = () => {
  useKeepAwake();
  return null;
};

interface VoiceChannelViewProps {
  channel: Channel;
  onOpenDrawer: () => void;
  voiceChannelId: string | null;
  isMuted: boolean;
  onToggleMute: () => void;
  isDeafened?: boolean;
  onToggleDeafen?: () => void;
  onConnect: () => void;
  onDisconnect: () => void;
}

export const VoiceChannelView: React.FC<VoiceChannelViewProps> = ({
  channel,
  onOpenDrawer,
  voiceChannelId,
  isMuted,
  onToggleMute,
  isDeafened,
  onToggleDeafen,
  onConnect,
  onDisconnect,
}) => {
  const { supabase } = useSupabase();
  const { 
    participants, 
    room, 
    isConnecting,
    remoteScreenShareVideoTracks, 
    viewingScreenShares,
    mutedStreamSounds,
    streamVolumes,
    toggleWatchStream,
    toggleMuteStreamSound,
    setStreamVolume,
    isAfkRoomConnected
  } = useLiveKit();
  const { voiceStates } = useVoicePresence();
  const [profileMap, setProfileMap] = useState<Record<string, any>>({});
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const [fullscreenUserId, setFullscreenUserId] = useState<string | null>(null);

  // Manage Device Orientation for Fullscreen Stream
  useEffect(() => {
    if (fullscreenUserId) {
      // Force Landscape when viewing a stream in fullscreen
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE)
        .catch(err => console.warn('Failed to lock screen orientation to landscape:', err));
    } else {
      // Return to portrait-up mode when exiting fullscreen
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP)
        .catch(err => console.warn('Failed to lock screen orientation to portrait:', err));
    }

    // Cleanup: restore standard portrait-up orientation when leaving this channel view
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP)
        .catch(() => {});
    };
  }, [fullscreenUserId]);

  const isCurrentVoiceChannel = voiceChannelId === channel.id;
  const channelVoiceStates = voiceStates[channel.id] || [];

  if (channelVoiceStates.length > 0 || isCurrentVoiceChannel) {
    console.log(`🖥️ [DROCSID_VOICE_UI] VoiceChannelView render: Channel ID: "${channel.id}", Name: "${channel.name}", isCurrent: ${isCurrentVoiceChannel}. Retrieved channelVoiceStates (${channelVoiceStates.length}):`, JSON.stringify(channelVoiceStates));
  }

  // Sync / fetch profiles for participants
  useEffect(() => {
    const fetchProfiles = async () => {
      const ids = participants
        .map((p) => p.identity)
        .filter((id) => id && id !== 'anonymous');

      if (ids.length === 0) return;

      try {
        setLoadingProfiles(true);
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .in('id', ids);

        if (!error && data) {
          const map: Record<string, any> = {};
          data.forEach((p: any) => {
            map[p.id] = p;
          });
          setProfileMap((prev) => ({ ...prev, ...map }));
        }
      } catch (err) {
        console.error('Error fetching voice profiles:', err);
      } finally {
        setLoadingProfiles(false);
      }
    };

    if (isCurrentVoiceChannel && participants.length > 0) {
      fetchProfiles();
    }
  }, [participants, isCurrentVoiceChannel, supabase]);

  return (
    <View className="flex-1 bg-zinc-900 flex-col">
      {/* Keep screen awake when watching stream (either full-screen modal or on-page screenshare) */}
      {(viewingScreenShares.length > 0 || !!fullscreenUserId) && <KeepScreenAwake />}

      {/* Upper Navigation / Channel Header */}
      <View className="h-14 border-b border-zinc-800 flex-row items-center px-4 justify-between bg-zinc-950/40">
        <View className="flex-row items-center">
          <TouchableOpacity 
            onPress={onOpenDrawer}
            className="mr-3 p-1 rounded-lg active:bg-zinc-800 flex-row items-center justify-center"
            id="back-to-channels-voice-button"
          >
            <ChevronLeft size={24} color="#a1a1aa" />
          </TouchableOpacity>
          <View className="flex-row items-center gap-1.5">
            <Volume2 size={20} color="#6366f1" />
            <View>
              <Text className="text-zinc-100 font-bold text-sm" numberOfLines={1}>
                {channel.name && channel.name.endsWith(' [AFK]') ? channel.name.replace(' [AFK]', '') : channel.name}
              </Text>
              <View className="flex-row items-center gap-1">
                <Text className="text-[10px] text-zinc-500 font-medium uppercase">
                  Salon vocal
                </Text>
                {channel.name && channel.name.endsWith(' [AFK]') && (
                  <Text className="text-[10px] text-rose-500 font-bold uppercase">
                    • AFK
                  </Text>
                )}
              </View>
            </View>
          </View>
        </View>

        {isCurrentVoiceChannel && (
          <View className="flex-row items-center bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/30">
            <View className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5 animate-pulse" />
            <Text className="text-emerald-500 font-bold text-[10px] uppercase">
              Vocal connecté
            </Text>
          </View>
        )}
      </View>

      {/* Main Connection Panel */}
      {!isCurrentVoiceChannel ? (
        <View className="flex-1 items-center justify-center p-6 bg-zinc-900/50">
          <View className="w-20 h-20 rounded-full bg-indigo-600/10 border border-indigo-500/20 items-center justify-center mb-6">
            <Radio size={36} color="#6366f1" />
          </View>

          <Text className="text-zinc-100 text-lg font-bold text-center mb-2">
            Rejoindre {channel.name}
          </Text>
          <Text className="text-zinc-400 text-sm text-center max-w-[280px] mb-8 leading-relaxed">
            {voiceChannelId
              ? "Vous êtes actuellement connecté à un autre salon. Voulez-vous changer et rejoindre celui-ci ?"
              : "Rejoignez ce salon pour démarrer un appel audio en temps réel avec vos amis."}
          </Text>

          <TouchableOpacity
            onPress={isConnecting ? undefined : onConnect}
            disabled={isConnecting}
            className={`w-full max-w-[260px] rounded-xl py-3.5 items-center justify-center shadow-lg ${
              isConnecting ? 'bg-indigo-600/50' : 'bg-indigo-600 shadow-indigo-600/20 active:bg-indigo-700'
            }`}
          >
            <Text className="text-white font-bold text-sm">
              {isConnecting ? "Connexion en cours..." : (voiceChannelId ? "Se connecter à ce salon" : "Rejoindre le salon vocal")}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View className="flex-1 flex-col justify-between">
          
          {/* Active Participants Grid/List */}
          <ScrollView 
            className="flex-1 p-4" 
            contentContainerStyle={{ paddingBottom: 24 }}
            showsVerticalScrollIndicator={false}
          >
            
            {/* Screen Share Viewer (If any) */}
            {viewingScreenShares.length > 0 && !isAfkRoomConnected && (
              <View className="mb-6 bg-zinc-950 rounded-2xl overflow-hidden border border-zinc-800">
                {viewingScreenShares.map(userId => {
                  const videoTrack = remoteScreenShareVideoTracks[userId];
                  if (!videoTrack) return null;
                  
                  return (
                    <View key={`screen-${userId}`} className="w-full aspect-video bg-black relative">
                      <VideoView 
                        videoTrack={videoTrack} 
                        style={{ width: '100%', height: '100%' }}
                        objectFit="contain" 
                      />
                      
                      {/* Volume Slider overlay at bottom left */}
                      <StreamVolumeSlider 
                        userId={userId}
                        initialVolume={streamVolumes[userId] ?? 5}
                        onVolumeChange={setStreamVolume}
                      />

                      <View className="absolute top-3 right-3 flex-row gap-2">
                        <TouchableOpacity 
                          onPress={() => toggleMuteStreamSound(userId)}
                          className="bg-black/60 py-1.5 px-3 rounded-full flex-row items-center gap-1.5"
                        >
                          {mutedStreamSounds.includes(userId) ? (
                            <VolumeX size={14} color="#fff" />
                          ) : (
                            <Volume2 size={14} color="#fff" />
                          )}
                        </TouchableOpacity>
                        <TouchableOpacity 
                          onPress={() => setFullscreenUserId(userId)}
                          className="bg-black/60 py-1.5 px-3 rounded-full flex-row items-center gap-1.5"
                        >
                           <Maximize size={14} color="#fff" />
                        </TouchableOpacity>
                        <TouchableOpacity 
                          onPress={() => toggleWatchStream(userId)}
                          className="bg-red-600/90 py-1.5 px-3 rounded-full flex-row items-center gap-1.5"
                        >
                           <MonitorOff size={14} color="#fff" />
                           <Text className="text-white text-[10px] font-bold">Fermer</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            <Text className="text-zinc-500 text-xs font-bold uppercase mb-4 tracking-wider">
              Membres actifs ({participants.length})
            </Text>

            {participants.length === 0 ? (
              <View className="py-20 items-center justify-center">
                <ActivityIndicator color="#6366f1" size="small" />
                <Text className="text-zinc-500 text-xs mt-3">Reconnexion aux membres...</Text>
              </View>
            ) : (
              <View className="flex-row flex-wrap justify-between gap-y-4">
                {participants.map((p) => {
                  const dbProfile = profileMap[p.identity || ''];
                  const voiceState = channelVoiceStates.find(vs => vs.id === p.identity);
                  
                  const displayName = dbProfile?.username || voiceState?.name || p.name || 'Utilisateur';
                  const username = dbProfile?.username || p.identity?.substring(0, 8) || 'anonymous';
                  const avatarUrl = dbProfile?.avatar_url || voiceState?.avatarUrl;
                  
                  const isLocal = p.isLocal;
                  const isSpeaking = p.isSpeaking;
                  const isMutedUser = !p.isMicrophoneEnabled;
                  
                  const isStreaming = voiceState?.isStreaming || !!remoteScreenShareVideoTracks[p.identity];
                  const isWatching = viewingScreenShares.includes(p.identity);
                  
                  const initials = displayName.substring(0, 1).toUpperCase();

                  return (
                    <View 
                      key={p.sid || p.identity} 
                      className="w-[48%] bg-zinc-800/40 border border-zinc-800 rounded-2xl p-4 items-center justify-center"
                    >
                      {/* Avatar Wrapper with Speaking Glow */}
                      <View 
                        className={`w-16 h-16 rounded-full items-center justify-center relative ${
                          isSpeaking 
                            ? 'border-4 border-emerald-500 bg-zinc-700 shadow-md shadow-emerald-500/20' 
                            : 'border-2 border-zinc-700 bg-zinc-800'
                        }`}
                      >
                        {avatarUrl ? (
                          <Image 
                            source={{ uri: avatarUrl }} 
                            className="w-full h-full rounded-full" 
                          />
                        ) : (
                          <Text className="text-zinc-300 text-xl font-bold">
                            {initials}
                          </Text>
                        )}

                        {/* Muted Status Dot on Avatar */}
                        {isMutedUser && (
                          <View className="absolute bottom-[-2px] right-[-2px] bg-rose-500 border-2 border-zinc-900 w-5 h-5 rounded-full items-center justify-center">
                            <MicOff size={10} color="#fff" />
                          </View>
                        )}
                      </View>

                      <Text className="text-white text-xs font-semibold mt-3 text-center" numberOfLines={1}>
                        {displayName} {isLocal && <Text className="text-zinc-500 text-[10px]">(Vous)</Text>}
                      </Text>
                      
                      <Text className="text-zinc-500 text-[9px] mt-0.5 text-center" numberOfLines={1}>
                        @{username}
                      </Text>

                      {/* Speaking tag indicator */}
                      {isSpeaking && (
                        <View className="mt-2 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                          <Text className="text-emerald-400 text-[8px] font-bold uppercase tracking-wide">
                            Parle...
                          </Text>
                        </View>
                      )}
                      
                      {/* Streaming Button */}
                      {isStreaming && !isLocal && !isWatching && (
                        <TouchableOpacity 
                          onPress={isAfkRoomConnected ? () => Alert.alert('Accès restreint', 'Salon AFK') : () => toggleWatchStream(p.identity)}
                          className={`mt-3 px-3 py-1.5 rounded-lg flex-row items-center gap-1.5 shadow-sm ${
                            isAfkRoomConnected 
                              ? 'bg-zinc-700' 
                              : 'bg-indigo-600 shadow-indigo-600/30'
                          }`}
                        >
                          <MonitorPlay size={12} color="#fff" />
                          <Text className="text-white text-[10px] font-bold">
                            {isAfkRoomConnected ? "Accès restreint (Salon AFK)" : "Regarder"}
                          </Text>
                        </TouchableOpacity>
                      )}
                      
                      {isWatching && (
                        <View className="mt-3 bg-emerald-600/20 px-3 py-1.5 rounded-lg flex-row items-center gap-1.5 border border-emerald-500/30">
                          <Text className="text-emerald-400 text-[10px] font-bold">En visionnage</Text>
                        </View>
                      )}
                    </View>
                  );
                })}

                {/* If the user is the only one in the channel */}
                {participants.length === 1 && (
                  <View className="w-full mt-6 bg-zinc-800/15 border border-dashed border-zinc-800 rounded-2xl p-6 items-center justify-center">
                    <UserIcon size={24} color="#52525b" />
                    <Text className="text-zinc-400 text-xs font-semibold mt-2 text-center">
                      Vous êtes seul dans ce salon vocal
                    </Text>
                    <Text className="text-zinc-500 text-[10px] text-center mt-1">
                      Les autres membres apparaîtront ici dès qu'ils rejoindront.
                    </Text>
                  </View>
                )}
              </View>
            )}
          </ScrollView>

          {/* Quick Voice Control Actions */}
          <View className="bg-zinc-950/60 border-t border-zinc-800/60 py-4 px-6 flex-row justify-around items-center">
            
            {/* Microphone Toggle */}
            <TouchableOpacity 
              onPress={isAfkRoomConnected ? () => Alert.alert('Accès restreint', 'Salon AFK') : onToggleMute}
              className={`w-12 h-12 rounded-full items-center justify-center ${
                isMuted ? 'bg-rose-500/25 border border-rose-500/50' : 'bg-zinc-800 active:bg-zinc-700'
              } ${isAfkRoomConnected ? 'opacity-40' : ''}`}
            >
              {isMuted ? (
                <MicOff size={22} color="#f43f5e" />
              ) : (
                <Mic size={22} color="#e4e4e7" />
              )}
            </TouchableOpacity>

            {/* Deafen Toggle */}
            {onToggleDeafen && (
              <TouchableOpacity 
                onPress={isAfkRoomConnected ? () => Alert.alert('Accès restreint', 'Salon AFK') : onToggleDeafen}
                className={`w-12 h-12 rounded-full items-center justify-center ${
                  isDeafened ? 'bg-rose-500/25 border border-rose-500/50' : 'bg-zinc-800 active:bg-zinc-700'
                } ${isAfkRoomConnected ? 'opacity-40' : ''}`}
              >
                <Headphones size={22} color={isDeafened ? "#f43f5e" : "#e4e4e7"} />
              </TouchableOpacity>
            )}

            {/* Leave Call Button */}
            <TouchableOpacity 
              onPress={onDisconnect}
              className="w-14 h-14 rounded-full bg-red-600 items-center justify-center shadow-lg shadow-red-600/30 active:bg-red-700"
            >
              <PhoneOff size={24} color="#ffffff" />
            </TouchableOpacity>
            
          </View>

        </View>
      )}

      {/* Fullscreen Video Modal */}
      <Modal
        visible={!!fullscreenUserId}
        animationType="fade"
        presentationStyle="fullScreen"
        statusBarTranslucent
        onRequestClose={() => setFullscreenUserId(null)}
      >
        <View className="flex-1 bg-black relative">
          {fullscreenUserId && remoteScreenShareVideoTracks[fullscreenUserId] ? (
            <VideoView 
              videoTrack={remoteScreenShareVideoTracks[fullscreenUserId]} 
              style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
              objectFit="contain" 
            />
          ) : (
            <View className="flex-1 items-center justify-center">
              <Text className="text-zinc-500">Vidéo indisponible</Text>
            </View>
          )}
          
          {/* Overlay controls aligned to safe area boundaries */}
          <SafeAreaView style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} pointerEvents="box-none">
            <View className="absolute top-4 right-4 flex-row gap-2">
              <TouchableOpacity 
                onPress={() => fullscreenUserId && toggleMuteStreamSound(fullscreenUserId)}
                className="bg-zinc-950/85 p-3.5 rounded-full border border-zinc-800/80 active:bg-zinc-900"
              >
                {fullscreenUserId && mutedStreamSounds.includes(fullscreenUserId) ? (
                  <VolumeX size={20} color="#f87171" />
                ) : (
                  <Volume2 size={20} color="#fff" />
                )}
              </TouchableOpacity>
              <TouchableOpacity 
                onPress={() => setFullscreenUserId(null)}
                className="bg-zinc-950/85 p-3.5 rounded-full border border-zinc-800/80 active:bg-zinc-900"
              >
                <Minimize size={20} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Volume Slider for fullscreen */}
            {fullscreenUserId && (
              <StreamVolumeSlider
                userId={fullscreenUserId}
                initialVolume={streamVolumes[fullscreenUserId] ?? 5}
                onVolumeChange={setStreamVolume}
                isFullScreen
              />
            )}
          </SafeAreaView>
        </View>
      </Modal>

    </View>
  );
};
