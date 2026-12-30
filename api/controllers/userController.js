const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const User = require("../models/User");
const Follow = require("../models/Follow");
const Group = require("../models/Group");
const { toPublicUser, toPrivateUser } = require("../utils/sanitizeUser");
const { isValidObjectId, parsePagination, escapeRegex } = require("../utils/validation");

const ALLOWED_UPDATE_FIELDS = [
  "username",
  "desc",
  "city",
  "from",
  "relationship",
  "profilePicture",
  "coverPicture",
];

const updateUser = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json("Invalid user ID");
    }

    if (req.user.id !== req.params.id && !req.user.isAdmin) {
      return res.status(403).json("You can only update your own account");
    }

    const updates = {};
    for (const field of ALLOWED_UPDATE_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        updates[field] = req.body[field];
      }
    }

    if (req.body.password) {
      if (typeof req.body.password !== "string" || req.body.password.length < 6) {
        return res.status(400).json("Password must be at least 6 characters");
      }
      const salt = await bcrypt.genSalt(10);
      updates.password = await bcrypt.hash(req.body.password, salt);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json("No valid fields provided for update");
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!updatedUser) {
      return res.status(404).json("User not found");
    }

    return res.status(200).json(toPrivateUser(updatedUser));
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json("Username already taken");
    }
    console.error("Update user error:", err.message);
    return res.status(500).json("Failed to update account");
  }
};

const deleteUser = async (req, res) => {
  try {
    const targetId = req.params.id;
    if (!isValidObjectId(targetId)) {
      return res.status(400).json("Invalid user ID");
    }

    if (req.user.id !== targetId && !req.user.isAdmin) {
      return res.status(403).json("You can only delete your own account");
    }

    const deletedUser = await User.findByIdAndDelete(targetId);
    if (!deletedUser) {
      return res.status(404).json("User not found");
    }

    // Clean up follow edges and keep peer counters accurate
    const [followingEdges, followerEdges] = await Promise.all([
      Follow.find({ followerId: targetId }).select("followingId"),
      Follow.find({ followingId: targetId }).select("followerId"),
    ]);

    const followingIds = followingEdges.map((edge) => edge.followingId);
    const followerIds = followerEdges.map((edge) => edge.followerId);

    await Promise.all([
      Follow.deleteMany({ $or: [{ followerId: targetId }, { followingId: targetId }] }),
      followingIds.length > 0
        ? User.updateMany(
            { _id: { $in: followingIds }, followerCount: { $gt: 0 } },
            { $inc: { followerCount: -1 } }
          )
        : Promise.resolve(),
      followerIds.length > 0
        ? User.updateMany(
            { _id: { $in: followerIds }, followingCount: { $gt: 0 } },
            { $inc: { followingCount: -1 } }
          )
        : Promise.resolve(),
      Group.updateMany({ members: targetId }, { $pull: { members: targetId } }),
    ]);

    return res.status(200).json("Account has been deleted successfully");
  } catch (err) {
    console.error("Delete user error:", err.message);
    return res.status(500).json("Failed to delete account");
  }
};

const getUser = async (req, res) => {
  try {
    const { userId, username } = req.query;
    if (!userId && !username) {
      return res.status(400).json("userId or username query parameter is required");
    }

    let user = null;
    if (userId) {
      if (!isValidObjectId(userId)) {
        return res.status(400).json("Invalid user ID");
      }
      user = await User.findById(userId);
    } else {
      user = await User.findOne({ username: String(username).trim() });
    }

    if (!user) {
      return res.status(404).json("User not found");
    }

    const isSelf = req.user && req.user.id === user._id.toString();
    const payload = isSelf ? toPrivateUser(user) : toPublicUser(user);

    if (req.user && !isSelf) {
      const followEdge = await Follow.exists({
        followerId: req.user.id,
        followingId: user._id,
      });
      payload.isFollowing = Boolean(followEdge);
    }

    return res.status(200).json(payload);
  } catch (err) {
    console.error("Get user error:", err.message);
    return res.status(500).json("Failed to fetch user");
  }
};

const followUser = async (req, res) => {
  try {
    const targetId = req.params.id;
    const currentUserId = req.user.id;

    if (!isValidObjectId(targetId)) {
      return res.status(400).json("Invalid user ID");
    }
    if (currentUserId === targetId) {
      return res.status(403).json("You cannot follow yourself");
    }

    const targetUser = await User.findById(targetId).select("_id");
    if (!targetUser) {
      return res.status(404).json("User not found");
    }

    await Follow.create({ followerId: currentUserId, followingId: targetId });

    await Promise.all([
      User.findByIdAndUpdate(targetId, { $inc: { followerCount: 1 } }),
      User.findByIdAndUpdate(currentUserId, { $inc: { followingCount: 1 } }),
    ]);

    return res.status(200).json({ message: "User has been followed", isFollowing: true });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json("You already follow this user");
    }
    console.error("Follow error:", err.message);
    return res.status(500).json("Failed to follow user");
  }
};

