import React, { useState, useEffect, useRef } from 'react';
import { 
  View, Text, TextInput, TouchableOpacity, FlatList, 
  KeyboardAvoidingView, Platform, Image, Modal, 
  ScrollView, ActivityIndicator, Clipboard, Alert
} from 'react-native';
import { 
  Hash, Menu, Send, Users, PlusCircle, Paperclip, X, 
  Smile, Trash2, Copy, Reply, Check, Search, Info, Mic, ChevronDown, User as UserIcon, Bookmark, MessageSquare, ChevronLeft, ChevronRight,
  FileImage, CheckSquare, BarChart2
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import { decode } from 'base64-arraybuffer';
import * as ImageManipulator from 'expo-image-manipulator';
import { useTranslation } from 'react-i18next';

import { useSupabase } from '../../contexts/SupabaseContext';
import { useSocket } from '../../contexts/SocketContext';
import { useAppStore } from '../../store/appStore';
import { ChatMessage } from './ChatMessage';
import { CreatePollModal } from './CreatePollModal';
import { StatusContent } from '../StatusContent';
import { Message, User } from '../../types';


interface ChatScreenProps {
  channelName: string;
  serverName?: string;
  onOpenDrawer: () => void;
  messages?: Message[];
  setMessages?: React.Dispatch<React.SetStateAction<Message[]>>;
  channelId: string | null;
  isDM?: boolean;
  otherUser?: User;
  otherUsers?: User[];
  canWrite?: boolean;
  onOpenSearch?: () => void;
  serverId?: string | null;
  onStartDM?: (otherUser: User) => void;
}

const POPULAR_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🔥', '🎉'];

const POPULAR_EMOJIS = [
  '😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚', '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🤩', '🥳', '😏', '😒', '😞', '😔', '😟', '😕', '🙁', '☹️', '😣', '😖', '😫', '😩', '🥺', '😢', '😭', '😤', '😠', '😡', '🤬', '🤯', '😳', '🥵', '🥶', '😱', '😨', '😰', '😥', '😓', '🤗', '🤔', '🤭', '🤫', '🤥', '😶', '😐', '😑', '😬', '🙄', '😯', '😦', '😧', '😮', '😲', '🥱', '😴', '🤤', '😪', '😵', '🤐', '🥴', '🤢', '🤮', '🤧', '😷', '🤒', '🤕', '🤑', '🤠', '😈', '👿', '👹', '👺', '🤡', '💩', '👻', '💀', '☠️', '👽', '👾', '🤖', '🎃'
];

const LOCAL_GIFS = [
  { id: '1', name: 'cat dance funny mimi', url: 'https://i.giphy.com/media/3oriO0OEd9QIDdllqo/giphy.gif' },
  { id: '2', name: 'success kid yes win proud', url: 'https://i.giphy.com/media/t3s3G2f2j0q3u/giphy.gif' },
  { id: '3', name: 'omg shocked wow dramatic look', url: 'https://i.giphy.com/media/XreQmk7ETCak0/giphy.gif' },
  { id: '4', name: 'minion celebrate happy party dance', url: 'https://i.giphy.com/media/l3V0lsG3Js1O9CgwU/giphy.gif' },
  { id: '5', name: 'happy puppy dog joy run', url: 'https://i.giphy.com/media/kC8MW89Sdfc4w/giphy.gif' },
  { id: '6', name: 'mind blown explosion epic wow', url: 'https://i.giphy.com/media/2Qr68st9mDXLa/giphy.gif' },
  { id: '7', name: 'epic high five win collaboration', url: 'https://i.giphy.com/media/3oEJHV0z8S7AsvO756/giphy.gif' },
  { id: '8', name: 'lol laughing hysterically', url: 'https://i.giphy.com/media/10JhviFuU2gWD6/giphy.gif' },
  { id: '9', name: 'no nope shake head disagree', url: 'https://i.giphy.com/media/daPCSjwus6UR2/giphy.gif' },
  { id: '10', name: 'wink flirt smile charming', url: 'https://i.giphy.com/media/12UlfHpF05ielO/giphy.gif' },
  { id: '11', name: 'crying sad tear heartbreak', url: 'https://i.giphy.com/media/y65VoOlimZaus/giphy.gif' },
  { id: '12', name: 'hello waving hi welcome', url: 'https://i.giphy.com/media/dzaUX1Hc0YGg8/giphy.gif' },
  { id: '13', name: 'applause bravo clapping hands victory', url: 'https://i.giphy.com/media/3ornk57KwDXf81rjWM/giphy.gif' },
  { id: '14', name: 'ok perfect deal agreeing thumbs up', url: 'https://i.giphy.com/media/diUKszO3kyZCo/giphy.gif' },
  { id: '15', name: 'facepalm disappointed annoyed why', url: 'https://i.giphy.com/media/wMvESGxZ0Cqd2/giphy.gif' }
];

const getBlobFromUri = async (uri: string): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.onload = function () {
      resolve(xhr.response);
    };
    xhr.onerror = function (e) {
      console.error('Error fetching URI with XHR:', uri, e);
      reject(new TypeError('Network request failed'));
    };
    xhr.responseType = 'blob';
    xhr.open('GET', uri, true);
    xhr.send(null);
  });
};

const getAttachmentType = (fileName: string, mimeType?: string): 'audio' | 'image' | 'file' => {
  const name = fileName.toLowerCase();
  const mime = mimeType?.toLowerCase() || '';

  if (
    name.endsWith('.m4a') ||
    name.endsWith('.mp3') ||
    name.endsWith('.wav') ||
    name.endsWith('.opus') ||
    name.endsWith('.ogg') ||
    name.endsWith('.caf') ||
    mime.startsWith('audio/') ||
    mime === 'voice'
  ) {
    return 'audio';
  }

  if (
    name.endsWith('.jpg') ||
    name.endsWith('.jpeg') ||
    name.endsWith('.png') ||
    name.endsWith('.webp') ||
    name.endsWith('.gif') ||
    name.endsWith('.heic') ||
    mime.startsWith('image/') ||
    mime === 'image'
  ) {
    return 'image';
  }

  return 'file';
};

