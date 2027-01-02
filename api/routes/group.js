const router = require("express").Router();
const groupMethod = require("../controllers/groupController");
const { verifyToken } = require("../middleware/auth");

// Create a group
router.post("/", verifyToken, groupMethod.createGroup);

// Specific routes must come before /:groupId
router.get("/discover", verifyToken, groupMethod.discoverGroups);
router.get("/search", verifyToken, groupMethod.searchGroups);
router.get("/groups/:userId", verifyToken, groupMethod.getGroupList);

// Group actions
router.get("/:groupId/members", verifyToken, groupMethod.getMembersList);
router.get("/:groupId/posts", verifyToken, groupMethod.getGroupPosts);
router.post("/:groupId/posts", verifyToken, groupMethod.createGroupPost);
router.put("/:groupId/join", verifyToken, groupMethod.joinGroup);
router.put("/:groupId/leave", verifyToken, groupMethod.leaveGroup);

// Single group
router.get("/:groupId", verifyToken, groupMethod.getGroup);
router.put("/:groupId", verifyToken, groupMethod.updateGroup);
router.delete("/:groupId", verifyToken, groupMethod.deleteGroup);

module.exports = router;
