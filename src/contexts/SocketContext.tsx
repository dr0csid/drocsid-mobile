import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import Constants from 'expo-constants';
import { useSupabase, supabase } from './SupabaseContext';
import { getConfig } from '../config';

interface SocketContextType {
  socket: Socket | null;
  connected: boolean;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const { authUser } = useSupabase();

  // Stable reference to the auth user to prevent stale values in socket event handlers
  const authUserRef = React.useRef(authUser);
  useEffect(() => {
    authUserRef.current = authUser;
  }, [authUser]);

  useEffect(() => {
    const config = getConfig();
    const socketUrl = config.socketUrl;
    
    let socketInstance: Socket;
    const initSocket = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      console.log('⚡ [DROCSID_SOCKET] Initializing socket with URL:', socketUrl, 'Auth available:', !!session);
      
      socketInstance = io(socketUrl, {
        autoConnect: true,
        auth: session ? { token: session.access_token } : undefined,
        transports: ['websocket'], // Force WebSocket transport as it is usually more stable/supported in RN with custom proxies
      });

      socketInstance.on('connect', () => {
        setConnected(true);
        console.log('⚡ [DROCSID_SOCKET] Connected successfully to:', socketUrl);
        const currentAuthUser = authUserRef.current;
        if (currentAuthUser) {
          console.log('⚡ [DROCSID_SOCKET] Socket connected. Identifying user ID:', currentAuthUser.id);
          socketInstance.emit('identify', currentAuthUser.id);
          socketInstance.emit('request-voice-states');
        } else {
          console.log('⚡ [DROCSID_SOCKET] Socket connected, but authUser not loaded yet.');
        }
      });

      socketInstance.on('connect_error', (error) => {
        console.log('❌ [DROCSID_SOCKET] Connection error:', error.message, JSON.stringify(error));
      });

      socketInstance.on('disconnect', (reason) => {
        setConnected(false);
        console.log('🔌 [DROCSID_SOCKET] Disconnected! Reason:', reason);
      });

      setSocket(socketInstance);
    };

    initSocket();

    return () => {
      if (socketInstance) {
        console.log('🔌 [DROCSID_SOCKET] Cleaning up and disconnecting socket on provider unmount');
        socketInstance.disconnect();
      }
    };
  }, []); // Run EXACTLY once on mount

  // Whenever authUser changes (e.g., login, logout), send the 'identify' event over the existing socket connection
  const currentUserId = authUser?.id;
  useEffect(() => {
    if (socket && socket.connected) {
      if (currentUserId) {
        console.log('⚡ [DROCSID_SOCKET] authUser ID changed to:', currentUserId, '. Sending identify/sync...');
        socket.emit('identify', currentUserId);
        socket.emit('request-voice-states');
      } else {
        console.log('⚡ [DROCSID_SOCKET] authUser cleared (logout).');
      }
    }
  }, [socket, currentUserId]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
