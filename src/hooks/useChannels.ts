import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../contexts/SupabaseContext';
import { Channel } from '../types';

export const useChannels = (serverId: string | null) => {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchChannels = useCallback(async () => {
    if (!serverId || serverId === 'dms') {
      setChannels([]);
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('channels')
        .select('*')
        .eq('server_id', serverId)
        .order('order', { ascending: true })
        .order('name');

      console.log(`Channels fetch data [serverId=${serverId}]:`, data, 'error:', error);

      if (error) throw error;
      setChannels(data || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [serverId]);

  useEffect(() => {
    fetchChannels();

    if (serverId && serverId !== 'dms') {
      const subscription = supabase
        .channel(`channels_${serverId}`)
        .on('postgres_changes', { 
            event: '*', 
            schema: 'public', 
            table: 'channels',
            filter: `server_id=eq.${serverId}`
        }, () => {
          fetchChannels();
        })
        .subscribe();

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [serverId, fetchChannels]);

  return { channels, loading, error, refresh: fetchChannels };
};
