const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const User = require("./models/User");
const Conversation = require("./models/Conversation");
const Message = require("./models/Message");
const { isValidObjectId } = require("./utils/validation");

let ioInstance = null;
// Map<userId, Set<socketId>> so multi-tab sessions track online status accurately
const onlineSockets = new Map();

const getIO = () => ioInstance;

const getOnlineUserIds = () => Array.from(onlineSockets.keys());

const isUserOnline = (userId) => onlineSockets.has(String(userId));

const makeMemberKey = (a, b) => [String(a), String(b)].sort().join("_");

const getOrCreateConversationDoc = async (userA, userB) => {
  const memberKey = makeMemberKey(userA, userB);
  const existing = await Conversation.findOne({ memberKey });
  if (existing) return existing;
  try {
    return await Conversation.create({
      members: [userA, userB],
      memberKey,
      unreadCounts: {
        [String(userA)]: 0,
        [String(userB)]: 0,
      },
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return Conversation.findOne({ memberKey });
    }
    throw err;
  }
};

const formatMessage = (doc) => ({
  _id: doc._id.toString(),
  conversationId: doc.conversationId.toString(),
  senderId: doc.senderId.toString(),
  recipientId: doc.recipientId.toString(),
  text: doc.text,
  readAt: doc.readAt || null,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

const persistAndEmitMessage = async ({ senderId, recipientId, conversationId, text }) => {
  const trimmed = typeof text === "string" ? text.trim() : "";
  if (!trimmed) {
    const err = new Error("Message cannot be empty");
    err.status = 400;
    throw err;
  }
  if (trimmed.length > 2000) {
    const err = new Error("Message must be 2000 characters or fewer");
    err.status = 400;
    throw err;
  }

  let conversation = null;
  let resolvedRecipientId = recipientId ? String(recipientId) : null;

  if (conversationId) {
    if (!isValidObjectId(String(conversationId))) {
      const err = new Error("Invalid conversation ID");
      err.status = 400;
      throw err;
    }
    conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      const err = new Error("Conversation not found");
      err.status = 404;
      throw err;
    }
    const memberStrings = conversation.members.map((id) => id.toString());
    if (!memberStrings.includes(String(senderId))) {
      const err = new Error("You are not a participant in this conversation");
      err.status = 403;
      throw err;
    }
    resolvedRecipientId = memberStrings.find((id) => id !== String(senderId));
  } else {
    if (!resolvedRecipientId || !isValidObjectId(resolvedRecipientId)) {
      const err = new Error("Valid recipient ID is required");
      err.status = 400;
      throw err;
    }
    if (resolvedRecipientId === String(senderId)) {
      const err = new Error("You cannot message yourself");
      err.status = 400;
      throw err;
    }
    const recipientExists = await User.exists({ _id: resolvedRecipientId });
    if (!recipientExists) {
      const err = new Error("Recipient not found");
      err.status = 404;
      throw err;
    }
    conversation = await getOrCreateConversationDoc(senderId, resolvedRecipientId);
  }

  if (!resolvedRecipientId) {
    const err = new Error("Recipient not found");
    err.status = 400;
    throw err;
  }

  const savedMessage = await Message.create({
    conversationId: conversation._id,
    senderId,
    recipientId: resolvedRecipientId,
    text: trimmed,
  });

  await Conversation.findByIdAndUpdate(conversation._id, {
    $set: {
      lastMessage: {
        text: trimmed,
        senderId,
        createdAt: savedMessage.createdAt,
      },
      [`unreadCounts.${senderId}`]: 0,
    },
    $inc: {
      [`unreadCounts.${resolvedRecipientId}`]: 1,
    },
  });

  const messagePayload = formatMessage(savedMessage);

  if (ioInstance) {
    const senderUser = await User.findById(senderId).select("_id username profilePicture");
    const eventPayload = {
      message: messagePayload,
      sender: senderUser
        ? {
            _id: senderUser._id.toString(),
            username: senderUser.username,
            profilePicture: senderUser.profilePicture || "",
          }
        : null,
    };
    ioInstance.to(`user:${resolvedRecipientId}`).emit("message:new", eventPayload);
    ioInstance.to(`user:${senderId}`).emit("message:new", eventPayload);
  }

  return messagePayload;
};

const markConversationAsRead = async ({ conversationId, readerId }) => {
  if (!isValidObjectId(String(conversationId))) {
    const err = new Error("Invalid conversation ID");
    err.status = 400;
    throw err;
  }

  const conversation = await Conversation.findById(conversationId);
  if (!conversation) {
    const err = new Error("Conversation not found");
    err.status = 404;
    throw err;
  }

  const memberStrings = conversation.members.map((id) => id.toString());
  if (!memberStrings.includes(String(readerId))) {
    const err = new Error("Forbidden");
    err.status = 403;
    throw err;
  }

  const peerId = memberStrings.find((id) => id !== String(readerId));
  const readAt = new Date();

  await Promise.all([
    Message.updateMany(
      {
        conversationId: conversation._id,
        recipientId: readerId,
        readAt: null,
      },
      { $set: { readAt } }
    ),
    Conversation.findByIdAndUpdate(conversation._id, {
      $set: { [`unreadCounts.${readerId}`]: 0 },
    }),
  ]);

  if (ioInstance && peerId) {
    const payload = {
      conversationId: conversation._id.toString(),
      readerId: String(readerId),
      readAt,
    };
    ioInstance.to(`user:${peerId}`).emit("messages:read", payload);
    ioInstance.to(`user:${readerId}`).emit("messages:read", payload);
  }

  return { conversationId: conversation._id.toString(), readAt };
};

const initSocket = (httpServer, allowedOrigins) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (!token || typeof token !== "string") {
        return next(new Error("Authentication required"));
      }
      const decoded = jwt.verify(token, process.env.SECRET_KEY);
      if (!decoded || !decoded._id) {
        return next(new Error("Invalid token"));
      }
      const user = await User.findById(decoded._id).select("_id username profilePicture");
      if (!user) {
        return next(new Error("User not found"));
      }
      socket.user = {
        id: user._id.toString(),
        username: user.username,
        profilePicture: user.profilePicture || "",
      };
      return next();
    } catch (err) {
      return next(new Error("Invalid or expired token"));
    }
  });

  ioInstance.on("connection", (socket) => {
    const userId = socket.user.id;
    socket.join(`user:${userId}`);

    let sockets = onlineSockets.get(userId);
    const wasOffline = !sockets || sockets.size === 0;
    if (!sockets) {
      sockets = new Set();
      onlineSockets.set(userId, sockets);
    }
    sockets.add(socket.id);

    // Send full online list to the connecting socket
    socket.emit("presence:list", getOnlineUserIds());

    if (wasOffline) {
      socket.broadcast.emit("presence:online", { userId });
    }

    socket.on("message:send", async (payload, callback) => {
      try {
        const message = await persistAndEmitMessage({
          senderId: userId,
          recipientId: payload && payload.recipientId,
          conversationId: payload && payload.conversationId,
          text: payload && payload.text,
        });
        if (typeof callback === "function") {
          callback({ ok: true, message });
        }
      } catch (err) {
        if (typeof callback === "function") {
          callback({ ok: false, error: err.message || "Failed to send message" });
        }
      }
    });

    socket.on("typing:start", (payload) => {
      if (!payload || !payload.recipientId || !isValidObjectId(String(payload.recipientId))) {
        return;
      }
      ioInstance.to(`user:${payload.recipientId}`).emit("typing:start", {
        conversationId: payload.conversationId ? String(payload.conversationId) : null,
        userId,
        username: socket.user.username,
      });
    });

    socket.on("typing:stop", (payload) => {
      if (!payload || !payload.recipientId || !isValidObjectId(String(payload.recipientId))) {
        return;
      }
      ioInstance.to(`user:${payload.recipientId}`).emit("typing:stop", {
        conversationId: payload.conversationId ? String(payload.conversationId) : null,
        userId,
      });
    });

    socket.on("messages:read", async (payload, callback) => {
      try {
        if (!payload || !payload.conversationId) return;
        const result = await markConversationAsRead({
          conversationId: payload.conversationId,
          readerId: userId,
        });
        if (typeof callback === "function") {
          callback({ ok: true, ...result });
        }
      } catch (err) {
        if (typeof callback === "function") {
          callback({ ok: false, error: err.message || "Failed to mark read" });
        }
      }
    });

    socket.on("disconnect", () => {
      const userSockets = onlineSockets.get(userId);
      if (!userSockets) return;
      userSockets.delete(socket.id);
      if (userSockets.size === 0) {
        onlineSockets.delete(userId);
        socket.broadcast.emit("presence:offline", { userId });
      }
    });
  });

  return ioInstance;
};

module.exports = {
  initSocket,
  getIO,
  getOnlineUserIds,
  isUserOnline,
  makeMemberKey,
  getOrCreateConversationDoc,
  formatMessage,
  persistAndEmitMessage,
  markConversationAsRead,
};
