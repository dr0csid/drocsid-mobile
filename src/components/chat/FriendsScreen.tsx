import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Image, ActivityIndicator, Alert } from 'react-native';
import { useSupabase, supabase } from '../../contexts/SupabaseContext';
import { User } from '../../types';
import { Users, Search, UserPlus, UserX, UserCheck, MessageSquare, Check, X, Menu, Loader, Bookmark } from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusContent } from '../StatusContent';
import { useTranslation } from 'react-i18next';

interface FriendsScreenProps {
  onOpenDrawer: () => void;
  onSelectFriendDM: (dmId: string) => void;
}

interface FriendRelation {
  id: string;
  participants: string[];
  status: 'pending' | 'accepted';
  requester_id: string;
  created_at?: string;
}

export const FriendsScreen: React.FC<FriendsScreenProps> = ({ onOpenDrawer, onSelectFriendDM }) => {
  const { t } = useTranslation();
  const { authUser, profile } = useSupabase();
  const [activeSubTab, setActiveSubTab] = useState<'online' | 'all' | 'pending' | 'add'>('online');
  
  // Friends data states
  const [relations, setRelations] = useState<FriendRelation[]>([]);
  const [friendProfiles, setFriendProfiles] = useState<Record<string, User>>({});
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState<string | null>(null);

  // Search profiles state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [addStatus, setAddStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const currentUserId = authUser?.id;

  // Cache key for fallback persistence
  const getCacheKey = () => `friends_relations_${currentUserId}`;

  // 1. Fetch relations from Supabase with Local Storage fallback
  const fetchFriends = useCallback(async () => {
    if (!currentUserId) return;
    try {
      setLoading(true);
      setErrorStatus(null);

      // Attempt to query from Supabase relationships table
      const { data: dbData, error: dbError } = await supabase
        .from('relationships')
        .select('*')
        .contains('participants', [currentUserId]);

      if (dbError) {
        // If table doesn't exist or any other db error, we fallback to AsyncStorage
        console.log('Database error for friends. Using AsyncStorage fallback.', dbError.message);
        const cachedVal = await AsyncStorage.getItem(getCacheKey());
        if (cachedVal) {
          const cachedRelations = JSON.parse(cachedVal) as FriendRelation[];
          setRelations(cachedRelations);
          await fetchProfilesForRelations(cachedRelations);
        } else {
          setRelations([]);
        }
      } else if (dbData) {
        setRelations(dbData as FriendRelation[]);
        await AsyncStorage.setItem(getCacheKey(), JSON.stringify(dbData));
        await fetchProfilesForRelations(dbData as FriendRelation[]);
      }
    } catch (err: any) {
      console.error('Error fetching friends:', err);
      setErrorStatus(err.message || t('friends.error_loading'));
    } finally {
      setLoading(false);
    }
  }, [currentUserId]);

  // Fetch profiles of users involved in relations
  const fetchProfilesForRelations = async (relList: FriendRelation[]) => {
    if (relList.length === 0) return;
    
    // Find all unique user IDs that are not the current user
    const userIds = [...new Set(
      relList.flatMap(r => r.participants).filter(id => id !== currentUserId)
    )];

    if (userIds.length === 0) return;

    try {
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('*')
        .in('id', userIds);

      if (!error && profiles) {
        const profileMap: Record<string, User> = {};
        profiles.forEach((p: any) => {
          profileMap[p.id] = p as User;
        });
        setFriendProfiles(prev => ({ ...prev, ...profileMap }));
      }
    } catch (err) {
      console.error('Error fetching profiles for friends:', err);
    }
  };

  useEffect(() => {
    fetchFriends();
  }, [fetchFriends]);

  // Real-time updates subscription
  useEffect(() => {
    if (!currentUserId) return;

    const subscription = supabase
      .channel('relationships_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'relationships' }, () => {
        fetchFriends();
      })
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [currentUserId, fetchFriends]);

  // 2. Add / Send Friend Request
  const handleSearchUsers = async () => {
    if (!searchQuery.trim()) return;
    setSearchLoading(true);
    setAddStatus(null);
    try {
      const query = searchQuery.trim();
      // Search profiles where username or display_name matches
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .neq('id', currentUserId)
        .or(`username.ilike.%${query}%,display_name.ilike.%${query}%`)
        .limit(10);

      if (error) throw error;
      setSearchResults(data as User[] || []);
      if (!data || data.length === 0) {
        setAddStatus({ type: 'error', message: t('friends.not_found') });
      }
    } catch (err: any) {
      console.error('Error searching users:', err);
      setAddStatus({ type: 'error', message: t('friends.error_searching') });
    } finally {
      setSearchLoading(false);
    }
  };

  const sendFriendRequest = async (targetUser: User) => {
    if (!currentUserId) return;
    try {
      // Check if relationship already exists
      const alreadyConnected = relations.some(r => 
        r.participants.includes(targetUser.id)
      );

      if (alreadyConnected) {
        Alert.alert('Information', 'Une relation ou une demande existe déjà avec cet utilisateur.');
        return;
      }

      const newRelation: FriendRelation = {
        id: Math.random().toString(36).substring(2, 15), // fallback ID for local
        participants: [currentUserId, targetUser.id],
        status: 'pending',
        requester_id: currentUserId
      };

      // Try sending to Supabase relationships table
      const { error } = await supabase
        .from('relationships')
        .insert([{
          participants: [currentUserId, targetUser.id],
          status: 'pending',
          requester_id: currentUserId
        }]);

      if (error) {
        // Fallback state logic
        if (error.message?.includes('does not exist') || error.code === 'PGRST205' || error.message?.includes('schema cache')) {
          const updatedRelations = [...relations, newRelation];
          setRelations(updatedRelations);
          await AsyncStorage.setItem(getCacheKey(), JSON.stringify(updatedRelations));
          setFriendProfiles(prev => ({ ...prev, [targetUser.id]: targetUser }));
          Alert.alert('Succès (Local)', 'Demande d\'ami enregistrée localement.');
        }
      } else {
        Alert.alert('Succès', 'Demande d\'ami envoyée avec succès !');
        fetchFriends();
        
        // Notification for Friend Request
        await supabase.from('notifications').insert({
          user_id: targetUser.id,
          type: 'friend_request',
          data: {
            author_id: currentUserId,
            author_name: profile?.display_name || profile?.username || 'Utilisateur'
          },
          read: false,
          notified: false
        });
      }

      setSearchQuery('');
      setSearchResults([]);
    } catch (err: any) {
      console.error('Error sending friend request:', err);
      Alert.alert('Erreur', err.message || 'Impossible d\'envoyer la demande.');
    }
  };

  // 3. Accept Friend Request
  const acceptFriendRequest = async (relation: FriendRelation) => {
    try {
      const { error } = await supabase
        .from('relationships')
        .update({ status: 'accepted' })
        .eq('id', relation.id);

      if (error) {
        if (error.message?.includes('does not exist') || error.code === 'PGRST205' || error.message?.includes('schema cache')) {
          // Local fallback update
          const updated = relations.map(r => r.id === relation.id ? { ...r, status: 'accepted' as const } : r);
          setRelations(updated);
          await AsyncStorage.setItem(getCacheKey(), JSON.stringify(updated));
          Alert.alert('Succès (Local)', 'Demande d\'ami acceptée localement.');
        }
      } else {
        Alert.alert('Succès', 'Demande d\'ami acceptée !');
        fetchFriends();
        
        // Notification for Friend Accept
        await supabase.from('notifications').insert({
          user_id: relation.requester_id,
          type: 'friend_accept',
          data: {
            author_id: currentUserId,
            author_name: profile?.display_name || profile?.username || 'Utilisateur'
          },
          read: false,
          notified: false
        });
      }
    } catch (err: any) {
      console.error('Error accepting:', err);
      Alert.alert('Erreur', err.message || 'Impossible d\'accepter la demande.');
    }
  };

  // 4. Reject / Delete Relationship
  const deleteRelationship = async (relation: FriendRelation) => {
    try {
      const { error } = await supabase
        .from('relationships')
        .delete()
        .eq('id', relation.id);

      if (error) {
        if (error.message?.includes('does not exist') || error.code === 'PGRST205' || error.message?.includes('schema cache')) {
          // Local fallback delete
          const updated = relations.filter(r => r.id !== relation.id);
          setRelations(updated);
          await AsyncStorage.setItem(getCacheKey(), JSON.stringify(updated));
          Alert.alert('Succès (Local)', 'Ami supprimé localement.');
        }
      } else {
        Alert.alert('Succès', 'Ami retiré ou demande annulée.');
        fetchFriends();
      }
    } catch (err: any) {
      console.error('Error deleting relation:', err);
      Alert.alert('Erreur', err.message || 'Opération impossible.');
    }
  };

  // 5. Open Direct Messages Room with the user
  const startDM = async (otherUser: User) => {
    if (!currentUserId) return;
    setLoading(true);
    try {
      // 1. Check if a DM room already exists
      const { data: existingDMs, error: queryError } = await supabase
        .from('dms')
        .select('*')
        .contains('participants', [currentUserId, otherUser.id]);

      if (!queryError && existingDMs && existingDMs.length > 0) {
        // DM room already exists, let's open it
        onSelectFriendDM(existingDMs[0].id);
        return;
      }

      // 2. Create a new DM room
      const { data: newDM, error: insertError } = await supabase
        .from('dms')
        .insert([{
          participants: [currentUserId, otherUser.id]
        }])
        .select()
        .single();

      if (insertError) throw insertError;
      if (newDM) {
        onSelectFriendDM(newDM.id);
      }
    } catch (err: any) {
      console.error('Error starting DM:', err);
      // Fallback: Check local DMs or generate a generic DM room
      Alert.alert('Erreur', 'Impossible de créer un salon de discussion. Création d\'une discussion locale...');
      // Just simulate a channel activation based on user id
      onSelectFriendDM(`dm-fallback-${otherUser.id}`);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenSavedMessages = async () => {
    if (!currentUserId) return;
    setLoading(true);
    try {
      const { data: dms, error: dmsError } = await supabase
        .from('dms')
        .select('*')
        .contains('participants', [currentUserId]);

      if (dmsError) throw dmsError;

      const existingDm = dms?.find(dm => 
        dm.participants && (
          (dm.participants.length === 1 && dm.participants[0] === currentUserId) ||
          (dm.participants.length === 2 && dm.participants[0] === currentUserId && dm.participants[1] === currentUserId)
        )
      );

      if (existingDm) {
        onSelectFriendDM(existingDm.id);
        return;
      }

      const { data: newDm, error: insertError } = await supabase
        .from('dms')
        .insert({ participants: [currentUserId] })
        .select()
        .single();

      if (insertError) throw insertError;
      if (newDm) {
        onSelectFriendDM(newDm.id);
      }
    } catch (err: any) {
      console.error('Error opening saved messages:', err);
      Alert.alert('Erreur', 'Impossible de charger ou créer l\'espace "Mes notes".');
    } finally {
      setLoading(false);
    }
  };

  // 6. Partitioning lists for different subtabs
  const acceptedRelations = relations.filter(r => r.status === 'accepted');
  const pendingRequests = relations.filter(r => r.status === 'pending');

  const getFriendUser = (relation: FriendRelation): User | undefined => {
    const oppId = relation.participants.find(id => id !== currentUserId);
    return oppId ? friendProfiles[oppId] : undefined;
  };

  const getStatusOrder = (u?: User): number => {
    if (!u) return 4;
    switch (u.status) {
      case 'online': return 0;
      case 'idle': return 1;
      case 'dnd': return 2;
      case 'offline': default: return 3;
    }
  };

  // Sort friends: Online first, then alphabetical
  const sortedFriends = acceptedRelations
    .map(r => ({ relation: r, user: getFriendUser(r) }))
    .sort((a, b) => {
      const orderA = getStatusOrder(a.user);
      const orderB = getStatusOrder(b.user);
      if (orderA !== orderB) return orderA - orderB;
      const nameA = a.user?.display_name || a.user?.username || 'Z';
      const nameB = b.user?.display_name || b.user?.username || 'Z';
      return nameA.localeCompare(nameB);
    });

  const onlineFriends = sortedFriends.filter(item => item.user?.status && item.user.status !== 'offline');

  // Badge count for pending incoming requests
  const incomingPendingCount = pendingRequests.filter(r => r.requester_id !== currentUserId).length;

  return (
    <View style={{ flex: 1 }} className="bg-zinc-900">
      {/* Top Header Row mimicking Discord */}
      <View className="h-14 border-b border-zinc-800 flex-row items-center px-4 justify-between bg-zinc-950/40">
        <View className="flex-row items-center">
          <Users size={20} color="#e4e4e7" className="mr-2" />
          <Text className="text-zinc-100 font-bold text-base">{t('friends.title')}</Text>
        </View>
      </View>

      {/* Navigation Subtabs Bar */}
      <View className="flex-row bg-zinc-950/20 px-2 py-2 border-b border-zinc-800/60 justify-start space-x-1.5 matches-app">
        <TouchableOpacity 
          onPress={() => setActiveSubTab('online')}
          className={`px-3 py-1.5 rounded-lg ${activeSubTab === 'online' ? 'bg-zinc-700/60' : 'bg-transparent'}`}
        >
          <Text className={`font-semibold text-xs ${activeSubTab === 'online' ? 'text-white' : 'text-zinc-400'}`}>{t('friends.online')}</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          onPress={() => setActiveSubTab('all')}
          className={`px-3 py-1.5 rounded-lg ${activeSubTab === 'all' ? 'bg-zinc-700/60' : 'bg-transparent'}`}
        >
          <Text className={`font-semibold text-xs ${activeSubTab === 'all' ? 'text-white' : 'text-zinc-400'}`}>{t('friends.all')}</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          onPress={() => setActiveSubTab('pending')}
          className={`px-3 py-1.5 rounded-lg flex-row items-center ${activeSubTab === 'pending' ? 'bg-zinc-700/60' : 'bg-transparent'}`}
        >
          <Text className={`font-semibold text-xs ${activeSubTab === 'pending' ? 'text-white' : 'text-zinc-400'}`}>{t('friends.pending')}</Text>
          {incomingPendingCount > 0 && (
            <View className="ml-1.5 bg-red-500 rounded-full w-4 h-4 items-center justify-center">
              <Text className="text-[9px] text-white font-extrabold">{incomingPendingCount}</Text>
            </View>
          )}
        </TouchableOpacity>
        <TouchableOpacity 
          onPress={() => setActiveSubTab('add')}
          className={`px-3 py-1.5 rounded-lg bg-emerald-700/25 border border-emerald-500/20 active:bg-emerald-600/30`}
        >
          <Text className="font-bold text-xs text-emerald-400">{t('friends.add')}</Text>
        </TouchableOpacity>
      </View>

      {/* Main Container Content */}
      <View className="flex-1">
        {loading ? (
          <View className="flex-1 items-center justify-center py-12">
            <ActivityIndicator size="large" color="#6366f1" />
            <Text className="text-zinc-500 mt-3 text-xs">{t('friends.syncing')}</Text>
          </View>
        ) : (
          <ScrollView className="flex-1 px-4 mt-3" contentContainerStyle={{ paddingBottom: 24 }}>
            
            {/* 1. ONLINE SUBTAB */}
            {activeSubTab === 'online' && (
              <View>
                <Text className="text-zinc-500 font-bold text-[11px] uppercase tracking-wider mb-3">{t('friends.online_count', { count: onlineFriends.length })}</Text>
                {onlineFriends.length === 0 ? (
                  <View className="items-center py-16 justify-center">
                    <Users size={48} color="#3f3f46" className="mb-4" />
                    <Text className="text-zinc-500 text-sm text-center">{t('friends.no_online')}</Text>
                  </View>
                ) : (
                  onlineFriends.map(({ relation, user }) => {
                    if (!user) return null;
                    let uColor = '#eab308'; // Default idle
                    if (user.status === 'online') uColor = '#22c55e';
                    if (user.status === 'dnd') uColor = '#ef4444';
                    
                    return (
                      <View key={relation.id} className="flex-row items-center justify-between p-3 bg-zinc-800/40 rounded-xl mb-2.5 border border-zinc-800/40">
                        <TouchableOpacity onPress={() => startDM(user)} className="flex-row items-center flex-1">
                          <View className="relative">
                            <View className="w-10 h-10 rounded-full bg-zinc-700 items-center justify-center overflow-hidden border border-zinc-600">
                              {user.avatar_url ? (
                                <Image source={{ uri: user.avatar_url }} className="w-full h-full" />
                              ) : (
                                <Text className="text-white font-bold text-base">{(user.display_name || user.username || '?')[0].toUpperCase()}</Text>
                              )}
                            </View>
                            <View style={{ backgroundColor: uColor }} className="absolute bottom-0 right-0 w-3 h-3 rounded-full border border-zinc-900" />
                          </View>
                          <View className="ml-3 justify-center flex-1">
                            <Text className="text-zinc-100 font-semibold text-sm" numberOfLines={1}>{user.display_name || user.username}</Text>
                            {user.custom_status ? (
                               <StatusContent content={user.custom_status} style={{ fontSize: 12, marginTop: 2 }} />
                            ) : (
                               <Text className="text-zinc-500 text-xs">@{user.username}</Text>
                            )}
                          </View>
                        </TouchableOpacity>

                        <View className="flex-row items-center space-x-2">
                          <TouchableOpacity 
                            onPress={() => startDM(user)}
                            className="bg-zinc-750/70 p-2.5 rounded-full border border-zinc-700/60 active:bg-zinc-700"
                          >
                            <MessageSquare size={16} color="#e4e4e7" />
                          </TouchableOpacity>
                          <TouchableOpacity 
                            onPress={() => deleteRelationship(relation)}
                            className="bg-zinc-750/70 p-2.5 rounded-full border border-zinc-700/60 active:bg-red-950/20"
                          >
                            <UserX size={16} color="#ef4444" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            )}

            {/* 2. ALL FRIENDS SUBTAB */}
            {activeSubTab === 'all' && (
              <View>
                <Text className="text-zinc-500 font-bold text-[11px] uppercase tracking-wider mb-3">{t('friends.all_count', { count: sortedFriends.length })}</Text>
                {sortedFriends.length === 0 ? (
                  <View className="items-center py-16 justify-center">
                    <Users size={48} color="#3f3f46" className="mb-4" />
                    <Text className="text-zinc-500 text-sm text-center">{t('friends.no_friends')}</Text>
                  </View>
                ) : (
                  sortedFriends.map(({ relation, user }) => {
                    if (!user) return null;
                    const uColor = user.status === 'online' ? '#22c55e' : user.status === 'idle' ? '#eab308' : user.status === 'dnd' ? '#ef4444' : '#71717a';
                    const isOnline = user.status && user.status !== 'offline';
                    
                    return (
                      <View key={relation.id} className="flex-row items-center justify-between p-3 bg-zinc-800/40 rounded-xl mb-2.5 border border-zinc-800/40">
                        <TouchableOpacity onPress={() => startDM(user)} className="flex-row items-center flex-1">
                          <View className="relative">
                            <View className="w-10 h-10 rounded-full bg-zinc-700 items-center justify-center overflow-hidden border border-zinc-600">
                              {user.avatar_url ? (
                                <Image source={{ uri: user.avatar_url }} className="w-full h-full" />
                              ) : (
                                <Text className="text-white font-bold text-base">{(user.display_name || user.username || '?')[0].toUpperCase()}</Text>
                              )}
                            </View>
                            <View style={{ backgroundColor: uColor }} className="absolute bottom-0 right-0 w-3 h-3 rounded-full border border-zinc-900" />
                          </View>
                          <View className="ml-3 justify-center flex-1">
                            <Text className="text-zinc-100 font-semibold text-sm" numberOfLines={1}>{user.display_name || user.username}</Text>
                            {user.custom_status ? (
                               <View className="flex-row items-center mt-0.5 space-x-1">
                                  <StatusContent content={user.custom_status} style={{ fontSize: 12 }} />
                               </View>
                            ) : (
                               <Text className="text-zinc-500 text-xs">@{user.username} • {isOnline ? t('profile.online') : t('profile.offline')}</Text>
                            )}
                          </View>
                        </TouchableOpacity>

                        <View className="flex-row items-center space-x-2">
                          <TouchableOpacity 
                            onPress={() => startDM(user)}
                            className="bg-zinc-750/70 p-2.5 rounded-full border border-zinc-700/60 active:bg-zinc-700"
                          >
                            <MessageSquare size={16} color="#e4e4e7" />
                          </TouchableOpacity>
                          <TouchableOpacity 
                            onPress={() => deleteRelationship(relation)}
                            className="bg-zinc-750/70 p-2.5 rounded-full border border-zinc-700/60 active:bg-red-950/20"
                          >
                            <UserX size={16} color="#ef4444" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            )}

            {/* 3. PENDING REQUESTS SUBTAB */}
            {activeSubTab === 'pending' && (
              <View>
                <Text className="text-zinc-500 font-bold text-[11px] uppercase tracking-wider mb-3">{t('friends.pending_count', { count: pendingRequests.length })}</Text>
                {pendingRequests.length === 0 ? (
                  <View className="items-center py-16 justify-center">
                    <UserPlus size={48} color="#3f3f46" className="mb-4" />
                    <Text className="text-zinc-500 text-sm text-center">{t('friends.no_pending')}</Text>
                  </View>
                ) : (
                  pendingRequests.map(r => {
                    const user = getFriendUser(r);
                    if (!user) return null;
                    const isOutgoing = r.requester_id === currentUserId;
                    
                    return (
                      <View key={r.id} className="flex-row items-center justify-between p-3 bg-zinc-800/40 rounded-xl mb-2.5 border border-zinc-800/40">
                        <View className="flex-row items-center flex-1">
                          <View className="w-10 h-10 rounded-full bg-zinc-700 items-center justify-center overflow-hidden border border-zinc-600">
                            {user.avatar_url ? (
                              <Image source={{ uri: user.avatar_url }} className="w-full h-full" />
                            ) : (
                              <Text className="text-white font-bold text-base">{(user.display_name || user.username || '?')[0].toUpperCase()}</Text>
                            )}
                          </View>
                          <View className="ml-3 justify-center flex-1">
                            <Text className="text-zinc-100 font-semibold text-sm" numberOfLines={1}>{user.display_name || user.username}</Text>
                            <Text className="text-zinc-500 text-xs">{isOutgoing ? t('friends.request_sent') : t('friends.request_received')}</Text>
                          </View>
                        </View>

                        <View className="flex-row items-center space-x-2">
                          {!isOutgoing ? (
                            <>
                              <TouchableOpacity 
                                onPress={() => acceptFriendRequest(r)}
                                className="bg-emerald-600/90 p-2.5 rounded-full active:bg-emerald-500"
                              >
                                <Check size={16} color="#fff" />
                              </TouchableOpacity>
                              <TouchableOpacity 
                                onPress={() => deleteRelationship(r)}
                                className="bg-zinc-750/70 p-2.5 rounded-full border border-zinc-700/60 active:bg-red-950/20"
                              >
                                <X size={16} color="#ef4444" />
                              </TouchableOpacity>
                            </>
                          ) : (
                            <TouchableOpacity 
                              onPress={() => deleteRelationship(r)}
                              className="bg-zinc-750/70 px-3 py-2 rounded-lg border border-zinc-700/60 active:bg-red-950/20"
                            >
                              <Text className="text-red-400 font-semibold text-xs">{t('friends.cancel')}</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            )}

            {/* 4. ADD FRIEND TAB */}
            {activeSubTab === 'add' && (
              <View>
                <Text className="text-zinc-100 font-bold text-base mb-1">{t('friends.add_friend')}</Text>
                <Text className="text-zinc-400 text-xs mb-4">{t('friends.add_friend_desc')}</Text>
                
                {/* Search Bar Row */}
                <View className="flex-row items-center bg-zinc-950 rounded-xl px-3 py-1 border border-zinc-800 focus:border-zinc-700 mb-4">
                  <Search size={18} color="#71717a" className="mr-2" />
                  <TextInput
                    style={{ flex: 1, height: 42, color: '#fff', fontSize: 14 }}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    onSubmitEditing={handleSearchUsers}
                    placeholder={t('friends.enter_username')}
                    placeholderTextColor="#71717a"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  {searchLoading ? (
                    <ActivityIndicator size="small" color="#6366f1" />
                  ) : searchQuery.trim() !== '' ? (
                    <TouchableOpacity onPress={handleSearchUsers} className="bg-indigo-650 px-3 py-1.5 rounded-lg">
                      <Text className="text-white text-xs font-bold">{t('friends.search_btn')}</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {addStatus && (
                  <View className={`p-3 rounded-lg mb-4 ${addStatus.type === 'success' ? 'bg-emerald-600/20 border border-emerald-500/20' : 'bg-red-600/10 border border-red-500/10'}`}>
                    <Text className={`text-xs ${addStatus.type === 'success' ? 'text-emerald-400' : 'text-red-400'}`}>{addStatus.message}</Text>
                  </View>
                )}

                {/* Results Screen */}
                {searchResults.length > 0 && (
                  <View className="mt-2">
                    <Text className="text-zinc-500 font-bold text-[11px] uppercase tracking-wider mb-2">{t('friends.users_found')}</Text>
                    {searchResults.map(user => {
                      const relationExists = relations.find(r => r.participants.includes(user.id));
                      
                      return (
                        <View key={user.id} className="flex-row items-center justify-between p-3 bg-zinc-800/40 rounded-xl mb-2 border border-zinc-800/45">
                          <View className="flex-row items-center flex-1">
                            <View className="w-10 h-10 rounded-full bg-zinc-700 items-center justify-center overflow-hidden border border-zinc-600">
                              {user.avatar_url ? (
                                <Image source={{ uri: user.avatar_url }} className="w-full h-full" />
                              ) : (
                                <Text className="text-white font-bold text-base">{(user.display_name || user.username || '?')[0].toUpperCase()}</Text>
                              )}
                            </View>
                            <View className="ml-3 justify-center flex-1">
                              <Text className="text-zinc-100 font-semibold text-sm" numberOfLines={1}>{user.display_name || user.username}</Text>
                              <Text className="text-zinc-500 text-xs">@{user.username}</Text>
                            </View>
                          </View>
                          
                          {relationExists ? (
                            <View className="bg-zinc-750 px-3 py-1.5 rounded-lg border border-zinc-700/60">
                              <Text className="text-zinc-400 text-xs font-semibold capitalize">
                                {relationExists.status === 'accepted' ? t('friends.already_friend') : t('friends.request_pending')}
                              </Text>
                            </View>
                          ) : (
                            <TouchableOpacity 
                              onPress={() => sendFriendRequest(user)}
                              className="bg-indigo-600/90 hover:bg-indigo-500 px-3.5 py-2 rounded-lg flex-row items-center"
                            >
                              <UserPlus size={14} color="#fff" className="mr-1.5" />
                              <Text className="text-white font-bold text-xs">{t('friends.add_btn')}</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            )}

          </ScrollView>
        )}
      </View>
    </View>
  );
};
