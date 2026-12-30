const Group = require("../models/Group");
const Post = require("../models/Post");
const User = require("../models/User");
const { toPublicUser } = require("../utils/sanitizeUser");
const { isValidObjectId, parsePagination, escapeRegex } = require("../utils/validation");
const { enrichPosts } = require("./postController");

// Create a group
const createGroup = async (req, res) => {
  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const desc = typeof req.body.desc === "string" ? req.body.desc.trim() : "";

    if (!name || name.length < 2) {
      return res.status(400).json("Group name must be at least 2 characters");
    }

    const userId = req.user.id;
    const newGroup = new Group({
      name,
      desc,
      admin: userId,
      members: [userId],
    });

    const savedGroup = await newGroup.save();
    await User.findByIdAndUpdate(userId, { $addToSet: { groups: savedGroup._id } });

    return res.status(201).json(savedGroup);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json("A group with this name already exists");
    }
    console.error("Create group error:", err.message);
    return res.status(500).json("Failed to create group");
  }
};

// Get a group
const getGroup = async (req, res) => {
  try {
    const { groupId } = req.params;
    if (!isValidObjectId(groupId)) {
      return res.status(400).json("Invalid group ID");
    }

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json("Group not found");
    }

    return res.status(200).json(group);
  } catch (error) {
    console.error("Get group error:", error.message);
    return res.status(500).json("Failed to fetch group");
  }
};

// Get list of groups for a user
const getGroupList = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!isValidObjectId(userId)) {
      return res.status(400).json("Invalid user ID");
    }

    const user = await User.findById(userId).select("groups");
    if (!user) {
      return res.status(404).json("User not found");
    }

    const groupList = await Group.find({ _id: { $in: user.groups } }).sort({ createdAt: -1 });
    return res.status(200).json(groupList);
  } catch (err) {
    console.error("Get group list error:", err.message);
    return res.status(500).json("Failed to fetch groups");
  }
};

// Update a group (admin only)
const updateGroup = async (req, res) => {
  try {
    const { groupId } = req.params;
    if (!isValidObjectId(groupId)) {
      return res.status(400).json("Invalid group ID");
    }

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json("Group not found");
    }

    if (group.admin.toString() !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json("Only the group admin can update this group");
    }

    const updates = {};
    if (typeof req.body.name === "string") {
      const trimmedName = req.body.name.trim();
      if (trimmedName.length < 2) {
        return res.status(400).json("Group name must be at least 2 characters");
      }
      updates.name = trimmedName;
    }
    if (typeof req.body.desc === "string") {
      updates.desc = req.body.desc.trim();
    }
    if (typeof req.body.profilePicture === "string") {
      updates.profilePicture = req.body.profilePicture.trim();
    }
    if (typeof req.body.coverPicture === "string") {
      updates.coverPicture = req.body.coverPicture.trim();
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json("No valid fields provided for update");
    }

    const updatedGroup = await Group.findByIdAndUpdate(
      groupId,
      { $set: updates },
      { new: true, runValidators: true }
    );

    return res.status(200).json(updatedGroup);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json("A group with this name already exists");
    }
    console.error("Update group error:", err.message);
    return res.status(500).json("Failed to update group");
  }
};

// Delete a group (admin only)
const deleteGroup = async (req, res) => {
  try {
    const { groupId } = req.params;
    if (!isValidObjectId(groupId)) {
      return res.status(400).json("Invalid group ID");
    }

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json("Group not found");
    }

    if (group.admin.toString() !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json("Only the group admin can delete this group");
    }

    const groupPosts = await Post.find({
      $or: [{ groupId: group._id }, { _id: { $in: group.posts || [] } }],
    }).select("_id");
    const postIds = groupPosts.map((p) => p._id);

    await Promise.all([
      group.deleteOne(),
      User.updateMany({ groups: group._id }, { $pull: { groups: group._id } }),
      postIds.length > 0 ? Post.deleteMany({ _id: { $in: postIds } }) : Promise.resolve(),
      postIds.length > 0
        ? User.updateMany({ savedPosts: { $in: postIds } }, { $pull: { savedPosts: { $in: postIds } } })
        : Promise.resolve(),
    ]);

    return res.status(200).json("Successfully deleted");
  } catch (err) {
    console.error("Delete group error:", err.message);
    return res.status(500).json("Failed to delete group");
  }
};

// Get members list of a group (single batched query)
const getMembersList = async (req, res) => {
  try {
    const { groupId } = req.params;
    if (!isValidObjectId(groupId)) {
      return res.status(400).json("Invalid group ID");
    }

    const group = await Group.findById(groupId).select("members");
    if (!group) {
      return res.status(404).json("Group not found");
    }

    const users = await User.find({ _id: { $in: group.members } });
    const membersList = users.map((user) => toPublicUser(user));

    return res.status(200).json(membersList);
  } catch (err) {
    console.error("Get members list error:", err.message);
    return res.status(500).json("Failed to fetch group members");
  }
};

