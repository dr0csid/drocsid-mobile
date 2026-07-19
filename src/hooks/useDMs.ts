import { useEffect, useState, useCallback } from 'react';
import { supabase, useSupabase } from '../contexts/SupabaseContext';
import { User } from '../types';

export interface DM {
  id: string;
  participants: string[];
  created_at: string;
  updated_at: string;
  otherUser?: User; // For UI purposes
  otherUsers?: User[]; // To support multiple other participants
}

export const useDMs = () => {
  const [dms, setDms] = useState<DM[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { authUser } = useSupabase();

  const fetchDMs = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setDms([]);
        return;
      }
      
      console.log('Fetching DMs for user:', session.user.id);
      
      const { data: dmsData, error: dmsError } = await supabase
        .from('dms')
        .select('*')
        .contains('participants', [session.user.id]);
      
      console.log('DMs fetch raw response:', { dataLength: dmsData?.length, error: dmsError, dmsData });
        
      if (dmsError) {
        console.error('DMs fetch error details:', dmsError);
        throw dmsError;
      }

      if (!dmsData || dmsData.length === 0) {
        setDms([]);
        return;
      }

      // Collect all other user IDs
      const  otherUserIds = [...new Set(dmsData.flatMap(dm => dm.participants.filter((p: string) => p !== session.user.id)))];
      
      let profiles: User[] = [];
      if (otherUserIds.length > 0) {
        const { data: profilesData, error: profilesError } = await supabase
          .from('profiles')
          .select('*')
          .in('id', otherUserIds);
          
        if (!profilesError && profilesData) {
          profiles = profilesData as User[];
        }
      }

      const enhancedDMs = dmsData.map(dm => {
        const isSelfDM = dm.participants.length === 1 || 
                         (dm.participants.length === 2 && dm.participants[0] === dm.participants[1] && dm.participants[0] === session.user.id);
        
        if (isSelfDM) {
          const selfUserObj = {
            id: session.user.id,
            username: "Mes notes",
            display_name: "Mes notes",
            avatar_url: "SAVED_MESSAGES_ICON",
            status: "online",
            is_saved_messages: true
          };
          return {
            ...dm,
            otherUser: selfUserObj,
            otherUsers: [selfUserObj]
          };
        }

        const otherParticipantIds = dm.participants.filter((p: string) => p !== session.user.id);
        const otherUsers = otherParticipantIds.map(id => {
          const found = profiles.find(p => p.id === id);
          if (found) return found;
          return {
            id,
            username: `Utilisateur ${id.substring(0, 4)}`,
            display_name: `Utilisateur ${id.substring(0, 4)}`,
            avatar_url: '',
            status: 'offline'
          } as User;
        });
        const otherUser = otherUsers[0];
        
        return {
          ...dm,
          otherUser,
          otherUsers
        };
      });

      setDms(enhancedDMs);
    } catch (err: any) {
      console.error('Fetch DMs error:', err);
      setError(err.message || 'Error fetching DMs');
    } finally {
      setLoading(false);
    }
  }, [authUser]);

  useEffect(() => {
    if (authUser) {
      fetchDMs();
    }
    
    // Subscribe to DM changes
    const subscription = supabase
      .channel('dms_channel')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dms' }, () => {
        fetchDMs();
      })
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchDMs, authUser]);

  return { dms, loading, error, refresh: fetchDMs };
};
