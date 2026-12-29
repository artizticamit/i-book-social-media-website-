import "./share.css";
import {
  PermMedia,
  Label,
  EmojiEmotions,
  Room,
  Cancel,
} from "@mui/icons-material";
import IosShareIcon from "@mui/icons-material/IosShare";
import React, { useState, useEffect, useContext, useRef } from "react";
import { AuthContext } from "../../context/AuthContext";
import api, { PF } from "../../api";

export default function Share({ onPostCreated }) {
  const { user: currentUser } = useContext(AuthContext);
  const desc = useRef();

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [isCompact, setIsCompact] = useState(window.innerWidth <= 650);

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

  useEffect(() => {
    const handleResize = () => {
      setIsCompact(window.innerWidth <= 650);
    };
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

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

      const res = await api.post("/api/posts", newPost);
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
            src={
              currentUser.profilePicture
                ? PF + currentUser.profilePicture
                : PF + "person/noAvatar.png"
            }
            alt={currentUser.username}
          />
          <input
            type="text"
            className="share-input"
            placeholder={`What's in your mind ${currentUser.username}?`}
            ref={desc}
          />
        </div>
        <hr className="share-hr" />
        {previewUrl && (
          <div className="share-img-container">
            <img className="share-img" src={previewUrl} alt="Selected preview" />
            <Cancel
              className="share-cancel-img"
              onClick={() => setFile(null)}
            />
          </div>
        )}
        {error && (
          <div style={{ color: "crimson", fontSize: "13px", marginBottom: "8px" }}>
            {error}
          </div>
        )}
        <form className="share-bottom" onSubmit={submitHandle}>
          <div className="share-options">
            <label htmlFor="file" className="share-option">
              <PermMedia htmlColor="tomato" className="share-icon" />
              <span className="share-option-text">Photo</span>
              <input
                style={{ display: "none" }}
                type="file"
                id="file"
                accept=".png,.jpeg,.jpg,.webp,.gif"
                onChange={(e) => {
                  const selected = e.target.files && e.target.files[0];
                  if (selected) setFile(selected);
                }}
              />
            </label>
            <div className="share-option">
              <Label htmlColor="blue" className="share-icon" />
              <span className="share-option-text">Tag</span>
            </div>
            <div className="share-option">
              <Room htmlColor="green" className="share-icon" />
              <span className="share-option-text">Locations</span>
            </div>
            <div className="share-option">
              <EmojiEmotions htmlColor="gold" className="share-icon emoji-icon" />
              <span className="share-option-text">Emojis</span>
            </div>
          </div>
          <button
            className="share-btn"
            type="submit"
            disabled={isSubmitting}
            aria-label="Share post"
          >
            {isCompact ? <IosShareIcon fontSize="small" /> : isSubmitting ? "Posting..." : "Share"}
          </button>
        </form>
      </div>
    </div>
  );
}
