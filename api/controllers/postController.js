const Post = require("../models/Post");
const User = require("../models/User");
const Follow = require("../models/Follow");
const Group = require("../models/Group");
const { isValidObjectId, parsePagination, escapeRegex } = require("../utils/validation");

const INITIAL_COMMENTS_LIMIT = 5;
const INITIAL_REPLIES_LIMIT = 2;

const getOrderedComments = (commentsArr) => {
  if (!Array.isArray(commentsArr)) return [];
  // Newest-first so newly added comments sit right below the input and scrolling loads older ones
  return [...commentsArr].sort((a, b) => {
    const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return tB - tA;
  });
};

const formatReply = (replyDoc, userMap) => {
  const doc = replyDoc._doc ? replyDoc._doc : replyDoc;
  const author = doc.userId ? userMap.get(doc.userId.toString()) : null;
  return {
    _id: doc._id,
    userId: doc.userId,
    username: author ? author.username : doc.username,
    profilePicture: author ? author.profilePicture : "",
    reply: doc.reply,
    isEdited: Boolean(doc.isEdited),
    editedAt: doc.editedAt || null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};

const formatComment = (commentDoc, userMap, replyLimit = INITIAL_REPLIES_LIMIT) => {
  const doc = commentDoc._doc ? commentDoc._doc : commentDoc;
  const commenter = doc.userId ? userMap.get(doc.userId.toString()) : null;
  const allReplies = Array.isArray(doc.replies) ? doc.replies : [];
  const slice = replyLimit > 0 ? allReplies.slice(0, replyLimit) : [];
  return {
    _id: doc._id,
    userId: doc.userId,
    username: commenter ? commenter.username : doc.username,
    profilePicture: commenter ? commenter.profilePicture : "",
    comment: doc.comment,
    isEdited: Boolean(doc.isEdited),
    editedAt: doc.editedAt || null,
    replies: slice.map((r) => formatReply(r, userMap)),
    replyCount: allReplies.length,
    hasMoreReplies: allReplies.length > slice.length,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};

const loadUserMapForIds = async (userIds) => {
  const userMap = new Map();
  if (!userIds || userIds.size === 0) return userMap;
  const users = await User.find({ _id: { $in: Array.from(userIds) } }).select(
    "_id username profilePicture"
  );
  for (const user of users) {
    userMap.set(user._id.toString(), {
      _id: user._id,
      username: user.username,
      profilePicture: user.profilePicture || "",
    });
  }
  return userMap;
};

const enrichPosts = async (posts, viewerId) => {
  if (!posts.length) return [];

  const userIds = new Set();
  const groupIds = new Set();
  const previewCommentsByPost = new Map();

  for (const post of posts) {
    if (post.userId) userIds.add(post.userId.toString());
    if (post.groupId) groupIds.add(post.groupId.toString());

    const ordered = getOrderedComments(post.comments);
    const previewComments = ordered.slice(0, INITIAL_COMMENTS_LIMIT);
    previewCommentsByPost.set(post._id.toString(), {
      total: ordered.length,
      preview: previewComments,
    });

    for (const comment of previewComments) {
      if (comment.userId) userIds.add(comment.userId.toString());
      const replies = Array.isArray(comment.replies)
        ? comment.replies.slice(0, INITIAL_REPLIES_LIMIT)
        : [];
      for (const reply of replies) {
        if (reply.userId) userIds.add(reply.userId.toString());
      }
    }
  }

  const [userMap, groups, viewer] = await Promise.all([
    loadUserMapForIds(userIds),
    groupIds.size > 0
      ? Group.find({ _id: { $in: Array.from(groupIds) } }).select("_id name")
      : Promise.resolve([]),
    viewerId ? User.findById(viewerId).select("savedPosts") : Promise.resolve(null),
  ]);

  const groupMap = new Map();
  for (const group of groups) {
    groupMap.set(group._id.toString(), {
      _id: group._id,
      name: group.name,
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
    const commentMeta = previewCommentsByPost.get(doc._id.toString()) || {
      total: 0,
      preview: [],
    };
    const comments = commentMeta.preview.map((c) =>
      formatComment(c, userMap, INITIAL_REPLIES_LIMIT)
    );
    const groupInfo = doc.groupId ? groupMap.get(doc.groupId.toString()) || null : null;

    return {
      _id: doc._id,
      userId: doc.userId,
      author,
      groupId: doc.groupId || null,
      group: groupInfo,
      desc: doc.desc || "",
      img: doc.img || "",
      likes,
      likeCount: likes.length,
      isLiked: viewerId ? likes.includes(viewerId.toString()) : false,
      isSaved: viewerId ? savedSet.has(doc._id.toString()) : false,
      comments,
      commentCount: commentMeta.total,
      hasMoreComments: commentMeta.total > comments.length,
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

    let isGroupAdmin = false;
    if (post.groupId) {
      const group = await Group.findById(post.groupId).select("admin");
      if (group && group.admin && group.admin.toString() === req.user.id) {
        isGroupAdmin = true;
      }
    }

    if (post.userId.toString() !== req.user.id && !req.user.isAdmin && !isGroupAdmin) {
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

    const posts = await Post.find({
      userId: { $in: authorIds },
      $or: [{ groupId: null }, { groupId: { $exists: false } }],
    })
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
    const posts = await Post.find({
      userId: currentUser._id,
      $or: [{ groupId: null }, { groupId: { $exists: false } }],
    })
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
      isEdited: false,
      editedAt: null,
      replies: [],
      replyCount: 0,
      hasMoreReplies: false,
      createdAt: created.createdAt,
      updatedAt: created.updatedAt,
    });
  } catch (err) {
    console.error("Create comment error:", err.message);
    return res.status(500).json("Failed to add comment");
  }
};

// Get paginated comments for a post (newest first, each with up to 2 preview replies)
const getComments = async (req, res) => {
  try {
    const { postId } = req.params;
    if (!isValidObjectId(postId)) {
      return res.status(400).json("Invalid post ID");
    }

    const post = await Post.findById(postId).select("comments");
    if (!post) {
      return res.status(404).json("Post not found");
    }

    const skip = Math.max(0, parseInt(req.query.skip, 10) || 0);
    const limit = Math.min(30, Math.max(1, parseInt(req.query.limit, 10) || INITIAL_COMMENTS_LIMIT));

    const ordered = getOrderedComments(post.comments);
    const page = ordered.slice(skip, skip + limit);

    const userIds = new Set();
    for (const comment of page) {
      if (comment.userId) userIds.add(comment.userId.toString());
      const replies = Array.isArray(comment.replies)
        ? comment.replies.slice(0, INITIAL_REPLIES_LIMIT)
        : [];
      for (const reply of replies) {
        if (reply.userId) userIds.add(reply.userId.toString());
      }
    }

    const userMap = await loadUserMapForIds(userIds);
    const comments = page.map((c) => formatComment(c, userMap, INITIAL_REPLIES_LIMIT));

    return res.status(200).json({
      comments,
      totalComments: ordered.length,
      hasMore: skip + page.length < ordered.length,
    });
  } catch (err) {
    console.error("Get comments error:", err.message);
    return res.status(500).json("Failed to load comments");
  }
};

// Get paginated replies for a comment (oldest first)
const getReplies = async (req, res) => {
  try {
    const { postId, commentId } = req.params;
    if (!isValidObjectId(postId) || !isValidObjectId(commentId)) {
      return res.status(400).json("Invalid post or comment ID");
    }

    const post = await Post.findById(postId).select("comments");
    if (!post) {
      return res.status(404).json("Post not found");
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      return res.status(404).json("Comment not found");
    }

    const skip = Math.max(0, parseInt(req.query.skip, 10) || 0);
    const limit = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 3));

    const allReplies = Array.isArray(comment.replies) ? comment.replies : [];
    const page = allReplies.slice(skip, skip + limit);

    const userIds = new Set();
    for (const r of page) {
      if (r.userId) userIds.add(r.userId.toString());
    }
    const userMap = await loadUserMapForIds(userIds);

    return res.status(200).json({
      replies: page.map((r) => formatReply(r, userMap)),
      totalReplies: allReplies.length,
      hasMore: skip + page.length < allReplies.length,
    });
  } catch (err) {
    console.error("Get replies error:", err.message);
    return res.status(500).json("Failed to load replies");
  }
};

// Add a reply to a comment
const createReply = async (req, res) => {
  try {
    const { postId, commentId } = req.params;
    if (!isValidObjectId(postId) || !isValidObjectId(commentId)) {
      return res.status(400).json("Invalid post or comment ID");
    }

    const replyText = typeof req.body.reply === "string" ? req.body.reply.trim() : "";
    if (!replyText) {
      return res.status(400).json("Reply cannot be empty");
    }
    if (replyText.length > 500) {
      return res.status(400).json("Reply must be 500 characters or fewer");
    }

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json("Post not found");
    }

    const target = post.comments.id(commentId);
    if (!target) {
      return res.status(404).json("Comment not found");
    }

    target.replies.push({
      userId: req.user._id,
      username: req.user.username,
      reply: replyText,
    });
    await post.save();

    const created = target.replies[target.replies.length - 1];
    return res.status(201).json({
      reply: {
        _id: created._id,
        userId: created.userId,
        username: req.user.username,
        profilePicture: req.user.profilePicture || "",
        reply: created.reply,
        isEdited: false,
        editedAt: null,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
      },
      replyCount: target.replies.length,
    });
  } catch (err) {
    console.error("Create reply error:", err.message);
    return res.status(500).json("Failed to add reply");
  }
};

// Edit a reply (reply author or admin)
const updateReply = async (req, res) => {
  try {
    const { postId, commentId, replyId } = req.params;
    if (
      !isValidObjectId(postId) ||
      !isValidObjectId(commentId) ||
      !isValidObjectId(replyId)
    ) {
      return res.status(400).json("Invalid ID");
    }

    const replyText = typeof req.body.reply === "string" ? req.body.reply.trim() : "";
    if (!replyText) {
      return res.status(400).json("Reply cannot be empty");
    }
    if (replyText.length > 500) {
      return res.status(400).json("Reply must be 500 characters or fewer");
    }

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json("Post not found");
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      return res.status(404).json("Comment not found");
    }

    const target = comment.replies.id(replyId);
    if (!target) {
      return res.status(404).json("Reply not found");
    }

    if (target.userId.toString() !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json("You can only edit your own reply");
    }

    if (target.reply !== replyText) {
      target.reply = replyText;
      target.isEdited = true;
      target.editedAt = new Date();
      await post.save();
    }

    const author = await User.findById(target.userId).select("_id username profilePicture");
    return res.status(200).json({
      _id: target._id,
      userId: target.userId,
      username: author ? author.username : target.username,
      profilePicture: author ? author.profilePicture || "" : "",
      reply: target.reply,
      isEdited: Boolean(target.isEdited),
      editedAt: target.editedAt || null,
      createdAt: target.createdAt,
      updatedAt: target.updatedAt,
    });
  } catch (err) {
    console.error("Update reply error:", err.message);
    return res.status(500).json("Failed to update reply");
  }
};

