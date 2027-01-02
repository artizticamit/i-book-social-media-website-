import "./onlineUsers.css";
import React from "react";
import { getMediaUrl, DEFAULT_AVATAR, handleAvatarError } from "../../api";

export default function OnlineUsers({
  user,
  handleClick,
  active = false,
  isOnline = false,
  subtitle = "",
  timestamp = "",
  unreadCount = 0,
}) {
  const handleUserClick = () => {
    if (typeof handleClick === "function") {
      handleClick(user);
    }
  };

  return (
    <button
      type="button"
      className={`friend-item-btn ${active ? "active" : ""}`}
      onClick={handleUserClick}
    >
      <div className="friend-item-avatar-wrap">
        <img
          src={getMediaUrl(user.profilePicture, DEFAULT_AVATAR)}
          alt={user.username}
          className="friend-item-pic"
          referrerPolicy="no-referrer"
          onError={handleAvatarError}
        />
        {isOnline && <span className="friend-online-dot" title="Online" />}
      </div>

      <div className="friend-item-body">
        <div className="friend-item-top-row">
          <span className="friend-item-name">{user.username}</span>
          {timestamp && <span className="friend-item-time">{timestamp}</span>}
        </div>
        {(subtitle || unreadCount > 0) && (
          <div className="friend-item-bottom-row">
            <span className={`friend-item-sub ${unreadCount > 0 ? "unread" : ""}`}>
              {subtitle}
            </span>
            {unreadCount > 0 && (
              <span className="friend-item-badge">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </div>
        )}
      </div>
    </button>
  );
}
