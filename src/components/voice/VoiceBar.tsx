import React from 'react';
import { View, Text, TouchableOpacity, Alert } from 'react-native';
import { Volume2, Mic, MicOff, PhoneOff, Settings, Headphones } from 'lucide-react-native';
import { useLiveKit } from '../../contexts/LiveKitContext';

interface VoiceBarProps {
  channelName: string;
  onDisconnect: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  isDeafened: boolean;
  onToggleDeafen: () => void;
}

export const VoiceBar: React.FC<VoiceBarProps> = ({
  channelName,
  onDisconnect,
  isMuted,
  onToggleMute,
  isDeafened,
  onToggleDeafen
}) => {
  const { isAfkRoomConnected } = useLiveKit();

  return (
    <View className="z-20 bg-zinc-950 border-b border-indigo-500/50 px-4 py-3 flex-row items-center shadow-lg">
      <View className="items-center mr-3">
        <Volume2 size={18} color={isAfkRoomConnected ? '#f43f5e' : '#10b981'} />
      </View>
      
      <View className="flex-1">
        <Text className="text-[10px] uppercase font-bold text-emerald-500">
          {isAfkRoomConnected ? "Vocal Connecté (AFK)" : "Voice Connected"}
        </Text>
        <Text className="text-xs text-white font-medium" numberOfLines={1}>
          {channelName && channelName.endsWith(' [AFK]') ? channelName.replace(' [AFK]', '') : channelName}
        </Text>
      </View>

      <View className="flex-row items-center gap-2">
        <TouchableOpacity 
          onPress={isAfkRoomConnected ? () => Alert.alert('Accès restreint', 'Salon AFK') : onToggleMute}
          className={`p-2 rounded-lg ${isMuted ? 'bg-red-500/20' : 'bg-zinc-800'} ${isAfkRoomConnected ? 'opacity-40' : ''}`}
        >
          {isMuted ? <MicOff size={18} color="#ef4444" /> : <Mic size={18} color="#d4d4d8" />}
        </TouchableOpacity>
        
        <TouchableOpacity 
          onPress={isAfkRoomConnected ? () => Alert.alert('Accès restreint', 'Salon AFK') : onToggleDeafen}
          className={`p-2 rounded-lg ${isDeafened ? 'bg-red-500/20' : 'bg-zinc-800'} ${isAfkRoomConnected ? 'opacity-40' : ''}`}
        >
          <Headphones size={18} color={isDeafened ? '#ef4444' : '#d4d4d8'} />
        </TouchableOpacity>

        <TouchableOpacity 
          onPress={onDisconnect}
          className="p-2 rounded-lg bg-red-500 ml-1"
        >
          <PhoneOff size={18} color="#ffffff" />
        </TouchableOpacity>
      </View>
    </View>
  );
};
