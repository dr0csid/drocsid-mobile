export interface Server {
  id: string;
  name: string;
  icon_url?: string;
}

export interface Channel {
  id: string;
  server_id: string;
  name: string;
  type: 'TEXT' | 'VOICE';
}

export interface User {
  id: string;
  username: string;
  display_name?: string;
  avatar_url?: string;
  status?: 'online' | 'idle' | 'dnd' | 'offline';
  custom_status?: string;
  is_saved_messages?: boolean;
  notify_all_messages?: boolean;
}

export interface MessageReaction {
  [emoji: string]: string[]; // array of user ids
}

export interface MessageAttachment {
  url: string;
  type: string;
  name: string;
}

export interface Message {
  id: string;
  channel_id?: string;
  dm_id?: string;
  author_id: string;
  content: string;
  created_at: string;
  reactions: MessageReaction;
  attachments: MessageAttachment[];
  poll?: any;
  user?: User; // joined relation
}
