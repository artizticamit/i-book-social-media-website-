const router = require("express").Router();
const postMethod = require("../controllers/postController");
const { verifyToken, optionalAuth } = require("../middleware/auth");

// Specific routes must come before /:id
router.get("/search", verifyToken, postMethod.searchPosts);
router.get("/timeline/:userId", verifyToken, postMethod.getTimeline);
router.get("/profile/:username", optionalAuth, postMethod.getUserPosts);
router.get("/savedposts/:userId", verifyToken, postMethod.getsavedposts);
router.put("/comment/:postId", verifyToken, postMethod.createComment);
router.get("/:postId/comments", optionalAuth, postMethod.getComments);
router.put("/:postId/comment/:commentId", verifyToken, postMethod.updateComment);
router.delete("/:postId/comment/:commentId", verifyToken, postMethod.deleteComment);
router.get("/:postId/comment/:commentId/replies", optionalAuth, postMethod.getReplies);
router.post("/:postId/comment/:commentId/reply", verifyToken, postMethod.createReply);
router.put("/:postId/comment/:commentId/reply/:replyId", verifyToken, postMethod.updateReply);
router.delete("/:postId/comment/:commentId/reply/:replyId", verifyToken, postMethod.deleteReply);

// Create a post
router.post("/", verifyToken, postMethod.createPostHandler);

// Save / unsave / check saved status
router.post("/:postId/save", verifyToken, postMethod.savePost);
router.post("/:postId/unsave", verifyToken, postMethod.unsavePost);
router.get("/:postId/issaved/:userId", verifyToken, postMethod.isSaved);

// Like or unlike a post
router.put("/:id/like", verifyToken, postMethod.likeHandler);

// Single post CRUD
router.get("/:id", optionalAuth, postMethod.getPost);
router.put("/:id", verifyToken, postMethod.updatePostHandler);
router.delete("/:id", verifyToken, postMethod.deletePostHandler);

module.exports = router;