// Join a group
const joinGroup = async (req, res) => {
  try {
    const { groupId } = req.params;
    const userId = req.user.id;

    if (!isValidObjectId(groupId)) {
      return res.status(400).json("Invalid group ID");
    }

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json("Group not found");
    }

    if (group.members.some((id) => id.toString() === userId)) {
      return res.status(409).json("Already a member of this group");
    }

    await Promise.all([
      User.findByIdAndUpdate(userId, { $addToSet: { groups: group._id } }),
      Group.findByIdAndUpdate(groupId, { $addToSet: { members: userId } }),
    ]);

    return res.status(200).json("Joined group successfully");
  } catch (error) {
    console.error("Join group error:", error.message);
    return res.status(500).json("Failed to join group");
  }
};

// Leave a group
const leaveGroup = async (req, res) => {
  try {
    const { groupId } = req.params;
    const userId = req.user.id;

    if (!isValidObjectId(groupId)) {
      return res.status(400).json("Invalid group ID");
    }

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json("Group not found");
    }

    await Promise.all([
      User.findByIdAndUpdate(userId, { $pull: { groups: group._id } }),
      Group.findByIdAndUpdate(groupId, { $pull: { members: userId } }),
    ]);

    return res.status(200).json("Left group successfully");
  } catch (error) {
    console.error("Leave group error:", error.message);
    return res.status(500).json("Failed to leave group");
  }
};

// Discover recent groups (excluding or flagging membership)
const discoverGroups = async (req, res) => {
  try {
    const { limit, skip } = parsePagination(req.query, 12, 30);
    const groups = await Group.find({})
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    return res.status(200).json(groups);
  } catch (err) {
    console.error("Discover groups error:", err.message);
    return res.status(500).json("Failed to fetch groups");
  }
};

// Search groups by name, description, or exact ID
const searchGroups = async (req, res) => {
  try {
    const rawQuery = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!rawQuery) {
      return res.status(200).json([]);
    }

    const { limit } = parsePagination(req.query, 10, 30);
    const regex = new RegExp(escapeRegex(rawQuery), "i");
    const orClauses = [{ name: regex }, { desc: regex }];
    if (isValidObjectId(rawQuery)) {
      orClauses.unshift({ _id: rawQuery });
    }

    const groups = await Group.find({ $or: orClauses })
      .sort({ createdAt: -1 })
      .limit(limit);

    return res.status(200).json(groups);
  } catch (err) {
    console.error("Search groups error:", err.message);
    return res.status(500).json("Failed to search groups");
  }
};

// Get posts in a group (paginated, newest first)
const getGroupPosts = async (req, res) => {
  try {
    const { groupId } = req.params;
    if (!isValidObjectId(groupId)) {
      return res.status(400).json("Invalid group ID");
    }

    const group = await Group.findById(groupId).select("_id posts");
    if (!group) {
      return res.status(404).json("Group not found");
    }

    const { limit, skip } = parsePagination(req.query, 20, 50);
    const filter =
      Array.isArray(group.posts) && group.posts.length > 0
        ? { $or: [{ groupId: group._id }, { _id: { $in: group.posts } }] }
        : { groupId: group._id };

    const posts = await Post.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const enriched = await enrichPosts(posts, req.user ? req.user.id : null);
    return res.status(200).json(enriched);
  } catch (err) {
    console.error("Get group posts error:", err.message);
    return res.status(500).json("Failed to fetch group posts");
  }
};

// Create a post inside a group (members or group admin only)
const createGroupPost = async (req, res) => {
  try {
    const { groupId } = req.params;
    if (!isValidObjectId(groupId)) {
      return res.status(400).json("Invalid group ID");
    }

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json("Group not found");
    }

    const isMember =
      group.admin.toString() === req.user.id ||
      (Array.isArray(group.members) &&
        group.members.some((id) => id.toString() === req.user.id));

    if (!isMember && !req.user.isAdmin) {
      return res.status(403).json("Join this group to create a post");
    }

    const desc = typeof req.body.desc === "string" ? req.body.desc.trim() : "";
    const img = typeof req.body.img === "string" ? req.body.img.trim() : "";

    if (!desc && !img) {
      return res.status(400).json("Post must include text or an image");
    }
    if (desc.length > 500) {
      return res.status(400).json("Post text must be 500 characters or fewer");
    }

    const newPost = new Post({
      userId: req.user.id,
      groupId: group._id,
      desc,
      img,
    });

    const savedPost = await newPost.save();
    await Group.findByIdAndUpdate(group._id, { $addToSet: { posts: savedPost._id } });

    const [enriched] = await enrichPosts([savedPost], req.user.id);
    return res.status(201).json(enriched);
  } catch (err) {
    console.error("Create group post error:", err.message);
    return res.status(500).json("Failed to create group post");
  }
};

module.exports = {
  createGroup,
  getGroup,
  getGroupList,
  discoverGroups,
  searchGroups,
  updateGroup,
  joinGroup,
  deleteGroup,
  getMembersList,
  getGroupPosts,
  createGroupPost,
  leaveGroup,
};