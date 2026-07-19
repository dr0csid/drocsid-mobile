import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Image, TextInput, Alert, ScrollView } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri } from 'expo-auth-session';
import Constants from 'expo-constants';
import { supabase } from '../../contexts/SupabaseContext';
import { LogIn, Settings, UserPlus, Eye, EyeOff } from 'lucide-react-native';
import { ConfigScreen } from './ConfigScreen';

WebBrowser.maybeCompleteAuthSession();

// Define a stable redirectUri.
const redirectTo = makeRedirectUri({
  scheme: 'drocsid-mobile',
  path: 'auth',
});

console.log('Using Redirect URI:', redirectTo);

const getParamsFromUrl = (url: string) => {
  const params: Record<string, string> = {};
  
  // Handle Fragment (#) - Supabase default for OAuth
  const fragmentIndex = url.indexOf('#');
  if (fragmentIndex !== -1) {
    const fragment = url.substring(fragmentIndex + 1);
    fragment.split('&').forEach(part => {
      const [key, value] = part.split('=');
      if (key && value) params[key] = decodeURIComponent(value);
    });
  }

  // Handle Query (?) 
  const queryIndex = url.indexOf('?');
  if (queryIndex !== -1) {
    const queryString = url.substring(queryIndex + 1, fragmentIndex !== -1 ? fragmentIndex : undefined);
    queryString.split('&').forEach(part => {
      const [key, value] = part.split('=');
      if (key && value) params[key] = decodeURIComponent(value);
    });
  }

  return params;
};

const createSessionFromUrl = async (url: string) => {
  const params = getParamsFromUrl(url);
  
  const { access_token, refresh_token } = params;
  if (!access_token) return null;
  
  const { data, error } = await supabase.auth.setSession({
    access_token,
    refresh_token: refresh_token || '',
  });
  if (error) throw error;
  
  return data.session;
};