// Delete a reply (reply author, comment author, post owner, or admin)
const deleteReply = async (req, res) => {
  try {
    const { postId, commentId, replyId } = req.params;
    if (
      !isValidObjectId(postId) ||
      !isValidObjectId(commentId) ||
      !isValidObjectId(replyId)
    ) {
      return res.status(400).json("Invalid ID");
    }

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json("Post not found");
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      return res.status(404).json("Comment not found");
    }

    const target = comment.replies.id(replyId);
    if (!target) {
      return res.status(404).json("Reply not found");
    }

    const isReplyAuthor = target.userId.toString() === req.user.id;
    const isCommentAuthor = comment.userId.toString() === req.user.id;
    const isPostOwner = post.userId.toString() === req.user.id;
    if (!isReplyAuthor && !isCommentAuthor && !isPostOwner && !req.user.isAdmin) {
      return res.status(403).json("You do not have permission to delete this reply");
    }

    comment.replies.pull(target._id);
    await post.save();

    return res.status(200).json({
      message: "Reply deleted",
      replyId,
      replyCount: comment.replies.length,
    });
  } catch (err) {
    console.error("Delete reply error:", err.message);
    return res.status(500).json("Failed to delete reply");
  }
};

// Edit a comment (comment author or admin)
const updateComment = async (req, res) => {
  try {
    const { postId, commentId } = req.params;
    if (!isValidObjectId(postId) || !isValidObjectId(commentId)) {
      return res.status(400).json("Invalid post or comment ID");
    }

    const commentText = typeof req.body.comment === "string" ? req.body.comment.trim() : "";
    if (!commentText) {
      return res.status(400).json("Comment cannot be empty");
    }
    if (commentText.length > 500) {
      return res.status(400).json("Comment must be 500 characters or fewer");
    }

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json("Post not found");
    }

    const target = post.comments.id(commentId);
    if (!target) {
      return res.status(404).json("Comment not found");
    }

    if (target.userId.toString() !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json("You can only edit your own comment");
    }

    if (target.comment === commentText) {
      const commenter = await User.findById(target.userId).select("_id username profilePicture");
      return res.status(200).json({
        _id: target._id,
        userId: target.userId,
        username: commenter ? commenter.username : target.username,
        profilePicture: commenter ? commenter.profilePicture || "" : "",
        comment: target.comment,
        isEdited: Boolean(target.isEdited),
        editedAt: target.editedAt || null,
        createdAt: target.createdAt,
        updatedAt: target.updatedAt,
      });
    }

    target.comment = commentText;
    target.isEdited = true;
    target.editedAt = new Date();
    await post.save();

    const commenter = await User.findById(target.userId).select("_id username profilePicture");
    return res.status(200).json({
      _id: target._id,
      userId: target.userId,
      username: commenter ? commenter.username : target.username,
      profilePicture: commenter ? commenter.profilePicture || "" : "",
      comment: target.comment,
      isEdited: true,
      editedAt: target.editedAt,
      createdAt: target.createdAt,
      updatedAt: target.updatedAt,
    });
  } catch (err) {
    console.error("Update comment error:", err.message);
    return res.status(500).json("Failed to update comment");
  }
};

