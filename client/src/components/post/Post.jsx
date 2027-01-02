import "./post.css";
import {
  MoreVert,
  Favorite,
  FavoriteBorder,
  ChatBubbleOutline,
  Bookmark,
  BookmarkBorder,
  EditOutlined,
  DeleteOutline,
  Send,
  Groups,
} from "@mui/icons-material";
import React, { useState, useEffect, useRef, useContext } from "react";
import { Link } from "react-router-dom";
import moment from "moment";
import { AuthContext } from "../../context/AuthContext";
import Comments from "../comments/Comments";
import api, { getMediaUrl, DEFAULT_AVATAR, handleAvatarError } from "../../api";

const COMMENTS_PAGE_SIZE = 5;

export default function Post({
  post,
  handleDeletePost,
  handleUpdatePost,
  defaultShowComments = false,
  isGroupAdmin = false,
  hideGroupBadge = false,
}) {
  const { user: currentUser } = useContext(AuthContext);

  const initialLikeCount =
    typeof post.likeCount === "number"
      ? post.likeCount
      : Array.isArray(post.likes)
      ? post.likes.length
      : 0;

  const initialIsLiked =
    typeof post.isLiked === "boolean"
      ? post.isLiked
      : Boolean(
          currentUser &&
            Array.isArray(post.likes) &&
            post.likes.includes(currentUser._id)
        );

  const [like, setLike] = useState(initialLikeCount);
  const [isLiked, setIsLiked] = useState(initialIsLiked);
  const [showMenu, setShowMenu] = useState(false);
  const [showComments, setShowComments] = useState(defaultShowComments);
  const [commentData, setCommentData] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);
  const initialComments = Array.isArray(post.comments) ? post.comments : [];
  const initialTotalComments =
    typeof post.commentCount === "number" ? post.commentCount : initialComments.length;
  const [comments, setComments] = useState(initialComments);
  const [totalComments, setTotalComments] = useState(initialTotalComments);
  const [commentsOffset, setCommentsOffset] = useState(initialComments.length);
  const [hasMoreComments, setHasMoreComments] = useState(
    typeof post.hasMoreComments === "boolean"
      ? post.hasMoreComments
      : initialTotalComments > initialComments.length
  );
  const [loadingMoreComments, setLoadingMoreComments] = useState(false);
  const [isSaved, setIsSaved] = useState(
    typeof post.isSaved === "boolean"
      ? post.isSaved
      : Boolean(
          currentUser &&
            Array.isArray(currentUser.savedPosts) &&
            currentUser.savedPosts.includes(post._id)
        )
  );
  const [isEditing, setIsEditing] = useState(false);
  const [editDesc, setEditDesc] = useState(post.desc || "");
  const [isDeleted, setIsDeleted] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const menuRef = useRef(null);
  const author = post.author || {};
  const authorUsername = author.username || "Unknown";
  const authorAvatar = getMediaUrl(author.profilePicture, DEFAULT_AVATAR);
  const postUserId =
    post.userId && typeof post.userId === "object" ? post.userId._id : post.userId;
  const isOwner = Boolean(currentUser && postUserId && currentUser._id === postUserId);
  const canDeletePost = Boolean(isOwner || isGroupAdmin || currentUser?.isAdmin);

  useEffect(() => {
    setLike(initialLikeCount);
    setIsLiked(initialIsLiked);
  }, [initialLikeCount, initialIsLiked]);

  useEffect(() => {
    setEditDesc(post.desc || "");
  }, [post.desc]);

  useEffect(() => {
    const nextComments = Array.isArray(post.comments) ? post.comments : [];
    const nextTotal =
      typeof post.commentCount === "number" ? post.commentCount : nextComments.length;
    setComments(nextComments);
    setTotalComments(nextTotal);
    setCommentsOffset(nextComments.length);
    setHasMoreComments(
      typeof post.hasMoreComments === "boolean"
        ? post.hasMoreComments
        : nextTotal > nextComments.length
    );
  }, [post._id, post.comments, post.commentCount, post.hasMoreComments]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const showTransientStatus = (msg) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(""), 2500);
  };

  const likeHandler = async () => {
    if (!currentUser) return;

    const prevLiked = isLiked;
    const prevCount = like;
    setIsLiked(!prevLiked);
    setLike(prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1);

    try {
      const res = await api.put(`/api/posts/${post._id}/like`);
      if (res.data && typeof res.data.likeCount === "number") {
        setLike(res.data.likeCount);
        setIsLiked(Boolean(res.data.isLiked));
      }
    } catch (err) {
      setIsLiked(prevLiked);
      setLike(prevCount);
      console.error("Failed to toggle like:", err.message);
    }
  };

  const handleComment = async (e) => {
    if (e) e.preventDefault();
    const trimmed = commentData.trim();
    if (!trimmed || !currentUser || commentBusy) return;

    setCommentBusy(true);
    try {
      const res = await api.put(`/api/posts/comment/${post._id}`, {
        comment: trimmed,
      });
      // Prepend because comments are ordered newest-first
      setComments((prev) => [res.data, ...prev]);
      setTotalComments((prev) => prev + 1);
      setCommentsOffset((prev) => prev + 1);
      setCommentData("");
    } catch (err) {
      console.error("Failed to add comment:", err.message);
      showTransientStatus("Could not post comment");
    } finally {
      setCommentBusy(false);
    }
  };

  const handleLoadMoreComments = async () => {
    if (!hasMoreComments || loadingMoreComments) return;
    setLoadingMoreComments(true);
    try {
      const res = await api.get(
        `/api/posts/${post._id}/comments?skip=${commentsOffset}&limit=${COMMENTS_PAGE_SIZE}`
      );
      if (res.data && Array.isArray(res.data.comments)) {
        const fetched = res.data.comments;
        setComments((prev) => {
          const existingIds = new Set(prev.map((c) => c._id));
          return [...prev, ...fetched.filter((c) => !existingIds.has(c._id))];
        });
        setCommentsOffset((prev) => prev + fetched.length);
        if (typeof res.data.totalComments === "number") {
          setTotalComments(res.data.totalComments);
        }
        setHasMoreComments(Boolean(res.data.hasMore));
      }
    } catch (err) {
      console.error("Failed to load more comments:", err.message);
    } finally {
      setLoadingMoreComments(false);
    }
  };

  const handleCommentsScroll = (e) => {
    const el = e.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight <= 60) {
      handleLoadMoreComments();
    }
  };

  const handleUpdateComment = async (commentId, updatedText) => {
    const res = await api.put(`/api/posts/${post._id}/comment/${commentId}`, {
      comment: updatedText,
    });
    setComments((prev) =>
      prev.map((c) => (c._id === commentId ? { ...c, ...res.data } : c))
    );
    showTransientStatus("Comment edited");
  };

  const handleDeleteComment = async (commentId) => {
    const res = await api.delete(`/api/posts/${post._id}/comment/${commentId}`);
    setComments((prev) => prev.filter((c) => c._id !== commentId));
    setCommentsOffset((prev) => Math.max(0, prev - 1));
    if (res.data && typeof res.data.totalComments === "number") {
      setTotalComments(res.data.totalComments);
    } else {
      setTotalComments((prev) => Math.max(0, prev - 1));
    }
    showTransientStatus("Comment deleted");
  };

  const handlePostDelete = async () => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this post?"
    );
    if (!confirmDelete) return;

    try {
      await api.delete(`/api/posts/${post._id}`);
      setIsDeleted(true);
      if (typeof handleDeletePost === "function") {
        handleDeletePost(post._id);
      }
    } catch (err) {
      console.error("Failed to delete post:", err.message);
      showTransientStatus("Could not delete post");
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    const trimmed = editDesc.trim();
    if (!trimmed && !post.img) return;

    try {
      const res = await api.put(`/api/posts/${post._id}`, { desc: trimmed });
      setIsEditing(false);
      if (typeof handleUpdatePost === "function") {
        handleUpdatePost(res.data);
      }
      showTransientStatus("Post updated");
    } catch (err) {
      console.error("Failed to update post:", err.message);
      showTransientStatus("Could not update post");
    }
  };

  const handleSavePost = async () => {
    if (!currentUser) return;

    try {
      if (isSaved) {
        await api.post(`/api/posts/${post._id}/unsave`);
        setIsSaved(false);
        showTransientStatus("Removed from saved");
      } else {
        await api.post(`/api/posts/${post._id}/save`);
        setIsSaved(true);
        showTransientStatus("Post saved");
      }
    } catch (err) {
      console.error("Failed to toggle save:", err.message);
      showTransientStatus("Action failed");
    }
  };

  if (isDeleted) {
    return null;
  }

  return (
    <article className="post-container">
      <div className="post-wrapper">
        <div className="post-top">
          <div className="post-top-left">
            <Link to={`/profile/${authorUsername}`} className="post-author-link">
              <img
                src={authorAvatar}
                alt={authorUsername}
                className="post-profile-pic"
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={handleAvatarError}
              />
              <div className="post-author-meta">
                <div className="post-author-line">
                  <span className="post-username">{authorUsername}</span>
                  {post.group && !hideGroupBadge && (
                    <Link
                      to={`/group/${post.group._id}`}
                      className="post-group-badge"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Groups sx={{ fontSize: 13 }} />
                      <span>{post.group.name}</span>
                    </Link>
                  )}
                </div>
                <span className="post-timelapse">
                  {moment(post.createdAt).fromNow()}
                </span>
              </div>
            </Link>
          </div>

          <div className="post-top-right" ref={menuRef}>
            <button
              type="button"
              className="post-more-btn"
              aria-label="Post options"
              onClick={() => setShowMenu((prev) => !prev)}
            >
              <MoreVert fontSize="small" />
            </button>
            {showMenu && (
              <div className="dropdown-menu">
                {isOwner && (
                  <button
                    type="button"
                    className="dropdown-item"
                    onClick={() => {
                      setShowMenu(false);
                      setIsEditing(true);
                    }}
                  >
                    <EditOutlined fontSize="small" />
                    <span>Edit post</span>
                  </button>
                )}
                {canDeletePost && (
                  <button
                    type="button"
                    className="dropdown-item danger"
                    onClick={() => {
                      setShowMenu(false);
                      handlePostDelete();
                    }}
                  >
                    <DeleteOutline fontSize="small" />
                    <span>Delete post</span>
                  </button>
                )}
                <button
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    setShowMenu(false);
                    handleSavePost();
                  }}
                >
                  {isSaved ? <Bookmark fontSize="small" /> : <BookmarkBorder fontSize="small" />}
                  <span>{isSaved ? "Unsave post" : "Save post"}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="post-center">
          {isEditing ? (
            <form onSubmit={handleEditSubmit} className="post-edit-form">
              <textarea
                className="ib-textarea"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                rows={3}
                maxLength={500}
                autoFocus
              />
              <div className="post-edit-actions">
                <button type="submit" className="ib-btn ib-btn-primary ib-btn-sm">
                  Save
                </button>
                <button
                  type="button"
                  className="ib-btn ib-btn-secondary ib-btn-sm"
                  onClick={() => {
                    setIsEditing(false);
                    setEditDesc(post.desc || "");
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            post.desc && <p className="post-center-text">{post.desc}</p>
          )}
          {post.img && (
            <Link to={`/post/${post._id}`} className="post-img-link">
              <img
                src={getMediaUrl(post.img)}
                alt={post.desc || "Post attachment"}
                className="post-center-img"
                loading="lazy"
              />
            </Link>
          )}
        </div>

        <div className="post-stats-row">
          <span>
            {like} {like === 1 ? "like" : "likes"}
          </span>
          <div className="post-stats-right">
            {statusMessage && <span className="post-status-pill">{statusMessage}</span>}
            <button
              type="button"
              className="post-comments-count-btn"
              onClick={() => setShowComments((prev) => !prev)}
            >
              {totalComments} {totalComments === 1 ? "comment" : "comments"}
            </button>
          </div>
        </div>

        <div className="post-actions-bar">
          <button
            type="button"
            className={`post-action-btn ${isLiked ? "liked" : ""}`}
            onClick={likeHandler}
          >
            {isLiked ? <Favorite fontSize="small" /> : <FavoriteBorder fontSize="small" />}
            <span>{isLiked ? "Liked" : "Like"}</span>
          </button>

          <button
            type="button"
            className={`post-action-btn ${showComments ? "active" : ""}`}
            onClick={() => setShowComments((prev) => !prev)}
          >
            <ChatBubbleOutline fontSize="small" />
            <span>Comment</span>
          </button>

          <button
            type="button"
            className={`post-action-btn ${isSaved ? "saved" : ""}`}
            onClick={handleSavePost}
          >
            {isSaved ? <Bookmark fontSize="small" /> : <BookmarkBorder fontSize="small" />}
            <span>{isSaved ? "Saved" : "Save"}</span>
          </button>
        </div>

        {showComments && (
          <div className="comment-wrapper">
            <form className="comment-handler-container" onSubmit={handleComment}>
              <img
                className="commenter-profilePic"
                src={getMediaUrl(currentUser?.profilePicture, DEFAULT_AVATAR)}
                alt={currentUser?.username || "You"}
                referrerPolicy="no-referrer"
                onError={handleAvatarError}
              />
              <input
                type="text"
                className="comment-input"
                value={commentData}
                onChange={(e) => setCommentData(e.target.value)}
                placeholder="Write a comment..."
                maxLength={500}
                disabled={commentBusy}
              />
              <button
                type="submit"
                className="comment-btn-submit"
                disabled={commentBusy || !commentData.trim()}
                aria-label="Submit comment"
              >
                <Send fontSize="small" />
              </button>
            </form>

            {comments.length === 0 ? (
              <div className="comment-empty">No comments yet. Be the first to comment!</div>
            ) : (
              <div className="comment-list" onScroll={handleCommentsScroll}>
                {comments.map((comment, idx) => (
                  <Comments
                    key={comment._id || idx}
                    postId={post._id}
                    comment={comment}
                    currentUser={currentUser}
                    isPostOwner={isOwner}
                    onUpdate={handleUpdateComment}
                    onDelete={handleDeleteComment}
                  />
                ))}

                {loadingMoreComments && (
                  <div className="comment-loading-more">Loading more comments...</div>
                )}

                {!loadingMoreComments && hasMoreComments && (
                  <button
                    type="button"
                    className="comment-load-more-trigger"
                    onClick={handleLoadMoreComments}
                  >
                    Scroll or tap for more comments ({comments.length} of {totalComments})
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
