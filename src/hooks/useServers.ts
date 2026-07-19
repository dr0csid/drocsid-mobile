import { useEffect, useState, useCallback } from 'react';
import { supabase, useSupabase } from '../contexts/SupabaseContext';
import { Server } from '../types';

export const useServers = () => {
  const [servers, setServers] = useState<Server[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { authUser } = useSupabase();

  const fetchServers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setServers([]);
        setLoading(false);
        return;
      }

      console.log('Fetching servers for user:', session.user.id);
      const { data, error } = await supabase
        .from('servers')
        .select(`
          *,
          server_members!inner(user_id)
        `)
        .eq('server_members.user_id', session.user.id)
        .order('name');

      console.log('Servers fetch raw response:', { dataLength: data?.length, error, data });
      
      if (error) {
        console.error('Servers fetch error details:', error);
        throw error;
      }
      
      setServers((data as any) || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [authUser]);

  useEffect(() => {
    if (authUser) {
      fetchServers();
    }

    // Listen for server membership changes for this user
    const subscription = supabase
      .channel('server_members_changes')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'server_members'
      }, () => {
        fetchServers();
      })
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchServers, authUser]);

  return { servers, loading, error, refresh: fetchServers };
};