// Delete a comment (comment author, post owner, or admin)
const deleteComment = async (req, res) => {
  try {
    const { postId, commentId } = req.params;
    if (!isValidObjectId(postId) || !isValidObjectId(commentId)) {
      return res.status(400).json("Invalid post or comment ID");
    }

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json("Post not found");
    }

    const target = post.comments.id(commentId);
    if (!target) {
      return res.status(404).json("Comment not found");
    }

    const isCommentAuthor = target.userId.toString() === req.user.id;
    const isPostOwner = post.userId.toString() === req.user.id;
    if (!isCommentAuthor && !isPostOwner && !req.user.isAdmin) {
      return res.status(403).json("You do not have permission to delete this comment");
    }

    post.comments.pull(target._id);
    await post.save();

    return res.status(200).json({ message: "Comment deleted", commentId, totalComments: post.comments.length });
  } catch (err) {
    console.error("Delete comment error:", err.message);
    return res.status(500).json("Failed to delete comment");
  }
};

// Search posts by description or author username
const searchPosts = async (req, res) => {
  try {
    const rawQuery = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!rawQuery) {
      return res.status(200).json([]);
    }

    const { limit, skip } = parsePagination(req.query, 10, 30);
    const regex = new RegExp(escapeRegex(rawQuery), "i");

    const matchingUsers = await User.find({ username: regex }).select("_id").limit(20);
    const matchingUserIds = matchingUsers.map((u) => u._id);

    const filter =
      matchingUserIds.length > 0
        ? { $or: [{ desc: regex }, { userId: { $in: matchingUserIds } }] }
        : { desc: regex };

    const posts = await Post.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const enriched = await enrichPosts(posts, req.user ? req.user.id : null);
    return res.status(200).json(enriched);
  } catch (err) {
    console.error("Search posts error:", err.message);
    return res.status(500).json("Failed to search posts");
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
  getComments,
  updateComment,
  deleteComment,
  getReplies,
  createReply,
  updateReply,
  deleteReply,
  searchPosts,
  savePost,
  unsavePost,
  getsavedposts,
  isSaved,
  enrichPosts,
};
