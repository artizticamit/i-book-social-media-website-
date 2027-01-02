import "./closeFriend.css";
import React from "react";
import { Link } from "react-router-dom";
import { getMediaUrl, DEFAULT_AVATAR, handleAvatarError } from "../../api";

export default function CloseFriend({ user, onNavigate }) {
  return (
    <li className="sidebar-friend-list-item">
      <Link
        className="sidebar-friend-link"
        to={`/profile/${user.username}`}
        onClick={onNavigate}
      >
        <img
          src={getMediaUrl(user.profilePicture, DEFAULT_AVATAR)}
          alt={user.username}
          className="sidebar-friend-img"
          referrerPolicy="no-referrer"
          onError={handleAvatarError}
        />
        <span className="sidebar-friend-name">{user.username}</span>
      </Link>
    </li>
  );
}
