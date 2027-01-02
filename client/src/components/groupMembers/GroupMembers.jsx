import React from "react";
import { Link } from "react-router-dom";
import { AdminPanelSettings } from "@mui/icons-material";
import { getMediaUrl, DEFAULT_AVATAR, handleAvatarError } from "../../api";

export default function GroupMembers({ user, isAdmin = false }) {
  if (!user) return null;

  return (
    <Link to={`/profile/${user.username}`} className="group-member-row">
      <img
        src={getMediaUrl(user.profilePicture, DEFAULT_AVATAR)}
        alt={user.username}
        className="group-member-avatar"
        referrerPolicy="no-referrer"
        onError={handleAvatarError}
      />
      <div className="group-member-info">
        <span className="group-member-name">{user.username}</span>
        {user.city && <span className="group-member-sub">{user.city}</span>}
      </div>
      {isAdmin && (
        <span className="group-badge admin">
          <AdminPanelSettings sx={{ fontSize: 13 }} />
          <span>Admin</span>
        </span>
      )}
    </Link>
  );
}
