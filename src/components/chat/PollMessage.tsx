import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Alert } from 'react-native';
import { Check, ChevronDown, ChevronUp } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Message } from '../../types';
import { useSupabase } from '../../contexts/SupabaseContext';
import { useSocket } from '../../contexts/SocketContext';

interface PollMessageProps {
  message: Message;
  currentUserId?: string;
  isDM?: boolean;
  onEdit?: (message: Message) => void;
}

export const PollMessage: React.FC<PollMessageProps> = ({
  message,
  currentUserId,
  isDM = false,
  onEdit
}) => {
  const { t } = useTranslation();
  const { supabase } = useSupabase();
  const { socket } = useSocket();
  const [isVoting, setIsVoting] = useState(false);
  const [showDetails, setShowDetails] = useState<Record<number, boolean>>({});
  const [voterProfiles, setVoterProfiles] = useState<Record<string, any>>({});

  // Extract poll from dedicated 'poll' column or attachments
  const poll = message.poll || ((message.attachments as any[])?.find((a: any) => a?.type === 'poll')?.data) || (message.attachments as any[])?.find((a: any) => a?.type === 'poll');
  if (!poll) return null;

  const question = (poll.question || '') as string;
  const options = (poll.options || []) as string[];
  const votes = (poll.votes || {}) as Record<string, number | number[]>;
  const multipleChoices = !!(poll.multipleChoices || poll.allow_multiple);
  const anonymous = !!poll.anonymous;
  const expiresAt = poll.expires_at ? new Date(poll.expires_at) : null;
  const isExpired = expiresAt ? new Date() > expiresAt : false;

  const isAuthor = currentUserId === message.author_id;

  // Calculate unique voters (number of keys in votes object)
  const voterIds = Object.keys(votes);
  const totalVotesCount = voterIds.length;

  // Fetch voter profiles if not anonymous
  useEffect(() => {
    if (!anonymous && voterIds.length > 0) {
      const missingIds = voterIds.filter(id => !voterProfiles[id]);
      if (missingIds.length > 0) {
        const fetchProfiles = async () => {
          const { data, error } = await supabase
            .from('profiles')
            .select('id, username, display_name, avatar_url')
            .in('id', missingIds);
          
          if (!error && data) {
            const newProfiles = { ...voterProfiles };
            data.forEach(p => {
              newProfiles[p.id] = p;
            });
            setVoterProfiles(newProfiles);
          }
        };
        fetchProfiles();
      }
    }
  }, [voterIds, anonymous]);

  // Calculate vote counts per option
  const optionVotesCounts = new Array(options.length).fill(0);
  const votersPerOption: Record<number, string[]> = {};
  options.forEach((_, i) => { votersPerOption[i] = []; });

  Object.entries(votes).forEach(([voterId, vote]) => {
    if (Array.isArray(vote)) {
      vote.forEach(idx => {
        if (typeof idx === 'number' && idx >= 0 && idx < options.length) {
          optionVotesCounts[idx]++;
          votersPerOption[idx].push(voterId);
        }
      });
    } else if (typeof vote === 'number') {
      if (vote >= 0 && vote < options.length) {
        optionVotesCounts[vote]++;
        votersPerOption[vote].push(voterId);
      }
    }
  });

  const handleVote = async (optionIndex: number) => {
    if (!currentUserId || isVoting || isExpired) return;

    try {
      setIsVoting(true);
      const table = isDM ? 'dm_messages' : 'messages';

      // 1. Get fresh message first to ensure we don't overwrite other changes
      const { data: freshMsg, error: fetchError } = await supabase
        .from(table)
        .select('*')
        .eq('id', message.id)
        .single();
      
      if (fetchError) throw fetchError;

      // Extract fresh poll data to merge votes correctly
      const freshPoll = freshMsg.poll || ((freshMsg.attachments as any[])?.find((a: any) => a?.type === 'poll')?.data) || (freshMsg.attachments as any[])?.find((a: any) => a?.type === 'poll');
      const freshVotes = { ...(freshPoll?.votes || {}) };

      // Re-calculate the vote based on fresh data
      const currentVote = freshVotes[currentUserId];

      if (multipleChoices) {
        const currentArr = Array.isArray(currentVote) ? [...currentVote] : [];
        if (currentArr.includes(optionIndex)) {
          // Remove vote
          const newArr = currentArr.filter(idx => idx !== optionIndex);
          if (newArr.length === 0) {
            delete freshVotes[currentUserId];
          } else {
            freshVotes[currentUserId] = newArr;
          }
        } else {
          // Add vote
          freshVotes[currentUserId] = [...currentArr, optionIndex];
        }
      } else {
        if (currentVote === optionIndex) {
          // Unvote
          delete freshVotes[currentUserId];
        } else {
          // New vote or change vote
          freshVotes[currentUserId] = optionIndex;
        }
      }

      const updatePayload: any = {};

      // Prepare updated poll data
      const updatedPollObj = {
        question,
        options,
        multipleChoices,
        anonymous,
        votes: freshVotes
      };

      // Set the poll column only if it exists in the database record
      if ('poll' in freshMsg) {
        updatePayload.poll = updatedPollObj;
      }

      // Update legacy attachments structure to keep in sync
      const freshAttachments = [...(freshMsg.attachments || [])];
      const pollIdx = freshAttachments.findIndex((a: any) => a.type === 'poll');
      if (pollIdx !== -1) {
        freshAttachments[pollIdx] = {
          ...freshAttachments[pollIdx],
          data: updatedPollObj
        };
        updatePayload.attachments = freshAttachments;
      } else {
        // If message is in [POLL] format or empty but doesn't have poll attachment yet
        if (freshMsg.content === '[POLL]' || freshMsg.content === '') {
          updatePayload.attachments = [
            {
              type: 'poll',
              data: updatedPollObj
            },
            ...freshAttachments
          ];
        }
      }

      const { data, error } = await supabase
        .from(table)
        .update(updatePayload)
        .eq('id', message.id)
        .select('*')
        .single();

      if (error) throw error;

      // Also emit update to socket if socket exists
      if (socket) {
        const { data: profile } = await supabase.from('profiles').select('*').eq('id', message.author_id).single();
        const updatedMsgWithUser = {
          ...data,
          user: profile || message.user
        };
        const eventName = isDM ? 'dm-message-updated' : 'message-updated';
        socket.emit(eventName, updatedMsgWithUser);
        socket.emit('update-message', updatedMsgWithUser);
        
        // Broadcast as a message payload to ensure compatibility with all handlers
        const fallbackEvent = isDM ? 'new-dm-message' : 'new-message';
        socket.emit(fallbackEvent, updatedMsgWithUser);
      }

    } catch (err) {
      console.error('Failed to vote on poll:', err);
      Alert.alert(t('server_modals.error'), 'Impossible d\'enregistrer le vote.');
    } finally {
      setIsVoting(false);
    }
  };

  return (
    <View style={{ marginTop: 8, backgroundColor: '#18181b', borderRadius: 12, borderWidth: 1, borderColor: '#27272a', padding: 14, width: '100%', maxWidth: 400 }}>
      {/* Title/Question */}
      <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: 'bold', marginBottom: 12 }}>
        {question}
      </Text>

      {/* Options */}
      {options.map((option: string, i: number) => {
        const optionCount = optionVotesCounts[i];
        const userVote = votes[currentUserId || ''];
        const hasVoted = Array.isArray(userVote) ? userVote.includes(i) : userVote === i;
        
        // Calculate percentage relative to total voters
        const percentage = totalVotesCount > 0 ? Math.round((optionCount / totalVotesCount) * 100) : 0;

        return (
          <View key={i} style={{ marginBottom: 8 }}>
            <TouchableOpacity
              onPress={() => handleVote(i)}
              disabled={isVoting || isExpired}
              style={{
                position: 'relative',
                backgroundColor: '#27272a',
                borderRadius: 8,
                borderWidth: 1,
                borderColor: hasVoted ? '#6366f1' : '#3f3f46',
                paddingVertical: 10,
                paddingHorizontal: 12,
                minHeight: 44,
                overflow: 'hidden',
                justifyContent: 'center'
              }}
            >
              <View 
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: 0,
                  width: `${percentage}%`,
                  backgroundColor: hasVoted ? 'rgba(99, 102, 241, 0.25)' : 'rgba(113, 113, 122, 0.15)'
                }}
              />

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', zIndex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 8 }}>
                  {hasVoted && (
                    <Check size={14} color="#818cf8" style={{ marginRight: 6 }} />
                  )}
                  <Text style={{ color: hasVoted ? '#818cf8' : '#e4e4e7', fontSize: 13, fontWeight: hasVoted ? 'bold' : 'normal' }} numberOfLines={2}>
                    {option}
                  </Text>
                </View>
                
                <TouchableOpacity 
                  onPress={() => setShowDetails(prev => ({ ...prev, [i]: !prev[i] }))}
                  style={{ flexDirection: 'row', alignItems: 'center' }}
                >
                  <Text style={{ color: '#a1a1aa', fontSize: 11, fontWeight: 'bold', marginRight: 4 }}>
                    {optionCount} ({percentage}%)
                  </Text>
                  {!anonymous && optionCount > 0 && (
                    showDetails[i] ? <ChevronUp size={14} color="#71717a" /> : <ChevronDown size={14} color="#71717a" />
                  )}
                </TouchableOpacity>
              </View>
            </TouchableOpacity>

            {!anonymous && showDetails[i] && optionCount > 0 && (
              <View style={{ paddingLeft: 12, paddingTop: 4, paddingBottom: 8 }}>
                <Text style={{ color: '#71717a', fontSize: 10, fontWeight: 'bold', marginBottom: 4 }}>
                  {t('polls.voters') || 'Votants'} :
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {votersPerOption[i].map((voterId, idx) => {
                    const profile = voterProfiles[voterId];
                    return (
                      <Text key={voterId} style={{ color: '#a1a1aa', fontSize: 11 }}>
                        {profile ? (profile.display_name || profile.username) : '...'}
                        {idx < votersPerOption[i].length - 1 ? ', ' : ''}
                      </Text>
                    );
                  })}
                </View>
              </View>
            )}
          </View>
        );
      })}

      {/* Footer statistics and metadata */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
        <Text style={{ color: '#71717a', fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 0.5 }}>
          {t('polls.total_votes', { count: totalVotesCount })}
          {multipleChoices ? ` • ${t('polls.multiple_choice')}` : ''}
          {anonymous ? ` • ${t('polls.anonymous') || 'Anonyme'}` : ''}
        </Text>
        
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {isAuthor && onEdit && !isExpired && (
            <TouchableOpacity 
              onPress={() => onEdit(message)}
              style={{ marginRight: 8 }}
            >
              <Text style={{ color: '#818cf8', fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase' }}>
                {t('polls.edit') || 'Modifier'}
              </Text>
            </TouchableOpacity>
          )}
          {isExpired && (
            <Text style={{ color: '#ef4444', fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase' }}>
              {t('polls.expired')}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
};
