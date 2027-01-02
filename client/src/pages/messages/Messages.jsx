import "./messages.css";
import React, { useState, useEffect, useContext, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { ChatBubbleOutline } from "@mui/icons-material";
import moment from "moment";
import { AuthContext } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import OnlineUsers from "../../components/onlineUsers/OnlineUsers";
import Topbar from "../../components/topbar/Topbar";
import Sidebar from "../../components/sidebar/Sidebar";
import MessageBox from "../../components/messageBox/MessageBox";
import { useIsMobile } from "../../hooks/useMediaQuery";
import api from "../../api";

function Messages() {
  const isMobile = useIsMobile(960);
  const [openMenu, setOpenMenu] = useState(!isMobile);
  const [searchParams, setSearchParams] = useSearchParams();
  const { user: currentUser } = useContext(AuthContext);
  const { socket, connected, onlineUsers, refreshUnread } = useSocket();

  const [tab, setTab] = useState("chats"); // "chats" | "friends"
  const [conversations, setConversations] = useState([]);
  const [friendsList, setFriendsList] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setOpenMenu(!isMobile);
  }, [isMobile]);

  const loadConversations = useCallback(async () => {
    if (!currentUser || !currentUser._id) return;
    try {
      const res = await api.get("/api/messages/conversations");
      if (Array.isArray(res.data)) {
        setConversations(res.data);
      }
    } catch (err) {
      console.error("Failed to fetch conversations:", err.message);
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  const loadFriends = useCallback(async () => {
    if (!currentUser || !currentUser._id) return;
    try {
      const res = await api.get(`/api/user/friends/${currentUser._id}`);
      if (Array.isArray(res.data)) {
        setFriendsList(res.data);
      }
    } catch (err) {
      console.error("Failed to fetch friends:", err.message);
    }
  }, [currentUser]);

  useEffect(() => {
    loadConversations();
    loadFriends();
  }, [loadConversations, loadFriends]);

  const openChatWithUser = useCallback(async (targetUserId) => {
    if (!targetUserId || !currentUser || targetUserId === currentUser._id) return;
    setError("");
    try {
      const res = await api.post("/api/messages/conversations", {
        recipientId: targetUserId,
      });
      const conv = res.data;
      if (conv && conv._id) {
        setActiveConversation(conv);
        setConversations((prev) => {
          const without = prev.filter((c) => c._id !== conv._id);
          return [conv, ...without];
        });
        setTab("chats");
      }
    } catch (err) {
      const msg =
        (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
        "Could not open conversation";
      setError(typeof msg === "string" ? msg : "Could not open conversation");
    }
  }, [currentUser]);

  // Deep link support: /messages?user=<userId>
  const targetUserParam = searchParams.get("user");
  useEffect(() => {
    if (!targetUserParam || !currentUser) return;
    openChatWithUser(targetUserParam);
    setSearchParams({}, { replace: true });
  }, [targetUserParam, currentUser, openChatWithUser, setSearchParams]);

  // Live socket updates for conversation list
  useEffect(() => {
    if (!socket || !currentUser) return undefined;

    const handleNewMessage = ({ message }) => {
      if (!message || !message.conversationId) return;
      const isIncoming = message.senderId !== currentUser._id;
      const isOpen = activeConversation && activeConversation._id === message.conversationId;

      setConversations((prev) => {
        const idx = prev.findIndex((c) => c._id === message.conversationId);
        if (idx === -1) {
          loadConversations();
          return prev;
        }
        const existing = prev[idx];
        const updated = {
          ...existing,
          lastMessage: {
            text: message.text,
            senderId: message.senderId,
            createdAt: message.createdAt,
          },
          unreadCount:
            isIncoming && !isOpen ? (existing.unreadCount || 0) + 1 : isOpen ? 0 : existing.unreadCount || 0,
          updatedAt: message.createdAt,
        };
        const rest = prev.filter((c) => c._id !== message.conversationId);
        return [updated, ...rest];
      });
    };

    const handleMessagesRead = ({ conversationId, readerId }) => {
      if (!conversationId || readerId !== currentUser._id) return;
      setConversations((prev) =>
        prev.map((c) => (c._id === conversationId ? { ...c, unreadCount: 0 } : c))
      );
      refreshUnread();
    };

    const handleMessageDeleted = ({ conversationId, lastMessage }) => {
      if (!conversationId) return;
      setConversations((prev) =>
        prev.map((c) => (c._id === conversationId ? { ...c, lastMessage } : c))
      );
    };

    socket.on("message:new", handleNewMessage);
    socket.on("messages:read", handleMessagesRead);
    socket.on("message:deleted", handleMessageDeleted);

    return () => {
      socket.off("message:new", handleNewMessage);
      socket.off("messages:read", handleMessagesRead);
      socket.off("message:deleted", handleMessageDeleted);
    };
  }, [socket, currentUser, activeConversation, loadConversations, refreshUnread]);

  const handleSelectConversation = (conv) => {
    setActiveConversation(conv);
    setConversations((prev) =>
      prev.map((c) => (c._id === conv._id ? { ...c, unreadCount: 0 } : c))
    );
  };

  const handleConversationActivity = (conversationId, lastMessage) => {
    setConversations((prev) => {
      const idx = prev.findIndex((c) => c._id === conversationId);
      if (idx === -1) return prev;
      const updated = {
        ...prev[idx],
        lastMessage,
        unreadCount: 0,
        updatedAt: lastMessage.createdAt,
      };
      return [updated, ...prev.filter((c) => c._id !== conversationId)];
    });
  };

  return (
    <>
      <Topbar menu={openMenu} setmenu={setOpenMenu} />
      <div className="ib-layout">
        <Sidebar open={openMenu} onClose={() => isMobile && setOpenMenu(false)} />
        <main className="messages-page">
          <div className={`messages-container ${activeConversation ? "has-active-chat" : ""}`}>
            <aside className="friends-list-panel">
              <div className="friends-list-header">
                <h2>Messages</h2>
                <span className={`socket-status-chip ${connected ? "online" : "offline"}`}>
                  <span className="socket-status-dot" />
                  <span>{connected ? "Live" : "Connecting"}</span>
                </span>
              </div>

              <div className="messages-sidebar-tabs">
                <button
                  type="button"
                  className={`messages-tab-btn ${tab === "chats" ? "active" : ""}`}
                  onClick={() => setTab("chats")}
                >
                  Chats ({conversations.length})
                </button>
                <button
                  type="button"
                  className={`messages-tab-btn ${tab === "friends" ? "active" : ""}`}
                  onClick={() => setTab("friends")}
                >
                  Friends ({friendsList.length})
                </button>
              </div>

              {error && <div className="ib-error-banner" style={{ margin: "8px" }}>{error}</div>}

              <div className="friends-list-scroll">
                {tab === "chats" ? (
                  loading ? (
                    <div className="ib-empty-state">Loading chats...</div>
                  ) : conversations.length > 0 ? (
                    conversations.map((conv) => {
                      const peerOnline = onlineUsers.has(String(conv.peer._id));
                      const preview = conv.lastMessage?.text
                        ? `${conv.lastMessage.senderId === currentUser?._id ? "You: " : ""}${conv.lastMessage.text}`
                        : "Say hi to start chatting";
                      const timeLabel = conv.lastMessage?.createdAt
                        ? moment(conv.lastMessage.createdAt).fromNow(true)
                        : "";
                      return (
                        <OnlineUsers
                          key={conv._id}
                          user={conv.peer}
                          isOnline={peerOnline}
                          subtitle={preview}
                          timestamp={timeLabel}
                          unreadCount={conv.unreadCount || 0}
                          active={activeConversation?._id === conv._id}
                          handleClick={() => handleSelectConversation(conv)}
                        />
                      );
                    })
                  ) : (
                    <div className="ib-empty-state">
                      No conversations yet. Switch to <strong>Friends</strong> to start a chat.
                    </div>
                  )
                ) : friendsList.length > 0 ? (
                  friendsList.map((friend) => {
                    const isOnline = onlineUsers.has(String(friend._id));
                    return (
                      <OnlineUsers
                        key={friend._id}
                        user={friend}
                        isOnline={isOnline}
                        subtitle={isOnline ? "Online now" : "Tap to message"}
                        handleClick={() => openChatWithUser(friend._id)}
                      />
                    );
                  })
                ) : (
                  <div className="ib-empty-state">
                    Follow someone to start chatting with them.
                  </div>
                )}
              </div>
            </aside>

            <section className={`message-box-panel ${!activeConversation ? "center-align" : ""}`}>
              {activeConversation ? (
                <MessageBox
                  conversation={activeConversation}
                  onClose={() => setActiveConversation(null)}
                  onActivity={handleConversationActivity}
                />
              ) : (
                <div className="messages-empty-state">
                  <ChatBubbleOutline sx={{ fontSize: 44, opacity: 0.35 }} />
                  <p className="messages-empty-title">Your Messages</p>
                  <p className="messages-empty-sub">
                    Select a conversation or pick a friend to start chatting in real time.
                  </p>
                </div>
              )}
            </section>
          </div>
        </main>
      </div>
    </>
  );
}

export default Messages;
