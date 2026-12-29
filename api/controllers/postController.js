const Post = require("../models/Post");
const User = require("../models/User");
const Follow = require("../models/Follow");
const Group = require("../models/Group");
const { isValidObjectId, parsePagination } = require("../utils/validation");

const enrichPosts = async (posts, viewerId) => {
  if (!posts.length) return [];

  const userIds = new Set();
  for (const post of posts) {
    if (post.userId) userIds.add(post.userId.toString());
    if (Array.isArray(post.comments)) {
      for (const comment of post.comments) {
        if (comment.userId) userIds.add(comment.userId.toString());
      }
    }
  }

  const [users, viewer] = await Promise.all([
    User.find({ _id: { $in: Array.from(userIds) } }).select("_id username profilePicture"),
    viewerId ? User.findById(viewerId).select("savedPosts") : Promise.resolve(null),
  ]);

  const userMap = new Map();
  for (const user of users) {
    userMap.set(user._id.toString(), {
      _id: user._id,
      username: user.username,
      profilePicture: user.profilePicture || "",
    });
  }

  const savedSet = new Set(
    viewer && Array.isArray(viewer.savedPosts)
      ? viewer.savedPosts.map((id) => id.toString())
      : []
  );

  return posts.map((post) => {
    const doc = post._doc ? post._doc : post;
    const author = userMap.get(doc.userId.toString()) || null;
    const likes = Array.isArray(doc.likes) ? doc.likes.map((id) => id.toString()) : [];
    const comments = Array.isArray(doc.comments)
      ? doc.comments.map((c) => {
          const commentDoc = c._doc ? c._doc : c;
          const commenter = commentDoc.userId ? userMap.get(commentDoc.userId.toString()) : null;
          return {
            _id: commentDoc._id,
            userId: commentDoc.userId,
            username: commenter ? commenter.username : commentDoc.username,
            profilePicture: commenter ? commenter.profilePicture : "",
            comment: commentDoc.comment,
            createdAt: commentDoc.createdAt,
          };
        })
      : [];

    return {
      _id: doc._id,
      userId: doc.userId,
      author,
      desc: doc.desc || "",
      img: doc.img || "",
      likes,
      likeCount: likes.length,
      isLiked: viewerId ? likes.includes(viewerId.toString()) : false,
      isSaved: viewerId ? savedSet.has(doc._id.toString()) : false,
      comments,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  });
};

// Create a post
const createPostHandler = async (req, res) => {
  try {
    const desc = typeof req.body.desc === "string" ? req.body.desc.trim() : "";
    const img = typeof req.body.img === "string" ? req.body.img.trim() : "";

    if (!desc && !img) {
      return res.status(400).json("Post must include text or an image");
    }

    const newPost = new Post({
      userId: req.user.id,
      desc,
      img,
    });

    const savedPost = await newPost.save();
    const [enriched] = await enrichPosts([savedPost], req.user.id);
    return res.status(201).json(enriched);
  } catch (err) {
    console.error("Create post error:", err.message);
    return res.status(500).json("Failed to create post");
  }
};

// Update a post
const updatePostHandler = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json("Invalid post ID");
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json("Post not found");
    }

    if (post.userId.toString() !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json("You can only update your own post");
    }

    const updates = {};
    if (typeof req.body.desc === "string") {
      updates.desc = req.body.desc.trim();
    }
    if (typeof req.body.img === "string") {
      updates.img = req.body.img.trim();
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json("No valid fields provided for update");
    }

    const updatedPost = await Post.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );
    const [enriched] = await enrichPosts([updatedPost], req.user.id);
    return res.status(200).json(enriched);
  } catch (err) {
    console.error("Update post error:", err.message);
    return res.status(500).json("Failed to update post");
  }
};

// Delete a post
const deletePostHandler = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json("Invalid post ID");
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json("Post not found");
    }

    if (post.userId.toString() !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json("You can only delete your own post");
    }

    await post.deleteOne();
    await Promise.all([
      User.updateMany({ savedPosts: post._id }, { $pull: { savedPosts: post._id } }),
      Group.updateMany({ posts: post._id }, { $pull: { posts: post._id } }),
    ]);

    return res.status(200).json("The post has been deleted");
  } catch (err) {
    console.error("Delete post error:", err.message);
    return res.status(500).json("Failed to delete post");
  }
};

// Like or unlike a post atomically
const likeHandler = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json("Invalid post ID");
    }

    const userId = req.user.id;
    const post = await Post.findById(req.params.id).select("likes");
    if (!post) {
      return res.status(404).json("Post not found");
    }

    const alreadyLiked = post.likes.some((id) => id.toString() === userId);
    const update = alreadyLiked ? { $pull: { likes: userId } } : { $addToSet: { likes: userId } };

    const updatedPost = await Post.findByIdAndUpdate(req.params.id, update, { new: true }).select(
      "likes"
    );

    return res.status(200).json({
      message: alreadyLiked ? "The post has been unliked" : "The post has been liked",
      isLiked: !alreadyLiked,
      likeCount: updatedPost.likes.length,
    });
  } catch (err) {
    console.error("Like post error:", err.message);
    return res.status(500).json("Failed to toggle like");
  }
};

// Get a single post
const getPost = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json("Invalid post ID");
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json("Post not found");
    }

    const [enriched] = await enrichPosts([post], req.user ? req.user.id : null);
    return res.status(200).json(enriched);
  } catch (err) {
    console.error("Get post error:", err.message);
    return res.status(500).json("Failed to fetch post");
  }
};

