import "./messageBox.css";
import React, { useContext, useEffect, useRef, useState, useCallback } from "react";
import { ArrowBack, Send, Done, DoneAll, DeleteOutline } from "@mui/icons-material";
import { CircularProgress } from "@mui/material";
import { Link } from "react-router-dom";
import moment from "moment";
import { AuthContext } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import api, { getMediaUrl, DEFAULT_AVATAR, handleAvatarError } from "../../api";

function MessageBox({ conversation, onClose, onActivity }) {
  const { user: currentUser } = useContext(AuthContext);
  const { socket, connected, onlineUsers, refreshUnread } = useSocket();

  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [peerTyping, setPeerTyping] = useState(false);

  const endRef = useRef(null);
  const typingTimerRef = useRef(null);
  const isTypingSentRef = useRef(false);
  const peerTypingTimeoutRef = useRef(null);

  const peer = conversation?.peer || {};
  const peerOnline = peer._id ? onlineUsers.has(String(peer._id)) : false;
  const conversationId = conversation?._id;

  const scrollToBottom = useCallback((behavior = "smooth") => {
    if (endRef.current) {
      endRef.current.scrollIntoView({ behavior, block: "end" });
    }
  }, []);

  const markAsRead = useCallback(async () => {
    if (!conversationId) return;
    if (socket && connected) {
      socket.emit("messages:read", { conversationId });
    } else {
      try {
        await api.put(`/api/messages/conversations/${conversationId}/read`);
      } catch (err) {
        // Ignore transient read sync errors
      }
    }
    refreshUnread();
  }, [conversationId, socket, connected, refreshUnread]);

  // Initial load of conversation messages
  useEffect(() => {
    if (!conversationId) return undefined;

    let cancelled = false;
    setLoading(true);
    setError("");
    setPeerTyping(false);

    const loadHistory = async () => {
      try {
        const res = await api.get(
          `/api/messages/conversations/${conversationId}/messages?limit=40`
        );
        if (!cancelled && res.data) {
          setMessages(Array.isArray(res.data.messages) ? res.data.messages : []);
          setHasMore(Boolean(res.data.hasMore));
          setTimeout(() => scrollToBottom("auto"), 40);
          markAsRead();
        }
      } catch (err) {
        if (!cancelled) {
          setError("Failed to load messages");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [conversationId, markAsRead, scrollToBottom]);

  // Live Socket.IO event listeners scoped to active conversation
  useEffect(() => {
    if (!socket || !conversationId || !currentUser) return undefined;

    const handleNewMessage = ({ message }) => {
      if (!message || message.conversationId !== conversationId) return;
      setMessages((prev) => {
        if (prev.some((m) => m._id === message._id)) return prev;
        return [...prev, message];
      });
      setPeerTyping(false);
      setTimeout(() => scrollToBottom("smooth"), 30);

      if (message.senderId !== currentUser._id) {
        markAsRead();
      }
    };

    const handleRead = ({ conversationId: cid, readerId, readAt }) => {
      if (cid !== conversationId || readerId === currentUser._id) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.senderId === currentUser._id && !m.readAt ? { ...m, readAt } : m
        )
      );
    };

    const handleDeleted = ({ conversationId: cid, messageId }) => {
      if (cid !== conversationId) return;
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
    };

    const handleTypingStart = ({ conversationId: cid, userId }) => {
      if (String(userId) !== String(peer._id)) return;
      if (cid && cid !== conversationId) return;
      setPeerTyping(true);
      clearTimeout(peerTypingTimeoutRef.current);
      peerTypingTimeoutRef.current = setTimeout(() => setPeerTyping(false), 3500);
    };

    const handleTypingStop = ({ conversationId: cid, userId }) => {
      if (String(userId) !== String(peer._id)) return;
      if (cid && cid !== conversationId) return;
      clearTimeout(peerTypingTimeoutRef.current);
      setPeerTyping(false);
    };

    socket.on("message:new", handleNewMessage);
    socket.on("messages:read", handleRead);
    socket.on("message:deleted", handleDeleted);
    socket.on("typing:start", handleTypingStart);
    socket.on("typing:stop", handleTypingStop);

    return () => {
      socket.off("message:new", handleNewMessage);
      socket.off("messages:read", handleRead);
      socket.off("message:deleted", handleDeleted);
      socket.off("typing:start", handleTypingStart);
      socket.off("typing:stop", handleTypingStop);
      clearTimeout(peerTypingTimeoutRef.current);
    };
  }, [socket, conversationId, currentUser, peer._id, markAsRead, scrollToBottom]);

  // Ensure typing:stop is sent on unmount / conversation switch
  useEffect(() => {
    return () => {
      clearTimeout(typingTimerRef.current);
      if (isTypingSentRef.current && socket && peer._id) {
        socket.emit("typing:stop", { conversationId, recipientId: peer._id });
        isTypingSentRef.current = false;
      }
    };
  }, [socket, conversationId, peer._id]);

  const emitTypingStop = () => {
    clearTimeout(typingTimerRef.current);
    if (isTypingSentRef.current && socket && peer._id) {
      socket.emit("typing:stop", { conversationId, recipientId: peer._id });
      isTypingSentRef.current = false;
    }
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setText(val);

    if (!socket || !connected || !peer._id) return;
    if (!val.trim()) {
      emitTypingStop();
      return;
    }

    if (!isTypingSentRef.current) {
      socket.emit("typing:start", { conversationId, recipientId: peer._id });
      isTypingSentRef.current = true;
    }

    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      emitTypingStop();
    }, 1800);
  };

  const handleLoadOlder = async () => {
    if (!hasMore || loadingOlder || messages.length === 0) return;
    setLoadingOlder(true);
    try {
      const oldest = messages[0].createdAt;
      const res = await api.get(
        `/api/messages/conversations/${conversationId}/messages?limit=40&before=${encodeURIComponent(oldest)}`
      );
      if (res.data) {
        const older = Array.isArray(res.data.messages) ? res.data.messages : [];
        setMessages((prev) => {
          const existingIds = new Set(prev.map((m) => m._id));
          return [...older.filter((m) => !existingIds.has(m._id)), ...prev];
        });
        setHasMore(Boolean(res.data.hasMore));
      }
    } catch (err) {
      setError("Failed to load earlier messages");
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending || !conversationId) return;

    setSending(true);
    setError("");
    emitTypingStop();

    const finishSuccess = (savedMsg) => {
      setText("");
      setMessages((prev) =>
        prev.some((m) => m._id === savedMsg._id) ? prev : [...prev, savedMsg]
      );
      if (typeof onActivity === "function") {
        onActivity(conversationId, {
          text: savedMsg.text,
          senderId: savedMsg.senderId,
          createdAt: savedMsg.createdAt,
        });
      }
      setTimeout(() => scrollToBottom("smooth"), 30);
    };

    try {
      if (socket && connected) {
        await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error("timeout")), 5000);
          socket.emit(
            "message:send",
            { conversationId, recipientId: peer._id, text: trimmed },
            (resp) => {
              clearTimeout(timeout);
              if (resp && resp.ok && resp.message) {
                finishSuccess(resp.message);
                resolve();
              } else {
                reject(new Error((resp && resp.error) || "Failed to send message"));
              }
            }
          );
        });
      } else {
        const res = await api.post(
          `/api/messages/conversations/${conversationId}/messages`,
          { text: trimmed }
        );
        finishSuccess(res.data);
      }
    } catch (err) {
      setError(err.message || "Could not send message");
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (msgId) => {
    try {
      await api.delete(`/api/messages/${msgId}`);
      setMessages((prev) => prev.filter((m) => m._id !== msgId));
    } catch (err) {
      setError("Could not delete message");
    }
  };

  return (
    <div className="messagebox-container">
      <header className="show-user">
        <div className="show-user-left">
          <button
            type="button"
            className="ib-modal-close"
            onClick={onClose}
            aria-label="Back to conversations"
          >
            <ArrowBack fontSize="small" />
          </button>
          <Link to={`/profile/${peer.username}`} className="show-user-link">
            <div className="show-user-avatar-wrap">
              <img
                src={getMediaUrl(peer.profilePicture, DEFAULT_AVATAR)}
                alt={peer.username}
                className="show-user-avatar"
                referrerPolicy="no-referrer"
                onError={handleAvatarError}
              />
              {peerOnline && <span className="show-user-online-dot" />}
            </div>
            <div className="show-user-meta">
              <span className="show-user-name">{peer.username}</span>
              <span className={`show-user-status ${peerOnline ? "online" : ""}`}>
                {peerTyping ? "Typing..." : peerOnline ? "Online" : "Offline"}
              </span>
            </div>
          </Link>
        </div>
      </header>

      <div className="chatting-box">
        {hasMore && (
          <div className="chat-load-more">
            <button
              type="button"
              className="ib-btn ib-btn-secondary ib-btn-sm"
              disabled={loadingOlder}
              onClick={handleLoadOlder}
            >
              {loadingOlder ? "Loading..." : "Load earlier messages"}
            </button>
          </div>
        )}

        {loading ? (
          <div className="chat-center-state">
            <CircularProgress size={26} />
          </div>
        ) : messages.length === 0 ? (
          <div className="chat-center-state">
            No messages yet. Say hi to <strong>{peer.username}</strong>!
          </div>
        ) : (
          <div className="chat-messages-list">
            {messages.map((msg) => {
              const isMine = msg.senderId === currentUser?._id;
              return (
                <div
                  key={msg._id}
                  className={`chat-row ${isMine ? "mine" : "theirs"}`}
                >
                  {isMine && (
                    <button
                      type="button"
                      className="chat-delete-btn"
                      title="Delete message"
                      aria-label="Delete message"
                      onClick={() => handleDeleteMessage(msg._id)}
                    >
                      <DeleteOutline sx={{ fontSize: 15 }} />
                    </button>
                  )}

                  <div className={`chat-bubble ${isMine ? "mine" : "theirs"}`}>
                    <p className="chat-bubble-text">{msg.text}</p>
                    <div className="chat-bubble-meta">
                      <span>{moment(msg.createdAt).format("h:mm A")}</span>
                      {isMine &&
                        (msg.readAt ? (
                          <DoneAll
                            sx={{ fontSize: 14 }}
                            className="chat-receipt read"
                            titleAccess={`Read ${moment(msg.readAt).fromNow()}`}
                          />
                        ) : (
                          <Done
                            sx={{ fontSize: 14 }}
                            className="chat-receipt"
                            titleAccess="Sent"
                          />
                        ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {peerTyping && (
          <div className="chat-row theirs">
            <div className="chat-bubble theirs typing-bubble" aria-label="Typing">
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {error && <div className="chat-error-bar">{error}</div>}

      <form className="message-input" onSubmit={handleSend}>
        <input
          className="ib-input message-input-text-box"
          type="text"
          value={text}
          onChange={handleInputChange}
          placeholder={`Message ${peer.username || ""}...`}
          maxLength={2000}
          autoFocus
        />
        <button
          type="submit"
          className="ib-btn ib-btn-primary message-send-btn"
          disabled={sending || !text.trim()}
          aria-label="Send message"
        >
          <Send fontSize="small" />
          <span className="message-send-label">Send</span>
        </button>
      </form>
    </div>
  );
}

export default MessageBox;
