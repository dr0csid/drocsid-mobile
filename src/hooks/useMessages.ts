import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../contexts/SupabaseContext';
import { useSocket } from '../contexts/SocketContext';
import { Message } from '../types';

export const useMessages = (channelId: string | null, isDM: boolean = false) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { socket } = useSocket();

  const fetchMessages = useCallback(async () => {
    if (!channelId || channelId === 'friends') {
      setMessages([]);
      return;
    }

    try {
      setLoading(true);
      const table = isDM ? 'dm_messages' : 'messages';
      const idColumn = isDM ? 'dm_id' : 'channel_id';

      const { data, error } = await supabase
        .from(table)
        .select('*')
        .eq(idColumn, channelId)
        .order('created_at', { ascending: true });
        
      console.log('Messages fetch raw data length:', data?.length, 'error:', error, 'channelId:', channelId, 'table:', table);

      if (error) throw error;

      let messagesWithUsers: Message[] = [];
      if (data && data.length > 0) {
        const authorIds = Array.from(new Set(data.map((m: any) => m.author_id).filter(Boolean)));
        let profiles: any[] = [];
        if (authorIds.length > 0) {
          const { data: profilesData, error: profilesError } = await supabase
            .from('profiles')
            .select('*')
            .in('id', authorIds);
          if (!profilesError && profilesData) {
            profiles = profilesData;
          } else {
            console.error('Error fetching message profiles:', profilesError);
          }
        }
        messagesWithUsers = data.map((m: any) => ({
          ...m,
          user: profiles.find((p: any) => p.id === m.author_id)
        }));
      }

      setMessages(messagesWithUsers);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [channelId, isDM]);

  useEffect(() => {
    if (!channelId || channelId === 'friends') {
      setMessages([]);
      return;
    }

    fetchMessages();

    // 1. Supabase Fallback/Catch-all listener
    let subscription: any;
    if (channelId) {
      const table = isDM ? 'dm_messages' : 'messages';
      const idColumn = isDM ? 'dm_id' : 'channel_id';

      subscription = supabase
        .channel(`messages_${channelId}`)
        .on('postgres_changes', { 
            event: 'INSERT', 
            schema: 'public', 
            table: table,
            filter: `${idColumn}=eq.${channelId}`
        }, async (payload) => {
          // Fetch logic for profile
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', payload.new.author_id)
            .single();

          const safePayload = { ...payload.new as any };
          try {
            if (typeof safePayload.attachments === 'string') safePayload.attachments = JSON.parse(safePayload.attachments);
            if (typeof safePayload.poll === 'string') safePayload.poll = JSON.parse(safePayload.poll);
            if (typeof safePayload.reactions === 'string') safePayload.reactions = JSON.parse(safePayload.reactions);
          } catch (e) {}

          const newMessage: Message = {
            ...safePayload,
            user: profile
          };

          setMessages(prev => {
            if (prev.find(m => m.id === newMessage.id)) return prev;
            return [...prev, newMessage];
          });
        })
        .on('postgres_changes', { 
            event: 'UPDATE', 
            schema: 'public', 
            table: table
        }, (payload) => {
          setMessages(prev => prev.map(m => {
            if (m.id === payload.new.id) {
              const safePayload = { ...payload.new as any };
              try {
                if (typeof safePayload.attachments === 'string') safePayload.attachments = JSON.parse(safePayload.attachments);
                if (typeof safePayload.poll === 'string') safePayload.poll = JSON.parse(safePayload.poll);
                if (typeof safePayload.reactions === 'string') safePayload.reactions = JSON.parse(safePayload.reactions);
              } catch (e) {}
              // Preserve the existing user object if payload.new doesn't have it
              return { ...m, ...safePayload, user: m.user };
            }
            return m;
          }));
        })
        .on('postgres_changes', { 
            event: 'DELETE', 
            schema: 'public', 
            table: table
        }, (payload) => {
          setMessages(prev => prev.filter(m => m.id !== payload.old.id));
        })
        .subscribe();
    }

    // 2. Main Socket.IO Listeners
    if (socket && channelId) {
      const normalizeMessage = (m: any): Message => {
        const authorId = m.author_id || m.authorId;
        const channelIdField = m.channel_id || m.channelId;
        const dmIdField = m.dm_id || m.dmId;
        let parsedReactions = m.reactions || {};
        let parsedAttachments = m.attachments || [];
        let parsedPoll = m.poll;
        
        try {
          if (typeof parsedReactions === 'string') parsedReactions = JSON.parse(parsedReactions);
          if (typeof parsedAttachments === 'string') parsedAttachments = JSON.parse(parsedAttachments);
          if (typeof parsedPoll === 'string') parsedPoll = JSON.parse(parsedPoll);
        } catch (e) {}

        const createdAtField = m.created_at || m.createdAt || new Date().toISOString();
        const reactionsField = parsedReactions;
        const attachmentsField = parsedAttachments;
        
        let userProfile = m.user;
        if (!userProfile && authorId) {
          userProfile = {
            id: authorId,
            username: 'User',
            display_name: 'User'
          };
        } else if (userProfile) {
          userProfile = {
            id: userProfile.id || authorId,
            username: userProfile.username || userProfile.displayName || 'User',
            display_name: userProfile.display_name || userProfile.displayName,
            avatar_url: userProfile.avatar_url || userProfile.avatarUrl
          };
        }

        return {
          id: m.id,
          channel_id: channelIdField,
          dm_id: dmIdField,
          author_id: authorId,
          content: m.content ?? '',
          created_at: createdAtField,
          reactions: reactionsField,
          attachments: attachmentsField,
          poll: parsedPoll,
          user: userProfile
        };
      };

      const handleIncomingMessage = (payload: any) => {
        const payloadChannelId = payload.channel_id || payload.channelId || payload.dm_id || payload.dmId;
        if (payloadChannelId === channelId) {
          const norm = normalizeMessage(payload);
          setMessages(prev => {
            const index = prev.findIndex(m => m.id === norm.id);
            if (index !== -1) {
              const updated = [...prev];
              updated[index] = { ...updated[index], ...norm };
              return updated;
            }
            return [...prev, norm];
          });
        }
      };

      const handleUpdateMessage = (payload: any) => {
        const norm = normalizeMessage(payload);
        setMessages(prev => prev.map(m => m.id === norm.id ? { ...m, ...norm } : m));
      };

      const handleDeleteMessage = (payload: any) => {
        const targetId = typeof payload === 'string' ? payload : (payload.id || payload.messageId || payload.message_id);
        if (targetId) {
          setMessages(prev => prev.filter(m => m.id !== targetId));
        }
      };

      const handleReactionMessage = (payload: any) => {
        const msgId = payload.messageId || payload.message_id || payload.id;
        const reactions = payload.reactions;
        if (msgId && reactions) {
          setMessages(prev => prev.map(m => m.id === msgId ? { ...m, reactions } : m));
        }
      };

      socket.on('message', handleIncomingMessage);
      socket.on('new-message', handleIncomingMessage);
      socket.on('dm-message', handleIncomingMessage);
      socket.on('message-updated', handleUpdateMessage);
      socket.on('dm-message-updated', handleUpdateMessage);
      socket.on('update-message', handleUpdateMessage);
      socket.on('message-deleted', handleDeleteMessage);
      socket.on('dm-message-deleted', handleDeleteMessage);
      socket.on('delete-message', handleDeleteMessage);
      socket.on('message-reaction', handleReactionMessage);
      
      return () => {
        if (subscription) subscription.unsubscribe();
        socket.off('message', handleIncomingMessage);
        socket.off('new-message', handleIncomingMessage);
        socket.off('dm-message', handleIncomingMessage);
        socket.off('message-updated', handleUpdateMessage);
        socket.off('dm-message-updated', handleUpdateMessage);
        socket.off('update-message', handleUpdateMessage);
        socket.off('message-deleted', handleDeleteMessage);
        socket.off('dm-message-deleted', handleDeleteMessage);
        socket.off('delete-message', handleDeleteMessage);
        socket.off('message-reaction', handleReactionMessage);
      };
    }

    return () => {
      if (subscription) subscription.unsubscribe();
    };
  }, [channelId, isDM, socket, fetchMessages]);

  return { messages, setMessages, loading, error, refresh: fetchMessages };
};
