const Group = require("../models/Group");
const User = require("../models/User");
const { toPublicUser } = require("../utils/sanitizeUser");
const { isValidObjectId } = require("../utils/validation");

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

    await group.deleteOne();
    await User.updateMany({ groups: group._id }, { $pull: { groups: group._id } });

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

module.exports = {
  createGroup,
  getGroup,
  getGroupList,
  joinGroup,
  deleteGroup,
  getMembersList,
  leaveGroup,
};