const router = require("express").Router();
const messageController = require("../controllers/messageController");
const { verifyToken } = require("../middleware/auth");

router.get("/unread-count", verifyToken, messageController.getTotalUnreadCount);
router.get("/conversations", verifyToken, messageController.listConversations);
router.post("/conversations", verifyToken, messageController.getOrCreateConversation);
router.get("/conversations/:conversationId/messages", verifyToken, messageController.getConversationMessages);
router.post("/conversations/:conversationId/messages", verifyToken, messageController.sendMessage);
router.put("/conversations/:conversationId/read", verifyToken, messageController.markRead);
router.delete("/:messageId", verifyToken, messageController.deleteMessage);

module.exports = router;
