import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Image, Linking } from 'react-native';
import { Message } from '../../types';
import { Smile, MoreHorizontal, FileImage, Link2, ExternalLink, Play, Pause } from 'lucide-react-native';
import { Audio } from 'expo-av';
import { PollMessage } from './PollMessage';

const VoiceMessagePlayer: React.FC<{ url: string }> = ({ url }) => {
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    return () => {
      if (sound) {
        sound.unloadAsync().catch(() => {});
      }
    };
  }, [sound]);

  const handlePlayPause = async () => {
    try {
      if (sound) {
        const status = await sound.getStatusAsync();
        if (status.isLoaded) {
          if (isPlaying) {
            await sound.pauseAsync();
            setIsPlaying(false);
          } else {
            await sound.playAsync();
            setIsPlaying(true);
          }
        }
      } else {
        const { sound: newSound } = await Audio.Sound.createAsync(
          { uri: url },
          { shouldPlay: true },
          (status) => {
            if (status.isLoaded) {
              setPosition(status.positionMillis || 0);
              setDuration(status.durationMillis || 0);
              setIsPlaying(status.isPlaying);
              if (status.didJustFinish) {
                setIsPlaying(false);
                setPosition(0);
              }
            }
          }
        );
        setSound(newSound);
        setIsPlaying(true);
      }
    } catch (err) {
      console.warn("Error controlling voice note sound object:", err);
    }
  };

  const formatTime = (millis: number) => {
    if (!millis || isNaN(millis)) return "0:00";
    const totalSecs = Math.floor(millis / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const progress = duration > 0 ? (position / duration) * 100 : 0;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#27272a', borderColor: '#3f3f46', borderWidth: 1, borderRadius: 16, padding: 8, marginTop: 12, marginBottom: 4, width: 240, overflow: 'hidden' }}>
      <TouchableOpacity 
        onPress={handlePlayPause}
        className="w-9 h-9 rounded-full bg-indigo-600 items-center justify-center shadow active:bg-indigo-700"
      >
        {isPlaying ? (
          <Pause size={15} color="#fff" />
        ) : (
          <Play size={15} color="#fff" style={{ marginLeft: 1.5 }} />
        )}
      </TouchableOpacity>

      <View style={{ flex: 1, marginLeft: 12, display: 'flex', flexDirection: 'column' }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 16, marginTop: 4 }}>
          {[1.2, 2.8, 3.5, 2.1, 4.0, 1.8, 3.2, 2.9, 1.4, 3.1, 4.3, 2.2, 3.3, 1.5].map((h, i) => {
            const isActive = progress > (i / 14) * 100;
            return (
              <View 
                key={i} 
                style={{ 
                  height: h * 3, 
                  width: 3, 
                  borderRadius: 2, 
                  backgroundColor: isActive ? '#818cf8' : 'rgba(82, 82, 91, 0.8)',
                  marginRight: 2
                }} 
              />
            );
          })}
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, paddingRight: 4 }}>
          <Text style={{ color: '#a1a1aa', fontSize: 10, fontWeight: 'bold' }}>
            {formatTime(position)}
          </Text>
          <Text style={{ color: '#71717a', fontSize: 10, fontWeight: 'bold' }}>
            {duration > 0 ? formatTime(duration) : "Vocal"}
          </Text>
        </View>
      </View>
    </View>
  );
};

const generateUserColor = (id?: string) => {
  const colors = ['#f43f5e', '#a855f7', '#3b82f6', '#10b981', '#f59e0b'];
  if (!id || id.length === 0) return colors[0];
  const index = id.charCodeAt(0) % colors.length;
  return colors[index];
};

const startsWith = (str?: string, search?: string): boolean => {
  if (!str || !search) return false;
  return str.indexOf(search) === 0;
};

const endsWith = (str?: string, search?: string): boolean => {
  if (!str || !search) return false;
  return str.indexOf(search, str.length - search.length) !== -1;
};

const formatMessageTime = (dateStr?: string): string => {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  } catch (e) {
    return '';
  }
};

