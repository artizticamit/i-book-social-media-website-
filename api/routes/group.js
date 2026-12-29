const router = require("express").Router();
const groupMethod = require("../controllers/groupController");
const { verifyToken } = require("../middleware/auth");

// Create a group
router.post("/", verifyToken, groupMethod.createGroup);

// Specific routes must come before /:groupId
router.get("/groups/:userId", verifyToken, groupMethod.getGroupList);

// Group actions
router.get("/:groupId/members", verifyToken, groupMethod.getMembersList);
router.put("/:groupId/join", verifyToken, groupMethod.joinGroup);
router.put("/:groupId/leave", verifyToken, groupMethod.leaveGroup);

// Single group
router.get("/:groupId", verifyToken, groupMethod.getGroup);
router.delete("/:groupId", verifyToken, groupMethod.deleteGroup);

module.exports = router;
