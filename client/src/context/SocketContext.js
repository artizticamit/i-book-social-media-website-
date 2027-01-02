import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { io } from "socket.io-client";
import api, { API_BASE_URL } from "../api";
import { AuthContext } from "./AuthContext";

const SocketContext = createContext({
  socket: null,
  connected: false,
  onlineUsers: new Set(),
  totalUnread: 0,
  setTotalUnread: () => {},
  refreshUnread: () => {},
});

export function SocketContextProvider({ children }) {
  const { user } = useContext(AuthContext);
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState(() => new Set());
  const [totalUnread, setTotalUnread] = useState(0);

  const refreshUnread = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!user || !token) {
      setTotalUnread(0);
      return;
    }
    try {
      const res = await api.get("/api/messages/unread-count");
      if (res.data && typeof res.data.totalUnread === "number") {
        setTotalUnread(res.data.totalUnread);
      }
    } catch (err) {
      // Ignore transient errors
    }
  }, [user]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!user || !user._id || !token) {
      setSocket(null);
      setConnected(false);
      setOnlineUsers(new Set());
      setTotalUnread(0);
      return undefined;
    }

    refreshUnread();

    const s = io(API_BASE_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnectionAttempts: 10,
      reconnectionDelay: 1200,
    });

    setSocket(s);

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onPresenceList = (ids) => {
      setOnlineUsers(new Set(Array.isArray(ids) ? ids.map(String) : []));
    };
    const onPresenceOnline = ({ userId }) => {
      if (!userId) return;
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        next.add(String(userId));
        return next;
      });
    };
    const onPresenceOffline = ({ userId }) => {
      if (!userId) return;
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        next.delete(String(userId));
        return next;
      });
    };
    const onMessageNew = () => {
      refreshUnread();
    };
    const onMessagesRead = () => {
      refreshUnread();
    };
    const onMessageDeleted = () => {
      refreshUnread();
    };

    s.on("connect", onConnect);
    s.on("disconnect", onDisconnect);
    s.on("presence:list", onPresenceList);
    s.on("presence:online", onPresenceOnline);
    s.on("presence:offline", onPresenceOffline);
    s.on("message:new", onMessageNew);
    s.on("messages:read", onMessagesRead);
    s.on("message:deleted", onMessageDeleted);

    return () => {
      s.off("connect", onConnect);
      s.off("disconnect", onDisconnect);
      s.off("presence:list", onPresenceList);
      s.off("presence:online", onPresenceOnline);
      s.off("presence:offline", onPresenceOffline);
      s.off("message:new", onMessageNew);
      s.off("messages:read", onMessagesRead);
      s.off("message:deleted", onMessageDeleted);
      s.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [user, refreshUnread]);

  const value = useMemo(
    () => ({
      socket,
      connected,
      onlineUsers,
      totalUnread,
      setTotalUnread,
      refreshUnread,
    }),
    [socket, connected, onlineUsers, totalUnread, refreshUnread]
  );

  return (
    <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
