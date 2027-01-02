import "./share.css";
import { PermMedia, Cancel, Send } from "@mui/icons-material";
import React, { useState, useEffect, useContext, useRef } from "react";
import { AuthContext } from "../../context/AuthContext";
import api, { getMediaUrl, DEFAULT_AVATAR, handleAvatarError } from "../../api";

export default function Share({
  onPostCreated,
  endpoint = "/api/posts",
  placeholder,
  fileInputId = "share-file-input",
}) {
  const { user: currentUser } = useContext(AuthContext);
  const desc = useRef();

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  const submitHandle = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const text = desc.current ? desc.current.value.trim() : "";
    if (!text && !file) {
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      const newPost = { desc: text };

      if (file) {
        const data = new FormData();
        data.append("file", file);
        const uploadRes = await api.post("/api/upload", data);
        newPost.img = uploadRes.data.filename;
      }

      const res = await api.post(endpoint, newPost);
      if (desc.current) {
        desc.current.value = "";
      }
      setFile(null);

      if (typeof onPostCreated === "function") {
        onPostCreated(res.data);
      }
    } catch (err) {
      const message =
        (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
        "Failed to create post. Please try again.";
      setError(typeof message === "string" ? message : "Failed to create post");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!currentUser) return null;

  return (
    <div className="share-container">
      <div className="share-wrapper">
        <div className="share-top">
          <img
            className="share-profile-pic"
            src={getMediaUrl(currentUser.profilePicture, DEFAULT_AVATAR)}
            alt={currentUser.username}
            referrerPolicy="no-referrer"
            onError={handleAvatarError}
          />
          <input
            type="text"
            className="share-input"
            placeholder={placeholder || `What's on your mind, ${currentUser.username}?`}
            ref={desc}
            maxLength={500}
          />
        </div>

        {previewUrl && (
          <div className="share-img-container">
            <img className="share-img" src={previewUrl} alt="Selected preview" />
            <button
              type="button"
              className="share-cancel-img"
              aria-label="Remove image"
              onClick={() => setFile(null)}
            >
              <Cancel fontSize="small" />
            </button>
          </div>
        )}

        {error && <div className="ib-error-banner">{error}</div>}

        <hr className="share-hr" />

        <form className="share-bottom" onSubmit={submitHandle}>
          <label htmlFor={fileInputId} className="share-option">
            <PermMedia htmlColor="#eb5119" fontSize="small" />
            <span className="share-option-text">Add Photo</span>
            <input
              style={{ display: "none" }}
              type="file"
              id={fileInputId}
              accept=".png,.jpeg,.jpg,.webp,.gif"
              onChange={(e) => {
                const selected = e.target.files && e.target.files[0];
                if (selected) {
                  if (selected.size > 5 * 1024 * 1024) {
                    setError("Image must be 5 MB or smaller.");
                    return;
                  }
                  setError("");
                  setFile(selected);
                }
              }}
            />
          </label>

          <button
            className="ib-btn ib-btn-primary share-btn"
            type="submit"
            disabled={isSubmitting}
          >
            <Send sx={{ fontSize: 16 }} />
            <span>{isSubmitting ? "Posting..." : "Post"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
