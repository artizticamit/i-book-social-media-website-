const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const User = require("../models/User");
const { isValidObjectId } = require("../utils/validation");
const {
  getIO,
  isUserOnline,
  getOrCreateConversationDoc,
  formatMessage,
  persistAndEmitMessage,
  markConversationAsRead,
} = require("../socket");

const getUnreadCount = (conv, userId) => {
  if (!conv || !conv.unreadCounts) return 0;
  if (conv.unreadCounts instanceof Map) {
    return conv.unreadCounts.get(String(userId)) || 0;
  }
  return conv.unreadCounts[String(userId)] || 0;
};

const enrichConversations = async (conversations, viewerId) => {
  if (!conversations.length) return [];

  const peerIds = new Set();
  for (const conv of conversations) {
    for (const m of conv.members || []) {
      const idStr = m.toString();
      if (idStr !== String(viewerId)) {
        peerIds.add(idStr);
      }
    }
  }

  const users = await User.find({ _id: { $in: Array.from(peerIds) } }).select(
    "_id username profilePicture"
  );
  const userMap = new Map();
  for (const u of users) {
    userMap.set(u._id.toString(), {
      _id: u._id.toString(),
      username: u.username,
      profilePicture: u.profilePicture || "",
    });
  }

  return conversations
    .map((conv) => {
      const peerIdObj = (conv.members || []).find((m) => m.toString() !== String(viewerId));
      const peerId = peerIdObj ? peerIdObj.toString() : null;
      const peer = peerId ? userMap.get(peerId) || null : null;
      if (!peer) return null;

      return {
        _id: conv._id.toString(),
        peer,
        isOnline: isUserOnline(peerId),
        lastMessage:
          conv.lastMessage && conv.lastMessage.createdAt
            ? {
                text: conv.lastMessage.text || "",
                senderId: conv.lastMessage.senderId ? conv.lastMessage.senderId.toString() : null,
                createdAt: conv.lastMessage.createdAt,
              }
            : null,
        unreadCount: getUnreadCount(conv, viewerId),
        updatedAt: conv.updatedAt,
      };
    })
    .filter(Boolean);
};

// List current user's conversations sorted by latest activity
const listConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find({ members: req.user.id }).sort({
      updatedAt: -1,
    });
    const enriched = await enrichConversations(conversations, req.user.id);
    return res.status(200).json(enriched);
  } catch (err) {
    console.error("List conversations error:", err.message);
    return res.status(500).json("Failed to load conversations");
  }
};

// Get or create a 1:1 conversation with another user
const getOrCreateConversation = async (req, res) => {
  try {
    const recipientId = typeof req.body.recipientId === "string" ? req.body.recipientId.trim() : "";
    if (!isValidObjectId(recipientId)) {
      return res.status(400).json("Invalid recipient ID");
    }
    if (recipientId === req.user.id) {
      return res.status(400).json("You cannot start a conversation with yourself");
    }

    const recipient = await User.findById(recipientId).select("_id username profilePicture");
    if (!recipient) {
      return res.status(404).json("User not found");
    }

    const conv = await getOrCreateConversationDoc(req.user.id, recipientId);
    const [enriched] = await enrichConversations([conv], req.user.id);
    return res.status(200).json(enriched);
  } catch (err) {
    console.error("Create conversation error:", err.message);
    return res.status(500).json("Failed to open conversation");
  }
};

// Fetch paginated messages inside a conversation (oldest -> newest)
const getConversationMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    if (!isValidObjectId(conversationId)) {
      return res.status(400).json("Invalid conversation ID");
    }

    const conversation = await Conversation.findById(conversationId).select("members");
    if (!conversation) {
      return res.status(404).json("Conversation not found");
    }
    const isMember = conversation.members.some((m) => m.toString() === req.user.id);
    if (!isMember) {
      return res.status(403).json("You are not a participant in this conversation");
    }

    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 40));
    const filter = { conversationId: conversation._id };
    if (req.query.before) {
      const beforeDate = new Date(req.query.before);
      if (!Number.isNaN(beforeDate.getTime())) {
        filter.createdAt = { $lt: beforeDate };
      }
    }

    const docs = await Message.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1);

    const hasMore = docs.length > limit;
    const pageDocs = hasMore ? docs.slice(0, limit) : docs;
    pageDocs.reverse();

    return res.status(200).json({
      messages: pageDocs.map(formatMessage),
      hasMore,
    });
  } catch (err) {
    console.error("Get messages error:", err.message);
    return res.status(500).json("Failed to load messages");
  }
};