export const ChatScreen: React.FC<ChatScreenProps> = ({ 
  channelName, 
  serverName,
  onOpenDrawer, 
  messages = [], 
  setMessages,
  channelId,
  isDM = false,
  otherUser,
  otherUsers,
  canWrite = true,
  onOpenSearch,
  serverId,
  onStartDM
}) => {
  const { t } = useTranslation();
  const highlightedMessageId = useAppStore(state => state.highlightedMessageId);
  const setHighlightedMessageId = useAppStore(state => state.setHighlightedMessageId);
  
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const [selectedImage, setSelectedImage] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [fullscreenImageUrl, setFullscreenImageUrl] = useState<string | null>(null);

  // Advanced features state
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [replyingMessage, setReplyingMessage] = useState<Message | null>(null);
  const [activeMessage, setActiveMessage] = useState<Message | null>(null);
  const [showOptionsModal, setShowOptionsModal] = useState(false);
  const [showAttachmentOptions, setShowAttachmentOptions] = useState(false);
  const [showPollModal, setShowPollModal] = useState(false);
  const [editingPollMessage, setEditingPollMessage] = useState<Message | null>(null);

  // Media picker panel state
  const [showMediaPanel, setShowMediaPanel] = useState(false);
  const [mediaTab, setMediaTab] = useState<'emojis' | 'gifs'>('emojis');
  const [gifQuery, setGifQuery] = useState('');
  const [gifs, setGifs] = useState<any[]>(LOCAL_GIFS);
  const [loadingGifs, setLoadingGifs] = useState(false);

  // Auto scroll behavior
  const [isNearBottom, setIsNearBottom] = useState(true);

  // Voice recording states & refs
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const recordingIntervalRef = useRef<any>(null);
  const [permissionResponse, requestPermission] = Audio.usePermissions();

  const { supabase, authUser } = useSupabase();

  const [showMembersModal, setShowMembersModal] = useState(false);
  const [serverMembers, setServerMembers] = useState<User[]>([]);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<User | null>(null);
  const [showReactionModal, setShowReactionModal] = useState(false);
  const [reactionUsers, setReactionUsers] = useState<User[]>([]);
  const [selectedEmoji, setSelectedEmoji] = useState<string>('');
  const [loadingReactionUsers, setLoadingReactionUsers] = useState(false);

  useEffect(() => {
    if ((showMembersModal || mentionQuery !== null) && serverMembers.length === 0) {
      const fetchMembers = async () => {
        const { data } = await supabase.from('profiles').select('*').limit(50);
        if (data) {
          setServerMembers(data as User[]);
        }
      };
      fetchMembers();
    }
  }, [showMembersModal, mentionQuery, serverMembers.length, supabase]);

  const { socket } = useSocket();
  const flatListRef = useRef<FlatList>(null);
  const textInputRef = useRef<TextInput>(null);

  const handleShowReactionDetails = async (emoji: string, userIds: string[]) => {
    setSelectedEmoji(emoji);
    setShowReactionModal(true);
    setLoadingReactionUsers(true);
    setReactionUsers([]);

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .in('id', userIds);
      
      if (error) throw error;
      if (data) {
        setReactionUsers(data as User[]);
      }
    } catch (err) {
      console.error('Failed to fetch reaction users:', err);
    } finally {
      setLoadingReactionUsers(false);
    }
  };

  const handleSelectMention = (username: string) => {
    if (mentionQuery !== null) {
      const lastWordRegex = /@([a-zA-Z0-9_.\-]*)$/;
      const formattedUsername = username.includes(' ') ? `"${username}"` : username;
      const newText = inputText.replace(lastWordRegex, `@${formattedUsername} `);
      setInputText(newText);
      setMentionQuery(null);
      if (textInputRef.current) {
        textInputRef.current.focus();
      }
    }
  };

  const renderMentionsList = () => {
    if (mentionQuery === null) return null;
    const lowerQuery = mentionQuery.toLowerCase();
    const filteredUsers = serverMembers.filter(u => u.username?.toLowerCase().includes(lowerQuery));
    if (filteredUsers.length === 0) return null;

    return (
      <View style={{ backgroundColor: '#27272a', maxHeight: 150, zIndex: 10, borderTopLeftRadius: 8, borderTopRightRadius: 8, overflow: 'hidden', marginHorizontal: 12, marginBottom: -4 }}>
        <FlatList
          data={filteredUsers.slice(0, 5)}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="always"
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => handleSelectMention(item.username)}
              style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: '#3f3f46', flexDirection: 'row', alignItems: 'center' }}
            >
              {item.avatar_url ? (
                <Image source={{ uri: item.avatar_url }} style={{ width: 24, height: 24, borderRadius: 12, marginRight: 8, backgroundColor: '#3f3f46' }} />
              ) : (
                <View style={{ width: 24, height: 24, borderRadius: 12, marginRight: 8, backgroundColor: '#6366f1', alignItems: 'center', justifyContent: 'center' }}>
                   <Text style={{ color: 'white', fontSize: 10, fontWeight: 'bold' }}>{item.username?.charAt(0).toUpperCase()}</Text>
                </View>
              )}
              <Text style={{ color: '#fff', fontSize: 14 }}>{item.username}</Text>
            </TouchableOpacity>
          )}
        />
      </View>
    );
  };


  useEffect(() => {
    if (channelId && authUser) {
      const channel = supabase.channel(`typing:${channelId}`, {
        config: {
          broadcast: { self: false }
        }
      });

      channel.on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (payload.userId !== authUser?.id) {
          if (payload.isTyping) {
            setTypingUsers(prev => ({ ...prev, [payload.userId]: payload.username || 'Someone' }));
          } else {
            setTypingUsers(prev => {
              const newObj = { ...prev };
              delete newObj[payload.userId];
              return newObj;
            });
          }
        }
      }).subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [channelId, authUser]);

  // Autoscroll to bottom if isNearBottom is true or channel changed
  useEffect(() => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: false });
    }, 100);
  }, [channelId]);

  useEffect(() => {
    if (isNearBottom) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages.length]);

  useEffect(() => {
    if (highlightedMessageId && messages.length > 0) {
      const index = messages.findIndex(m => m.id === highlightedMessageId);
      if (index !== -1) {
        setTimeout(() => {
          flatListRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
        }, 500);

        const timeout = setTimeout(() => {
          setHighlightedMessageId(null);
        }, 2500);
        return () => clearTimeout(timeout);
      } else {
        console.warn('Highlighted message not found in local messages');
        // Future: Fetch pagination if needed
        setHighlightedMessageId(null);
      }
    }
  }, [highlightedMessageId, messages.length]);

  // Trigger search whenever gifQuery changes
  useEffect(() => {
    if (showMediaPanel && mediaTab === 'gifs') {
      const delayDebounce = setTimeout(() => {
        handleSearchGifs(gifQuery);
      }, 500);
      return () => clearTimeout(delayDebounce);
    }
  }, [gifQuery, mediaTab, showMediaPanel]);

  const handleScroll = (event: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const paddingToBottom = 150;
    const isClose = contentSize.height - layoutMeasurement.height - contentOffset.y <= paddingToBottom;
    setIsNearBottom(isClose);
  };

  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleInputChange = (text: string) => {
    setInputText(text);

    const lastWordRegex = /@([a-zA-Z0-9_.\-]*)$/;
    const match = text.match(lastWordRegex);
    if (match) {
      setMentionQuery(match[1]);
    } else {
      setMentionQuery(null);
    }

    if (channelId && authUser) {
      const channel = supabase.channel(`typing:${channelId}`);
      channel.send({
        type: 'broadcast',
        event: 'typing',
        payload: {
          channelId: channelId,
          userId: authUser.id,
          username: authUser.user_metadata?.username || authUser.email?.split('@')[0] || 'User',
          isTyping: text.length > 0
        }
      });
      
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      
      typingTimeoutRef.current = setTimeout(() => {
        channel.send({
          type: 'broadcast',
          event: 'typing',
          payload: {
            channelId: channelId,
            userId: authUser.id,
            username: authUser.user_metadata?.username || authUser.email?.split('@')[0] || 'User',
            isTyping: false
          }
        });
      }, 3000);
    }
  };

  const handlePickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled) {
      setSelectedImage(result.assets[0]);
    }
  };

  useEffect(() => {
    return () => {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
      }
    };
  }, []);

  const startRecording = async () => {
    try {
      if (permissionResponse?.status !== 'granted') {
        const req = await requestPermission();
        if (req.status !== 'granted') {
          console.warn('Microphone permission not granted');
          return;
        }
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
      });

      const { recording: newRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(newRecording);
      setIsRecording(true);
      setRecordingDuration(0);

      recordingIntervalRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);

    } catch (err) {
      console.error('Failed to start recording:', err);
    }
  };

  const stopRecording = async (shouldSend: boolean = true) => {
    if (!recording) return;

    try {
      setIsRecording(false);
      clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;

      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setRecording(null);

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
      });

      if (shouldSend && uri) {
        await handleSendVoiceMessage(uri);
      }
    } catch (err) {
      console.error('Failed to stop recording:', err);
    }
  };

  const insertNotificationsForMessage = async (messageId: string, contentText: string, options?: { isReply?: boolean, replyingToUserId?: string }) => {
    if (!authUser || !channelId) return;

    try {
      const { data: profile } = await supabase.from('profiles').select('*').eq('id', authUser.id).single();
      const senderName = profile?.display_name || profile?.username || authUser.user_metadata?.username || 'Utilisateur';

      let notifiedUserIds = new Set<string>();

      // 1. Send Reply Notification
      if (options?.isReply && options.replyingToUserId && options.replyingToUserId !== authUser.id) {
        notifiedUserIds.add(options.replyingToUserId);
        const replyPayload = {
          user_id: options.replyingToUserId,
          type: 'reply',
          data: {
            is_dm: isDM,
            content: contentText,
            author_id: authUser.id,
            author_name: senderName,
            ...(isDM ? {} : { server_id: serverId || null, server_name: serverName, channel_name: channelName }),
            channel_id: channelId,
            message_id: messageId
          },
          read: false,
          notified: false
        };
        const { error } = await supabase.from('notifications').insert(replyPayload);
        if (error) console.error('Error inserting reply notification:', error.message);
      }

      if (isDM) {
        if (otherUser && !otherUser.is_saved_messages && otherUser.id !== authUser.id && !notifiedUserIds.has(otherUser.id)) {
          const notificationPayload = {
            user_id: otherUser.id,
            type: 'dm',
            data: {
              content: contentText || '🎙️ Message vocal',
              channel_id: channelId,
              message_id: messageId,
              author_id: authUser.id,
              author_name: senderName,
              is_dm: true
            },
            read: false,
            notified: false
          };
          const { error } = await supabase.from('notifications').insert([notificationPayload]);
          if (error) {
            console.error('Error inserting DM notification:', error.message);
          } else {
            console.log('Successfully inserted DM notification to database!');
          }
        }
      } else {
        const mentionRegex = /@(?:"([^"]+)"|([a-zA-Z0-9_\-\.]+))/g;
        const matches = [...contentText.matchAll(mentionRegex)];
        const mentionedUsernames = matches.map(match => match[1] || match[2]).filter(Boolean);

        // 2. Send Mention Notifications
        if (mentionedUsernames.length > 0) {
          const { data: profiles, error: profileErr } = await supabase
            .from('profiles')
            .select('id, username')
            .in('username', mentionedUsernames);

          if (profileErr) {
            console.error('Error querying profiles for mentions:', profileErr.message);
          } else if (profiles && profiles.length > 0) {
            const recipientProfiles = profiles.filter(p => p.id !== authUser.id && !notifiedUserIds.has(p.id));
            
            const notificationRows = recipientProfiles.map(recipient => {
              notifiedUserIds.add(recipient.id);
              return {
                user_id: recipient.id,
                type: 'mention',
                data: {
                  is_dm: false,
                  content: contentText,
                  author_id: authUser.id,
                  author_name: senderName,
                  server_id: serverId || null,
                  channel_id: channelId,
                  message_id: messageId
                },
                read: false,
                notified: false
              };
            });

            if (notificationRows.length > 0) {
              const { error } = await supabase.from('notifications').insert(notificationRows);
              if (error) {
                console.error('Error inserting mention notification:', error.message);
              } else {
                console.log(`Successfully inserted ${notificationRows.length} mention notifications to database!`);
              }
            }
          }
        }

        // 3. Notify users with "All Messages" push notifications enabled
        if (serverId) {
          const { data: members } = await supabase.from('server_members').select('user_id').eq('server_id', serverId);
          if (members && members.length > 0) {
            const memberUserIds = members.map((m: any) => m.user_id).filter((id: string) => id !== authUser.id && !notifiedUserIds.has(id));
            if (memberUserIds.length > 0) {
              const { data: profilesToNotify } = await supabase
                .from('profiles')
                .select('id, notify_all_messages')
                .in('id', memberUserIds)
                .eq('notify_all_messages', true);

              if (profilesToNotify && profilesToNotify.length > 0) {
                const messageNotificationRows = profilesToNotify.map(recipient => ({
                  user_id: recipient.id,
                  type: 'message',
                  data: {
                    is_dm: false,
                    content: contentText || '🎙️ Message vocal',
                    author_id: authUser.id,
                    author_name: senderName,
                    server_id: serverId || null,
                    channel_id: channelId,
                    message_id: messageId
                  },
                  read: false,
                  notified: false
                }));

                const { error } = await supabase.from('notifications').insert(messageNotificationRows);
                if (error) {
                  console.error('Error inserting message notifications:', error.message);
                } else {
                  console.log(`Successfully inserted ${messageNotificationRows.length} message notifications to database!`);
                }
              }
            }
          }
        }
      }
    } catch (err: any) {
      console.error('Failure creating notifications:', err?.message || err);
    }
  };

  const handleSendVoiceMessage = async (uri: string) => {
    if (!channelId || !authUser) return;

    try {
      setIsSending(true);
      const table = isDM ? 'dm_messages' : 'messages';

      let base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const fileData = decode(base64);
      const blobSize = fileData.byteLength || 0;
      
      const fileName = `vocal_${Date.now()}`;
      const filePath = `voice/${fileName}.m4a`;

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('chat-attachments')
        .upload(filePath, fileData, {
          contentType: 'audio/m4a',
          upsert: true
        });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from('chat-attachments')
        .getPublicUrl(filePath);

      const attachments = [{
        url: publicUrlData.publicUrl,
        type: 'audio',
        name: `${fileName}.m4a`,
        size: blobSize
      }];

      const payload: any = {
        author_id: authUser.id,
        content: '🎙️ Message vocal', // Text content to ensure notifications work properly
        reactions: {},
        attachments
      };

      if (isDM) payload.dm_id = channelId;
      else payload.channel_id = channelId;

      const { data, error } = await supabase.from(table).insert(payload).select('*').single();
      if (error) throw error;

      // Create browser or app-side notification records
      insertNotificationsForMessage(data.id, '🎙️ Message vocal');

      const { data: profile } = await supabase.from('profiles').select('*').eq('id', authUser.id).single();
      const messageWithUser = {
        ...data,
        user: profile || { id: authUser.id, username: authUser.user_metadata?.username || 'User' }
      };

      if (socket) {
        if (isDM) socket.emit('new-dm-message', messageWithUser);
        else socket.emit('new-message', messageWithUser);
      }
    } catch (err) {
      console.error('Failed to send voice message:', err);
    } finally {
      setIsSending(false);
    }
  };

  const handleSendMessage = async () => {
    if ((!inputText.trim() && !selectedImage) || !channelId || !authUser) return;

    try {
      setIsSending(true);
      const table = isDM ? 'dm_messages' : 'messages';

      if (editingMessage) {
        // --- EDIT MODE ---
        const { data, error } = await supabase
          .from(table)
          .update({ content: inputText.trim() })
          .eq('id', editingMessage.id)
          .select('*')
          .single();

        if (error) throw error;

        const { data: profile } = await supabase.from('profiles').select('*').eq('id', authUser.id).single();
        const updatedMessage = {
          ...data,
          user: profile || { id: authUser.id, username: authUser.user_metadata?.username || 'User' }
        };

        if (socket) {
          if (isDM) socket.emit('new-dm-message', updatedMessage);
          else socket.emit('new-message', updatedMessage);
        }

        setEditingMessage(null);
        setInputText('');
        return;
      }

      // --- INSERT MODE ---
      let attachments = [];
      if (selectedImage) {
        const initialSize = selectedImage.fileSize || (selectedImage.base64 ? (selectedImage.base64.length * 3) / 4 : 0) || 0;
        
        // 20MB check
        if (initialSize > 20 * 1024 * 1024) {
          Alert.alert("Erreur", "Ce fichier est trop grand (max 20 Mo).");
          setIsSending(false);
          return;
        }

        const isGif = selectedImage.uri.split('.').pop()?.toLowerCase() === 'gif' || selectedImage.mimeType === 'image/gif';

        let uploadSuccess = false;
        let fileExt = selectedImage.uri.split('.').pop()?.toLowerCase() || 'jpg';
        const contentType = selectedImage.mimeType || 'image/jpeg';
        if (!['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(fileExt)) {
          fileExt = contentType === 'image/png' ? 'png' : contentType === 'image/gif' ? 'gif' : contentType === 'image/webp' ? 'webp' : 'jpg';
        }
        
        const fileName = `img_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${fileExt}`;
        const filePath = `images/${fileName}`;

        try {
          // Attempt standard upload to Supabase storage bucket
          let base64Data = selectedImage.base64;
          if (!base64Data) {
             base64Data = await FileSystem.readAsStringAsync(selectedImage.uri, {
               encoding: FileSystem.EncodingType.Base64,
             });
          }
          
          const fileData = decode(base64Data);
          const blobSize = fileData.byteLength || selectedImage.fileSize || 0;

          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('chat-attachments')
            .upload(filePath, fileData, {
              contentType: contentType,
              upsert: true
            });
            
          if (uploadError) {
            throw uploadError;
          }

          const { data: publicUrlData } = supabase.storage
            .from('chat-attachments')
            .getPublicUrl(filePath);

          attachments.push({
            name: selectedImage.fileName || fileName,
            url: publicUrlData.publicUrl,
            type: 'image',
            size: blobSize
          });
          uploadSuccess = true;
        } catch (uploadErr) {
          console.warn('Standard upload failed, using Base64 compression fallback:', uploadErr);
          
          // Check GIF condition
          if (isGif && initialSize > 700 * 1024) {
             Alert.alert("Erreur", "Ce GIF est trop lourd. Veuillez choisir un GIF plus léger.");
             setIsSending(false);
             return;
          }

          let finalBase64Url = "";
          if (initialSize <= 700 * 1024) {
             // Seuil de compression: convert directly
             let base64Data = selectedImage.base64;
             if (!base64Data) {
                base64Data = await FileSystem.readAsStringAsync(selectedImage.uri, {
                  encoding: FileSystem.EncodingType.Base64,
                });
             }
             finalBase64Url = `data:${contentType};base64,${base64Data}`;
          } else {
             // Algorithme de compression
             let manipActions: any[] = [];
             const maxDim = 1200;
             const currentWidth = selectedImage.width || 0;
             const currentHeight = selectedImage.height || 0;

             if (currentWidth > maxDim || currentHeight > maxDim) {
               if (currentWidth >= currentHeight) {
                 const scale = maxDim / currentWidth;
                 manipActions.push({
                   resize: {
                     width: maxDim,
                     height: Math.round(currentHeight * scale)
                   }
                 });
               } else {
                 const scale = maxDim / currentHeight;
                 manipActions.push({
                   resize: {
                     width: Math.round(currentWidth * scale),
                     height: maxDim
                   }
                 });
               }
             }

             const manipResult = await ImageManipulator.manipulateAsync(
               selectedImage.uri,
               manipActions,
               {
                 compress: 0.85,
                 format: ImageManipulator.SaveFormat.JPEG,
                 base64: true
               }
             );

             finalBase64Url = `data:image/jpeg;base64,${manipResult.base64}`;
          }

          // Validation
          if (finalBase64Url.length > 1024 * 1024) {
             Alert.alert("Erreur", "Cette image est toujours trop grande pour être envoyée.");
             setIsSending(false);
             return;
          }

          attachments.push({
            name: selectedImage.fileName || fileName,
            url: finalBase64Url,
            type: 'image',
            size: finalBase64Url.length
          });
        }
      }

      // Build text citation formatted message if replying
      const finalContent = inputText.trim();

      const payload: any = {
        author_id: authUser.id,
        content: finalContent,
        reactions: {},
        attachments
      };
      
      if (replyingMessage) {
        payload.reply_to = replyingMessage.id;
      }

      if (isDM) payload.dm_id = channelId;
      else {
        payload.channel_id = channelId;
        if (serverId) payload.server_id = serverId;
      }

      const { data, error } = await supabase.from(table).insert(payload).select('*').single();

      if (error) throw error;

      // Create browser or app-side notification records
      insertNotificationsForMessage(data.id, payload.content, {
        isReply: !!replyingMessage,
        replyingToUserId: replyingMessage?.author_id || replyingMessage?.user?.id
      });
      
      const { data: profile } = await supabase.from('profiles').select('*').eq('id', authUser.id).single();
      
      const messageWithUser = {
        ...data,
        user: profile || { id: authUser.id, username: authUser.user_metadata?.username || 'User' }
      };
      
      if (socket) {
        if (isDM) socket.emit('new-dm-message', messageWithUser);
        else socket.emit('new-message', messageWithUser);
      }
      
      setInputText('');
      setSelectedImage(null);
      setReplyingMessage(null);
    } catch (err) {
      console.error('Failed to send message:', err);
    } finally {
      setIsSending(false);
    }
  };

  const handleCreatePoll = async (question: string, optionsList: string[], multipleChoices: boolean, anonymous: boolean) => {
    if (!channelId || !authUser) return;

    try {
      setIsSending(true);
      const table = isDM ? 'dm_messages' : 'messages';

      const pollAttachment = {
        type: 'poll',
        data: {
          question: question,
          options: optionsList,
          multipleChoices: multipleChoices,
          anonymous: anonymous,
          votes: {}
        }
      };

      // Detect if we should use the 'poll' column
      let hasPollColumn = messages.some(m => 'poll' in m);
      
      // If we can't tell from props, do a quick check if messages table has the column
      // by looking at the first message we can find
      if (!hasPollColumn) {
        const { data: firstMsgs } = await supabase.from(table).select('*').limit(1);
        if (firstMsgs && firstMsgs.length > 0 && 'poll' in firstMsgs[0]) {
          hasPollColumn = true;
        }
      }

      const payload: any = {
        author_id: authUser.id,
        content: '',
        reactions: {},
        attachments: [pollAttachment]
      };

      if (hasPollColumn) {
        payload.poll = {
          question: question,
          options: optionsList,
          multipleChoices: multipleChoices,
          anonymous: anonymous,
          votes: {}
        };
      }

      if (isDM) payload.dm_id = channelId;
      else {
        payload.channel_id = channelId;
        if (serverId) payload.server_id = serverId;
      }

      const { data, error } = await supabase.from(table).insert(payload).select('*').single();

      if (error) throw error;

      insertNotificationsForMessage(data.id, `Sondage : ${question}`, {
        isReply: false
      });

      const { data: profile } = await supabase.from('profiles').select('*').eq('id', authUser.id).single();

      const messageWithUser = {
        ...data,
        user: profile || { id: authUser.id, username: authUser.user_metadata?.username || 'User' }
      };

      if (socket) {
        if (isDM) socket.emit('new-dm-message', messageWithUser);
        else socket.emit('new-message', messageWithUser);
      }

    } catch (err) {
      console.error('Failed to create poll message:', err);
      Alert.alert(t('server_modals.error'), 'Impossible de créer le sondage.');
    } finally {
      setIsSending(false);
    }
  };

  const handleUpdatePoll = async (question: string, optionsList: string[], multipleChoices: boolean, anonymous: boolean) => {
    if (!channelId || !authUser || !editingPollMessage) return;

    try {
      setIsSending(true);
      const table = isDM ? 'dm_messages' : 'messages';

      // 1. Get current message
      const { data: currentMsg, error: fetchError } = await supabase
        .from(table)
        .select('*')
        .eq('id', editingPollMessage.id)
        .single();

      if (fetchError) throw fetchError;

      // 2. Find and update poll attachment
      const attachments = [...(currentMsg.attachments || [])];
      const pollIndex = attachments.findIndex((a: any) => a.type === 'poll');

      if (pollIndex === -1) throw new Error('Poll not found in message');

      const existingPoll = attachments[pollIndex];
      const existingData = existingPoll.data || {};
      
      // Reset votes if options have changed to avoid index inconsistencies
      const optionsChanged = JSON.stringify(existingData.options) !== JSON.stringify(optionsList);
      const updatedVotes = optionsChanged ? {} : (existingData.votes || {});

      const updatedPollObj = {
        question,
        options: optionsList,
        multipleChoices,
        anonymous,
        votes: updatedVotes
      };

      attachments[pollIndex] = {
        ...existingPoll,
        data: updatedPollObj
      };

      const updatePayload: any = { attachments };
      if ('poll' in currentMsg) {
        updatePayload.poll = updatedPollObj;
      }

      // 3. Update Supabase
      const { data: updatedMsg, error: updateError } = await supabase
        .from(table)
        .update(updatePayload)
        .eq('id', editingPollMessage.id)
        .select('*')
        .single();

      if (updateError) throw updateError;

      // 4. Emit socket event
      if (socket) {
        const { data: profile } = await supabase.from('profiles').select('*').eq('id', authUser.id).single();
        const msgWithUser = {
          ...updatedMsg,
          user: profile || authUser
        };
        const eventName = isDM ? 'dm-message-updated' : 'message-updated';
        socket.emit(eventName, msgWithUser);
        socket.emit('update-message', msgWithUser);
        
        // Broadcast as a message payload to ensure compatibility with all handlers
        const fallbackEvent = isDM ? 'new-dm-message' : 'new-message';
        socket.emit(fallbackEvent, msgWithUser);
        
        if (setMessages) {
          setMessages(prev => prev.map(m => m.id === msgWithUser.id ? { ...m, ...msgWithUser } : m));
        }
      }

      setEditingPollMessage(null);
      setShowPollModal(false);
    } catch (err) {
      console.error('Failed to update poll:', err);
      Alert.alert(t('server_modals.error'), 'Erreur lors de la mise à jour du sondage.');
    } finally {
      setIsSending(false);
    }
  };

  const handleEditPoll = (message: Message) => {
    setEditingPollMessage(message);
    setShowPollModal(true);
  };

  const handleSendGif = async (url: string) => {
    if (!channelId || !authUser) return;

    try {
      setIsSending(true);
      const table = isDM ? 'dm_messages' : 'messages';
      
      const payload: any = {
        author_id: authUser.id,
        content: '',
        reactions: {},
        attachments: [{
          url: url,
          type: 'image',
          name: 'gif.gif'
        }]
      };

      if (isDM) payload.dm_id = channelId;
      else payload.channel_id = channelId;

      const { data, error } = await supabase.from(table).insert(payload).select('*').single();
      if (error) throw error;

      // Create browser or app-side notification records
      insertNotificationsForMessage(data.id, '👾 GIF');

      const { data: profile } = await supabase.from('profiles').select('*').eq('id', authUser.id).single();
      const messageWithUser = {
        ...data,
        user: profile || { id: authUser.id, username: authUser.user_metadata?.username || 'User' }
      };

      if (socket) {
        if (isDM) socket.emit('new-dm-message', messageWithUser);
        else socket.emit('new-message', messageWithUser);
      }

      setShowMediaPanel(false);
    } catch (err) {
      console.error('Failed to send GIF message:', err);
    } finally {
      setIsSending(false);
    }
  };

  const handleSearchGifs = async (query: string) => {
    setLoadingGifs(true);
    try {
      if (!query.trim()) {
        const trendEndpoint = `https://g.tenor.com/v1/trending?key=LIVDSRZULELA&limit=20`;
        const res = await fetch(trendEndpoint);
        const json = await res.json();
        if (json.results && json.results.length > 0) {
          setGifs(json.results.map((item: any) => ({
            id: item.id || String(Math.random()),
            url: item.media?.[0]?.gif?.url || item.media?.[0]?.tinygif?.url || '',
            name: item.title || 'GIF'
          })).filter((item: any) => item.url));
        } else {
          setGifs(LOCAL_GIFS);
        }
      } else {
        const searchEndpoint = `https://g.tenor.com/v1/search?q=${encodeURIComponent(query)}&key=LIVDSRZULELA&limit=20`;
        const res = await fetch(searchEndpoint);
        const json = await res.json();
        if (json.results && json.results.length > 0) {
          setGifs(json.results.map((item: any) => ({
            id: item.id || String(Math.random()),
            url: item.media?.[0]?.gif?.url || item.media?.[0]?.tinygif?.url || '',
            name: item.title || 'GIF'
          })).filter((item: any) => item.url));
        } else {
          const filtered = LOCAL_GIFS.filter(g => g.name.toLowerCase().includes(query.toLowerCase()));
          setGifs(filtered.length > 0 ? filtered : LOCAL_GIFS);
        }
      }
    } catch (err) {
      console.warn("Gif fetch issue, loading curated fallback items:", err);
      if (query.trim()) {
        const filtered = LOCAL_GIFS.filter(g => g.name.toLowerCase().includes(query.toLowerCase()));
        setGifs(filtered.length > 0 ? filtered : LOCAL_GIFS);
      } else {
        setGifs(LOCAL_GIFS);
      }
    } finally {
      setLoadingGifs(false);
    }
  };

  const toggleReaction = async (messageId: string, emoji: string) => {
    if (!authUser) return;
    const message = messages.find(m => m.id === messageId);
    if (!message) return;

    const reactions = { ...(message.reactions || {}) };
    const userIds: string[] = reactions[emoji] || [];
    
    let isAdding = false;
    let newUsers;
    if (userIds.includes(authUser.id)) {
      newUsers = userIds.filter(id => id !== authUser.id);
    } else {
      isAdding = true;
      newUsers = [...userIds, authUser.id];
    }

    if (newUsers.length === 0) {
      delete reactions[emoji];
    } else {
      reactions[emoji] = newUsers;
    }

    try {
      const table = isDM ? 'dm_messages' : 'messages';
      await supabase.from(table).update({ reactions }).eq('id', messageId);

      socket?.emit('message-reaction', {
        messageId,
        channelId: isDM ? undefined : channelId,
        dmId: isDM ? channelId : undefined,
        isDM,
        reactions
      });

      if (isAdding && message.author_id && message.author_id !== authUser.id) {
        const { data: profile } = await supabase.from('profiles').select('display_name, username').eq('id', authUser.id).single();
        const senderName = profile?.display_name || profile?.username || 'Utilisateur';

        const reactionPayload = {
          user_id: message.author_id,
          type: 'reaction',
          data: {
            is_dm: isDM,
            content: emoji,
            author_id: authUser.id,
            author_name: senderName,
            ...(isDM ? {} : { server_id: serverId || null }),
            channel_id: channelId,
            message_id: messageId
          },
          read: false,
          notified: false
        };
        await supabase.from('notifications').insert(reactionPayload);
      }
    } catch (err) {
      console.error('Failed to toggle reaction:', err);
    }
  };

  const handleMessagePress = (message: Message) => {
    setActiveMessage(message);
    setShowOptionsModal(true);
  };

  const handleCopyMessage = (text: string) => {
    Clipboard.setString(text);
    setShowOptionsModal(false);
  };

  const handleInitiateReply = (message: Message) => {
    setReplyingMessage(message);
    setEditingMessage(null);
    setShowOptionsModal(false);
    textInputRef.current?.focus();
  };

  const handleInitiateEdit = (message: Message) => {
    setEditingMessage(message);
    setReplyingMessage(null);
    setInputText(message.content);
    setShowOptionsModal(false);
    textInputRef.current?.focus();
  };

  const handleDeleteMessage = async (messageId: string) => {
    setShowOptionsModal(false);
    try {
      const table = isDM ? 'dm_messages' : 'messages';
      const { error } = await supabase.from(table).delete().eq('id', messageId);
      if (error) throw error;

      if (socket && channelId) {
        if (isDM) {
          socket.emit('delete-message', { id: messageId, dmId: channelId, isDM: true });
          socket.emit('dm-message-deleted', { id: messageId, dmId: channelId, isDM: true });
        } else {
          socket.emit('delete-message', { id: messageId, channelId: channelId });
          socket.emit('message-deleted', { id: messageId, channelId: channelId });
        }
      }
      if (setMessages) {
        setMessages(prev => prev.filter(m => m.id !== messageId));
      }
    } catch (err) {
      console.error('Error deleting message:', err);
    }
  };

  const handleReplyCitationPress = (quoteAuthor: string, quoteText: string) => {
    const index = messages.findIndex(m => {
       const uname = m.user?.username || m.user?.display_name || 'User';
       return uname === quoteAuthor && String(m.content || '').includes(quoteText);
    });

    if (index !== -1 && flatListRef.current) {
        try {
          flatListRef.current.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
        } catch (e) {
          // handled by onScrollToIndexFailed
        }
    } else {
        Alert.alert("Erreur", "Message original introuvable ou trop ancien.");
    }
  };

  const appendEmoji = (emoji: string) => {
    setInputText(prev => prev + emoji);
    textInputRef.current?.focus();
  };

  const typingArray = Object.values(typingUsers);

  return (
    <KeyboardAvoidingView 
        style={{ flex: 1, backgroundColor: '#18181b' }} 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      {/* Header */}
      <View className="h-14 border-b border-zinc-800 flex-row items-center px-4 flex-shrink-0 bg-zinc-900 shadow-sm z-10">
        
        {channelId ? (
          <>
            <TouchableOpacity 
              onPress={onOpenDrawer}
              className="mr-3 p-1 rounded-lg active:bg-zinc-800 flex-row items-center justify-center"
              id="back-to-channels-button"
            >
              <ChevronLeft size={24} color="#a1a1aa" />
            </TouchableOpacity>

            {isDM && otherUsers && otherUsers.length > 1 ? (
              <View className="w-7 h-7 rounded-full bg-indigo-500/20 justify-center items-center overflow-hidden border border-indigo-500/30 mr-2">
                <Users size={14} color="#818cf8" />
              </View>
            ) : isDM && otherUser ? (
              <View className="w-7 h-7 rounded-full bg-zinc-800 justify-center items-center overflow-hidden border border-zinc-700 mr-2">
                {otherUser.is_saved_messages ? (
                  <Bookmark size={14} color="#818cf8" />
                ) : otherUser.avatar_url ? (
                  <Image source={{ uri: otherUser.avatar_url }} className="w-full h-full" />
                ) : (
                  <UserIcon size={14} color="#a1a1aa" />
                )}
              </View>
            ) : (
              <Hash size={20} color="#6366f1" className="mr-2" />
            )}
            <View className="flex-1 justify-center">
              <Text className="font-bold text-base text-zinc-100" id="chat-channel-title-text" numberOfLines={1}>
                {otherUser?.is_saved_messages ? "Mes notes" : (channelName && channelName.endsWith(' [AFK]') ? channelName.replace(' [AFK]', '') : channelName)}
              </Text>
              {otherUser?.is_saved_messages ? (
                <Text className="text-zinc-400 text-[10px] font-medium" numberOfLines={1}>
                  Conservez des fichiers de secours et des notes personnelles ici
                </Text>
              ) : channelName && channelName.endsWith(' [AFK]') ? (
                <Text className="text-rose-400 text-[10px] font-semibold" numberOfLines={1}>
                  Salon AFK • Accès restreint (sourdine & silence forcé)
                </Text>
              ) : null}
            </View>
          </>
        ) : (
          <Text className="font-bold text-base text-zinc-100 flex-1">Sélectionnez un salon</Text>
        )}
        
        <View className="flex-row items-center gap-4">
          {channelId && onOpenSearch && (
            <TouchableOpacity onPress={onOpenSearch}>
              <Search size={20} color="#71717a" />
            </TouchableOpacity>
          )}
          {!isDM && channelId && (
            <TouchableOpacity onPress={() => setShowMembersModal(true)}>
              <Users size={20} color="#71717a" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {!channelId ? (
        <View className="flex-1 bg-zinc-900 items-center justify-center p-6">
          <Hash size={48} color="#3f3f46" className="mb-4" />
          <Text className="text-zinc-100 font-bold text-xl mb-2 text-center">Bienvenue sur Drocsid</Text>
          <Text className="text-zinc-400 font-medium text-sm text-center max-w-[280px]">
            Ouvrez le tiroir latéral à gauche pour parcourir vos salons vocaux et textuels.
          </Text>
          <TouchableOpacity 
            onPress={onOpenDrawer}
            className="mt-8 bg-indigo-600 px-6 py-3 rounded-xl border border-indigo-500 shadow-lg"
          >
            <Text className="text-white font-bold text-base">Ouvrir les salons</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {/* Messages Area */}
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={item => item.id}
            onScroll={handleScroll}
            scrollEventThrottle={16}
            onScrollToIndexFailed={info => {
              const wait = new Promise(resolve => setTimeout(resolve, 500));
              wait.then(() => {
                flatListRef.current?.scrollToIndex({ index: info.index, animated: true });
              });
            }}
            renderItem={({ item }) => (
              <View style={item.id === highlightedMessageId ? { backgroundColor: 'rgba(99, 102, 241, 0.2)', borderWidth: 1, borderColor: 'rgba(79, 70, 229, 0.5)', borderRadius: 8 } : {}}>
                <ChatMessage 
                  message={item} 
                  currentUserId={authUser?.id} 
                  onToggleReaction={toggleReaction} 
                  onPressMessage={handleMessagePress}
                  onLongPressMessage={handleMessagePress}
                  onImagePress={setFullscreenImageUrl}
                  onReplyCitationPress={handleReplyCitationPress}
                  onUserPress={setSelectedProfile}
                  onLongPressReaction={handleShowReactionDetails}
                  onEditPoll={handleEditPoll}
                  isDM={isDM}
                />
              </View>
            )}
            ListEmptyComponent={
              <View className="flex-1 items-center justify-center py-20 px-6">
                <Smile size={36} color="#3f3f46" className="mb-3" />
                <Text className="text-zinc-400 font-bold text-base text-center">{t('chat.empty_title')}</Text>
                <Text className="text-zinc-500 text-xs text-center mt-1">{t('chat.empty_desc')}</Text>
              </View>
            }
            contentContainerStyle={{ paddingVertical: 16 }}
          />

          {!isNearBottom && messages.length > 0 && (
            <TouchableOpacity
              onPress={() => flatListRef.current?.scrollToEnd({ animated: true })}
              className="absolute bottom-24 right-5 bg-zinc-800/95 border border-zinc-700/80 p-2.5 rounded-full shadow-lg active:bg-zinc-700 z-50 items-center justify-center w-11 h-11"
            >
              <ChevronDown size={20} color="#6366f1" />
            </TouchableOpacity>
          )}

          {/* Special Input Accent Bars (Editing & Replying Previews) */}
          {editingMessage && (
            <View className="bg-zinc-800 border-t border-zinc-700 px-4 py-2 flex-row alignItems-center justify-between">
              <View className="flex-row items-center flex-1">
                <View className="w-1 h-8 bg-indigo-500 rounded-full mr-3" />
                <View className="flex-1">
                  <Text className="text-indigo-400 text-xs font-bold">Modifier le message original</Text>
                  <Text className="text-zinc-400 text-xs" numberOfLines={1}>{editingMessage.content}</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => { setEditingMessage(null); setInputText(''); }} className="p-2">
                <X size={16} color="#71717a" />
              </TouchableOpacity>
            </View>
          )}

          {replyingMessage && (
            <View className="bg-zinc-800 border-t border-zinc-700 px-4 py-2 flex-row alignItems-center justify-between">
              <View className="flex-row items-center flex-1">
                <View className="w-1 h-8 bg-emerald-500 rounded-full mr-3" />
                <View className="flex-1">
                  <Text className="text-emerald-400 text-xs font-bold">En réponse à {replyingMessage.user?.display_name || replyingMessage.user?.username || 'user'}</Text>
                  <Text className="text-zinc-400 text-xs" numberOfLines={1}>{replyingMessage.content}</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setReplyingMessage(null)} className="p-2">
                <X size={16} color="#71717a" />
              </TouchableOpacity>
            </View>
          )}

          {renderMentionsList()}

          {/* Typing state status line */}
          {typingArray.length > 0 && (
            <View className="px-4 py-1.5 bg-zinc-900 border-t border-zinc-800/80 flex-row items-center">
              <ActivityIndicator size="small" color="#6366f1" style={{ marginRight: 8, transform: [{ scale: 0.7 }] }} />
              <Text className="text-[11px] text-zinc-400 italic">
                {typingArray.join(', ')} {typingArray.length > 1 ? "sont en train d'écrire..." : "est en train d'écrire..."}
              </Text>
            </View>
          )}

          {/* Input Area */}
          {!canWrite ? (
            <View className="p-4 bg-zinc-900 border-t border-zinc-800 pb-6 items-center justify-center">
              <View className="bg-zinc-800 border border-zinc-700/60 rounded-xl px-4 py-3.5 w-full items-center justify-center">
                <Text id="read-only-channel-text" className="text-zinc-400 text-sm font-semibold text-center">
                  {channelName && channelName.endsWith(' [AFK]')
                    ? "Aucune transmission de texte n'est autorisée (Salon AFK)."
                    : "Vous n'avez pas la permission d'écrire dans ce salon."}
                </Text>
              </View>
            </View>
          ) : (
            <View className="p-3 bg-zinc-900 border-t border-zinc-800 pb-5">
              {selectedImage && (
                  <View className="mb-2 w-24 h-24 rounded-lg relative overflow-hidden ml-1 border border-zinc-700">
                      <Image source={{ uri: selectedImage.uri }} className="w-full h-full" resizeMode="cover" />
                      <TouchableOpacity 
                          className="absolute top-1 right-1 bg-black/50 rounded-full p-1"
                          onPress={() => setSelectedImage(null)}
                      >
                          <X size={14} color="#fff" />
                      </TouchableOpacity>
                  </View>
              )}

              {isRecording ? (
                <View className="bg-zinc-800 border border-zinc-700/60 rounded-full flex-row items-center px-4 py-1 justify-between min-h-[46px]">
                  <View className="flex-row items-center gap-2">
                    <View className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                    <Text className="text-zinc-200 text-[13px] font-bold">Enregistrement... {recordingDuration}s</Text>
                  </View>
                  <View className="flex-row items-center gap-2">
                    <TouchableOpacity onPress={() => stopRecording(false)} className="px-3.5 py-1.5 bg-zinc-700 rounded-full">
                      <Text className="text-zinc-300 text-[10px] font-bold uppercase">Annuler</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => stopRecording(true)} className="px-4 py-1.5 bg-rose-600 rounded-full active:bg-rose-700">
                      <Text className="text-white text-[10px] font-bold uppercase">Envoyer</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View className="bg-zinc-800 border border-zinc-700/60 rounded-full flex-row items-center px-2 py-1">
                  <TouchableOpacity 
                    onPress={() => setShowMediaPanel(!showMediaPanel)} 
                    className="p-2.5 justify-center items-center"
                  >
                    <Smile size={21} color={showMediaPanel ? '#6366f1' : '#a1a1aa'} />
                  </TouchableOpacity>

                  <TextInput
                    ref={textInputRef}
                    className="flex-1 text-white text-sm py-1.5 min-h-[38px] max-h-[100px] px-1"
                    placeholder={editingMessage ? "Modifier le message..." : `Message #${channelName}`}
                    placeholderTextColor="#71717a"
                    value={inputText}
                    onChangeText={handleInputChange}
                    multiline
                    editable={!isSending}
                  />
                  
                  <TouchableOpacity onPress={() => setShowAttachmentOptions(true)} className="p-2.5">
                    <Paperclip size={19} color="#a1a1aa" />
                  </TouchableOpacity>

                  {(!inputText.trim() && !selectedImage) ? (
                    <TouchableOpacity 
                      onPress={startRecording}
                      className="p-2.5 w-9 h-9 rounded-full justify-center items-center ml-1 bg-zinc-700/50 active:bg-zinc-700"
                    >
                      <Mic size={17} color="#fff" />
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity 
                      onPress={handleSendMessage}
                      disabled={(!inputText.trim() && !selectedImage) || isSending}
                      className={`p-2.5 w-9 h-9 rounded-full justify-center items-center ml-1 ${
                         (inputText.trim() || selectedImage) && !isSending ? 'bg-indigo-600' : 'bg-transparent'
                      }`}
                    >
                      <Send size={16} color={(inputText.trim() || selectedImage) && !isSending ? '#fff' : '#4b5563'} />
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          )}

          {/* Bottom Expandable panel for Emojis / GIFs */}
          {canWrite && showMediaPanel && (
            <View className="h-64 bg-zinc-900 border-t border-zinc-800/90 flex-col">
              {/* Media Tab Bar selector */}
              <View className="flex-row border-b border-zinc-800/80">
                <TouchableOpacity 
                  onPress={() => setMediaTab('emojis')}
                  className={`flex-1 py-3 items-center border-b-2 justify-center ${mediaTab === 'emojis' ? 'border-indigo-500' : 'border-transparent'}`}
                >
                  <Text className={`font-bold text-xs ${mediaTab === 'emojis' ? 'text-indigo-400' : 'text-zinc-500'}`}>🎉 ÉMOJIS</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  onPress={() => setMediaTab('gifs')}
                  className={`flex-1 py-3 items-center border-b-2 justify-center ${mediaTab === 'gifs' ? 'border-indigo-500' : 'border-transparent'}`}
                >
                  <Text className={`font-bold text-xs ${mediaTab === 'gifs' ? 'text-indigo-400' : 'text-zinc-500'}`}>🎬 GIFS ANIMÉS</Text>
                </TouchableOpacity>
              </View>

              {/* Tab Content */}
              {mediaTab === 'emojis' ? (
                <ScrollView 
                  contentContainerStyle={{ padding: 12, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}
                >
                  {POPULAR_EMOJIS.map((emoji, index) => (
                    <TouchableOpacity 
                      key={index}
                      onPress={() => appendEmoji(emoji)}
                      className="p-2 w-[12.5%] items-center justify-center rounded-lg active:bg-zinc-800"
                    >
                      <Text style={{ fontSize: 20 }}>{emoji}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : (
                <View className="flex-1 flex-col">
                  {/* GIF search input bar */}
                  <View className="flex-row bg-zinc-850 px-3 py-2 items-center border-b border-zinc-800/50">
                    <Search size={14} color="#71717a" style={{ marginRight: 8 }} />
                    <TextInput 
                      className="flex-1 text-white py-1 text-xs"
                      placeholder="Rechercher..."
                      placeholderTextColor="#71717a"
                      value={gifQuery}
                      onChangeText={setGifQuery}
                    />
                    {gifQuery.length > 0 && (
                      <TouchableOpacity onPress={() => setGifQuery('')}>
                        <X size={14} color="#71717a" />
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* GIFs Grid List */}
                  {loadingGifs ? (
                    <View className="flex-1 justify-center items-center">
                      <ActivityIndicator color="#6366f1" />
                    </View>
                  ) : (
                    <FlatList 
                      horizontal
                      data={gifs}
                      keyExtractor={(item) => item.id + Math.random()}
                      contentContainerStyle={{ padding: 10, gap: 10, alignItems: 'center' }}
                      renderItem={({ item }) => (
                        <TouchableOpacity 
                          onPress={() => handleSendGif(item.url)}
                          className="w-28 h-28 bg-zinc-800 rounded-xl overflow-hidden relative border border-zinc-700/30"
                        >
                          <Image source={{ uri: item.url }} className="w-full h-full" resizeMode="cover" />
                        </TouchableOpacity>
                      )}
                      ListEmptyComponent={
                        <View className="px-10 justify-center items-center">
                          <Text className="text-zinc-500 text-xs italic">Aucun GIF trouvé.</Text>
                        </View>
                      }
                    />
                  )}
                </View>
              )}
            </View>
          )}

          {/* Unified Touch Option Backdrop Drawer Overlay */}
          <Modal
            transparent={true}
            visible={showOptionsModal}
            animationType="fade"
            onRequestClose={() => setShowOptionsModal(false)}
          >
            <TouchableOpacity 
              activeOpacity={1}
              onPress={() => setShowOptionsModal(false)}
              className="flex-1 bg-black/60 items-center justify-end md:justify-center p-4"
            >
              <View className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-3xl overflow-hidden p-4 shadow-2xl flex-col">
                <Text className="text-zinc-[500] text-[10px] font-bold uppercase tracking-widest text-center mb-1.5">REACTIONS EXPRESS</Text>
                
                {/* Micro Reaction Bar */}
                <View className="flex-row items-center justify-between bg-zinc-800/60 p-2 rounded-2xl mb-4 border border-zinc-700/30">
                  {POPULAR_REACTIONS.map((emoji) => (
                    <TouchableOpacity 
                      key={emoji}
                      onPress={() => {
                        if (activeMessage) {
                          toggleReaction(activeMessage.id, emoji);
                          setShowOptionsModal(false);
                        }
                      }}
                      className="p-1.5 hover:bg-zinc-700 rounded-lg"
                    >
                      <Text className="text-xl">{emoji}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Main options checklist */}
                {activeMessage && (
                  <View className="flex-col gap-1">
                    <TouchableOpacity 
                      onPress={() => handleInitiateReply(activeMessage)}
                      className="flex-row items-center py-3 px-3 rounded-xl active:bg-zinc-800"
                    >
                      <Reply size={16} color="#38bdf8" style={{ marginRight: 12 }} />
                      <Text className="text-zinc-200 text-sm font-semibold">Répondre (Reply citation)</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                      onPress={() => handleCopyMessage(activeMessage.content)}
                      className="flex-row items-center py-3 px-3 rounded-xl active:bg-zinc-800"
                    >
                      <Copy size={16} color="#a1a1aa" style={{ marginRight: 12 }} />
                      <Text className="text-zinc-200 text-sm font-semibold">Copier le message</Text>
                    </TouchableOpacity>

                    {activeMessage.author_id === authUser?.id && (
                      <>
                        <TouchableOpacity 
                          onPress={() => handleInitiateEdit(activeMessage)}
                          className="flex-row items-center py-3 px-3 rounded-xl active:bg-zinc-800"
                        >
                          <Smile size={16} color="#6366f1" style={{ marginRight: 12 }} />
                          <Text className="text-indigo-400 text-sm font-semibold">Modifier le message</Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                          onPress={() => handleDeleteMessage(activeMessage.id)}
                          className="flex-row items-center py-3 px-3 rounded-xl active:bg-zinc-800"
                        >
                          <Trash2 size={16} color="#f43f5e" style={{ marginRight: 12 }} />
                          <Text className="text-rose-400 text-sm font-bold">Supprimer définitivement</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                )}
              </View>
            </TouchableOpacity>
          </Modal>

          {/* Fullscreen Image Modal */}
          <Modal
            transparent={true}
            visible={!!fullscreenImageUrl}
            animationType="fade"
            onRequestClose={() => setFullscreenImageUrl(null)}
          >
            <View className="flex-1 bg-black">
              <TouchableOpacity 
                activeOpacity={1}
                onPress={() => setFullscreenImageUrl(null)}
                className="flex-1 items-center justify-center relative"
              >
                {fullscreenImageUrl && (
                  <Image 
                    source={{ uri: fullscreenImageUrl }} 
                    style={{ width: '100%', height: '100%' }}
                    resizeMode="contain"
                  />
                )}
                <TouchableOpacity 
                  onPress={() => setFullscreenImageUrl(null)}
                  className="absolute top-12 right-4 bg-black/60 p-3 rounded-full border border-white/10"
                >
                  <X size={20} color="#fff" />
                </TouchableOpacity>
              </TouchableOpacity>
            </View>
          </Modal>

          {/* Members Modal */}
          <Modal
            visible={showMembersModal}
            animationType="slide"
            transparent={true}
            onRequestClose={() => setShowMembersModal(false)}
          >
            <View className="flex-1 justify-end">
              <TouchableOpacity 
                style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }} 
                activeOpacity={1} 
                onPress={() => setShowMembersModal(false)} 
              />
              <View className="bg-zinc-900 border-t border-zinc-800 rounded-t-3xl pt-2 px-4 pb-12 max-h-[70%] min-h-[50%]">
                <View className="items-center mb-6">
                  <View className="w-12 h-1.5 bg-zinc-700/60 rounded-full" />
                </View>

                <Text className="text-zinc-100 font-bold text-lg mb-4">Membres du serveur</Text>
                
                <FlatList 
                  data={serverMembers}
                  keyExtractor={item => item.id}
                  renderItem={({ item }) => (
                    <View className="flex-row items-center py-3 mb-1">
                      {item.avatar_url ? (
                        <Image source={{ uri: item.avatar_url }} className="w-10 h-10 rounded-full bg-zinc-800" />
                      ) : (
                        <View className="w-10 h-10 rounded-full bg-indigo-500/20 justify-center items-center">
                          <Text className="text-indigo-400 font-bold text-sm">
                            {(item.display_name || item.username || 'U').substring(0,2).toUpperCase()}
                          </Text>
                        </View>
                      )}
                      <View className="ml-3 flex-1">
                        <Text className="text-zinc-100 font-semibold">{item.display_name || item.username || 'Utilisateur'}</Text>
                        {item.custom_status ? (
                           <StatusContent content={item.custom_status} style={{ fontSize: 12, marginTop: 2 }} />
                        ) : item.status === 'online' ? (
                           <Text className="text-emerald-400 text-xs">En ligne</Text>
                        ) : (
                           <Text className="text-zinc-500 text-xs italic">Hors ligne</Text>
                        )}
                      </View>
                    </View>
                  )}
                  showsVerticalScrollIndicator={false}
                />
              </View>
            </View>
          </Modal>

          <Modal
            visible={!!selectedProfile}
            animationType="fade"
            transparent={true}
            onRequestClose={() => setSelectedProfile(null)}
          >
            <TouchableOpacity 
              style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }} 
              activeOpacity={1} 
              onPress={() => setSelectedProfile(null)} 
            >
              <View className="bg-zinc-900 rounded-3xl w-[85%] max-w-[340px] overflow-hidden" onStartShouldSetResponder={() => true}>
                <View className="h-20 bg-indigo-600" />
                <View className="px-5 pb-6">
                  <View className="flex-row justify-between items-end -mt-10 mb-3">
                    {selectedProfile?.avatar_url ? (
                      <Image source={{ uri: selectedProfile.avatar_url }} className="w-20 h-20 rounded-full border-4 border-zinc-900 bg-zinc-800" />
                    ) : (
                      <View className="w-20 h-20 rounded-full border-4 border-zinc-900 bg-indigo-500/20 justify-center items-center">
                        <Text className="text-indigo-400 font-bold text-3xl">
                          {(selectedProfile?.display_name || selectedProfile?.username || 'U').substring(0,1).toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <View className="bg-zinc-800 px-3 py-1.5 rounded-full">
                      <Text className="text-zinc-300 text-xs font-bold capitalize">
                        {selectedProfile?.status || 'Online'}
                      </Text>
                    </View>
                  </View>

                  <Text className="text-white font-bold text-xl mb-1">
                    {selectedProfile?.display_name || selectedProfile?.username}
                  </Text>
                  {selectedProfile?.display_name && selectedProfile?.username !== selectedProfile?.display_name && (
                    <Text className="text-zinc-400 text-sm mb-4">@{selectedProfile.username}</Text>
                  )}
                  
                  {selectedProfile?.custom_status ? (
                    <View className="bg-zinc-800/50 rounded-xl p-3 mt-2">
                       <Text className="text-zinc-400 text-xs uppercase font-bold mb-2">Statut personnalisé</Text>
                       <StatusContent content={selectedProfile.custom_status} style={{ fontSize: 14 }} numberOfLines={3} />
                    </View>
                  ) : null}

                  {selectedProfile && selectedProfile.id !== authUser?.id && (
                    <TouchableOpacity 
                      onPress={() => {
                        setSelectedProfile(null);
                        onStartDM?.(selectedProfile);
                      }}
                      className="mt-4 bg-indigo-600 py-2.5 rounded-xl flex-row items-center justify-center border border-indigo-500 active:bg-indigo-700"
                    >
                      <MessageSquare size={16} color="white" style={{ marginRight: 8 }} />
                      <Text className="text-white font-bold text-sm">{t('chat.send_message')}</Text>
                    </TouchableOpacity>
                  )}

                </View>
              </View>
            </TouchableOpacity>
          </Modal>

          <Modal
            visible={showReactionModal}
            animationType="slide"
            transparent={true}
            onRequestClose={() => setShowReactionModal(false)}
          >
            <TouchableOpacity 
              style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }} 
              activeOpacity={1} 
              onPress={() => setShowReactionModal(false)} 
            >
              <View className="bg-zinc-900 rounded-t-3xl h-[60%] overflow-hidden" onStartShouldSetResponder={() => true}>
                <View className="items-center py-3">
                  <View className="w-10 h-1 bg-zinc-700 rounded-full" />
                </View>
                
                <View className="flex-row items-center justify-between px-6 pb-4 border-b border-zinc-800">
                  <View className="flex-row items-center">
                    <Text className="text-xl mr-2">{selectedEmoji}</Text>
                    <Text className="text-zinc-100 font-bold text-lg">Réactions</Text>
                  </View>
                  <TouchableOpacity onPress={() => setShowReactionModal(false)}>
                    <X size={24} color="#71717a" />
                  </TouchableOpacity>
                </View>

                {loadingReactionUsers ? (
                  <View className="flex-1 items-center justify-center">
                    <ActivityIndicator color="#6366f1" size="large" />
                  </View>
                ) : (
                  <FlatList
                    data={reactionUsers}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={{ padding: 16 }}
                    renderItem={({ item }) => (
                      <TouchableOpacity 
                        onPress={() => {
                          setShowReactionModal(false);
                          setSelectedProfile(item);
                        }}
                        className="flex-row items-center py-3 px-2 mb-1 active:bg-zinc-800 rounded-xl"
                      >
                        {item.avatar_url ? (
                          <Image source={{ uri: item.avatar_url }} className="w-12 h-12 rounded-full bg-zinc-800" />
                        ) : (
                          <View className="w-12 h-12 rounded-full bg-indigo-500/20 justify-center items-center">
                            <Text className="text-indigo-400 font-bold text-lg">
                              {(item.display_name || item.username || 'U').substring(0,1).toUpperCase()}
                            </Text>
                          </View>
                        )}
                        <View className="ml-4 flex-1">
                          <Text className="text-zinc-100 font-bold text-base">{item.display_name || item.username}</Text>
                          <Text className="text-zinc-500 text-xs">@{item.username}</Text>
                        </View>
                        <ChevronRight size={18} color="#3f3f46" />
                      </TouchableOpacity>
                    )}
                    ListEmptyComponent={
                      <View className="items-center justify-center py-10">
                        <Text className="text-zinc-500 italic">Aucun utilisateur trouvé</Text>
                      </View>
                    }
                  />
                )}
              </View>
            </TouchableOpacity>
          </Modal>
          
          {/* Attachment Options Modal */}
          <Modal
            visible={showAttachmentOptions}
            animationType="slide"
            transparent={true}
            onRequestClose={() => setShowAttachmentOptions(false)}
          >
            <TouchableOpacity 
              style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}
              activeOpacity={1}
              onPress={() => setShowAttachmentOptions(false)}
            >
              <View 
                className="bg-zinc-900 rounded-t-3xl border-t border-zinc-800 p-6 pb-10" 
                onStartShouldSetResponder={() => true}
              >
                <View className="items-center mb-4">
                  <View className="w-10 h-1 bg-zinc-700 rounded-full" />
                </View>
                
                <Text className="text-zinc-500 text-[10px] font-bold uppercase tracking-wider mb-3">Options d'envoi</Text>
                
                <TouchableOpacity 
                  onPress={() => {
                    setShowAttachmentOptions(false);
                    handlePickImage();
                  }}
                  className="flex-row items-center py-3.5 px-4 bg-zinc-800/40 border border-zinc-800 rounded-2xl mb-3 active:bg-zinc-800"
                >
                  <View className="w-10 h-10 rounded-full bg-indigo-500/10 items-center justify-center mr-4">
                    <FileImage size={20} color="#818cf8" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-zinc-100 font-bold text-sm">Image / Photo</Text>
                    <Text className="text-zinc-500 text-xs mt-0.5">Partager une image depuis votre galerie</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity 
                  onPress={() => {
                    setShowAttachmentOptions(false);
                    setShowPollModal(true);
                  }}
                  className="flex-row items-center py-3.5 px-4 bg-zinc-800/40 border border-zinc-800 rounded-2xl active:bg-zinc-800"
                >
                  <View className="w-10 h-10 rounded-full bg-indigo-500/10 items-center justify-center mr-4">
                    <CheckSquare size={20} color="#818cf8" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-zinc-100 font-bold text-sm">{t('polls.option_sondage')}</Text>
                    <Text className="text-zinc-500 text-xs mt-0.5">{t('polls.option_sondage_desc')}</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </Modal>

          {/* Create Poll Modal */}
          <CreatePollModal
            isVisible={showPollModal}
            onClose={() => {
              setShowPollModal(false);
              setEditingPollMessage(null);
            }}
            onCreatePoll={handleCreatePoll}
            onUpdatePoll={handleUpdatePoll}
            initialData={editingPollMessage ? {
              question: editingPollMessage.poll?.question || (editingPollMessage.attachments?.[0] as any)?.data?.question || (editingPollMessage.attachments?.[0] as any)?.question || '',
              options: editingPollMessage.poll?.options || (editingPollMessage.attachments?.[0] as any)?.data?.options || (editingPollMessage.attachments?.[0] as any)?.options || ['', ''],
              multipleChoices: !!(editingPollMessage.poll?.multipleChoices || (editingPollMessage.attachments?.[0] as any)?.data?.multipleChoices || (editingPollMessage.attachments?.[0] as any)?.allow_multiple),
              anonymous: !!(editingPollMessage.poll?.anonymous || (editingPollMessage.attachments?.[0] as any)?.data?.anonymous)
            } : undefined}
          />

        </>
      )}
    </KeyboardAvoidingView>
  );
};
