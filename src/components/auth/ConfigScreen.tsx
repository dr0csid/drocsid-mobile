import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Alert } from 'react-native';
import { Settings, ArrowLeft } from 'lucide-react-native';
import { AppConfig, defaultEnv, saveConfig, getConfig, restartApp } from '../../config';
import { useTranslation } from 'react-i18next';

export const ConfigScreen = ({ onClose, onSave, isSetupMode = false }: { onClose?: () => void, onSave: (config: AppConfig) => void, isSetupMode?: boolean }) => {
  const { t } = useTranslation();
  const currentConfig = getConfig();
  
  const [supabaseUrl, setSupabaseUrl] = useState(currentConfig.supabaseUrl || '');
  const [supabaseAnonKey, setSupabaseAnonKey] = useState(currentConfig.supabaseAnonKey || '');
  const [socketUrl, setSocketUrl] = useState(currentConfig.socketUrl || '');
  const [livekitUrl, setLivekitUrl] = useState(currentConfig.livekitUrl || '');
  const [livekitTokenEndpoint, setLivekitTokenEndpoint] = useState(currentConfig.livekitTokenEndpoint || '');

  const handleSave = async () => {
    try {
      const newConfig = {
        supabaseUrl,
        supabaseAnonKey,
        socketUrl,
        livekitUrl,
        livekitTokenEndpoint
      };
      await saveConfig(newConfig);
      onSave(newConfig);
      await restartApp();
    } catch (e) {
      Alert.alert(t('server_modals.error'), t('server_config.error_save'));
    }
  };

  const handleReset = () => {
    setSupabaseUrl(defaultEnv.supabaseUrl || '');
    setSupabaseAnonKey(defaultEnv.supabaseAnonKey || '');
    setSocketUrl(defaultEnv.socketUrl || '');
    setLivekitUrl(defaultEnv.livekitUrl || '');
    setLivekitTokenEndpoint(defaultEnv.livekitTokenEndpoint || '');
  };

  return (
    <KeyboardAvoidingView 
      style={{ flex: 1, backgroundColor: '#18181b' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={{ height: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#3f3f46', marginTop: Platform.OS === 'ios' ? 48 : 24 }}>
        {!isSetupMode && onClose && (
          <TouchableOpacity onPress={onClose} style={{ padding: 8, marginRight: 8 }}>
            <ArrowLeft size={24} color="#a1a1aa" />
          </TouchableOpacity>
        )}
        <Settings size={20} color="#fff" style={{ marginRight: 8 }} />
        <Text style={{ color: '#fff', fontSize: 18, fontWeight: 'bold' }}>{t('server_config.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 60 }}>
        <Text style={{ color: '#a1a1aa', fontSize: 14, marginBottom: 24 }}>
          {t('server_config.description')}
        </Text>

        <View style={{ marginBottom: 16 }}>
          <Text style={{ color: '#a1a1aa', fontSize: 13, textTransform: 'uppercase', fontWeight: 'bold', marginBottom: 8 }}>Supabase URL</Text>
          <TextInput
            style={{ backgroundColor: '#27272a', color: '#fff', padding: 12, borderRadius: 8, fontSize: 15 }}
            value={supabaseUrl}
            onChangeText={setSupabaseUrl}
            placeholder="https://xxx.supabase.co"
            placeholderTextColor="#71717a"
            autoCapitalize="none"
          />
        </View>

        <View style={{ marginBottom: 16 }}>
          <Text style={{ color: '#a1a1aa', fontSize: 13, textTransform: 'uppercase', fontWeight: 'bold', marginBottom: 8 }}>Supabase Anon Key</Text>
          <TextInput
            style={{ backgroundColor: '#27272a', color: '#fff', padding: 12, borderRadius: 8, fontSize: 15 }}
            value={supabaseAnonKey}
            onChangeText={setSupabaseAnonKey}
            placeholder="eyJh..."
            placeholderTextColor="#71717a"
            autoCapitalize="none"
          />
        </View>

        <View style={{ marginBottom: 16 }}>
          <Text style={{ color: '#a1a1aa', fontSize: 13, textTransform: 'uppercase', fontWeight: 'bold', marginBottom: 8 }}>Socket URL (Backend)</Text>
          <TextInput
            style={{ backgroundColor: '#27272a', color: '#fff', padding: 12, borderRadius: 8, fontSize: 15 }}
            value={socketUrl}
            onChangeText={setSocketUrl}
            placeholder="http://localhost:3000"
            placeholderTextColor="#71717a"
            autoCapitalize="none"
          />
        </View>

        <View style={{ marginBottom: 16 }}>
          <Text style={{ color: '#a1a1aa', fontSize: 13, textTransform: 'uppercase', fontWeight: 'bold', marginBottom: 8 }}>LiveKit URL</Text>
          <TextInput
            style={{ backgroundColor: '#27272a', color: '#fff', padding: 12, borderRadius: 8, fontSize: 15 }}
            value={livekitUrl}
            onChangeText={setLivekitUrl}
            placeholder="wss://..."
            placeholderTextColor="#71717a"
            autoCapitalize="none"
          />
        </View>

        <View style={{ marginBottom: 24 }}>
          <Text style={{ color: '#a1a1aa', fontSize: 13, textTransform: 'uppercase', fontWeight: 'bold', marginBottom: 8 }}>LiveKit Token Endpoint</Text>
          <TextInput
            style={{ backgroundColor: '#27272a', color: '#fff', padding: 12, borderRadius: 8, fontSize: 15 }}
            value={livekitTokenEndpoint}
            onChangeText={setLivekitTokenEndpoint}
            placeholder="http://localhost:3000/api/livekit/token"
            placeholderTextColor="#71717a"
            autoCapitalize="none"
          />
        </View>

        <TouchableOpacity 
          style={{ backgroundColor: '#4f46e5', padding: 16, borderRadius: 12, alignItems: 'center', marginBottom: 16 }}
          onPress={handleSave}
        >
          <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>{t('server_config.save_restart')}</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={{ alignItems: 'center' }}
          onPress={handleReset}
        >
          <Text style={{ color: '#ef4444', fontWeight: 'bold', fontSize: 14 }}>{t('server_config.reset_default')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};
