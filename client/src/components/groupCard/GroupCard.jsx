import "./groupCard.css";
import React from "react";
import { useNavigate } from "react-router-dom";
import { PeopleOutline, AdminPanelSettings, CheckCircleOutline } from "@mui/icons-material";
import { getMediaUrl } from "../../api";

const MONOGRAM_COLORS = [
  "linear-gradient(135deg, #eb5119, #f97316)",
  "linear-gradient(135deg, #2563eb, #3b82f6)",
  "linear-gradient(135deg, #7c3aed, #a855f7)",
  "linear-gradient(135deg, #059669, #10b981)",
  "linear-gradient(135deg, #db2777, #ec4899)",
  "linear-gradient(135deg, #0891b2, #06b6d4)",
];

export function getGroupAccent(name = "") {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % MONOGRAM_COLORS.length;
  }
  return MONOGRAM_COLORS[Math.abs(hash) % MONOGRAM_COLORS.length];
}

export function getGroupInitials(name = "") {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "G";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export default function GroupCard({ group, currentUserId, onJoin }) {
  const navigate = useNavigate();
  if (!group) return null;

  const memberCount = Array.isArray(group.members) ? group.members.length : 0;
  const postCount = Array.isArray(group.posts) ? group.posts.length : 0;
  const isAdmin = Boolean(
    currentUserId && group.admin && group.admin.toString() === currentUserId
  );
  const isMember = Boolean(
    currentUserId &&
      Array.isArray(group.members) &&
      group.members.some((id) => id.toString() === currentUserId)
  );

  const handleOpen = () => {
    if (group._id) {
      navigate(`/group/${group._id}`);
    }
  };

  return (
    <article className="group-card" onClick={handleOpen} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") handleOpen(); }}>
      <div className="group-card-top">
        {group.profilePicture ? (
          <img
            src={getMediaUrl(group.profilePicture)}
            alt={group.name}
            className="group-card-monogram-img"
          />
        ) : (
          <div
            className="group-card-monogram"
            style={{ background: getGroupAccent(group.name) }}
          >
            {getGroupInitials(group.name)}
          </div>
        )}
        <div className="group-card-badges">
          {isAdmin && (
            <span className="group-badge admin">
              <AdminPanelSettings sx={{ fontSize: 13 }} />
              <span>Admin</span>
            </span>
          )}
          {!isAdmin && isMember && (
            <span className="group-badge member">
              <CheckCircleOutline sx={{ fontSize: 13 }} />
              <span>Joined</span>
            </span>
          )}
        </div>
      </div>

      <h3 className="group-card-name">{group.name}</h3>
      <p className="group-card-desc">
        {group.desc ? group.desc : "No description provided yet."}
      </p>

      <div className="group-card-footer">
        <span className="group-card-members">
          <PeopleOutline sx={{ fontSize: 16 }} />
          <span>
            {memberCount} {memberCount === 1 ? "member" : "members"} · {postCount}{" "}
            {postCount === 1 ? "post" : "posts"}
          </span>
        </span>

        {!isMember && typeof onJoin === "function" ? (
          <button
            type="button"
            className="ib-btn ib-btn-primary ib-btn-sm"
            onClick={(e) => {
              e.stopPropagation();
              onJoin(group);
            }}
          >
            Join
          </button>
        ) : (
          <span className="group-card-open-hint">Open →</span>
        )}
      </div>
    </article>
  );
}