export const LoginScreen = () => {
  const [loading, setLoading] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const extra = Constants.expoConfig?.extra || {};
  const googleAuthVal = (
    process.env.EXPO_PUBLIC_VITE_ENABLE_GOOGLE_AUTH ||
    process.env.VITE_ENABLE_GOOGLE_AUTH ||
    extra.enableGoogleAuth
  );
  const isGoogleAuthEnabled = String(googleAuthVal).toLowerCase() === 'true';

  const performOAuth = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: true, // Important for React Native to manage the redirect
        },
      });

      if (error) {
        console.error('OAuth configuration error:', error);
        return;
      }

      if (data?.url) {
        // Redirecting to Supabase domain which handles the Google Auth
        const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
        if (res.type === 'success') {
          // Process redirect URI containing the sessions
          await createSessionFromUrl(res.url);
        }
      }
    } catch (e) {
      console.error('OAuth flow error', e);
    } finally {
      setLoading(false);
    }
  };

  const handleLocalAuth = async () => {
    const trimmedInput = userInput.trim();
    const trimmedPassword = passwordInput;

    if (!trimmedInput) {
      Alert.alert('Erreur', "Veuillez entrer un nom d'utilisateur ou un e-mail.");
      return;
    }

    if (trimmedPassword.length < 6) {
      Alert.alert('Erreur', 'Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }

    setLoading(true);
    try {
      const isEmail = trimmedInput.includes('@');
      const email = isEmail ? trimmedInput : `${trimmedInput.toLowerCase()}@drocsid.local`;
      const username = isEmail ? trimmedInput.split('@')[0] : trimmedInput;

      if (isSignUp) {
        // 1. Valider le format du pseudo si ce n'est pas un e-mail
        if (!isEmail) {
          const usernameRegex = /^[a-zA-Z0-9_-]{3,20}$/;
          if (!usernameRegex.test(username)) {
            throw new Error("Le nom d'utilisateur doit contenir entre 3 et 20 caractères (lettres, chiffres, _ ou -) et ne doit pas contenir de caractères spéciaux.");
          }
        }

        // 2. Vérifier si le pseudo existe déjà dans profiles de manière insensible à la casse (ilike)
        const { data: existing, error: profileErr } = await supabase
          .from('profiles')
          .select('id')
          .ilike('username', username)
          .maybeSingle();

        if (profileErr) {
          console.error('Error checking profile uniqueness:', profileErr);
        }

        if (existing) {
          throw new Error("Ce nom d'utilisateur est déjà utilisé.");
        }

        // 3. Inscription
        const { data, error } = await supabase.auth.signUp({
          email,
          password: trimmedPassword,
          options: {
            data: { username: username } // Transmis au trigger Supabase pour créer le profil
          }
        });

        if (error) throw error;

        // Si la session ne s'est pas connectée automatiquement
        if (!data.session) {
          const { error: signInErr } = await supabase.auth.signInWithPassword({
            email,
            password: trimmedPassword
          });
          if (signInErr) throw signInErr;
        }
        
        Alert.alert('Succès', 'Inscription réussie !');
      } else {
        // Connexion
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password: trimmedPassword
        });
        if (error) throw error;
      }
    } catch (err: any) {
      console.error('Local Auth Error:', err);
      Alert.alert('Erreur', err.message || "Une erreur s'est produite lors de l'authentification.");
    } finally {
      setLoading(false);
    }
  };

  if (showConfig) {
    return (
      <ConfigScreen 
        onClose={() => setShowConfig(false)}
        onSave={() => {
          setShowConfig(false);
        }}
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1 }} className="bg-zinc-950">
      <View className="flex-1 items-center justify-center px-8 py-12">
        <TouchableOpacity 
          style={{ position: 'absolute', top: 60, right: 24, padding: 8, zIndex: 10 }}
          onPress={() => setShowConfig(true)}
        >
          <Settings size={24} color="#71717a" />
        </TouchableOpacity>

        <Image 
          source={require('../../../assets/logo.png')} 
          style={{ width: 96, height: 96, borderRadius: 24, marginBottom: 24 }}
          resizeMode="contain"
        />
        
        <Text className="text-white text-3xl font-bold mb-1">Drocsid</Text>
        <Text className="text-zinc-400 text-center mb-8">
          {isSignUp ? 'Créez un compte local instantanément' : 'Connectez-vous à votre compte'}
        </Text>

        {/* Inputs */}
        <View className="w-full mb-6">
          <Text className="text-zinc-400 text-xs font-bold mb-2 uppercase tracking-wide">
            Identifiant (pseudo ou e-mail)
          </Text>
          <TextInput
            className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-4 py-3.5 mb-4 focus:border-indigo-500"
            placeholder="Ex: shaco ou mon_adresse@email.com"
            placeholderTextColor="#52525b"
            value={userInput}
            onChangeText={setUserInput}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text className="text-zinc-400 text-xs font-bold mb-2 uppercase tracking-wide">
            Mot de passe
          </Text>
          <View className="w-full relative justify-center">
            <TextInput
              className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl pl-4 pr-12 py-3.5 focus:border-indigo-500"
              placeholder="••••••••"
              placeholderTextColor="#52525b"
              value={passwordInput}
              onChangeText={setPasswordInput}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TouchableOpacity 
              onPress={() => setShowPassword(!showPassword)}
              className="absolute right-4 p-1"
            >
              {showPassword ? (
                <EyeOff size={18} color="#71717a" />
              ) : (
                <Eye size={18} color="#71717a" />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Action Button */}
        <TouchableOpacity 
          onPress={handleLocalAuth}
          disabled={loading}
          className="w-full bg-indigo-600 flex-row items-center justify-center py-4 rounded-xl mb-4 shadow-lg shadow-indigo-950"
        >
          {loading ? (
            <ActivityIndicator color="#fff" className="mr-2" />
          ) : isSignUp ? (
            <UserPlus size={20} color="#fff" className="mr-2" />
          ) : (
            <LogIn size={20} color="#fff" className="mr-2" />
          )}
          <Text className="text-white font-bold text-lg">
            {loading ? 'Authentification...' : isSignUp ? "S'inscrire" : 'Se connecter'}
          </Text>
        </TouchableOpacity>

        {/* Toggle Sign Up / Sign In */}
        <TouchableOpacity 
          onPress={() => setIsSignUp(!isSignUp)}
          className="py-2 mb-8"
        >
          <Text className="text-zinc-400 text-sm">
            {isSignUp ? 'Vous avez déjà un compte ? ' : "Nouveau sur Drocsid ? "}
            <Text className="text-indigo-400 font-bold">
              {isSignUp ? 'Se connecter' : "S'inscrire"}
            </Text>
          </Text>
        </TouchableOpacity>

        {/* Divider */}
        {isGoogleAuthEnabled && (
          <View className="w-full flex-row items-center mb-8">
            <View className="flex-1 h-[1px] bg-zinc-800" />
            <Text className="text-zinc-600 text-xs px-4 uppercase tracking-wider font-bold">ou</Text>
            <View className="flex-1 h-[1px] bg-zinc-800" />
          </View>
        )}

        {/* Google Sign-In */}
        {isGoogleAuthEnabled && (
          <TouchableOpacity 
            onPress={performOAuth}
            disabled={loading}
            className="w-full bg-zinc-900 border border-zinc-800 flex-row items-center justify-center py-4 rounded-xl mb-4"
          >
            <Image 
              source={{ uri: 'https://cdn-icons-png.flaticon.com/512/2991/2991148.png' }}
              style={{ width: 18, height: 18, marginRight: 10 }}
            />
            <Text className="text-white font-semibold text-base">
              Se connecter avec Google
            </Text>
          </TouchableOpacity>
        )}
        
        <Text className="text-zinc-600 text-[10px] mt-4 text-center px-4">
          En vous connectant, vous acceptez nos Conditions Générales et notre Politique de Confidentialité.
        </Text>
      </View>
    </ScrollView>
  );
};

