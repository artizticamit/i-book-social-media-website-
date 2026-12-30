import React, { useState } from "react";
import { Link } from "react-router-dom";
import moment from "moment";
import { EditOutlined, DeleteOutline, Check, Close } from "@mui/icons-material";
import "../post/post.css";
import { getMediaUrl, DEFAULT_AVATAR } from "../../api";

export default function Comments({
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

  const handleKeyDown = (e) => {
    if (e.key === "Escape") {
      setIsEditing(false);
      setEditText(comment.comment || "");
      setError("");
    }
  };

  const editedTooltip = comment.editedAt
    ? `Edited ${moment(comment.editedAt).format("MMM D, YYYY h:mm A")}`
    : "This comment was edited";

  return (
    <div className="comment-container">
      <Link to={`/profile/${comment.username}`} className="comment-avatar-link">
        <img
          className="commenter-profilePic"
          src={getMediaUrl(comment.profilePicture, DEFAULT_AVATAR)}
          alt={comment.username}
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
              onKeyDown={handleKeyDown}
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
      </div>
    </div>
  );
}
