import React, { useState, useEffect, useRef } from 'react';
import { View, Dimensions, TouchableOpacity, Text, TextInput, FlatList, Platform, ScrollView, Image, Animated, Alert, Modal, ActivityIndicator, Switch } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Search, Menu, Info, Shield, Bell, LogOut, ChevronRight, Edit2, ArrowLeft, Smile } from 'lucide-react-native';

import { ServerSidebar } from './components/layout/ServerSidebar';
import { ChannelDrawer } from './components/layout/ChannelDrawer';
import { BottomTabs } from './components/layout/BottomTabs';
import { ChatScreen } from './components/chat/ChatScreen';
import { FriendsScreen } from './components/chat/FriendsScreen';
import { VoiceBar } from './components/voice/VoiceBar';
import { VoiceChannelView } from './components/voice/VoiceChannelView';
import { Channel } from './types';

import { LoginScreen } from './components/auth/LoginScreen';
import { useSupabase, SupabaseProvider, updateSupabaseClient, supabase } from './contexts/SupabaseContext';
import { SocketProvider } from './contexts/SocketContext';
import { LiveKitProvider } from './contexts/LiveKitContext';
import { useLiveKit } from './contexts/LiveKitContext';
import { VoicePresenceProvider, useVoicePresence } from './contexts/VoicePresenceContext';
import { useServers } from './hooks/useServers';
import { useChannels } from './hooks/useChannels';
import { useMessages } from './hooks/useMessages';
import { useDMs } from './hooks/useDMs';
import { useNotificationSettings } from './hooks/useNotificationSettings';
import { usePushNotifications, registerPushTokenForUser } from './hooks/usePushNotifications';
import { useNotifications } from './hooks/useNotifications';
import { useAppStore } from './store/appStore';
import './i18n';
import { useTranslation } from 'react-i18next';

const SearchTabScreen = ({ 
  onOpenDrawer, 
  onSelectMessage 
}: { 
  onOpenDrawer: () => void;
  onSelectMessage: (item: any) => void;
}) => {
  const [query, setQuery] = useState('');
  const { authUser, supabase } = useSupabase();
  const [allMessages, setAllMessages] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const { t } = useTranslation();

  const handleSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .ilike('content', `%${query}%`)
        .limit(25);
      if (!error && data) {
        const authorIds = Array.from(new Set(data.map((m: any) => m.author_id).filter(Boolean)));
        let profiles: any[] = [];
        if (authorIds.length > 0) {
          const { data: pData } = await supabase.from('profiles').select('*').in('id', authorIds);
          if (pData) profiles = pData;
        }

        // Fetch channel server metadata for canal/channel messages
        const channelIds = Array.from(new Set(data.map((m: any) => m.channel_id).filter(Boolean)));
        let channelsMap: Record<string, { name: string; server_id: string }> = {};
        if (channelIds.length > 0) {
          const { data: cData } = await supabase.from('channels').select('id, name, server_id').in('id', channelIds);
          if (cData) {
            cData.forEach((c: any) => {
              channelsMap[c.id] = { name: c.name, server_id: c.server_id };
            });
          }
        }

        setAllMessages(data.map((m: any) => ({
          ...m,
          server_id: m.channel_id ? (channelsMap[m.channel_id]?.server_id || null) : 'dms',
          channel_name: m.channel_id ? (channelsMap[m.channel_id]?.name || 'salon') : null,
          user: profiles.find((p: any) => p.id === m.author_id)
        })));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSearching(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#18181b', padding: 16 }}>
      <View style={{ height: 48, flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
        <Text style={{ color: '#fff', fontSize: 18, fontWeight: 'bold' }}>{t('search.title')}</Text>
      </View>
      
      <View style={{ flexDirection: 'row', backgroundColor: '#27272a', borderRadius: 12, paddingHorizontal: 12, alignItems: 'center', marginBottom: 20 }}>
        <TextInput 
          placeholder={t('search.placeholder')} 
          placeholderTextColor="#71717a"
          style={{ flex: 1, color: '#fff', height: 44, fontSize: 15 }}
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={handleSearch}
        />
        <TouchableOpacity onPress={handleSearch}>
          <Search size={20} color="#a1a1aa" />
        </TouchableOpacity>
      </View>

      {searching ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: '#a1a1aa' }}>{t('search.searching')}</Text>
        </View>
      ) : allMessages.length > 0 ? (
        <FlatList 
          data={allMessages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity 
              onPress={() => onSelectMessage(item)}
              style={{ backgroundColor: '#27272a', padding: 12, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: '#3f3f46' }}
              activeOpacity={0.7}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={{ color: '#fff', fontWeight: 'bold', marginRight: 8, fontSize: 14 }}>{item.user?.display_name || item.user?.username || t('general.user')}</Text>
                  <Text style={{ color: '#71717a', fontSize: 11 }}>{new Date(item.created_at).toLocaleDateString()}</Text>
                </View>
                {item.channel_name ? (
                  <Text style={{ color: '#6366f1', fontSize: 11, fontWeight: '600' }}>#{item.channel_name}</Text>
                ) : (
                  <Text style={{ color: '#a78bfa', fontSize: 11, fontWeight: '600' }}>{t('search.direct_message')}</Text>
                )}
              </View>
              <Text style={{ color: '#e4e4e7', fontSize: 14 }}>{item.content}</Text>
            </TouchableOpacity>
          )}
        />
      ) : (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 }}>
          <Search size={40} color="#3f3f46" style={{ marginBottom: 12 }} />
          <Text style={{ color: '#e4e4e7', fontWeight: 'bold', fontSize: 16, marginBottom: 4 }}>{t('search.empty_title')}</Text>
          <Text style={{ color: '#71717a', textAlign: 'center', fontSize: 13 }}>{t('search.empty_desc')}</Text>
        </View>
      )}
    </View>
  );
};

