import "./closeFriend.css";
import React from "react";
import { Link } from "react-router-dom";
import { PF } from "../../api";

export default function CloseFriend({ user }) {
  return (
    <li className="sidebar-friend-list-item">
      <Link className="sidebar-friend-link" to={`/profile/${user.username}`}>
        <img
          src={
            user.profilePicture
              ? PF + user.profilePicture
              : PF + "person/noAvatar.png"
          }
          alt={user.username}
          className="sidebar-friend-img"
        />
        <span className="sidebar-friend-name">{user.username}</span>
      </Link>
    </li>
  );
}