interface ChatMessageProps {
  message: Message;
  currentUserId?: string;
  onToggleReaction: (messageId: string, emoji: string) => void;
  onPressMessage?: (message: Message) => void;
  onLongPressMessage?: (message: Message) => void;
  onImagePress?: (imageUrl: string) => void;
  onReplyCitationPress?: (username: string, text: string) => void;
  onUserPress?: (user: any) => void;
  onLongPressReaction?: (emoji: string, userIds: string[]) => void;
  onEditPoll?: (message: Message) => void;
  isDM?: boolean;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({ 
  message, 
  currentUserId, 
  onToggleReaction,
  onPressMessage,
  onLongPressMessage,
  onImagePress,
  onReplyCitationPress,
  onUserPress,
  onLongPressReaction,
  onEditPoll,
  isDM = false
}) => {
  const isAuthor = message?.author_id === currentUserId;
  const username = message?.user?.username || message?.user?.display_name || 'User';
  const color = generateUserColor(message?.author_id);
  
  const reactions = message?.reactions || {};
  const hasReactions = Object.keys(reactions).length > 0;

  const content = String(message?.content || '');
  const hasPoll = !!message?.poll || !!(message?.attachments?.some((a: any) => a?.type === 'poll'));

  // Link parsing regex
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const mentionRegex = /(@(?:"[^"]+"|[\w.-]+))/g;
  const urls = content ? (content.match(urlRegex) || []) : [];

  const handleOpenLink = (url: string) => {
    Linking.openURL(url).catch(err => console.error("Couldn't open link:", err));
  };

  const renderContent = () => {
    if (content === '🎙️ Message vocal' || content === '[POLL]') {
      return null;
    }

    let displayContent = content;
    let quoteText: string | null = null;
    let quoteAuthor: string | null = null;

    if (displayContent.startsWith('> @')) {
      const doubleNewlineIndex = displayContent.indexOf('\n\n');
      if (doubleNewlineIndex !== -1) {
        const quoteBlock = displayContent.substring(0, doubleNewlineIndex);
        const parts = quoteBlock.split(': ');
        if (parts.length >= 2) {
           quoteAuthor = parts[0].substring(3); // remove '> @'
           quoteText = parts.slice(1).join(': ');
           displayContent = displayContent.substring(doubleNewlineIndex + 2);
        }
      }
    }

    const renderTextWithMentionsAndLinks = (text: string) => {
      // Split by URL first
      const urlParts = text.split(urlRegex);
      return urlParts.map((uPart, uIndex) => {
        if (uPart && typeof uPart.match === 'function' && uPart.match(urlRegex)) {
          return (
            <Text 
              key={`url-${uIndex}`} 
              onPress={() => handleOpenLink(uPart)}
              className="text-indigo-400 font-bold underline"
            >
              {uPart}
            </Text>
          );
        }
        
        // Then split by mentions
        const mentionParts = uPart.split(mentionRegex);
        return mentionParts.map((mPart, mIndex) => {
          if (mPart && typeof mPart.match === 'function' && mPart.match(mentionRegex)) {
             const isEveryone = mPart === '@everyone';
             const displayMention = mPart.replace(/"/g, '');
             return (
               <Text key={`mention-${uIndex}-${mIndex}`} className={`font-bold px-1 rounded-sm ${isEveryone ? 'bg-amber-500/20 text-amber-400' : 'bg-indigo-500/30 text-indigo-300'}`}>
                 {displayMention}
               </Text>
             );
          }
          return <Text key={`text-${uIndex}-${mIndex}`}>{mPart}</Text>;
        });
      });
    };

    return (
      <View>
        {quoteAuthor && quoteText && (
           <TouchableOpacity 
             onPress={() => onReplyCitationPress?.(quoteAuthor!, quoteText!)} 
             className="mb-1 pl-2 border-l-2 border-zinc-600 bg-zinc-800/30 py-1 pr-1 rounded-r-md"
           >
              <Text className="text-zinc-500 text-xs font-bold mb-0.5">@{quoteAuthor}</Text>
              <Text className="text-zinc-400 text-[13px]" numberOfLines={2}>{quoteText}</Text>
           </TouchableOpacity>
        )}
        <Text className="text-zinc-300 text-[15px] leading-5 mt-0.5">
          {renderTextWithMentionsAndLinks(displayContent)}
        </Text>
      </View>
    );
  };

  // Beautiful visual link preview cards helper
  const renderLinkPreviews = () => {
    if (urls.length === 0) return null;
    return urls.map((url, i) => {
      let title = "Lien Externe";
      let desc = "Visiter le lien partagé dans la discussion.";
      let iconColor = "#818cf8";
      let domain = "";

      try {
        const match = typeof url === 'string' ? url.match(/^(?:https?:\/\/)?(?:www\.)?([^/]+)/) : null;
        domain = match ? match[1] : "";
      } catch (e) {}

      if (domain.includes("github.com")) {
        title = "GitHub - Where the world builds software";
        desc = "GitHub is where over 100 million developers shape the future of software, together. Host code, track status, and merge requests.";
        iconColor = "#e2e8f0";
      } else if (domain.includes("nip.io") || domain.includes("ddns.net")) {
        title = "Drocsid Dedicated Gateway";
        desc = "Secure Node Server Gateway. Status: Online. Realtime Voice Gateway (LiveKit codec Opus) is connected.";
        iconColor = "#22c55e";
      } else if (domain.includes("giphy.com") || domain.includes("tenor.com")) {
        title = "GIF - Be Animated";
        desc = "Search, discover, and share your favorite animated GIFs on Drocsid messenger.";
        iconColor = "#f43f5e";
      } else if (domain) {
        title = `Visiter ${domain}`;
        desc = `Lien de redirection sécurisé vers ${domain}. Cliquez pour ouvrir dans votre navigateur.`;
      }

      return (
        <TouchableOpacity 
          key={i}
          onPress={() => handleOpenLink(url)}
          className="mt-2.5 bg-zinc-800 border-l-[3.5px] border-l-indigo-500 rounded-r-xl border-y border-r border-zinc-700 p-3 flex-col gap-1 max-w-[400px]"
        >
          <View className="flex-row items-center gap-1.5 mb-1.5">
            <Link2 size={13} color={iconColor} />
            <Text className="text-zinc-300 text-[11px] font-bold uppercase tracking-wider">{domain || "web link"}</Text>
          </View>
          <Text className="text-zinc-100 font-bold text-[14px]" numberOfLines={1}>{title}</Text>
          <Text className="text-zinc-300 text-[12px] leading-5 mt-0.5" numberOfLines={3}>{desc}</Text>
        </TouchableOpacity>
      );
    });
  };

  return (
    <View className="px-4 py-1.5 flex-row relative mb-1">
      <View className="mr-3">
        <TouchableOpacity activeOpacity={0.8} onPress={() => message.user && onUserPress?.(message.user)}>
          {message.user?.avatar_url ? (
            <Image source={{ uri: message.user.avatar_url }} className="w-10 h-10 rounded-full bg-zinc-700" />
          ) : (
            <View className="w-10 h-10 rounded-full bg-indigo-500/20 justify-center items-center">
              <Text className="text-indigo-400 font-bold text-lg">{username.charAt(0).toUpperCase()}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
      
      <TouchableOpacity 
        activeOpacity={0.7}
        onPress={() => onPressMessage?.(message)}
        onLongPress={() => onLongPressMessage?.(message)}
        className="flex-1"
      >
        <View className="flex-row items-baseline align-bottom gap-2">
          <Text style={{ color }} className="font-bold text-[15px]">{username}</Text>
          <Text className="text-zinc-500 text-[10px] ml-1">
            {formatMessageTime(message?.created_at)}
          </Text>
        </View>
        
        {hasPoll ? (
          <>
            {renderContent()}
            {renderLinkPreviews()}
            
            <PollMessage 
              message={message} 
              currentUserId={currentUserId} 
              isDM={isDM} 
              onEdit={onEditPoll}
            />
            
            {message.attachments && message.attachments.length > 0 && (
               <View className="mt-2 flex-row flex-wrap gap-2">
                   {message.attachments.map((att: any, i) => {
                       if (!att || att.type === 'poll') return null;
                       const isAudio = startsWith(att.type, 'audio') || 
                                       att.type === 'voice' ||
                                       endsWith(att.name, '.m4a') || 
                                       endsWith(att.name, '.mp3') || 
                                       endsWith(att.name, '.caf') || 
                                       startsWith(att.url, 'data:audio');
                       if (isAudio) {
                         return <VoiceMessagePlayer key={i} url={att.url} />;
                       }
                       const isImg = startsWith(att.type, 'image') || att.type === 'image';
                       return isImg ? (
                           <TouchableOpacity key={i} activeOpacity={0.8} onPress={() => onImagePress?.(att.url)}>
                               <Image source={{ uri: att.url }} className="w-48 h-48 rounded-lg bg-zinc-800" resizeMode="cover" />
                           </TouchableOpacity>
                       ) : (
                           <View key={i} className="flex-row items-center bg-zinc-800 p-2.5 rounded-lg border border-zinc-700">
                               <FileImage size={24} color="#a1a1aa" />
                               <Text className="text-zinc-300 ml-2 text-xs max-w-[150px]" numberOfLines={1}>{att.name || 'Attachment'}</Text>
                           </View>
                       );
                   })}
               </View>
            )}
          </>
        ) : (
          <>
            {renderContent()}
            {renderLinkPreviews()}
            
            {message.attachments && message.attachments.length > 0 && (
               <View className="mt-2 flex-row flex-wrap gap-2">
                   {message.attachments.map((att: any, i) => {
                       if (!att) return null;
                       const isAudio = startsWith(att.type, 'audio') || 
                                       att.type === 'voice' ||
                                       endsWith(att.name, '.m4a') || 
                                       endsWith(att.name, '.mp3') || 
                                       endsWith(att.name, '.caf') || 
                                       startsWith(att.url, 'data:audio');
                       if (isAudio) {
                         return <VoiceMessagePlayer key={i} url={att.url} />;
                       }
                       const isImg = startsWith(att.type, 'image') || att.type === 'image';
                       return isImg ? (
                           <TouchableOpacity key={i} activeOpacity={0.8} onPress={() => onImagePress?.(att.url)}>
                               <Image source={{ uri: att.url }} className="w-48 h-48 rounded-lg bg-zinc-800" resizeMode="cover" />
                           </TouchableOpacity>
                       ) : (
                           <View key={i} className="flex-row items-center bg-zinc-800 p-2.5 rounded-lg border border-zinc-700">
                               <FileImage size={24} color="#a1a1aa" />
                               <Text className="text-zinc-300 ml-2 text-xs max-w-[150px]" numberOfLines={1}>{att.name || 'Attachment'}</Text>
                           </View>
                       );
                   })}
               </View>
            )}
          </>
        )}

        {hasReactions && (
          <View className="flex-row gap-1.5 mt-2 flex-wrap">
            {Object.keys(reactions).map((emoji) => {
              const userIds = reactions[emoji];
              const users = Array.isArray(userIds) ? userIds : [];
              const isReacted = currentUserId && users.indexOf(currentUserId) !== -1;
              return (
                <TouchableOpacity
                  key={emoji}
                  onPress={() => onToggleReaction(message.id, emoji)}
                  onLongPress={() => onLongPressReaction?.(emoji, users)}
                  className={`flex-row items-center px-2 py-0.5 rounded-full border ${
                    isReacted ? 'bg-indigo-500/20 border-indigo-500/50' : 'bg-zinc-800/80 border-zinc-700/45'
                  }`}
                >
                  <Text className="text-sm mr-1">{emoji}</Text>
                  <Text className={`text-[10px] ml-0.5 font-bold ${isReacted ? 'text-indigo-400' : 'text-zinc-400'}`}>
                    {users.length}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
};

