import React from "react";
import "../post/post.css";
import { PF } from "../../api";

export default function Comments({ comment }) {
  return (
    <div className="comment-container">
      <img
        className="commenter-profilePic"
        src={
          comment.profilePicture
            ? PF + comment.profilePicture
            : PF + "person/noAvatar.png"
        }
        alt={comment.username}
      />
      <div className="comment-container2">
        <div className="comment-username">{comment.username}</div>
        <div className="comment-desc">{comment.comment}</div>
      </div>
    </div>
  );
}
