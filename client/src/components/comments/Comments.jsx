import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import moment from "moment";
import {
  EditOutlined,
  DeleteOutline,
  Check,
  Close,
  ReplyOutlined,
  Send,
  ExpandMore,
  ExpandLess,
} from "@mui/icons-material";
import "../post/post.css";
import api, { getMediaUrl, DEFAULT_AVATAR, handleAvatarError } from "../../api";

const INITIAL_REPLY_PREVIEW = 2;
const REPLIES_PAGE_SIZE = 3;

function ReplyItem({
  reply,
  currentUser,
  isCommentAuthor,
  isPostOwner,
  onUpdate,
  onDelete,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(reply.reply || "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const replyUserId =
    reply.userId && typeof reply.userId === "object" ? reply.userId._id : reply.userId;
  const isAuthor = Boolean(
    currentUser && replyUserId && currentUser._id === replyUserId.toString()
  );
  const isAdmin = Boolean(currentUser && currentUser.isAdmin);
  const canEdit = isAuthor || isAdmin;
  const canDelete = isAuthor || isCommentAuthor || isPostOwner || isAdmin;

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmed = editText.trim();
    if (!trimmed) {
      setError("Reply cannot be empty");
      return;
    }
    if (trimmed === reply.reply) {
      setIsEditing(false);
      setError("");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onUpdate(reply._id, trimmed);
      setIsEditing(false);
    } catch (err) {
      const msg =
        (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
        "Failed to update reply";
      setError(typeof msg === "string" ? msg : "Failed to update reply");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    setBusy(true);
    setError("");
    try {
      await onDelete(reply._id);
    } catch (err) {
      const msg =
        (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
        "Failed to delete reply";
      setError(typeof msg === "string" ? msg : "Failed to delete reply");
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  const editedTooltip = reply.editedAt
    ? `Edited ${moment(reply.editedAt).format("MMM D, YYYY h:mm A")}`
    : "This reply was edited";

  return (
    <div className="reply-item">
      <Link to={`/profile/${reply.username}`} className="comment-avatar-link">
        <img
          className="reply-avatar"
          src={getMediaUrl(reply.profilePicture, DEFAULT_AVATAR)}
          alt={reply.username}
          referrerPolicy="no-referrer"
          onError={handleAvatarError}
        />
      </Link>

      <div className="reply-body-card">
        <div className="comment-header-row">
          <div className="comment-meta">
            <Link to={`/profile/${reply.username}`} className="comment-username">
              {reply.username}
            </Link>
            {reply.createdAt && (
              <span className="comment-time">{moment(reply.createdAt).fromNow()}</span>
            )}
            {reply.isEdited && (
              <span className="comment-edited-badge" title={editedTooltip}>
                Edited
              </span>
            )}
          </div>

          {!isEditing && (canEdit || canDelete) && (
            <div className="comment-actions">
              {confirmDelete ? (
                <div className="comment-confirm-delete">
                  <span>Delete?</span>
                  <button
                    type="button"
                    className="comment-inline-action danger"
                    onClick={handleConfirmDelete}
                    disabled={busy}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    className="comment-inline-action"
                    onClick={() => setConfirmDelete(false)}
                    disabled={busy}
                  >
                    No
                  </button>
                </div>
              ) : (
                <>
                  {canEdit && (
                    <button
                      type="button"
                      className="comment-icon-btn"
                      aria-label="Edit reply"
                      title="Edit reply"
                      onClick={() => {
                        setEditText(reply.reply || "");
                        setError("");
                        setIsEditing(true);
                      }}
                    >
                      <EditOutlined sx={{ fontSize: 14 }} />
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      className="comment-icon-btn danger"
                      aria-label="Delete reply"
                      title="Delete reply"
                      onClick={() => setConfirmDelete(true)}
                    >
                      <DeleteOutline sx={{ fontSize: 14 }} />
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {isEditing ? (
          <form className="comment-edit-form" onSubmit={handleSave}>
            <input
              type="text"
              className="ib-input comment-edit-input"
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setIsEditing(false);
                  setEditText(reply.reply || "");
                  setError("");
                }
              }}
              maxLength={500}
              autoFocus
              disabled={busy}
              aria-label="Edit reply text"
            />
            <div className="comment-edit-btns">
              <button
                type="submit"
                className="ib-btn ib-btn-primary ib-btn-sm"
                disabled={busy || !editText.trim()}
              >
                <Check sx={{ fontSize: 14 }} />
                <span>{busy ? "Saving..." : "Save"}</span>
              </button>
              <button
                type="button"
                className="ib-btn ib-btn-secondary ib-btn-sm"
                disabled={busy}
                onClick={() => {
                  setIsEditing(false);
                  setEditText(reply.reply || "");
                  setError("");
                }}
              >
                <Close sx={{ fontSize: 14 }} />
                <span>Cancel</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="comment-desc reply-desc">{reply.reply}</div>
        )}

        {error && <div className="comment-error">{error}</div>}
      </div>
    </div>
  );
}

export default function Comments({
  postId,
  comment,
  currentUser,
  isPostOwner = false,
  onUpdate,
  onDelete,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(comment.comment || "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Replies state (compact preview by default, loads more on click)
  const [replies, setReplies] = useState(
    Array.isArray(comment.replies) ? comment.replies : []
  );
  const [replyCount, setReplyCount] = useState(
    typeof comment.replyCount === "number"
      ? comment.replyCount
      : Array.isArray(comment.replies)
      ? comment.replies.length
      : 0
  );
  const [loadedRepliesCount, setLoadedRepliesCount] = useState(
    Array.isArray(comment.replies) ? comment.replies.length : 0
  );
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [replyInput, setReplyInput] = useState("");
  const [replyBusy, setReplyBusy] = useState(false);
  const [loadingMoreReplies, setLoadingMoreReplies] = useState(false);
  const [replyError, setReplyError] = useState("");

  useEffect(() => {
    const initialReplies = Array.isArray(comment.replies) ? comment.replies : [];
    setReplies(initialReplies);
    setLoadedRepliesCount(initialReplies.length);
    setReplyCount(
      typeof comment.replyCount === "number" ? comment.replyCount : initialReplies.length
    );
  }, [comment._id, comment.replies, comment.replyCount]);

  const commentUserId =
    comment.userId && typeof comment.userId === "object"
      ? comment.userId._id
      : comment.userId;

  const isAuthor = Boolean(
    currentUser && commentUserId && currentUser._id === commentUserId.toString()
  );
  const isAdmin = Boolean(currentUser && currentUser.isAdmin);
  const canEdit = isAuthor || isAdmin;
  const canDelete = isAuthor || isPostOwner || isAdmin;

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmed = editText.trim();
    if (!trimmed) {
      setError("Comment cannot be empty");
      return;
    }
    if (trimmed === comment.comment) {
      setIsEditing(false);
      setError("");
      return;
    }
    if (typeof onUpdate !== "function") return;

    setBusy(true);
    setError("");
    try {
      await onUpdate(comment._id, trimmed);
      setIsEditing(false);
    } catch (err) {
      const message =
        (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
        "Failed to update comment";
      setError(typeof message === "string" ? message : "Failed to update comment");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (typeof onDelete !== "function") return;
    setBusy(true);
    setError("");
    try {
      await onDelete(comment._id);
    } catch (err) {
      const message =
        (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
        "Failed to delete comment";
      setError(typeof message === "string" ? message : "Failed to delete comment");
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  const handleLoadMoreReplies = async () => {
    if (!postId || !comment._id || loadingMoreReplies) return;
    setLoadingMoreReplies(true);
    setReplyError("");
    try {
      const res = await api.get(
        `/api/posts/${postId}/comment/${comment._id}/replies?skip=${loadedRepliesCount}&limit=${REPLIES_PAGE_SIZE}`
      );
      if (res.data && Array.isArray(res.data.replies)) {
        setReplies((prev) => {
          const existingIds = new Set(prev.map((r) => r._id));
          return [...prev, ...res.data.replies.filter((r) => !existingIds.has(r._id))];
        });
        setLoadedRepliesCount((prev) => prev + res.data.replies.length);
        if (typeof res.data.totalReplies === "number") {
          setReplyCount(res.data.totalReplies);
        }
      }
    } catch (err) {
      setReplyError("Could not load more replies");
    } finally {
      setLoadingMoreReplies(false);
    }
  };

  const handleCollapseReplies = () => {
    setReplies((prev) => prev.slice(0, INITIAL_REPLY_PREVIEW));
    setLoadedRepliesCount((prev) => Math.min(prev, INITIAL_REPLY_PREVIEW));
  };

  const handleAddReply = async (e) => {
    e.preventDefault();
    const trimmed = replyInput.trim();
    if (!trimmed || !currentUser || !postId || replyBusy) return;

    setReplyBusy(true);
    setReplyError("");
    try {
      const res = await api.post(`/api/posts/${postId}/comment/${comment._id}/reply`, {
        reply: trimmed,
      });
      if (res.data && res.data.reply) {
        setReplies((prev) => {
          if (prev.some((r) => r._id === res.data.reply._id)) return prev;
          return [...prev, res.data.reply];
        });
        if (typeof res.data.replyCount === "number") {
          setReplyCount(res.data.replyCount);
        } else {
          setReplyCount((prev) => prev + 1);
        }
        // Only bump offset when all previous replies were already loaded
        if (loadedRepliesCount >= replyCount) {
          setLoadedRepliesCount((prev) => prev + 1);
        }
        setReplyInput("");
        setShowReplyForm(false);
      }
    } catch (err) {
      const msg =
        (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
        "Could not post reply";
      setReplyError(typeof msg === "string" ? msg : "Could not post reply");
    } finally {
      setReplyBusy(false);
    }
  };

  const handleUpdateReply = async (replyId, nextText) => {
    const res = await api.put(
      `/api/posts/${postId}/comment/${comment._id}/reply/${replyId}`,
      { reply: nextText }
    );
    setReplies((prev) =>
      prev.map((r) => (r._id === replyId ? { ...r, ...res.data } : r))
    );
  };

  const handleDeleteReply = async (replyId) => {
    const res = await api.delete(
      `/api/posts/${postId}/comment/${comment._id}/reply/${replyId}`
    );
    setReplies((prev) => prev.filter((r) => r._id !== replyId));
    setLoadedRepliesCount((prev) => Math.max(0, prev - 1));
    if (res.data && typeof res.data.replyCount === "number") {
      setReplyCount(res.data.replyCount);
    } else {
      setReplyCount((prev) => Math.max(0, prev - 1));
    }
  };

  const remainingReplies = Math.max(0, replyCount - replies.length);

  const editedTooltip = comment.editedAt
    ? `Edited ${moment(comment.editedAt).format("MMM D, YYYY h:mm A")}`
    : "This comment was edited";

  return (
    <div className="comment-thread">
      <div className="comment-container">
        <Link to={`/profile/${comment.username}`} className="comment-avatar-link">
          <img
            className="commenter-profilePic"
            src={getMediaUrl(comment.profilePicture, DEFAULT_AVATAR)}
            alt={comment.username}
            referrerPolicy="no-referrer"
            onError={handleAvatarError}
          />
        </Link>

        <div className="comment-body-card">
          <div className="comment-header-row">
            <div className="comment-meta">
              <Link to={`/profile/${comment.username}`} className="comment-username">
                {comment.username}
              </Link>
              {comment.createdAt && (
                <span className="comment-time">
                  {moment(comment.createdAt).fromNow()}
                </span>
              )}
              {comment.isEdited && (
                <span className="comment-edited-badge" title={editedTooltip}>
                  Edited
                </span>
              )}
            </div>

            {!isEditing && (canEdit || canDelete) && (
              <div className="comment-actions">
                {confirmDelete ? (
                  <div className="comment-confirm-delete">
                    <span>Delete?</span>
                    <button
                      type="button"
                      className="comment-inline-action danger"
                      onClick={handleConfirmDelete}
                      disabled={busy}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      className="comment-inline-action"
                      onClick={() => setConfirmDelete(false)}
                      disabled={busy}
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <>
                    {canEdit && (
                      <button
                        type="button"
                        className="comment-icon-btn"
                        aria-label="Edit comment"
                        title="Edit comment"
                        onClick={() => {
                          setEditText(comment.comment || "");
                          setError("");
                          setIsEditing(true);
                        }}
                      >
                        <EditOutlined sx={{ fontSize: 16 }} />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        className="comment-icon-btn danger"
                        aria-label="Delete comment"
                        title="Delete comment"
                        onClick={() => setConfirmDelete(true)}
                      >
                        <DeleteOutline sx={{ fontSize: 16 }} />
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {isEditing ? (
            <form className="comment-edit-form" onSubmit={handleSave}>
              <input
                type="text"
                className="ib-input comment-edit-input"
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setIsEditing(false);
                    setEditText(comment.comment || "");
                    setError("");
                  }
                }}
                maxLength={500}
                autoFocus
                disabled={busy}
                aria-label="Edit comment text"
              />
              <div className="comment-edit-btns">
                <button
                  type="submit"
                  className="ib-btn ib-btn-primary ib-btn-sm"
                  disabled={busy || !editText.trim()}
                >
                  <Check sx={{ fontSize: 15 }} />
                  <span>{busy ? "Saving..." : "Save"}</span>
                </button>
                <button
                  type="button"
                  className="ib-btn ib-btn-secondary ib-btn-sm"
                  disabled={busy}
                  onClick={() => {
                    setIsEditing(false);
                    setEditText(comment.comment || "");
                    setError("");
                  }}
                >
                  <Close sx={{ fontSize: 15 }} />
                  <span>Cancel</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="comment-desc">{comment.comment}</div>
          )}

          {error && <div className="comment-error">{error}</div>}

          {!isEditing && currentUser && (
            <div className="comment-footer-actions">
              <button
                type="button"
                className="comment-reply-trigger"
                onClick={() => {
                  setReplyError("");
                  setShowReplyForm((prev) => !prev);
                }}
              >
                <ReplyOutlined sx={{ fontSize: 14 }} />
                <span>{showReplyForm ? "Cancel" : "Reply"}</span>
              </button>
              {replyCount > 0 && (
                <span className="comment-reply-count">
                  {replyCount} {replyCount === 1 ? "reply" : "replies"}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Inline reply form */}
      {showReplyForm && (
        <form className="reply-form" onSubmit={handleAddReply}>
          <img
            className="reply-avatar"
            src={getMediaUrl(currentUser?.profilePicture, DEFAULT_AVATAR)}
            alt={currentUser?.username || "You"}
            referrerPolicy="no-referrer"
            onError={handleAvatarError}
          />
          <input
            type="text"
            className="comment-input reply-input"
            value={replyInput}
            onChange={(e) => setReplyInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setShowReplyForm(false);
                setReplyInput("");
              }
            }}
            placeholder={`Reply to ${comment.username}...`}
            maxLength={500}
            autoFocus
            disabled={replyBusy}
          />
          <button
            type="submit"
            className="comment-btn-submit reply-submit-btn"
            disabled={replyBusy || !replyInput.trim()}
            aria-label="Submit reply"
          >
            <Send sx={{ fontSize: 15 }} />
          </button>
        </form>
      )}

      {/* Compact nested replies section */}
      {(replies.length > 0 || remainingReplies > 0 || replyError) && (
        <div className="replies-section">
          {replies.map((reply) => (
            <ReplyItem
              key={reply._id}
              reply={reply}
              currentUser={currentUser}
              isCommentAuthor={isAuthor}
              isPostOwner={isPostOwner}
              onUpdate={handleUpdateReply}
              onDelete={handleDeleteReply}
            />
          ))}

          {replyError && <div className="comment-error">{replyError}</div>}

          <div className="replies-toggle-row">
            {remainingReplies > 0 && (
              <button
                type="button"
                className="replies-more-btn"
                disabled={loadingMoreReplies}
                onClick={handleLoadMoreReplies}
              >
                <ExpandMore sx={{ fontSize: 16 }} />
                <span>
                  {loadingMoreReplies
                    ? "Loading replies..."
                    : `View ${Math.min(REPLIES_PAGE_SIZE, remainingReplies)} more ${
                        Math.min(REPLIES_PAGE_SIZE, remainingReplies) === 1
                          ? "reply"
                          : "replies"
                      }${remainingReplies > REPLIES_PAGE_SIZE ? ` (${remainingReplies} left)` : ""}`}
                </span>
              </button>
            )}
            {replies.length > INITIAL_REPLY_PREVIEW && (
              <button
                type="button"
                className="replies-more-btn subtle"
                onClick={handleCollapseReplies}
              >
                <ExpandLess sx={{ fontSize: 16 }} />
                <span>Hide replies</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