const unfollowUser = async (req, res) => {
  try {
    const targetId = req.params.id;
    const currentUserId = req.user.id;

    if (!isValidObjectId(targetId)) {
      return res.status(400).json("Invalid user ID");
    }
    if (currentUserId === targetId) {
      return res.status(403).json("You cannot unfollow yourself");
    }

    const deleted = await Follow.findOneAndDelete({
      followerId: currentUserId,
      followingId: targetId,
    });

    if (!deleted) {
      return res.status(404).json("You do not follow this user");
    }

    await Promise.all([
      User.updateOne({ _id: targetId, followerCount: { $gt: 0 } }, { $inc: { followerCount: -1 } }),
      User.updateOne(
        { _id: currentUserId, followingCount: { $gt: 0 } },
        { $inc: { followingCount: -1 } }
      ),
    ]);

    return res.status(200).json({ message: "User has been unfollowed", isFollowing: false });
  } catch (err) {
    console.error("Unfollow error:", err.message);
    return res.status(500).json("Failed to unfollow user");
  }
};

const getFollowings = async (req, res) => {
  try {
    const userId = req.params.userId;
    if (!isValidObjectId(userId)) {
      return res.status(400).json("Invalid user ID");
    }

    const { limit, skip } = parsePagination(req.query);
    const edges = await Follow.find({ followerId: userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("followingId", "_id username profilePicture");

    const friendList = edges
      .map((edge) => edge.followingId)
      .filter(Boolean)
      .map((friend) => ({
        _id: friend._id,
        username: friend.username,
        profilePicture: friend.profilePicture || "",
      }));

    return res.status(200).json(friendList);
  } catch (err) {
    console.error("Get followings error:", err.message);
    return res.status(500).json("Failed to fetch followings");
  }
};

const getFollowers = async (req, res) => {
  try {
    const userId = req.params.userId;
    if (!isValidObjectId(userId)) {
      return res.status(400).json("Invalid user ID");
    }

    const { limit, skip } = parsePagination(req.query);
    const edges = await Follow.find({ followingId: userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("followerId", "_id username profilePicture");

    const followersList = edges
      .map((edge) => edge.followerId)
      .filter(Boolean)
      .map((follower) => ({
        _id: follower._id,
        username: follower.username,
        profilePicture: follower.profilePicture || "",
      }));

    return res.status(200).json(followersList);
  } catch (err) {
    console.error("Get followers error:", err.message);
    return res.status(500).json("Failed to fetch followers");
  }
};

const getFollowStatus = async (req, res) => {
  try {
    const targetId = req.params.userId;
    if (!isValidObjectId(targetId)) {
      return res.status(400).json("Invalid user ID");
    }

    const exists = await Follow.exists({
      followerId: req.user.id,
      followingId: targetId,
    });

    return res.status(200).json({ isFollowing: Boolean(exists) });
  } catch (err) {
    console.error("Follow status error:", err.message);
    return res.status(500).json("Failed to check follow status");
  }
};

// Get random user suggestions excluding self and already-followed users, scaled to network size
const getSuggestions = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const requestedLimit = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 6));

    const [totalUsers, followEdges] = await Promise.all([
      User.countDocuments(),
      Follow.find({ followerId: currentUserId }).select("followingId"),
    ]);

    const followingIds = followEdges.map((edge) => edge.followingId);
    const excludedObjectIds = [
      new mongoose.Types.ObjectId(currentUserId),
      ...followingIds.map((id) => new mongoose.Types.ObjectId(id.toString())),
    ];

    const candidateCount = await User.countDocuments({
      _id: { $nin: excludedObjectIds },
    });

    const sampleSize = Math.min(requestedLimit, candidateCount);
    const suggestions =
      sampleSize > 0
        ? await User.aggregate([
            { $match: { _id: { $nin: excludedObjectIds } } },
            { $sample: { size: sampleSize } },
            {
              $project: {
                _id: 1,
                username: 1,
                profilePicture: { $ifNull: ["$profilePicture", ""] },
                city: { $ifNull: ["$city", ""] },
                desc: { $ifNull: ["$desc", ""] },
                followerCount: { $ifNull: ["$followerCount", 0] },
              },
            },
          ])
        : [];

    return res.status(200).json({
      suggestions,
      totalUsers,
      candidateCount,
      followingCount: followingIds.length,
    });
  } catch (err) {
    console.error("Get suggestions error:", err.message);
    return res.status(500).json("Failed to fetch suggestions");
  }
};

// Search users by username, city, or bio
const searchUsers = async (req, res) => {
  try {
    const rawQuery = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!rawQuery) {
      return res.status(200).json([]);
    }

    const { limit, skip } = parsePagination(req.query, 10, 30);
    const regex = new RegExp(escapeRegex(rawQuery), "i");

    const users = await User.find({
      $or: [{ username: regex }, { city: regex }, { desc: regex }],
    })
      .select("_id username profilePicture coverPicture desc city from relationship followerCount followingCount createdAt")
      .sort({ followerCount: -1, username: 1 })
      .skip(skip)
      .limit(limit);

    let followingSet = new Set();
    if (req.user && users.length > 0) {
      const edges = await Follow.find({
        followerId: req.user.id,
        followingId: { $in: users.map((u) => u._id) },
      }).select("followingId");
      followingSet = new Set(edges.map((e) => e.followingId.toString()));
    }

    const payload = users.map((u) => {
      const pub = toPublicUser(u);
      if (req.user) {
        pub.isFollowing = followingSet.has(u._id.toString());
        pub.isSelf = u._id.toString() === req.user.id;
      }
      return pub;
    });

    return res.status(200).json(payload);
  } catch (err) {
    console.error("Search users error:", err.message);
    return res.status(500).json("Failed to search users");
  }
};

module.exports = {
  updateUser,
  deleteUser,
  getUser,
  followUser,
  unfollowUser,
  getFollowings,
  getFollowers,
  getFollowStatus,
  getSuggestions,
  searchUsers,
};
