import React from "react";
import { PF } from "../../api";

export default function OnlineUsers({ user, handleClick }) {
  const handleUserClick = () => {
    if (typeof handleClick === "function") {
      handleClick(user);
    }
  };

  return (
    <div className="online-users-container" onClick={handleUserClick}>
      <div className="online-friends-list">
        <div className="online-friend">
          <img
            src={
              user.profilePicture
                ? PF + user.profilePicture
                : PF + "person/noAvatar.png"
            }
            alt={user.username}
            className="friend-profile-pic"
          />
          <span className="img-highlight-green"></span>
          <span className="friend-name">{user.username}</span>
        </div>
      </div>
    </div>
  );
}
