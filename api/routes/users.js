const router = require("express").Router();
const userController = require("../controllers/userController");
const { verifyToken, optionalAuth } = require("../middleware/auth");

// Specific paths must come before /:id
router.get("/suggestions", verifyToken, userController.getSuggestions);
router.get("/search", verifyToken, userController.searchUsers);
router.get("/friends/:userId", optionalAuth, userController.getFollowings);
router.get("/:userId/followings", optionalAuth, userController.getFollowings);
router.get("/:userId/followers", optionalAuth, userController.getFollowers);
router.get("/:userId/follow-status", verifyToken, userController.getFollowStatus);

// Get a user (public profile, or private if self)
router.get("/", optionalAuth, userController.getUser);

// Update user
router.put("/:id", verifyToken, userController.updateUser);

// Delete user
router.delete("/:id", verifyToken, userController.deleteUser);

// Follow / unfollow a user
router.put("/:id/follow", verifyToken, userController.followUser);
router.put("/:id/unfollow", verifyToken, userController.unfollowUser);

module.exports = router;