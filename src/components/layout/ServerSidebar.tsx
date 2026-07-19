import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image } from 'react-native';
import { Server } from '../../types';
import { MessageSquare, Plus } from 'lucide-react-native';

interface ServerSidebarProps {
  servers: Server[];
  activeServerId: string | null;
  onSelectServer: (id: string) => void;
  onAddServer?: () => void;
}

export const ServerSidebar: React.FC<ServerSidebarProps> = ({
  servers,
  activeServerId,
  onSelectServer,
  onAddServer,
}) => {
  return (
    <ScrollView 
        contentContainerStyle={{ alignItems: 'center', paddingVertical: 16, paddingHorizontal: 8, gap: 12 }}
        style={{ width: 64, flexGrow: 0, flexShrink: 0, backgroundColor: '#09090b', paddingTop: 8 }}
        showsVerticalScrollIndicator={false}
    >
      {/* Direct Messages Icon */}
      <TouchableOpacity
        onPress={() => onSelectServer('dms')}
        className={`relative items-center justify-center w-12 h-12 overflow-hidden ${
          activeServerId === 'dms' ? 'bg-indigo-500 rounded-xl' : 'bg-zinc-800 rounded-3xl'
        }`}
      >
        <Image 
          source={require('../../../assets/logo.png')} 
          style={{ width: 32, height: 32, opacity: activeServerId === 'dms' ? 1 : 0.8 }}
          resizeMode="contain" 
        />
        {activeServerId === 'dms' && (
          <View className="absolute -left-3.5 top-[20%] h-[60%] w-1 bg-white rounded-r-md" />
        )}
      </TouchableOpacity>

      <Text className="text-white text-[8px]">{servers.length} SRVS</Text>

      <View className="w-8 h-[2px] bg-zinc-800 rounded-full my-1" />

      {servers.map((server) => (
        <TouchableOpacity
          key={server.id}
          onPress={() => onSelectServer(server.id)}
          className={`relative items-center justify-center w-12 h-12 overflow-hidden ${
            activeServerId === server.id ? 'rounded-xl bg-indigo-500' : 'rounded-[24px] bg-zinc-800'
          }`}
        >
          {server.icon_url ? (
            <Image source={{ uri: server.icon_url }} className="w-full h-full" resizeMode="cover" />
          ) : (
            <Text className="text-zinc-100 font-medium text-sm">
              {server.name.charAt(0).toUpperCase()}
            </Text>
          )}
          {activeServerId === server.id && (
            <View className="absolute -left-3.5 top-[20%] h-[60%] w-1 bg-white rounded-r-md" />
          )}
        </TouchableOpacity>
      ))}
      
      {/* Add Server Button */}
      <TouchableOpacity 
        onPress={onAddServer}
        className="items-center justify-center w-12 h-12 rounded-[24px] border border-dashed border-zinc-700 bg-transparent mt-2"
      >
        <Plus size={24} color="#10b981" />
      </TouchableOpacity>
    </ScrollView>
  );
};