const MentionsTabScreen = ({ 
  onOpenDrawer, 
  notifications,
  onSelectNotification
}: { 
  onOpenDrawer: () => void, 
  notifications: any[],
  onSelectNotification?: (notif: any) => void
}) => {
  const { t } = useTranslation();
  const defaultNotifications = [
    { id: '1', title: 'Bienvenue sur Drocsid', content: 'Votre compte est configuré avec succès ! Profitez de la voix HD et du chat rapide.', created_at: new Date().toISOString(), type: 'info' }
  ];

  const displayData = notifications.length > 0 ? notifications : defaultNotifications;

  return (
    <View style={{ flex: 1, backgroundColor: '#18181b', padding: 16 }}>
      <View style={{ height: 48, flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
        <Text style={{ color: '#fff', fontSize: 18, fontWeight: 'bold' }}>{t('mentions.title')}</Text>
      </View>

      <FlatList 
        data={displayData}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          let Icon = Bell;
          let color = '#f59e0b';
          
          if (item.type === 'info') { Icon = Info; color = '#6366f1'; }
          if (item.type === 'success') { Icon = Shield; color = '#22c55e'; }

          const hasAction = !!(item.data?.channel_id || item.data?.dm_id);

          return (
            <TouchableOpacity 
              disabled={!hasAction}
              onPress={() => onSelectNotification && onSelectNotification(item)}
              activeOpacity={0.7}
              style={{ flexDirection: 'row', backgroundColor: '#27272a', padding: 16, borderRadius: 16, marginBottom: 12, alignItems: 'flex-start' }}
            >
              <View style={{ backgroundColor: color + '20', borderRadius: 10, padding: 8, marginRight: 12 }}>
                <Icon size={20} color={color} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 15 }}>
                    {item.data?.title || item.title || (item.type === 'mention' ? t('mentions.new_mention') : item.type === 'message' ? t('mentions.new_message') : t('mentions.new_notification'))}
                  </Text>
                  <Text style={{ color: '#71717a', fontSize: 11 }}>{new Date(item.created_at).toLocaleDateString()}</Text>
                </View>
                <Text style={{ color: '#a1a1aa', fontSize: 13, lineHeight: 18 }}>
                  {item.data?.content || item.data?.body || item.data?.message || item.content || item.body || item.message || t('mentions.no_content')}
                </Text>
                
                {hasAction && (
                  <View style={{ marginTop: 8, alignSelf: 'flex-start', backgroundColor: '#6366f1', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 }}>
                    <Text style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>{t('mentions.go_to_message')}</Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: 100 }}>
             <Bell size={48} color="#3f3f46" style={{ marginBottom: 16 }} />
             <Text style={{ color: '#e4e4e7', fontWeight: 'bold', fontSize: 16, marginBottom: 4 }}>{t('mentions.empty_title')}</Text>
             <Text style={{ color: '#71717a', fontSize: 13 }}>{t('mentions.empty_desc')}</Text>
          </View>
        }
      />
    </View>
  );
};

import * as ImagePicker from 'expo-image-picker';
import { Globe, Settings, Lock, Eye, EyeOff } from 'lucide-react-native';
import { ConfigScreen } from './components/auth/ConfigScreen';