// Send a message (REST endpoint, also emits over Socket.IO)
const sendMessage = async (req, res) => {
  try {
    const message = await persistAndEmitMessage({
      senderId: req.user.id,
      conversationId: req.params.conversationId,
      text: req.body.text,
    });
    return res.status(201).json(message);
  } catch (err) {
    const status = err.status || 500;
    if (status === 500) {
      console.error("Send message error:", err.message);
    }
    return res.status(status).json(err.message || "Failed to send message");
  }
};

// Mark a conversation's incoming messages as read
const markRead = async (req, res) => {
  try {
    const result = await markConversationAsRead({
      conversationId: req.params.conversationId,
      readerId: req.user.id,
    });
    return res.status(200).json(result);
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json(err.message || "Failed to mark messages as read");
  }
};

// Delete your own message and keep lastMessage accurate
const deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    if (!isValidObjectId(messageId)) {
      return res.status(400).json("Invalid message ID");
    }

    const msg = await Message.findById(messageId);
    if (!msg) {
      return res.status(404).json("Message not found");
    }
    if (msg.senderId.toString() !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json("You can only delete your own messages");
    }

    const conversationId = msg.conversationId.toString();
    const recipientId = msg.recipientId.toString();
    const senderId = msg.senderId.toString();
    const wasUnread = !msg.readAt;

    await msg.deleteOne();

    const latest = await Message.findOne({ conversationId }).sort({ createdAt: -1 });
    const update = {
      $set: {
        lastMessage: latest
          ? {
              text: latest.text,
              senderId: latest.senderId,
              createdAt: latest.createdAt,
            }
          : { text: "", senderId: null, createdAt: null },
      },
    };
    if (wasUnread) {
      update.$inc = { [`unreadCounts.${recipientId}`]: -1 };
    }
    const updatedConv = await Conversation.findByIdAndUpdate(conversationId, update, { new: true });
    if (updatedConv && getUnreadCount(updatedConv, recipientId) < 0) {
      await Conversation.findByIdAndUpdate(conversationId, {
        $set: { [`unreadCounts.${recipientId}`]: 0 },
      });
    }

    const io = getIO();
    if (io) {
      const payload = {
        conversationId,
        messageId,
        lastMessage: latest
          ? {
              text: latest.text,
              senderId: latest.senderId.toString(),
              createdAt: latest.createdAt,
            }
          : null,
      };
      io.to(`user:${senderId}`).emit("message:deleted", payload);
      io.to(`user:${recipientId}`).emit("message:deleted", payload);
    }

    return res.status(200).json({ message: "Message deleted", messageId });
  } catch (err) {
    console.error("Delete message error:", err.message);
    return res.status(500).json("Failed to delete message");
  }
};

// Total unread message count across all conversations for current user
const getTotalUnreadCount = async (req, res) => {
  try {
    const conversations = await Conversation.find({ members: req.user.id }).select("unreadCounts");
    let totalUnread = 0;
    for (const conv of conversations) {
      totalUnread += Math.max(0, getUnreadCount(conv, req.user.id));
    }
    return res.status(200).json({ totalUnread });
  } catch (err) {
    console.error("Unread count error:", err.message);
    return res.status(500).json("Failed to fetch unread count");
  }
};

module.exports = {
  listConversations,
  getOrCreateConversation,
  getConversationMessages,
  sendMessage,
  markRead,
  deleteMessage,
  getTotalUnreadCount,
};
