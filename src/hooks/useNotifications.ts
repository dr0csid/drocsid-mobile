import { useState, useEffect } from 'react';
import { supabase, useSupabase } from '../contexts/SupabaseContext';
import { playSound } from '../utils/audio';

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  data: any;
  read: boolean;
  created_at: string;
  notified: boolean;
}

export function useNotifications() {
  const { authUser } = useSupabase();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [unreadCountsByChannelId, setUnreadCountsByChannelId] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!authUser) return;

    const computeUnreadByChannel = (notifs: Notification[]) => {
      const counts: Record<string, number> = {};
      notifs.forEach(n => {
        if (!n.read && n.data && n.data.channel_id) {
          counts[n.data.channel_id] = (counts[n.data.channel_id] || 0) + 1;
        }
      });
      setUnreadCountsByChannelId(counts);
    };

    const fetchNotifications = async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', authUser.id)
        .order('created_at', { ascending: false });
        
      if (!error && data) {
        setNotifications(data);
        setUnreadCount(data.filter((n: any) => !n.read).length);
        computeUnreadByChannel(data);
      }
    };
    
    fetchNotifications();
    
    const channel = supabase.channel('public:notifications')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${authUser.id}`
      }, (payload) => {
        if (payload.eventType === 'INSERT') {
           playSound('message');
           setNotifications(prev => {
             const newNotifs = [payload.new as Notification, ...prev];
             setUnreadCount(newNotifs.filter((n) => !n.read).length);
             computeUnreadByChannel(newNotifs);
             return newNotifs;
           });
        }
        if (payload.eventType === 'UPDATE') {
           setNotifications(prev => {
             const newNotifs = prev.map(n => n.id === payload.new.id ? payload.new as Notification : n);
             setUnreadCount(newNotifs.filter((n) => !n.read).length);
             computeUnreadByChannel(newNotifs);
             return newNotifs;
           });
        }
        if (payload.eventType === 'DELETE') {
           setNotifications(prev => {
             const newNotifs = prev.filter(n => n.id !== payload.old.id);
             setUnreadCount(newNotifs.filter((n) => !n.read).length);
             computeUnreadByChannel(newNotifs);
             return newNotifs;
           });
        }
      }).subscribe();
      
    return () => {
      supabase.removeChannel(channel);
    };
  }, [authUser]);

  // Provide a function to mark as read
  const markAsRead = async (id: string) => {
    await supabase.from('notifications').update({ read: true }).eq('id', id);
  };

  const markAllAsRead = async () => {
    if (!authUser) return;
    await supabase.from('notifications').update({ read: true }).eq('user_id', authUser.id).eq('read', false);
  };

  const markChannelAsRead = async (channelId: string) => {
    if (!authUser) return;
    // We update reading via client
    const notifsToMark = notifications.filter(n => !n.read && n.data && n.data.channel_id === channelId);
    if (notifsToMark.length > 0) {
      await supabase.from('notifications')
        .update({ read: true })
        .in('id', notifsToMark.map(n => n.id));
    }
  };

  return { notifications, unreadCount, unreadCountsByChannelId, markAsRead, markAllAsRead, markChannelAsRead };
}
