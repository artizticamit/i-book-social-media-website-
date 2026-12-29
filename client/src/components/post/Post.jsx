import "./post.css";
import { MoreVert } from "@mui/icons-material";
import React, { useState, useEffect, useRef, useContext } from "react";
import { Link } from "react-router-dom";
import moment from "moment";
import { AuthContext } from "../../context/AuthContext";
import Comments from "../comments/Comments";
import api, { PF } from "../../api";

export default function Post({ post, handleDeletePost, handleUpdatePost }) {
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
  const [showComments, setShowComments] = useState(false);
  const [commentData, setCommentData] = useState("");
  const [comments, setComments] = useState(post.comments || []);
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

  const postRef = useRef(null);
  const author = post.author || {};
  const authorUsername = author.username || "Unknown";
  const authorAvatar = author.profilePicture
    ? PF + author.profilePicture
    : PF + "person/noAvatar.png";
  const isOwner = Boolean(
    currentUser &&
      post.userId &&
      currentUser._id === (typeof post.userId === "string" ? post.userId : post.userId._id)
  );

  useEffect(() => {
    setLike(initialLikeCount);
    setIsLiked(initialIsLiked);
  }, [initialLikeCount, initialIsLiked]);

  useEffect(() => {
    setEditDesc(post.desc || "");
  }, [post.desc]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (postRef.current && !postRef.current.contains(event.target)) {
        setShowMenu(false);
        setShowComments(false);
      }
    };

    document.addEventListener("click", handleClickOutside);
    return () => {
      document.removeEventListener("click", handleClickOutside);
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
    if (!trimmed || !currentUser) return;

    try {
      const res = await api.put(`/api/posts/comment/${post._id}`, {
        comment: trimmed,
      });
      setComments((prev) => [...prev, res.data]);
      setCommentData("");
    } catch (err) {
      console.error("Failed to add comment:", err.message);
    }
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
        showTransientStatus("Post unsaved");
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

  const options = [];
  if (isOwner) {
    options.push({ value: "edit", label: "Edit" });
    options.push({ value: "delete", label: "Delete" });
  }
  options.push({
    value: isSaved ? "unsave" : "save",
    label: isSaved ? "Unsave" : "Save",
  });

  const handleItemClick = (option) => {
    setShowMenu(false);
    if (option.value === "delete") {
      handlePostDelete();
    } else if (option.value === "edit") {
      setIsEditing(true);
    } else if (option.value === "save" || option.value === "unsave") {
      handleSavePost();
    }
  };

  if (isDeleted) {
    return null;
  }

  return (
    <div className="post-container">
      <div className="post-wrapper" ref={postRef}>
        <div className="post-top">
          <div className="post-top-left">
            <Link
              to={`/profile/${authorUsername}`}
              style={{
                textDecoration: "none",
                color: "black",
                display: "flex",
                alignItems: "center",
              }}
            >
              <img
                src={authorAvatar}
                alt={authorUsername}
                className="post-profile-pic"
                loading="lazy"
              />
              <span className="post-username">{authorUsername}</span>
            </Link>
            <span className="post-timelapse">
              {moment(post.createdAt).fromNow()}
            </span>
          </div>
          <div
            className="post-top-right"
            onClick={() => setShowMenu((prev) => !prev)}
          >
            <MoreVert />
            {showMenu && (
              <div className="dropdown-menu">
                {options.map((option) => (
                  <div
                    key={option.value}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleItemClick(option);
                    }}
                    className="dropdown-item"
                  >
                    {option.label}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="post-center">
          {isEditing ? (
            <form onSubmit={handleEditSubmit} style={{ display: "flex", gap: "8px", marginBottom: "8px" }}>
              <input
                type="text"
                className="comment-input"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                autoFocus
              />
              <button type="submit" className="comment-btn-submit">
                Save
              </button>
              <button
                type="button"
                className="comment-btn-submit"
                onClick={() => {
                  setIsEditing(false);
                  setEditDesc(post.desc || "");
                }}
              >
                Cancel
              </button>
            </form>
          ) : (
            post.desc && <span className="post-center-text">{post.desc}</span>
          )}
          {post.img && (
            <img
              src={PF + post.img}
              alt={post.desc || "Post attachment"}
              className="post-center-img"
              loading="lazy"
            />
          )}
        </div>

        <div className="post-bottom">
          <div className="post-bottom-left">
            <div className="post-likes">
              <img
                src="/assets/like.png"
                alt="Like"
                className="post-like-icon"
                onClick={likeHandler}
              />
              <img
                src="/assets/heart.png"
                alt="Heart"
                className="post-like-icon"
                onClick={likeHandler}
              />
              <span className="post-likes-counter">
                {like} {like === 1 ? "person likes" : "people like"} this.
              </span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            {statusMessage && (
              <span style={{ fontSize: "12px", color: "#555" }}>
                {statusMessage}
              </span>
            )}
            <div
              className="post-bottom-right"
              onClick={() => setShowComments((prev) => !prev)}
            >
              {comments.length > 0 ? `${comments.length} comments` : "comments"}
            </div>
          </div>
        </div>

        {showComments && (
          <div className="comment-wrapper">
            <form className="comment-handler-container" onSubmit={handleComment}>
              <input
                type="text"
                className="comment-input"
                autoFocus
                value={commentData}
                onChange={(e) => setCommentData(e.target.value)}
                placeholder="Write Comment"
              />
              <button type="submit" className="comment-btn-submit">
                Post
              </button>
            </form>
            {comments.map((comment, idx) => (
              <Comments comment={comment} key={comment._id || idx} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
