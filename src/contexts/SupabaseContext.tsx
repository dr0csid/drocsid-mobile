import React, { createContext, useContext, useEffect, useState } from 'react';
import { createClient, SupabaseClient, User as SupabaseAuthUser } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types';
import { getConfig } from '../config';

const getInitialConfig = () => {
  const config = getConfig();
  return {
    url: config.supabaseUrl || 'https://placeholder.supabase.co',
    key: config.supabaseAnonKey || 'placeholder_key'
  };
};

const initialOptions = getInitialConfig();

export let supabase = createClient(initialOptions.url, initialOptions.key, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export const updateSupabaseClient = (url: string, key: string) => {
  supabase = createClient(url, key, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
};

interface SupabaseContextType {
  supabase: SupabaseClient;
  authUser: SupabaseAuthUser | null;
  profile: User | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  reinitializeAuth: () => Promise<void>;
}

const SupabaseContext = createContext<SupabaseContextType | undefined>(undefined);

export const SupabaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authUser, setAuthUser] = useState<SupabaseAuthUser | null>(null);
  const [profile, setProfile] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (!error && data) {
        setProfile(data as User);
      }
    } catch (e) {
      console.error('Error fetching profile:', e);
    }
  };

  const refreshProfile = async () => {
    if (authUser) {
      await fetchProfile(authUser.id);
    }
  };

  const reinitializeAuth = async () => {
    setLoading(true);
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user || null;
    setAuthUser(user);
    if (user) {
      await fetchProfile(user.id);
    } else {
      setProfile(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      const user = session?.user || null;
      setAuthUser(user);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      console.log('Auth event:', _event, 'session:', session?.user?.id);
      const user = session?.user || null;
      setAuthUser(user);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Set up profile loading and real-time subscription when authUser changes
  useEffect(() => {
    if (!authUser) {
      setProfile(null);
      return;
    }

    fetchProfile(authUser.id);

    const channel = supabase
      .channel(`profile_changes_${authUser.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${authUser.id}`,
        },
        (payload) => {
          console.log('Realtime profile update:', payload);
          if (payload.new) {
            setProfile(payload.new as User);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [authUser]);

  return (
    <SupabaseContext.Provider value={{ supabase, authUser, profile, loading, refreshProfile, reinitializeAuth }}>
        {children}
    </SupabaseContext.Provider>
  );
};

export const useSupabase = () => {
  const context = useContext(SupabaseContext);
  if (context === undefined) {
    throw new Error('useSupabase must be used within a SupabaseProvider');
  }
  return context;
};