// Get timeline posts using Follow edge collection (single indexed query + pagination)
const getTimeline = async (req, res) => {
  try {
    const userId = req.params.userId;
    if (!isValidObjectId(userId)) {
      return res.status(400).json("Invalid user ID");
    }
    if (req.user.id !== userId && !req.user.isAdmin) {
      return res.status(403).json("You can only view your own timeline");
    }

    const { limit, skip } = parsePagination(req.query);
    const followEdges = await Follow.find({ followerId: userId }).select("followingId");
    const authorIds = [userId, ...followEdges.map((edge) => edge.followingId)];

    const posts = await Post.find({ userId: { $in: authorIds } })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const enriched = await enrichPosts(posts, req.user.id);
    return res.status(200).json(enriched);
  } catch (err) {
    console.error("Get timeline error:", err.message);
    return res.status(500).json("Failed to fetch timeline");
  }
};

// Get a user's posts
const getUserPosts = async (req, res) => {
  try {
    const currentUser = await User.findOne({ username: req.params.username.trim() }).select("_id");
    if (!currentUser) {
      return res.status(404).json("User not found");
    }

    const { limit, skip } = parsePagination(req.query);
    const posts = await Post.find({ userId: currentUser._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const enriched = await enrichPosts(posts, req.user ? req.user.id : null);
    return res.status(200).json(enriched);
  } catch (err) {
    console.error("Get user posts error:", err.message);
    return res.status(500).json("Failed to fetch user posts");
  }
};

// Comment on a post
const createComment = async (req, res) => {
  try {
    const postId = req.params.postId;
    if (!isValidObjectId(postId)) {
      return res.status(400).json("Invalid post ID");
    }

    const commentText = typeof req.body.comment === "string" ? req.body.comment.trim() : "";
    if (!commentText) {
      return res.status(400).json("Comment cannot be empty");
    }

    const newComment = {
      userId: req.user._id,
      username: req.user.username,
      comment: commentText,
    };

    const updatedPost = await Post.findByIdAndUpdate(
      postId,
      { $push: { comments: newComment } },
      { new: true, runValidators: true }
    );

    if (!updatedPost) {
      return res.status(404).json("Post not found");
    }

    const created = updatedPost.comments[updatedPost.comments.length - 1];
    return res.status(201).json({
      _id: created._id,
      userId: created.userId,
      username: req.user.username,
      profilePicture: req.user.profilePicture || "",
      comment: created.comment,
      createdAt: created.createdAt,
    });
  } catch (err) {
    console.error("Create comment error:", err.message);
    return res.status(500).json("Failed to add comment");
  }
};

// Save a post
const savePost = async (req, res) => {
  try {
    const postId = req.params.postId;
    if (!isValidObjectId(postId)) {
      return res.status(400).json("Invalid post ID");
    }

    const postExists = await Post.exists({ _id: postId });
    if (!postExists) {
      return res.status(404).json("Post not found");
    }

    await User.findByIdAndUpdate(req.user.id, { $addToSet: { savedPosts: postId } });
    return res.status(200).json({ message: "Post has been saved", isSaved: true });
  } catch (err) {
    console.error("Save post error:", err.message);
    return res.status(500).json("Failed to save post");
  }
};

// Unsave a post
const unsavePost = async (req, res) => {
  try {
    const postId = req.params.postId;
    if (!isValidObjectId(postId)) {
      return res.status(400).json("Invalid post ID");
    }

    await User.findByIdAndUpdate(req.user.id, { $pull: { savedPosts: postId } });
    return res.status(200).json({ message: "Post has been unsaved", isSaved: false });
  } catch (err) {
    console.error("Unsave post error:", err.message);
    return res.status(500).json("Failed to unsave post");
  }
};

// Get saved posts
const getsavedposts = async (req, res) => {
  try {
    const userId = req.params.userId;
    if (!isValidObjectId(userId)) {
      return res.status(400).json("Invalid user ID");
    }
    if (req.user.id !== userId && !req.user.isAdmin) {
      return res.status(403).json("You can only view your own saved posts");
    }

    const currentUser = await User.findById(userId).select("savedPosts");
    if (!currentUser) {
      return res.status(404).json("User not found");
    }

    const posts = await Post.find({ _id: { $in: currentUser.savedPosts } }).sort({
      createdAt: -1,
    });
    const enriched = await enrichPosts(posts, req.user.id);
    return res.status(200).json(enriched);
  } catch (err) {
    console.error("Get saved posts error:", err.message);
    return res.status(500).json("Failed to fetch saved posts");
  }
};

// Check if a post is saved by the user
const isSaved = async (req, res) => {
  try {
    const { postId, userId } = req.params;
    if (!isValidObjectId(postId) || !isValidObjectId(userId)) {
      return res.status(400).json("Invalid ID");
    }
    if (req.user.id !== userId && !req.user.isAdmin) {
      return res.status(403).json("Forbidden");
    }

    const user = await User.findById(userId).select("savedPosts");
    if (!user) {
      return res.status(404).json("User not found");
    }

    const saved = user.savedPosts.some((id) => id.toString() === postId);
    return res.status(200).json(saved);
  } catch (err) {
    console.error("isSaved error:", err.message);
    return res.status(500).json("Failed to check saved status");
  }
};

module.exports = {
  createPostHandler,
  updatePostHandler,
  deletePostHandler,
  likeHandler,
  getPost,
  getTimeline,
  getUserPosts,
  createComment,
  savePost,
  unsavePost,
  getsavedposts,
  isSaved,
};
