import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, ActivityIndicator } from 'react-native';
import { Channel } from '../../types';
import { Hash, Volume2, ChevronRight, User as UserIcon, MicOff, Headphones, Users, Bell, BellOff, Bookmark, MonitorPlay } from 'lucide-react-native';
import { useSupabase } from '../../contexts/SupabaseContext';
import { useVoicePresence } from '../../contexts/VoicePresenceContext';
import { usePushNotifications } from '../../hooks/usePushNotifications';
import { StatusContent } from '../StatusContent';

interface ChannelDrawerProps {
  serverName: string;
  channels: (Channel & { isFriendsItem?: boolean; otherUser?: any; otherUsers?: any[] })[];
  activeChannelId: string | null;
  serversError?: string | null;
  dmsError?: string | null;
  unreadCounts?: Record<string, number>;
  onSelectChannel: (id: string) => void;
}

export const ChannelDrawer: React.FC<ChannelDrawerProps> = ({
  serverName,
  channels,
  activeChannelId,
  serversError,
  dmsError,
  unreadCounts = {},
  onSelectChannel,
}) => {
  const { profile } = useSupabase();
  const { voiceStates } = useVoicePresence();
  const { isSubscribed, subscribe, unsubscribe, loading: pushLoading } = usePushNotifications();

  console.log('🖥️ [DROCSID_VOICE_UI] ChannelDrawer rendering. Current serverName:', serverName, 'Received channels count:', channels?.length, 'Available voiceStates keys:', Object.keys(voiceStates || {}));

  return (
    <View style={{ flex: 1 }} className="bg-zinc-900 border-r border-zinc-800">
      {/* Server Header */}
      <View className="h-14 border-b border-zinc-800 flex-row items-center px-4 bg-zinc-900 shadow-sm z-10">
        <Text className="text-zinc-100 font-extrabold text-base flex-1" numberOfLines={1}>{serverName}</Text>
      </View>

      {/* Channel List */}
      <ScrollView className="flex-1 mt-2 px-2" contentContainerStyle={{ paddingBottom: 16 }}>
        {serversError && <Text className="text-red-500 mb-2 px-2 text-xs">Servers Err: {serversError}</Text>}
        {dmsError && <Text className="text-red-500 mb-2 px-2 text-xs">DMs Err: {dmsError}</Text>}
        {channels.map((channel) => {
          const isActive = activeChannelId === channel.id;
          const isVoice = channel.type?.toUpperCase() === 'VOICE';
          const Icon = isVoice ? Volume2 : Hash;
          const participantsForChannel = isVoice ? (voiceStates[channel.id] || []) : [];
          
          if (isVoice) {
            console.log(`🖥️ [DROCSID_VOICE_UI] RENDERING VOICE CHANNEL: ID: "${channel.id}", Name: "${channel.name}", Type in DB: "${channel.type}". Found participants (${participantsForChannel.length}):`, JSON.stringify(participantsForChannel));
          }
          
          const isFriendsItem = channel.isFriendsItem === true;
          const isDMItem = channel.server_id === 'dms' && !isFriendsItem;
          const otherUser = channel.otherUser;
          const otherUsers = (channel as any).otherUsers;
          const isGroupDM = isDMItem && otherUsers && otherUsers.length > 1;

          // Compute user status color
          let statusColor = '#71717a'; // default offline
          if (isGroupDM) {
            const hasOnline = otherUsers.some((u: any) => u.status === 'online');
            const hasDND = otherUsers.some((u: any) => u.status === 'dnd');
            const hasIdle = otherUsers.some((u: any) => u.status === 'idle');
            if (hasOnline) statusColor = '#22c55e';
            else if (hasDND) statusColor = '#ef4444';
            else if (hasIdle) statusColor = '#eab308';
          } else if (otherUser?.status === 'online') {
            statusColor = '#22c55e';
          } else if (otherUser?.status === 'idle') {
            statusColor = '#eab308';
          } else if (otherUser?.status === 'dnd') {
            statusColor = '#ef4444';
          }

          return (
            <View key={channel.id} className="mb-1">
              <TouchableOpacity
                onPress={() => onSelectChannel(channel.id)}
                className={`w-full flex-row items-center px-2 py-2 rounded-md ${
                  isActive ? 'bg-zinc-700/50' : ''
                }`}
              >
                {isFriendsItem ? (
                  <Users size={20} color={isActive ? '#ffffff' : '#a1a1aa'} style={{ marginRight: 6 }} />
                ) : isDMItem ? (
                  <View style={{ marginRight: 10, position: 'relative' }}>
                    {isGroupDM ? (
                      <View className="w-7 h-7 rounded-full bg-indigo-500/20 justify-center items-center overflow-hidden border border-indigo-500/30">
                        <Users size={14} color={isActive ? '#ffffff' : '#818cf8'} />
                      </View>
                    ) : (
                      <View className="w-7 h-7 rounded-full bg-zinc-800 justify-center items-center overflow-hidden border border-zinc-700">
                        {otherUser?.is_saved_messages ? (
                          <Bookmark size={14} color="#818cf8" />
                        ) : otherUser?.avatar_url ? (
                          <Image source={{ uri: otherUser.avatar_url }} className="w-full h-full" />
                        ) : (
                          <UserIcon size={14} color={isActive ? '#ffffff' : '#a1a1aa'} />
                        )}
                      </View>
                    )}
                    <View 
                      style={{ 
                        position: 'absolute', 
                        bottom: -1, 
                        right: -1, 
                        width: 8, 
                        height: 8, 
                        borderRadius: 4, 
                        backgroundColor: statusColor, 
                        borderWidth: 1, 
                        borderColor: '#1e1b4b' // beautiful deep contrast dark boundary
                      }} 
                    />
                  </View>
                ) : (
                  <Icon size={20} color={isActive ? '#ffffff' : '#a1a1aa'} className="mr-1.5" />
                )}
                <View className="flex-1 flex-row items-center justify-between">
                  <Text className={`text-base ml-1 flex-1 ${isActive ? 'text-white font-semibold' : 'text-zinc-400 font-medium'} ${(unreadCounts[channel.id] || 0) > 0 && !isActive ? 'text-white font-bold' : ''}`} numberOfLines={1}>
                    {channel.name && channel.name.endsWith(' [AFK]') ? channel.name.replace(' [AFK]', '') : channel.name}
                  </Text>
                  {channel.name && channel.name.endsWith(' [AFK]') && (
                    <View className="bg-zinc-800 border border-zinc-700/60 px-1.5 py-0.5 rounded ml-1.5">
                      <Text className="text-[8px] text-zinc-400 font-extrabold uppercase tracking-wide">AFK</Text>
                    </View>
                  )}
                </View>
                {!!unreadCounts[channel.id] && unreadCounts[channel.id] > 0 && (
                  <View className="bg-red-500 rounded-full px-1.5 h-4 justify-center items-center ml-2 border border-red-600">
                    <Text className="text-[10px] text-white font-bold">{unreadCounts[channel.id] > 99 ? '99+' : unreadCounts[channel.id]}</Text>
                  </View>
                )}
              </TouchableOpacity>

              {isVoice && participantsForChannel.length > 0 && (
                <View className="pl-6 pr-2 py-1 flex-col">
                  {participantsForChannel.map((p) => {
                    const dispName = p.name || 'Utilisateur';
                    return (
                      <View key={p.id} className="flex-row items-center py-1">
                        <View className="w-5 h-5 rounded-full bg-zinc-800 justify-center items-center overflow-hidden mr-2 border border-zinc-700">
                          {p.avatarUrl ? (
                            <Image source={{ uri: p.avatarUrl }} className="w-full h-full" />
                          ) : (
                            <UserIcon size={12} color="#a1a1aa" />
                          )}
                        </View>
                        <Text className="text-sm text-zinc-300 font-semibold flex-1" numberOfLines={1}>
                          {dispName}
                        </Text>
                        <View className="flex-row items-center">
                          {p.isMuted && <MicOff size={10} color="#ef4444" className="ml-1" />}
                          {p.isDeafened && <Headphones size={10} color="#ef4444" className="ml-1" />}
                          {p.isStreaming && (
                            <View className="ml-1.5 bg-red-500 rounded px-1 py-0.5 flex-row items-center">
                              <MonitorPlay size={8} color="#ffffff" className="mr-0.5" />
                              <Text className="text-[7px] text-white font-bold uppercase tracking-wider">Live</Text>
                            </View>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
      
      {/* Mini Profile Banner at bottom of channels */}
      <View className="h-14 bg-zinc-950/50 flex-row items-center px-2">
        <View className="w-8 h-8 rounded-full bg-indigo-600 justify-center items-center relative overflow-hidden">
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} className="w-full h-full" />
            ) : (
              <UserIcon size={18} color="#fff" />
            )}
        </View>
        <View className="absolute bottom-1 right-2 w-3 h-3 bg-emerald-500 rounded-full border-2 border-zinc-900" />
        <View className="ml-2 flex-1 justify-center">
            <Text className="text-sm font-semibold text-white" numberOfLines={1}>
              {profile?.display_name || profile?.username || 'User'}
            </Text>
            {profile?.custom_status ? (
              <StatusContent content={profile.custom_status} />
            ) : (
              <Text className="text-xs text-zinc-400 capitalize">{profile?.status || 'Online'}</Text>
            )}
        </View>
      </View>
    </View>
  );
};
