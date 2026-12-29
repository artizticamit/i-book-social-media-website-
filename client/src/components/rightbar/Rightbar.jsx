import "./rightbar.css";
import { Users } from "../../dummyData";
import OnlineUsers from "../onlineUsers/OnlineUsers";
import React, { useEffect, useState, useContext } from "react";
import { Link } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import api, { PF } from "../../api";

const RELATIONSHIP_LABELS = {
  1: "Single",
  2: "In a relationship",
  3: "Complicated",
};

export default function Rightbar({ user, username }) {
  const { user: currentUser, dispatch } = useContext(AuthContext);
  const [userData, setUserData] = useState(user || {});
  const [friends, setFriends] = useState([]);
  const [followed, setFollowed] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);

  useEffect(() => {
    if (!username) {
      setUserData(user || {});
      return;
    }

    let cancelled = false;
    const getUser = async () => {
      try {
        const res = await api.get(`/api/user?username=${encodeURIComponent(username)}`);
        if (!cancelled && res.data) {
          setUserData(res.data);
          if (typeof res.data.isFollowing === "boolean") {
            setFollowed(res.data.isFollowing);
          }
        }
      } catch (err) {
        console.error("Failed to fetch profile user:", err.message);
      }
    };
    getUser();

    return () => {
      cancelled = true;
    };
  }, [username, user]);

  useEffect(() => {
    if (!userData || !userData._id) {
      setFriends([]);
      return;
    }

    let cancelled = false;
    const getFriends = async () => {
      try {
        const res = await api.get(`/api/user/friends/${userData._id}`);
        if (!cancelled && Array.isArray(res.data)) {
          setFriends(res.data);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to fetch user friends:", err.message);
        }
      }
    };
    getFriends();

    return () => {
      cancelled = true;
    };
  }, [userData._id]);

  const handleFollow = async () => {
    if (!currentUser || !userData._id || followBusy) return;

    setFollowBusy(true);
    try {
      if (followed) {
        await api.put(`/api/user/${userData._id}/unfollow`);
        setFollowed(false);
        setUserData((prev) => ({
          ...prev,
          followerCount: Math.max(0, (prev.followerCount || 0) - 1),
        }));
        dispatch({ type: "DECREMENT_FOLLOWING" });
      } else {
        await api.put(`/api/user/${userData._id}/follow`);
        setFollowed(true);
        setUserData((prev) => ({
          ...prev,
          followerCount: (prev.followerCount || 0) + 1,
        }));
        dispatch({ type: "INCREMENT_FOLLOWING" });
      }
    } catch (err) {
      console.error("Follow action failed:", err.message);
    } finally {
      setFollowBusy(false);
    }
  };

  const UserFriends = ({ friend }) => (
    <div className="rightbar-followings">
      <div className="rightbar-following">
        <img
          src={
            friend.profilePicture
              ? PF + friend.profilePicture
              : PF + "person/noAvatar.png"
          }
          alt={friend.username}
          className="rightbar-following-img"
        />
        <span className="rightbar-following-name">{friend.username}</span>
      </div>
    </div>
  );

  const HomeRightbar = () => (
    <>
      <div className="rightbar-top">
        <div className="popular-content">
          <span className="rightbar-content-text">
            This is the popular content on going.
          </span>
          <img src="/assets/post/6.jpeg" alt="" className="rightbar-top-img" />
          <span className="rightbar-top-popular-content-hashtags">
            #cat #asthetic
          </span>
        </div>
      </div>
      <div className="rightbar-bottom">
        <div className="online-friends-heading">Online Friends</div>
        {Users.map((u) => (
          <OnlineUsers key={u.id} user={u} />
        ))}
      </div>
    </>
  );

  const ProfileRightbar = () => (
    <>
      {currentUser && userData.username && userData.username !== currentUser.username && (
        <button
          type="button"
          className="rightbar-follow-btn"
          onClick={handleFollow}
          disabled={followBusy}
        >
          {followed ? "Unfollow" : "Follow"}
        </button>
      )}
      <h4 className="rightbar-title">User information</h4>
      <div className="rightbar-info">
        <div className="rightbar-info-item">
          <span className="rightbar-info-key">Followers: </span>
          <span className="rightbar-info-value">
            {userData.followerCount || 0}
          </span>
        </div>
        <div className="rightbar-info-item">
          <span className="rightbar-info-key">Following: </span>
          <span className="rightbar-info-value">
            {userData.followingCount || 0}
          </span>
        </div>
        <div className="rightbar-info-item">
          <span className="rightbar-info-key">City: </span>
          <span className="rightbar-info-value">{userData.city || "NA"}</span>
        </div>
        <div className="rightbar-info-item">
          <span className="rightbar-info-key">From: </span>
          <span className="rightbar-info-value">{userData.from || "NA"}</span>
        </div>
        <div className="rightbar-info-item">
          <span className="rightbar-info-key">Relationship: </span>
          <span className="rightbar-info-value">
            {RELATIONSHIP_LABELS[userData.relationship] || "NA"}
          </span>
        </div>
        <h4 className="rightbar-title">Following</h4>
        {friends.map((friend) => (
          <Link to={`/profile/${friend.username}`} key={friend._id}>
            <UserFriends friend={friend} />
          </Link>
        ))}
      </div>
    </>
  );

  return (
    <div className="rightbar-container">
      <div className="rightbar-wrapper">
        {username ? <ProfileRightbar /> : <HomeRightbar />}
      </div>
    </div>
  );
}
