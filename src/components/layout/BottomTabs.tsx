import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { MessageSquare, Bell, User as UserIcon, Search } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

interface BottomTabsProps {
  activeTab: string;
  onChangeTab: (tab: string) => void;
  unreadMentionsCount?: number;
}

export const BottomTabs: React.FC<BottomTabsProps> = ({ activeTab, onChangeTab, unreadMentionsCount = 0 }) => {
  const { t } = useTranslation();

  const tabs = [
    { id: 'home', icon: MessageSquare, label: t('tabs.messages') },
    { id: 'mentions', icon: Bell, label: t('tabs.mentions') },
    { id: 'profile', icon: UserIcon, label: t('tabs.profile') },
  ];

  return (
    <View className="h-16 bg-zinc-900 border-t border-zinc-800 flex-row items-center justify-around px-2 z-40 pb-2">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <TouchableOpacity
            key={tab.id}
            onPress={() => onChangeTab(tab.id)}
            className="items-center justify-center p-2 rounded-xl relative"
          >
            <Icon size={24} color={isActive ? '#ffffff' : '#71717a'} strokeWidth={isActive ? 2.5 : 2} />
            {tab.id === 'mentions' && unreadMentionsCount > 0 && (
              <View className="absolute top-1 right-2 bg-red-500 rounded-full min-w-[16px] h-4 items-center justify-center px-1 border-2 border-zinc-900" style={{ zIndex: 10 }}>
                <Text className="text-[9px] text-white font-bold">{unreadMentionsCount > 99 ? '99+' : unreadMentionsCount}</Text>
              </View>
            )}
            <Text className={`text-[10px] mt-1 font-medium ${isActive ? 'text-white' : 'text-zinc-500'}`}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};
