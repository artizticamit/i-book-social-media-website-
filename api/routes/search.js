const router = require("express").Router();
const User = require("../models/User");
const Post = require("../models/Post");
const Group = require("../models/Group");
const Follow = require("../models/Follow");
const { verifyToken } = require("../middleware/auth");
const { toPublicUser } = require("../utils/sanitizeUser");
const { escapeRegex, isValidObjectId } = require("../utils/validation");
const { enrichPosts } = require("../controllers/postController");

router.get("/", verifyToken, async (req, res) => {
  try {
    const rawQuery = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!rawQuery) {
      return res.status(200).json({ query: "", users: [], posts: [], groups: [] });
    }

    const userLimit = Math.min(25, Math.max(1, parseInt(req.query.userLimit || req.query.limit, 10) || 5));
    const postLimit = Math.min(30, Math.max(1, parseInt(req.query.postLimit || req.query.limit, 10) || 5));
    const groupLimit = Math.min(20, Math.max(1, parseInt(req.query.groupLimit || req.query.limit, 10) || 3));

    const regex = new RegExp(escapeRegex(rawQuery), "i");
    const groupOr = [{ name: regex }, { desc: regex }];
    if (isValidObjectId(rawQuery)) {
      groupOr.unshift({ _id: rawQuery });
    }

    const [users, matchingAuthorIds, groups] = await Promise.all([
      User.find({
        $or: [{ username: regex }, { city: regex }, { desc: regex }],
      })
        .select("_id username profilePicture coverPicture desc city from relationship followerCount followingCount createdAt")
        .sort({ followerCount: -1, username: 1 })
        .limit(userLimit),
      User.find({ username: regex }).select("_id").limit(20),
      Group.find({ $or: groupOr }).sort({ createdAt: -1 }).limit(groupLimit),
    ]);

    const authorIds = matchingAuthorIds.map((u) => u._id);
    const postFilter =
      authorIds.length > 0
        ? { $or: [{ desc: regex }, { userId: { $in: authorIds } }] }
        : { desc: regex };

    const [rawPosts, followEdges] = await Promise.all([
      Post.find(postFilter).sort({ createdAt: -1 }).limit(postLimit),
      users.length > 0
        ? Follow.find({
            followerId: req.user.id,
            followingId: { $in: users.map((u) => u._id) },
          }).select("followingId")
        : Promise.resolve([]),
    ]);

    const followingSet = new Set(followEdges.map((edge) => edge.followingId.toString()));
    const sanitizedUsers = users.map((u) => {
      const pub = toPublicUser(u);
      pub.isFollowing = followingSet.has(u._id.toString());
      pub.isSelf = u._id.toString() === req.user.id;
      return pub;
    });

    const posts = await enrichPosts(rawPosts, req.user.id);

    return res.status(200).json({
      query: rawQuery,
      users: sanitizedUsers,
      posts,
      groups,
    });
  } catch (err) {
    console.error("Unified search error:", err.message);
    return res.status(500).json("Failed to search");
  }
});

module.exports = router;