const ProfileTabScreen = ({ onOpenDrawer }: { onOpenDrawer: () => void }) => {
  const { authUser, profile, refreshProfile, reinitializeAuth } = useSupabase();
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editCustomStatus, setEditCustomStatus] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showNotificationSettings, setShowNotificationSettings] = useState(false);
  const [showLanguageSettings, setShowLanguageSettings] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showConfigScreen, setShowConfigScreen] = useState(false);

  // States for updating password (for local accounts)
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswordFields, setShowPasswordFields] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  
  const { isSubscribed, subscribe, unsubscribe, loading: pushLoading } = usePushNotifications();
  const { notifyMentions, notifyDms, notifyAllMessages, inAppSounds, vibration, saveSettings } = useNotificationSettings();
  const { t, i18n } = useTranslation();

  const isLocalAccount = authUser?.app_metadata?.provider === "email" || (authUser?.email && authUser.email.endsWith("@drocsid.local"));

  const handleUpdatePassword = async () => {
    if (newPassword.length < 6) {
      Alert.alert('Erreur', 'Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Erreur', 'Les deux mots de passe ne correspondent pas.');
      return;
    }
    setIsUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword.trim()
      });
      if (error) throw error;
      Alert.alert('Succès', 'Mot de passe mis à jour avec succès !');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswordFields(false);
    } catch (err: any) {
      console.error('Error updating password:', err);
      Alert.alert('Erreur', err.message || 'Une erreur est survenue lors de la mise à jour du mot de passe.');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  useEffect(() => {
    if (profile) {
      setEditName(profile.display_name || profile.username || '');
      setEditCustomStatus(profile.custom_status || '');
    }
  }, [profile]);

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (e) {
      console.error('Logout error:', e);
    }
  };

  const currentStatus = profile?.status || 'online';

  const handleUpdateStatus = async (newStatus: string) => {
    try {
      await supabase.from('profiles').update({ status: newStatus }).eq('id', authUser?.id);
      await refreshProfile();
      setShowStatusMenu(false);
    } catch (err) {
      console.error('Error updating status:', err);
    }
  };

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'online': return '#22c55e';
      case 'idle': return '#f59e0b';
      case 'dnd': return '#ef4444';
      case 'offline': return '#71717a';
      default: return '#22c55e';
    }
  };
  
  const getStatusText = (status: string) => {
    switch(status) {
      case 'online': return t('profile.online');
      case 'idle': return t('profile.idle');
      case 'dnd': return t('profile.dnd');
      case 'offline': return t('profile.offline');
      default: return t('profile.online');
    }
  };

  const handlePickAvatar = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.1, // Highly compressed
      base64: true
    });

    if (!result.canceled && result.assets[0].base64) {
      // additional check for length if needed, base64 size limit
      const sizeInBytes = (result.assets[0].base64.length * 3) / 4;
      if (sizeInBytes > 50 * 1024 * 1024) { // 50MB limit check as per specification
         Alert.alert('Erreur', 'Ce fichier est trop grand (max 50 Mo).');
         return;
      }
      setIsSaving(true);
      try {
        const base64Data = `data:image/jpeg;base64,${result.assets[0].base64}`;
        await supabase.from('profiles').update({ avatar_url: base64Data }).eq('id', authUser?.id);
        await refreshProfile();
      } catch (err) {
        console.error('Error updating avatar:', err);
      } finally {
        setIsSaving(false);
      }
    }
  };

  const handleSaveName = async () => {
    if (!editName.trim()) return;
    setIsSaving(true);
    try {
      await supabase.from('profiles').update({ display_name: editName.trim() }).eq('id', authUser?.id);
      await refreshProfile();
      setIsEditing(false);
    } catch (err) {
      console.error('Error saving name:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveCustomStatus = async () => {
    setIsSaving(true);
    try {
      await supabase.from('profiles').update({ custom_status: editCustomStatus.trim() }).eq('id', authUser?.id);
      await refreshProfile();
    } catch (err) {
      console.error('Error saving custom status:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const POPULAR_EMOJIS = [
    '💻', '☕', '🎧', '🎮', '💡', '🚀', '😴', '🍔', '🍕', '🍻', '🚗', '🏃‍♂️', '💪', '📚', '🏠', '✨', '🔥', '❤️', '👍', '🙏'
  ];

  const displayName = profile?.display_name || authUser?.user_metadata?.display_name || 'Utilisateur';
  const username = profile?.username || authUser?.user_metadata?.username || authUser?.email?.split('@')[0] || 'user';
  const initial = displayName.substring(0, 1).toUpperCase();
  const avatarUrl = profile?.avatar_url;

  if (showNotificationSettings) {
    return (
       <View style={{ flex: 1, backgroundColor: '#18181b', padding: 16 }}>
          <View style={{ height: 48, flexDirection: 'row', alignItems: 'center', marginBottom: 24 }}>
            <TouchableOpacity onPress={() => setShowNotificationSettings(false)} style={{ marginRight: 12 }}>
               <ArrowLeft size={24} color="#a1a1aa" />
            </TouchableOpacity>
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: 'bold' }}>{t('profile.notification_settings')}</Text>
          </View>
          <ScrollView>
             <View style={{ backgroundColor: '#27272a', borderRadius: 20, marginBottom: 20, overflow: 'hidden' }}>
                 <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#3f3f46', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ color: '#e4e4e7', fontSize: 15, fontWeight: 'bold' }}>{t('profile.push_notifications')}</Text>
                    <Switch
                      value={isSubscribed}
                      onValueChange={isSubscribed ? unsubscribe : subscribe}
                      disabled={pushLoading}
                      trackColor={{ false: '#3f3f46', true: '#4f46e5' }}
                      thumbColor="#fff"
                    />
                 </View>
                 <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#3f3f46', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ color: '#e4e4e7', fontSize: 15 }}>{t('profile.mentions')}</Text>
                    <Switch
                      value={notifyMentions}
                      onValueChange={(val) => saveSettings({ notifyMentions: val })}
                      disabled={!isSubscribed}
                      trackColor={{ false: '#3f3f46', true: '#4f46e5' }}
                      thumbColor="#fff"
                    />
                 </View>
                 <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#3f3f46', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ color: '#e4e4e7', fontSize: 15 }}>{t('profile.dms')}</Text>
                    <Switch
                      value={notifyDms}
                      onValueChange={(val) => saveSettings({ notifyDms: val })}
                      disabled={!isSubscribed}
                      trackColor={{ false: '#3f3f46', true: '#4f46e5' }}
                      thumbColor="#fff"
                    />
                 </View>
                 <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#3f3f46', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ color: '#e4e4e7', fontSize: 15 }}>{t('profile.all_messages')}</Text>
                    <Switch
                      value={notifyAllMessages}
                      onValueChange={(val) => saveSettings({ notifyAllMessages: val })}
                      disabled={!isSubscribed}
                      trackColor={{ false: '#3f3f46', true: '#4f46e5' }}
                      thumbColor="#fff"
                    />
                 </View>
                 <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#3f3f46', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ color: '#e4e4e7', fontSize: 15 }}>{t('profile.in_app_sounds')}</Text>
                    <Switch
                      value={inAppSounds}
                      onValueChange={(val) => saveSettings({ inAppSounds: val })}
                      trackColor={{ false: '#3f3f46', true: '#4f46e5' }}
                      thumbColor="#fff"
                    />
                 </View>
                 <View style={{ padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ color: '#e4e4e7', fontSize: 15 }}>{t('profile.vibration')}</Text>
                    <Switch
                      value={vibration}
                      onValueChange={(val) => saveSettings({ vibration: val })}
                      trackColor={{ false: '#3f3f46', true: '#4f46e5' }}
                      thumbColor="#fff"
                    />
                 </View>
             </View>
          </ScrollView>
       </View>
    );
  }

  if (showConfigScreen) {
    return (
      <ConfigScreen 
        onClose={() => setShowConfigScreen(false)}
        onSave={async (config) => {
          setShowConfigScreen(false);
          updateSupabaseClient(config.supabaseUrl, config.supabaseAnonKey);
          await reinitializeAuth();
        }}
      />
    );
  }

  if (showLanguageSettings) {
    return (
       <View style={{ flex: 1, backgroundColor: '#18181b', padding: 16 }}>
          <View style={{ height: 48, flexDirection: 'row', alignItems: 'center', marginBottom: 24 }}>
            <TouchableOpacity onPress={() => setShowLanguageSettings(false)} style={{ marginRight: 12 }}>
               <ArrowLeft size={24} color="#a1a1aa" />
            </TouchableOpacity>
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: 'bold' }}>{t('profile.language')}</Text>
          </View>
          <ScrollView>
             <View style={{ backgroundColor: '#27272a', borderRadius: 20, marginBottom: 20, overflow: 'hidden' }}>
                 <TouchableOpacity 
                   onPress={() => { i18n.changeLanguage('fr'); setShowLanguageSettings(false); }}
                   style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#3f3f46', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                 >
                    <Text style={{ color: '#e4e4e7', fontSize: 15 }}>{t('profile.language_fr')} {i18n.language === 'fr' && '✓'}</Text>
                 </TouchableOpacity>
                 <TouchableOpacity 
                   onPress={() => { i18n.changeLanguage('en'); setShowLanguageSettings(false); }}
                   style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#3f3f46', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                 >
                    <Text style={{ color: '#e4e4e7', fontSize: 15 }}>{t('profile.language_en')} {i18n.language === 'en' && '✓'}</Text>
                 </TouchableOpacity>
                 <TouchableOpacity 
                   onPress={() => { i18n.changeLanguage('es'); setShowLanguageSettings(false); }}
                   style={{ padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                 >
                    <Text style={{ color: '#e4e4e7', fontSize: 15 }}>{t('profile.language_es')} {i18n.language === 'es' && '✓'}</Text>
                 </TouchableOpacity>
             </View>
          </ScrollView>
       </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#18181b', padding: 16 }}>
      <View style={{ height: 48, flexDirection: 'row', alignItems: 'center', marginBottom: 24 }}>
        <Text style={{ color: '#fff', fontSize: 18, fontWeight: 'bold' }}>{t('profile.settings')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <View style={{ backgroundColor: '#27272a', borderRadius: 20, padding: 20, alignItems: 'center', marginBottom: 20, zIndex: 10 }}>
          <TouchableOpacity 
             onPress={handlePickAvatar} 
             disabled={isSaving}
             style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: '#4f46e5', alignItems: 'center', justifyContent: 'center', marginBottom: 12, overflow: 'hidden' }}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={{ width: '100%', height: '100%' }} />
            ) : (
              <Text style={{ color: '#fff', fontSize: 32, fontWeight: 'bold' }}>{initial}</Text>
            )}
            <View style={{ position: 'absolute', bottom: 0, width: '100%', height: 24, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
               <Text style={{ color: '#fff', fontSize: 10 }}>EDIT</Text>
            </View>
          </TouchableOpacity>
          
          {isEditing ? (
            <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
              <TextInput 
                style={{ flex: 1, backgroundColor: '#18181b', color: '#fff', padding: 10, borderRadius: 8, marginRight: 8 }}
                value={editName}
                onChangeText={setEditName}
                placeholder="Name"
                placeholderTextColor="#71717a"
              />
              <TouchableOpacity onPress={handleSaveName} disabled={isSaving} style={{ backgroundColor: '#4f46e5', padding: 10, borderRadius: 8 }}>
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>OK</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity onPress={() => setIsEditing(true)} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ color: '#fff', fontSize: 20, fontWeight: 'bold', marginRight: 8 }}>{displayName}</Text>
              <Edit2 size={16} color="#a1a1aa" />
            </TouchableOpacity>
          )}

          <TouchableOpacity onPress={() => setShowStatusMenu(!showStatusMenu)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#18181b', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: getStatusColor(currentStatus), marginRight: 8 }} />
              <Text style={{ color: getStatusColor(currentStatus), fontSize: 13, fontWeight: '600' }}>{getStatusText(currentStatus)}</Text>
            </View>
          </TouchableOpacity>

          {showStatusMenu && (
            <View style={{ position: 'absolute', top: 180, backgroundColor: '#18181b', borderRadius: 12, padding: 8, width: 200, zIndex: 20, elevation: 5, borderWidth: 1, borderColor: '#3f3f46' }}>
              {['online', 'idle', 'dnd', 'offline'].map((status) => (
                <TouchableOpacity 
                  key={status} 
                  onPress={() => handleUpdateStatus(status)}
                  style={{ flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 8, backgroundColor: currentStatus === status ? '#27272a' : 'transparent' }}
                >
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: getStatusColor(status), marginRight: 12 }} />
                  <Text style={{ color: '#e4e4e7', fontSize: 14 }}>{getStatusText(status)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <View style={{ backgroundColor: '#27272a', borderRadius: 20, padding: 16, marginBottom: 20, zIndex: 1 }}>
          <Text style={{ color: '#71717a', fontSize: 12, fontWeight: '600', textTransform: 'uppercase', marginBottom: 8 }}>{t('profile.custom_status')}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#18181b', borderRadius: 8, paddingHorizontal: 8 }}>
            <TouchableOpacity onPress={() => setShowEmojiPicker(true)} style={{ padding: 8 }}>
              <Smile size={20} color="#a1a1aa" />
            </TouchableOpacity>
            <TextInput
              style={{ flex: 1, color: '#fff', paddingVertical: 12, paddingHorizontal: 4 }}
              value={editCustomStatus}
              onChangeText={setEditCustomStatus}
              placeholder={t('profile.custom_status')}
              placeholderTextColor="#71717a"
            />
            {editCustomStatus !== (profile?.custom_status || '') && (
              <TouchableOpacity onPress={handleSaveCustomStatus} disabled={isSaving} style={{ paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#4f46e5', borderRadius: 6 }}>
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>{t('profile.save')}</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {showEmojiPicker && (
          <Modal transparent visible animationType="fade" onRequestClose={() => setShowEmojiPicker(false)}>
            <TouchableOpacity activeOpacity={1} onPress={() => setShowEmojiPicker(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
              <View style={{ backgroundColor: '#27272a', borderRadius: 16, padding: 16, width: 300, maxHeight: 400 }}>
                <Text style={{ color: '#fff', fontSize: 16, fontWeight: 'bold', marginBottom: 16 }}>Emoji</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {POPULAR_EMOJIS.map((emoji) => (
                    <TouchableOpacity
                      key={emoji}
                      onPress={() => {
                        setEditCustomStatus((prev) => emoji + ' ' + prev);
                        setShowEmojiPicker(false);
                      }}
                      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', margin: 4, backgroundColor: '#3f3f46', borderRadius: 22 }}
                    >
                      <Text style={{ fontSize: 24 }}>{emoji}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </TouchableOpacity>
          </Modal>
        )}

        <View style={{ backgroundColor: '#27272a', borderRadius: 20, padding: 16, marginBottom: 20, zIndex: 1 }}>
          <View style={{ marginBottom: 16 }}>
            <Text style={{ color: '#71717a', fontSize: 12, fontWeight: '600', textTransform: 'uppercase', marginBottom: 4 }}>ID</Text>
            <Text style={{ color: '#e4e4e7', fontSize: 12, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' }}>{authUser?.id}</Text>
          </View>
          <View>
            <Text style={{ color: '#71717a', fontSize: 12, fontWeight: '600', textTransform: 'uppercase', marginBottom: 4 }}>Email</Text>
            <Text style={{ color: '#e4e4e7', fontSize: 14 }}>{authUser?.email || 'N/A'}</Text>
          </View>
        </View>

        {isLocalAccount && (
          <View style={{ backgroundColor: '#27272a', borderRadius: 20, padding: 16, marginBottom: 20, zIndex: 1 }}>
            <TouchableOpacity 
              onPress={() => setShowPasswordFields(!showPasswordFields)}
              style={{ flexDirection: 'row', alignItems: 'center' }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: '#4f46e520', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                  <Lock size={16} color="#818cf8" />
                </View>
                <Text style={{ color: '#fff', fontSize: 15, fontWeight: '600' }}>Modifier le mot de passe</Text>
              </View>
              <ChevronRight 
                size={16} 
                color="#71717a" 
                style={{ transform: [{ rotate: showPasswordFields ? '90deg' : '0deg' }] }} 
              />
            </TouchableOpacity>

            {showPasswordFields && (
              <View style={{ marginTop: 16 }}>
                <Text style={{ color: '#71717a', fontSize: 11, fontWeight: '600', textTransform: 'uppercase', marginBottom: 6 }}>Nouveau mot de passe</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#18181b', borderRadius: 8, paddingHorizontal: 8, marginBottom: 12 }}>
                  <TextInput
                    style={{ flex: 1, color: '#fff', paddingVertical: 10, paddingHorizontal: 4 }}
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="Au moins 6 caractères"
                    placeholderTextColor="#52525b"
                    secureTextEntry={!showNewPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <TouchableOpacity onPress={() => setShowNewPassword(!showNewPassword)} style={{ padding: 8 }}>
                    {showNewPassword ? <EyeOff size={16} color="#71717a" /> : <Eye size={16} color="#71717a" />}
                  </TouchableOpacity>
                </View>

                <Text style={{ color: '#71717a', fontSize: 11, fontWeight: '600', textTransform: 'uppercase', marginBottom: 6 }}>Confirmer le nouveau mot de passe</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#18181b', borderRadius: 8, paddingHorizontal: 8, marginBottom: 16 }}>
                  <TextInput
                    style={{ flex: 1, color: '#fff', paddingVertical: 10, paddingHorizontal: 4 }}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="Confirmer le mot de passe"
                    placeholderTextColor="#52525b"
                    secureTextEntry={!showConfirmPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)} style={{ padding: 8 }}>
                    {showConfirmPassword ? <EyeOff size={16} color="#71717a" /> : <Eye size={16} color="#71717a" />}
                  </TouchableOpacity>
                </View>

                <TouchableOpacity 
                  onPress={handleUpdatePassword} 
                  disabled={isUpdatingPassword} 
                  style={{ backgroundColor: '#4f46e5', padding: 12, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}
                >
                  {isUpdatingPassword ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 14 }}>Mettre à jour le mot de passe</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* Setting items */}
        <View style={{ backgroundColor: '#27272a', borderRadius: 20, marginBottom: 20, overflow: 'hidden', zIndex: 1 }}>
          <TouchableOpacity onPress={() => setShowNotificationSettings(true)} style={{ padding: 16, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#3f3f46' }}>
            <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: '#10b98120', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
              <Bell size={16} color="#a7f3d0" />
            </View>
            <Text style={{ color: '#fff', fontSize: 15, flex: 1 }}>{t('profile.notification_settings')}</Text>
            <ChevronRight size={16} color="#71717a" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setShowLanguageSettings(true)} style={{ padding: 16, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#3f3f46' }}>
            <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: '#8b5cf620', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
              <Globe size={16} color="#a78bfa" />
            </View>
            <Text style={{ color: '#fff', fontSize: 15, flex: 1 }}>{t('profile.language')}</Text>
            <ChevronRight size={16} color="#71717a" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setShowConfigScreen(true)} style={{ padding: 16, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: '#3b82f620', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
              <Settings size={16} color="#60a5fa" />
            </View>
            <Text style={{ color: '#fff', fontSize: 15, flex: 1 }}>{t('server_config.title')}</Text>
            <ChevronRight size={16} color="#71717a" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity 
          onPress={handleLogout}
          style={{ backgroundColor: '#ef4444', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 14, borderRadius: 16, zIndex: 1 }}
        >
          <LogOut size={20} color="#fff" style={{ marginRight: 8 }} />
          <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>{t('profile.logout')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const MainApp = () => {
  const { t } = useTranslation();
  const { authUser, loading: authLoading, supabase } = useSupabase();
  const { notifications, unreadCount, unreadCountsByChannelId, markAllAsRead, markChannelAsRead } = useNotifications();
  const { room, isConnecting, connect: connectVoice, disconnect: disconnectVoice, isMuted, toggleMute, isDeafened, toggleDeafen } = useLiveKit();
  const { refreshVoiceStates } = useVoicePresence();
  const [activeTab, setActiveTab] = useState('home');
  const setHighlightedMessageId = useAppStore(state => state.setHighlightedMessageId);

  useEffect(() => {
    import('expo-notifications').then((Notifications) => {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
        }),
      });

      Notifications.getLastNotificationResponseAsync().then(response => {
        if (response) {
          try {
            const data = response.notification.request.content.data;
            console.log('App opened via last notification:', data);
            if (data) {
              const targetId = data.channel_id || data.dm_id;
              if (targetId) {
                setActiveTab('home');
                if (data.server_id) {
                  setActiveServerId(data.server_id);
                } else {
                  setActiveServerId('dms');
                }
                setActiveChannelId(targetId);
                if (data.message_id) {
                  setHighlightedMessageId(data.message_id);
                }
                setIsDrawerOpen(false);
              }
            }
          } catch (e) {
            console.error('Error handling cold start notification:', e);
          }
        }
      });

      const sub = Notifications.addNotificationResponseReceivedListener(response => {
        try {
          const data = response.notification.request.content.data;
          console.log('Notification tapped data:', data);
          if (data) {
            const targetId = data.channel_id || data.dm_id;
            if (targetId) {
              setActiveTab('home');
              
              if (data.server_id) {
                setActiveServerId(data.server_id);
              } else {
                setActiveServerId('dms');
              }
              setActiveChannelId(targetId);
              if (data.message_id) {
                setHighlightedMessageId(data.message_id);
              }
              setIsDrawerOpen(false);
            }
          }
        } catch (e) {
          console.error(e);
        }
      });

      const foregroundSub = Notifications.addNotificationReceivedListener(notification => {
        console.log('Notification received in foreground:', notification.request.content.title);
      });

      return () => {
        sub.remove();
        foregroundSub.remove();
      };
    });
  }, [setHighlightedMessageId]);

  useEffect(() => {
    if (authUser && Platform.OS !== 'web') {
      registerPushTokenForUser(authUser.id).catch(err => {
        console.error('❌ [DROCSID_PUSH] App.tsx automatic background registration error:', err);
      });
      return;
      // @ts-ignore - legacy code below is bypassed
      import('expo-notifications').then(async (Notifications) => {
        try {
          const { status } = await Notifications.getPermissionsAsync();
          let finalStatus = status;
          if (finalStatus !== 'granted') {
             const requestPermissionsResult = await Notifications.requestPermissionsAsync();
             finalStatus = requestPermissionsResult.status;
          }
          if (finalStatus === 'granted') {
             import('expo-constants').then(async (Constants) => {
                 const projectId = Constants.default.expoConfig?.extra?.eas?.projectId || Constants.default.easConfig?.projectId || '3aa06fe1-0e7e-4cfb-bdd5-a131aa26fb26';
                 const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
                 if (tokenData && tokenData.data) {
                    const { data: sessionData } = await supabase.auth.getSession();
                    if (sessionData?.session?.user) {
                      const userId = sessionData.session.user.id;
                      const expoPushTokenString = tokenData.data;
                      
                      console.log("Attempting to save Expo push token for user", userId);
                      const { error } = await supabase
                        .from('expo_push_tokens')
                        .upsert({ 
                          user_id: userId, 
                          token: expoPushTokenString 
                        }, { 
                          onConflict: 'user_id, token' 
                        });
                        
                      if (error) {
                        console.error("Erreur upsert token:", error.message);
                      } else {
                        console.log("Token push Expo successfully saved to DB!");
                      }
                    }
                 }
             });
          }
        } catch (e) {
          console.error('Erreur lors du rafraichissement du token Expo:', e);
        }
      });
    }
  }, [authUser]);

  useEffect(() => {
    if (activeTab === 'mentions') {
      markAllAsRead();
    }
  }, [activeTab, markAllAsRead]);
  const [activeServerId, setActiveServerId] = useState<string | null>('dms');
  
  useEffect(() => {
    if (activeServerId) {
      refreshVoiceStates();
    }
  }, [activeServerId, refreshVoiceStates]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [temporaryDM, setTemporaryDM] = useState<any>(null);
  
  const handleStartDM = async (otherUser: any) => {
    if (!authUser) return;
    try {
      const { data: existingDMs, error: queryError } = await supabase
        .from('dms')
        .select('*')
        .contains('participants', [authUser.id, otherUser.id]);

      if (!queryError && existingDMs && existingDMs.length > 0) {
        setTemporaryDM({
          ...existingDMs[0],
          otherUser: otherUser
        });
        setActiveTab('home');
        setActiveServerId('dms');
        setActiveChannelId(existingDMs[0].id);
        setIsDrawerOpen(false);
        return;
      }

      const { data: newDM, error: insertError } = await supabase
        .from('dms')
        .insert([{
          participants: [authUser.id, otherUser.id]
        }])
        .select()
        .single();

      if (insertError) throw insertError;
      if (newDM) {
        setTemporaryDM({
          ...newDM,
          otherUser: otherUser
        });
        setActiveTab('home');
        setActiveServerId('dms');
        setActiveChannelId(newDM.id);
        setIsDrawerOpen(false);
      }
    } catch (err: any) {
      console.error('Error starting DM:', err);
      Alert.alert('Erreur', 'Impossible de créer un salon de discussion.');
    }
  };
  const [voiceChannelId, setVoiceChannelId] = useState<string | null>(null);

  // Clear voice channel ID when disconnected externally (e.g. from foreground service)
  const previousRoomRef = useRef(room);
  useEffect(() => {
    // Only clear the voiceChannelId if we are fully disconnected (no room AND not connecting)
    if (previousRoomRef.current && !room && !isConnecting && voiceChannelId) {
      setVoiceChannelId(null);
    }
    previousRoomRef.current = room;
  }, [room, isConnecting, voiceChannelId]);
  // Removed local isMuted/setIsMuted as it's now in LiveKitContext
  const [isDrawerOpen, setIsDrawerOpen] = useState(true);
  const touchStartX = useRef(0);

  // Animated value for sliding drawer panel
  const drawerAnim = useRef(new Animated.Value(1)).current; // 0 = closed, 1 = open
  const [shouldRender, setShouldRender] = useState(true);

  useEffect(() => {
    if (isDrawerOpen) {
      setShouldRender(true);
      Animated.timing(drawerAnim, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(drawerAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start(() => {
        setShouldRender(false);
      });
    }
  }, [isDrawerOpen, drawerAnim]);

  const [isJoinServerVisible, setIsJoinServerVisible] = useState(false);
  const [joinServerCode, setJoinServerCode] = useState('');
  const [isJoiningServer, setIsJoiningServer] = useState(false);

  const handleJoinServer = async () => {
    if (!joinServerCode.trim()) {
      Alert.alert(t('server_modals.error'), t('server_modals.invalid_code'));
      return;
    }

    setIsJoiningServer(true);
    try {
      // Parse the invite code/URL
      let inviteCode = joinServerCode.trim();
      if (inviteCode.includes('/invite/')) {
        const parts = inviteCode.split('/invite/');
        inviteCode = parts[parts.length - 1].split('?')[0].split('#')[0].trim();
        if (inviteCode.endsWith('/')) {
          inviteCode = inviteCode.slice(0, -1);
        }
      }

      // Find invite
      const { data: invite, error: fetchError } = await supabase
        .from('invites')
        .select('*')
        .eq('code', inviteCode)
        .maybeSingle();
        
      if (fetchError || !invite) {
        Alert.alert(t('server_modals.error'), t('server_modals.invalid_invite'));
        setIsJoiningServer(false);
        return;
      }

      // Check expiration/limits
      if (invite.max_uses > 0 && invite.uses >= invite.max_uses) {
        Alert.alert(t('server_modals.error'), t('server_modals.invite_expired'));
        setIsJoiningServer(false);
        return;
      }

      // Retrieve server details
      const { data: server, error: serverError } = await supabase
        .from('servers')
        .select('*')
        .eq('id', invite.server_id)
        .single();

      if (serverError || !server) {
        Alert.alert(t('server_modals.error'), t('server_modals.not_found'));
        setIsJoiningServer(false);
        return;
      }
      
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      
      // Check if already a member
      const { data: membership } = await supabase
        .from('server_members')
        .select('user_id')
        .eq('server_id', server.id)
        .eq('user_id', session.user.id)
        .single();
        
      if (membership) {
        Alert.alert(t('server_modals.info'), t('server_modals.already_member'));
        setIsJoinServerVisible(false);
        setJoinServerCode('');
        setActiveServerId(server.id);
        setIsJoiningServer(false);
        return;
      }
      
      // Add member
      const { error: insertError } = await supabase
        .from('server_members')
        .insert({
          server_id: server.id,
          user_id: session.user.id,
          roles: ['member']
        });
        
      if (insertError) throw insertError;

      // Increment invite uses
      await supabase
        .from('invites')
        .update({ uses: (invite.uses || 0) + 1 })
        .eq('id', invite.id);
      
      setIsJoinServerVisible(false);
      setJoinServerCode('');
      setActiveServerId(server.id);
      Alert.alert(t('server_modals.success'), t('server_modals.joined_success', { name: server.name }));
    } catch (err: any) {
      console.error('Error joining server:', err);
      Alert.alert(t('server_modals.error'), err.message || t('server_modals.join_error'));
    } finally {
      setIsJoiningServer(false);
    }
  };

  const { servers, error: serversError } = useServers();
  const { channels } = useChannels(activeServerId);
  const { dms, loading: dmsLoading, error: dmsError } = useDMs();
  
  const isDM = activeServerId === 'dms';
  const { messages, setMessages } = useMessages(activeChannelId, isDM);

  const [serverRoles, setServerRoles] = useState<any[]>([]);
  const [memberData, setMemberData] = useState<any | null>(null);
  const [serverData, setServerData] = useState<any | null>(null);
  const [permissionsLoading, setPermissionsLoading] = useState(false);

  useEffect(() => {
    if (!activeServerId || activeServerId === 'dms' || !authUser) {
      setServerRoles([]);
      setMemberData(null);
      setServerData(null);
      return;
    }

    let isMounted = true;
    const fetchPermissions = async () => {
      setPermissionsLoading(true);
      try {
        const [rolesRes, memberRes, serverRes] = await Promise.all([
          supabase.from('server_roles').select('*').eq('server_id', activeServerId),
          supabase.from('server_members').select('user_id, roles').eq('server_id', activeServerId).eq('user_id', authUser.id).maybeSingle(),
          supabase.from('servers').select('*').eq('id', activeServerId).maybeSingle()
        ]);

        if (isMounted) {
          setServerRoles(rolesRes.data || []);
          setMemberData(memberRes.data || null);
          setServerData(serverRes.data || null);
        }
      } catch (err) {
        console.error('Error fetching permissions for server:', activeServerId, err);
      } finally {
        if (isMounted) {
          setPermissionsLoading(false);
        }
      }
    };

    fetchPermissions();

    // Subscribe to changes for real-time synchronization with PC version
    const rolesChannel = supabase.channel(`server_roles_${activeServerId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'server_roles', filter: `server_id=eq.${activeServerId}` }, fetchPermissions)
      .subscribe();

    const membersChannel = supabase.channel(`server_members_${activeServerId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'server_members', filter: `server_id=eq.${activeServerId}` }, fetchPermissions)
      .subscribe();

    const serverChannel = supabase.channel(`server_data_${activeServerId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'servers', filter: `id=eq.${activeServerId}` }, fetchPermissions)
      .subscribe();

    return () => {
      isMounted = false;
      rolesChannel.unsubscribe();
      membersChannel.unsubscribe();
      serverChannel.unsubscribe();
    };
  }, [activeServerId, authUser]);

  const checkPermission = (role: any, permissionStr: string): boolean => {
    if (!role?.permissions) return false;
    if (Array.isArray(role.permissions)) {
      return role.permissions.includes(permissionStr);
    }
    if (typeof role.permissions === 'string') {
      try {
        const parsed = JSON.parse(role.permissions);
        if (Array.isArray(parsed)) return parsed.includes(permissionStr);
      } catch {
        return role.permissions.includes(permissionStr);
      }
    }
    return false;
  };

  const getAssignedRoles = (): any[] => {
    const assigned: any[] = [];
    if (!memberData || !serverRoles) return assigned;

    const memberRoles = Array.isArray(memberData.roles) 
      ? memberData.roles 
      : (typeof memberData.roles === 'string' ? [memberData.roles] : []);
    
    if (memberData.role) {
      memberRoles.push(memberData.role);
    }

    for (const r of serverRoles) {
      if (memberRoles.includes(r.id) || memberRoles.includes(r.name)) {
        assigned.push(r);
      }
    }
    return assigned;
  };

  const canViewChannel = (channelId: string): boolean => {
    if (activeServerId === 'dms') return true;
    if (!authUser) return false;

    // 1. Owner access
    const isOwner = serverData?.owner_id === authUser.id || memberData?.role === 'owner' || (Array.isArray(memberData?.roles) && memberData.roles.includes('owner'));
    if (isOwner) return true;

    // 2. Restricted channel check
    const isRestricted = (serverRoles || []).some(role => 
      checkPermission(role, `RESTRICT_CHANNEL_${channelId}`)
    );

    // 3. User assigned roles check
    const assigned = getAssignedRoles();
    let isAdmin = false;
    let isDenied = false;
    let isAllowed = false;

    for (const role of assigned) {
      if (checkPermission(role, 'ADMINISTRATOR')) {
        isAdmin = true;
      }
      if (checkPermission(role, `DENY_CHANNEL_${channelId}`)) {
        isDenied = true;
      }
      if (checkPermission(role, `ALLOW_CHANNEL_${channelId}`)) {
        isAllowed = true;
      }
    }

    // 4. Decision tree
    if (isAdmin) return true;
    if (isAllowed) return true;
    if (isRestricted) return false;
    if (isDenied) return false;
    return true;
  };

  const canSendMessages = (channelId: string): boolean => {
    if (activeServerId === 'dms') return true;
    if (!authUser) return false;

    // 1. Owner access
    const isOwner = serverData?.owner_id === authUser.id || memberData?.role === 'owner' || (Array.isArray(memberData?.roles) && memberData.roles.includes('owner'));
    if (isOwner) return true;

    // 2. Restricted write channel check
    const isWriteRestricted = (serverRoles || []).some(role => 
      checkPermission(role, `RESTRICT_WRITE_CHANNEL_${channelId}`)
    );

    // 3. User assigned roles check
    const assigned = getAssignedRoles();
    let isAdmin = false;
    let isWriteDenied = false;
    let isWriteAllowed = false;

    for (const role of assigned) {
      if (checkPermission(role, 'ADMINISTRATOR')) {
         isAdmin = true;
      }
      if (checkPermission(role, `DENY_WRITE_CHANNEL_${channelId}`)) {
         isWriteDenied = true;
      }
      if (checkPermission(role, `ALLOW_WRITE_CHANNEL_${channelId}`)) {
         isWriteAllowed = true;
      }
    }

    // 4. Decision tree
    if (isAdmin) return true;
    if (isWriteAllowed) return true;
    if (isWriteRestricted) return false;
    if (isWriteDenied) return false;
    return true;
  };

  const displayChannels = isDM 
    ? [
        {
          id: 'friends',
          name: 'Amis',
          type: 'TEXT' as const,
          server_id: 'dms',
          isFriendsItem: true
        },
        ...[...(temporaryDM ? [temporaryDM] : []), ...dms.filter(d => d.id !== temporaryDM?.id)].map(dm => {
          let title = '';
          if (dm.otherUsers && dm.otherUsers.length > 1) {
            title = dm.otherUsers.map(u => u.display_name || u.username).join(', ');
          } else if (dm.otherUser) {
            title = dm.otherUser.display_name || dm.otherUser.username;
          } else {
            title = `Chat ${dm.id.substring(0,4)}`;
          }
          return {
            id: dm.id,
            name: title,
            type: 'TEXT' as const,
            server_id: 'dms',
            otherUser: dm.otherUser,
            otherUsers: dm.otherUsers
          };
        })
      ]
    : channels.filter(c => canViewChannel(c.id));

  const activeChannel = isDM && activeChannelId
    ? (activeChannelId === 'friends'
       ? { id: 'friends', name: 'Amis', type: 'TEXT' as const, server_id: 'dms' }
       : displayChannels.find(c => c.id === activeChannelId))
    : channels.find(c => c.id === activeChannelId);
    
  const activeServer = servers.find(s => s.id === activeServerId);

  const voiceChannel = voiceChannelId 
    ? (channels.find(c => c.id === voiceChannelId) || 
       displayChannels.find(c => c.id === voiceChannelId))
    : null;

  useEffect(() => {
    if (activeServerId && activeServerId !== 'dms' && channels.length > 0) {
      const hasValidChannel = channels.some(c => c.id === activeChannelId);
      if (!activeChannelId || !hasValidChannel) {
        setActiveChannelId(channels[0].id);
      }
    } else if (activeServerId === 'dms') {
      const isValidDM = displayChannels.some(c => c.id === activeChannelId);
      if (!activeChannelId || !isValidDM) {
        setActiveChannelId('friends');
      }
    }
  }, [channels, displayChannels, activeServerId, activeChannelId]);

  useEffect(() => {
    if (temporaryDM && dms.some(d => d.id === temporaryDM.id)) {
      setTemporaryDM(null);
    }
  }, [dms, temporaryDM]);

  if (authLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: '#09090b', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  if (!authUser) {
    return <LoginScreen />;
  }

  const { width } = Dimensions.get('window');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#09090b', flexDirection: 'column' }}>
      <View style={{ flex: 1, flexDirection: 'row', overflow: 'hidden' }}>
        
        {/* Invisible edge detector for opening drawer via swipe */}
        {!isDrawerOpen && width <= 768 && (
          <View
            style={{ position: 'absolute', top: 0, left: 0, width: 25, height: '100%', zIndex: 100 }}
            onTouchStart={(e) => touchStartX.current = e.nativeEvent.pageX}
            onTouchEnd={(e) => {
              if (e.nativeEvent.pageX - touchStartX.current > 30) setIsDrawerOpen(true);
            }}
          />
        )}

        {/* Drawer overlay approach with smooth animation for sliding side panels */}
        {(shouldRender || width > 768) && (
          <>
            {/* Backdrop for closing drawer */}
            {width <= 768 && (
              <Animated.View 
                style={{ 
                  position: 'absolute', 
                  width: '100%', 
                  height: '100%', 
                  backgroundColor: '#000', 
                  opacity: drawerAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 0.5]
                  }),
                  zIndex: 10 
                }}
                onTouchStart={(e) => touchStartX.current = e.nativeEvent.pageX}
                onTouchEnd={(e) => {
                  if (touchStartX.current - e.nativeEvent.pageX > 30) {
                    setIsDrawerOpen(false); // Swipe left closed
                  } else if (Math.abs(e.nativeEvent.pageX - touchStartX.current) < 10) {
                     setIsDrawerOpen(false); // Normal tap closed
                  }
                }}
              />
            )}
            
            <Animated.View 
              style={{ 
                position: 'absolute', 
                zIndex: 20, 
                flexDirection: 'row', 
                height: '100%', 
                left: 0, 
                top: 0, 
                width: width > 768 ? 352 : width * 0.85,
                transform: width > 768 ? [] : [{
                  translateX: drawerAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-(width * 0.85), 0]
                  })
                }]
              }}
            >
               <ServerSidebar 
                 servers={servers} 
                 activeServerId={activeServerId} 
                 onSelectServer={(id) => {
                   setActiveServerId(id);
                   setActiveChannelId(null);
                 }}
                 onAddServer={() => setIsJoinServerVisible(true)}
               />
               <ChannelDrawer 
                 serverName={activeServer?.name || (activeServerId === 'dms' ? 'Direct Messages' : 'Select a Server')}
                 channels={displayChannels}
                 activeChannelId={activeChannelId}
                 serversError={serversError}
                 dmsError={dmsError?.toString()}
                 unreadCounts={unreadCountsByChannelId}
                 onSelectChannel={(id) => {
                   markChannelAsRead(id);
                   const channel = displayChannels.find(c => c.id === id);
                   if (channel?.type?.toUpperCase() === 'VOICE') {
                     setActiveChannelId(id);
                     setVoiceChannelId(id);
                     connectVoice(id);
                   } else {
                     setActiveChannelId(id);
                   }
                   setIsDrawerOpen(false);
                 }}
               />
            </Animated.View>
          </>
        )}

        <View style={{ flex: 1, backgroundColor: '#27272a' }}>
          {voiceChannel && !(activeTab === 'home' && activeChannel?.type?.toUpperCase() === 'VOICE') && (
            <VoiceBar 
              channelName={voiceChannel.name}
              isMuted={isMuted}
              onDisconnect={() => {
                setVoiceChannelId(null);
                disconnectVoice();
              }}
              onToggleMute={toggleMute}
              isDeafened={isDeafened}
              onToggleDeafen={toggleDeafen}
            />
          )}
          {activeTab === 'home' ? (
            <>
              {activeChannelId === 'friends' ? (
                <FriendsScreen 
                  onOpenDrawer={() => setIsDrawerOpen(true)}
                  onSelectFriendDM={(dmId) => {
                    setActiveChannelId(dmId);
                  }}
                />
              ) : activeChannel?.type?.toUpperCase() === 'VOICE' && activeChannel ? (
                <VoiceChannelView
                  channel={activeChannel as Channel}
                  onOpenDrawer={() => setIsDrawerOpen(true)}
                  voiceChannelId={voiceChannelId}
                  isMuted={isMuted}
                  onToggleMute={toggleMute}
                  isDeafened={isDeafened}
                  onToggleDeafen={toggleDeafen}
                  onConnect={() => {
                    setVoiceChannelId(activeChannel.id);
                    connectVoice(activeChannel.id);
                  }}
                  onDisconnect={() => {
                    setVoiceChannelId(null);
                    disconnectVoice();
                  }}
                />
              ) : (
                <ChatScreen 
                  channelName={activeChannel?.name || 'Chargement...'} 
                  serverName={activeServer?.name}
                  onOpenDrawer={() => setIsDrawerOpen(true)}
                  messages={messages}
                  setMessages={setMessages}
                  channelId={activeChannelId}
                  otherUser={(activeChannel as any)?.otherUser}
                  otherUsers={(activeChannel as any)?.otherUsers}
                  isDM={isDM}
                  canWrite={activeChannel?.name?.endsWith(' [AFK]') ? false : (isDM || (activeChannelId ? canSendMessages(activeChannelId) : true))}
                  onOpenSearch={() => setActiveTab('search')}
                  serverId={activeServerId}
                  onStartDM={handleStartDM}
                />
              )}
            </>
          ) : activeTab === 'search' ? (
            <SearchTabScreen 
              onOpenDrawer={() => setIsDrawerOpen(true)} 
              onSelectMessage={(item) => {
                const targetChannelId = item.channel_id || item.dm_id;
                if (targetChannelId) {
                  setActiveTab('home');
                  if (item.channel_id && item.server_id) {
                    setActiveServerId(item.server_id);
                  } else {
                    setActiveServerId('dms');
                  }
                  setActiveChannelId(targetChannelId);
                  setHighlightedMessageId(item.id);
                  setIsDrawerOpen(false);
                }
              }}
            />
          ) : activeTab === 'mentions' ? (
            <MentionsTabScreen 
              onOpenDrawer={() => setIsDrawerOpen(true)} 
              notifications={notifications} 
              onSelectNotification={(notif) => {
                if (notif.data) {
                  const targetChannelId = notif.data.channel_id || notif.data.dm_id;
                  if (targetChannelId) {
                    setActiveTab('home');
                    if (notif.data.server_id) {
                      setActiveServerId(notif.data.server_id);
                    } else {
                      setActiveServerId('dms');
                    }
                    setActiveChannelId(targetChannelId);
                    if (notif.data.message_id) {
                      setHighlightedMessageId(notif.data.message_id);
                    }
                    setIsDrawerOpen(false);
                  }
                }
              }}
            />
          ) : activeTab === 'profile' ? (
            <ProfileTabScreen onOpenDrawer={() => setIsDrawerOpen(true)} />
          ) : null}
        </View>
      </View>
      
      <BottomTabs 
        activeTab={activeTab} 
        onChangeTab={(tab) => {
          setActiveTab(tab);
          if (tab === 'home') {
            setActiveServerId('dms');
            // If we are coming from another tab to home, and no valid DM is active, go to friends
            if (!activeChannelId || !displayChannels.some(c => c.id === activeChannelId)) {
              setActiveChannelId('friends');
            }
            setIsDrawerOpen(true);
          } else {
            setIsDrawerOpen(false);
          }
        }} 
        unreadMentionsCount={unreadCount}
      />

      <Modal
        visible={isJoinServerVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsJoinServerVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#27272a', borderRadius: 16, width: '100%', maxWidth: 400, padding: 24 }}>
            <Text style={{ color: 'white', fontSize: 20, fontWeight: 'bold', marginBottom: 8, textAlign: 'center' }}>{t('server_modals.join_title')}</Text>
            <Text style={{ color: '#a1a1aa', fontSize: 14, marginBottom: 20, textAlign: 'center' }}>{t('server_modals.join_desc')}</Text>
            
            <TextInput
              value={joinServerCode}
              onChangeText={setJoinServerCode}
              placeholder={t('server_modals.server_code_placeholder')}
              placeholderTextColor="#71717a"
              style={{
                backgroundColor: '#18181b',
                color: 'white',
                padding: 16,
                borderRadius: 12,
                fontSize: 16,
                marginBottom: 24,
                borderWidth: 1,
                borderColor: '#3f3f46'
              }}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity
                onPress={() => setIsJoinServerVisible(false)}
                style={{ flex: 1, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#3f3f46', alignItems: 'center' }}
                disabled={isJoiningServer}
              >
                <Text style={{ color: 'white', fontWeight: 'bold' }}>{t('server_modals.cancel')}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                onPress={handleJoinServer}
                disabled={isJoiningServer || !joinServerCode.trim()}
                style={{ flex: 1, padding: 14, borderRadius: 12, backgroundColor: joinServerCode.trim() ? '#4f46e5' : '#3f3f46', alignItems: 'center', opacity: isJoiningServer ? 0.7 : 1 }}
              >
                {isJoiningServer ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={{ color: 'white', fontWeight: 'bold' }}>{t('server_modals.join_btn')}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

import { loadConfig, isConfigured, registerRestartCallback } from './config';

export default function App() {
  const [configLoaded, setConfigLoaded] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [appKey, setAppKey] = useState(0);

  useEffect(() => {
    registerRestartCallback(() => {
      setAppKey((prev) => prev + 1);
    });
  }, []);

  useEffect(() => {
    loadConfig().then((config) => {
      const isConf = isConfigured(config);
      setConfigured(isConf);
      if (isConf) {
        // Re-initialize the initial client with loaded config right before mounting Providers
        updateSupabaseClient(config.supabaseUrl, config.supabaseAnonKey);
      }
      setConfigLoaded(true);
    });
  }, [appKey]);

  if (!configLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: '#18181b', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color="#4f46e5" size="large" />
      </View>
    );
  }

  if (!configured) {
    return (
      <ConfigScreen 
        isSetupMode={true}
        onSave={(config) => {
          updateSupabaseClient(config.supabaseUrl, config.supabaseAnonKey);
          setConfigured(true);
        }}
      />
    );
  }

  return (
    <SafeAreaProvider key={appKey}>
      <SupabaseProvider>
        <SocketProvider>
          <VoicePresenceProvider>
            <LiveKitProvider>
              <StatusBar style="light" />
              <MainApp />
            </LiveKitProvider>
          </VoicePresenceProvider>
        </SocketProvider>
      </SupabaseProvider>
    </SafeAreaProvider>
  );
}
