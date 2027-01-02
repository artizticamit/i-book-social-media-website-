import "./rightbar.css";
import React, { useEffect, useState, useContext, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Refresh,
  PersonAdd,
  Check,
  PeopleOutline,
  LocationOnOutlined,
  HomeOutlined,
  FavoriteBorder,
  Message,
} from "@mui/icons-material";
import { AuthContext } from "../../context/AuthContext";
import api, { getMediaUrl, DEFAULT_AVATAR, handleAvatarError } from "../../api";

const RELATIONSHIP_LABELS = {
  1: "Single",
  2: "In a relationship",
  3: "Complicated",
};

export function SuggestionsStrip() {
  const { user: currentUser, dispatch } = useContext(AuthContext);
  const [suggestions, setSuggestions] = useState([]);
  const [networkInfo, setNetworkInfo] = useState({ totalUsers: 0, candidateCount: 0 });
  const [loading, setLoading] = useState(false);
  const [busyIds, setBusyIds] = useState({});

  const loadSuggestions = useCallback(async () => {
    if (!currentUser || !currentUser._id) return;
    setLoading(true);
    try {
      const res = await api.get("/api/user/suggestions?limit=8");
      if (res.data) {
        setSuggestions(Array.isArray(res.data.suggestions) ? res.data.suggestions : []);
        setNetworkInfo({
          totalUsers: res.data.totalUsers || 0,
          candidateCount: res.data.candidateCount || 0,
        });
      }
    } catch (err) {
      console.error("Failed to fetch suggestions:", err.message);
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadSuggestions();
  }, [loadSuggestions]);

  const handleFollow = async (targetUser) => {
    if (!currentUser || busyIds[targetUser._id]) return;
    setBusyIds((prev) => ({ ...prev, [targetUser._id]: true }));
    try {
      await api.put(`/api/user/${targetUser._id}/follow`);
      setSuggestions((prev) => prev.filter((u) => u._id !== targetUser._id));
      setNetworkInfo((prev) => ({
        ...prev,
        candidateCount: Math.max(0, prev.candidateCount - 1),
      }));
      dispatch({ type: "INCREMENT_FOLLOWING" });
    } catch (err) {
      console.error("Follow failed:", err.message);
    } finally {
      setBusyIds((prev) => ({ ...prev, [targetUser._id]: false }));
    }
  };

  if (!currentUser || suggestions.length === 0) return null;

  return (
    <section className="mobile-suggestions-strip">
      <div className="mobile-suggestions-header">
        <div>
          <h3 className="mobile-suggestions-title">Suggested for you</h3>
          <span className="mobile-suggestions-sub">
            {networkInfo.totalUsers} {networkInfo.totalUsers === 1 ? "user" : "users"} in network
          </span>
        </div>
        <button
          type="button"
          className="ib-btn ib-btn-ghost ib-btn-sm"
          onClick={loadSuggestions}
          disabled={loading}
          aria-label="Refresh suggestions"
        >
          <Refresh fontSize="small" />
        </button>
      </div>
      <div className="mobile-suggestions-scroll">
        {suggestions.map((u) => (
          <div key={u._id} className="mobile-suggestion-card">
            <Link to={`/profile/${u.username}`} className="mobile-suggestion-link">
              <img
                src={getMediaUrl(u.profilePicture, DEFAULT_AVATAR)}
                alt={u.username}
                className="mobile-suggestion-avatar"
                referrerPolicy="no-referrer"
                onError={handleAvatarError}
              />
              <span className="mobile-suggestion-name">{u.username}</span>
            </Link>
            <button
              type="button"
              className="ib-btn ib-btn-primary ib-btn-sm"
              style={{ width: "100%" }}
              disabled={Boolean(busyIds[u._id])}
              onClick={() => handleFollow(u)}
            >
              Follow
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Rightbar({ user, username }) {
  const { user: currentUser, dispatch } = useContext(AuthContext);
  const [userData, setUserData] = useState(user || {});
  const [friends, setFriends] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [networkInfo, setNetworkInfo] = useState({ totalUsers: 0, candidateCount: 0 });
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [followed, setFollowed] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [suggestionBusy, setSuggestionBusy] = useState({});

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
    const targetId = username ? userData?._id : currentUser?._id;
    if (!targetId) {
      setFriends([]);
      return;
    }

    let cancelled = false;
    const getFriends = async () => {
      try {
        const res = await api.get(`/api/user/friends/${targetId}`);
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
  }, [username, userData?._id, currentUser?._id, currentUser?.followingCount]);

  const loadSuggestions = useCallback(async () => {
    if (username || !currentUser || !currentUser._id) return;
    setSuggestionsLoading(true);
    try {
      const res = await api.get("/api/user/suggestions?limit=6");
      if (res.data) {
        setSuggestions(Array.isArray(res.data.suggestions) ? res.data.suggestions : []);
        setNetworkInfo({
          totalUsers: res.data.totalUsers || 0,
          candidateCount: res.data.candidateCount || 0,
        });
      }
    } catch (err) {
      console.error("Failed to fetch suggestions:", err.message);
    } finally {
      setSuggestionsLoading(false);
    }
  }, [username, currentUser]);

  useEffect(() => {
    if (!username) {
      loadSuggestions();
    }
  }, [username, loadSuggestions]);

  const handleFollowProfile = async () => {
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

  const handleFollowSuggestion = async (suggestedUser) => {
    if (!currentUser || suggestionBusy[suggestedUser._id]) return;

    const alreadyFollowed = Boolean(suggestedUser.followedNow);
    setSuggestionBusy((prev) => ({ ...prev, [suggestedUser._id]: true }));
    try {
      if (alreadyFollowed) {
        await api.put(`/api/user/${suggestedUser._id}/unfollow`);
        setSuggestions((prev) =>
          prev.map((u) =>
            u._id === suggestedUser._id ? { ...u, followedNow: false } : u
          )
        );
        setFriends((prev) => prev.filter((f) => f._id !== suggestedUser._id));
        dispatch({ type: "DECREMENT_FOLLOWING" });
      } else {
        await api.put(`/api/user/${suggestedUser._id}/follow`);
        setSuggestions((prev) =>
          prev.map((u) =>
            u._id === suggestedUser._id ? { ...u, followedNow: true } : u
          )
        );
        setFriends((prev) =>
          prev.some((f) => f._id === suggestedUser._id)
            ? prev
            : [
                {
                  _id: suggestedUser._id,
                  username: suggestedUser.username,
                  profilePicture: suggestedUser.profilePicture || "",
                },
                ...prev,
              ]
        );
        dispatch({ type: "INCREMENT_FOLLOWING" });
      }
    } catch (err) {
      console.error("Suggestion follow action failed:", err.message);
    } finally {
      setSuggestionBusy((prev) => ({ ...prev, [suggestedUser._id]: false }));
    }
  };

  const HomeRightbar = () => (
    <div className="rightbar-stack">
      <section className="rightbar-card">
        <div className="rightbar-card-header">
          <h3 className="rightbar-card-title">
            <PeopleOutline fontSize="small" />
            <span>Your Friends</span>
          </h3>
          <span className="rightbar-count-pill">{friends.length}</span>
        </div>

        {friends.length === 0 ? (
          <div className="rightbar-empty">
            You aren&apos;t following anyone yet. Follow people from suggestions below!
          </div>
        ) : (
          <div className="rightbar-user-list">
            {friends.map((friend) => (
              <Link
                to={`/profile/${friend.username}`}
                key={friend._id}
                className="rightbar-user-row"
              >
                <img
                  src={getMediaUrl(friend.profilePicture, DEFAULT_AVATAR)}
                  alt={friend.username}
                  className="friend-profile-pic"
                  referrerPolicy="no-referrer"
                  onError={handleAvatarError}
                />
                <span className="rightbar-user-name">{friend.username}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="rightbar-card">
        <div className="rightbar-card-header">
          <div>
            <h3 className="rightbar-card-title">Suggested for You</h3>
            <p className="rightbar-card-sub">
              {networkInfo.totalUsers > 0
                ? `${networkInfo.totalUsers} ${
                    networkInfo.totalUsers === 1 ? "person" : "people"
                  } in the network`
                : "Discover people to follow"}
            </p>
          </div>
          <button
            type="button"
            className="ib-btn ib-btn-ghost ib-btn-sm"
            onClick={loadSuggestions}
            disabled={suggestionsLoading}
            title="Shuffle suggestions"
            aria-label="Refresh suggestions"
          >
            <Refresh fontSize="small" />
          </button>
        </div>

        {suggestionsLoading && suggestions.length === 0 ? (
          <div className="rightbar-empty">Finding suggestions...</div>
        ) : suggestions.length === 0 ? (
          <div className="rightbar-empty">
            {networkInfo.totalUsers <= 1
              ? "No other users in the network yet."
              : "You're already following everyone in the network!"}
          </div>
        ) : (
          <div className="rightbar-user-list">
            {suggestions.map((u) => (
              <div key={u._id} className="rightbar-suggestion-row">
                <Link
                  to={`/profile/${u.username}`}
                  className="rightbar-suggestion-link"
                >
                  <img
                    src={getMediaUrl(u.profilePicture, DEFAULT_AVATAR)}
                    alt={u.username}
                    className="friend-profile-pic"
                    referrerPolicy="no-referrer"
                    onError={handleAvatarError}
                  />
                  <div className="rightbar-suggestion-meta">
                    <span className="rightbar-user-name">{u.username}</span>
                    <span className="rightbar-user-sub">
                      {u.city
                        ? u.city
                        : `${u.followerCount || 0} follower${
                            u.followerCount === 1 ? "" : "s"
                          }`}
                    </span>
                  </div>
                </Link>
                <button
                  type="button"
                  className={`ib-btn ib-btn-sm ${
                    u.followedNow ? "ib-btn-secondary" : "ib-btn-primary"
                  }`}
                  disabled={Boolean(suggestionBusy[u._id])}
                  onClick={() => handleFollowSuggestion(u)}
                >
                  {u.followedNow ? (
                    <>
                      <Check sx={{ fontSize: 14 }} />
                      <span>Following</span>
                    </>
                  ) : (
                    <>
                      <PersonAdd sx={{ fontSize: 14 }} />
                      <span>Follow</span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );

  const ProfileRightbar = () => (
    <div className="rightbar-stack">
      {currentUser && userData.username && userData.username !== currentUser.username && (
        <div className="rightbar-profile-actions">
          <button
            type="button"
            className={`ib-btn rightbar-profile-follow-btn ${
              followed ? "ib-btn-secondary" : "ib-btn-primary"
            }`}
            onClick={handleFollowProfile}
            disabled={followBusy}
          >
            {followed ? (
              <>
                <Check fontSize="small" />
                <span>Following</span>
              </>
            ) : (
              <>
                <PersonAdd fontSize="small" />
                <span>Follow</span>
              </>
            )}
          </button>
          {userData._id && (
            <Link
              to={`/messages?user=${userData._id}`}
              className="ib-btn ib-btn-secondary rightbar-profile-msg-btn"
              style={{ textDecoration: "none" }}
            >
              <Message fontSize="small" />
              <span>Message</span>
            </Link>
          )}
        </div>
      )}

      <section className="rightbar-card">
        <h3 className="rightbar-card-title" style={{ marginBottom: "12px" }}>
          About {userData.username}
        </h3>
        <div className="rightbar-stats-grid">
          <div className="rightbar-stat-box">
            <span className="rightbar-stat-value">{userData.followerCount || 0}</span>
            <span className="rightbar-stat-label">Followers</span>
          </div>
          <div className="rightbar-stat-box">
            <span className="rightbar-stat-value">{userData.followingCount || 0}</span>
            <span className="rightbar-stat-label">Following</span>
          </div>
        </div>
        <div className="rightbar-info-list">
          <div className="rightbar-info-item">
            <LocationOnOutlined fontSize="small" className="rightbar-info-icon" />
            <span className="rightbar-info-key">City:</span>
            <span className="rightbar-info-value">{userData.city || "Not specified"}</span>
          </div>
          <div className="rightbar-info-item">
            <HomeOutlined fontSize="small" className="rightbar-info-icon" />
            <span className="rightbar-info-key">From:</span>
            <span className="rightbar-info-value">{userData.from || "Not specified"}</span>
          </div>
          <div className="rightbar-info-item">
            <FavoriteBorder fontSize="small" className="rightbar-info-icon" />
            <span className="rightbar-info-key">Status:</span>
            <span className="rightbar-info-value">
              {RELATIONSHIP_LABELS[userData.relationship] || "Not specified"}
            </span>
          </div>
        </div>
      </section>

      <section className="rightbar-card">
        <div className="rightbar-card-header">
          <h3 className="rightbar-card-title">Following</h3>
          <span className="rightbar-count-pill">{friends.length}</span>
        </div>
        {friends.length === 0 ? (
          <div className="rightbar-empty">Not following anyone yet.</div>
        ) : (
          <div className="rightbar-followings">
            {friends.map((friend) => (
              <Link
                to={`/profile/${friend.username}`}
                key={friend._id}
                className="rightbar-following"
              >
                <img
                  src={getMediaUrl(friend.profilePicture, DEFAULT_AVATAR)}
                  alt={friend.username}
                  className="rightbar-following-img"
                  referrerPolicy="no-referrer"
                  onError={handleAvatarError}
                />
                <span className="rightbar-following-name">{friend.username}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );

  return (
    <aside className={`rightbar-container ${username ? "profile-mode" : "home-mode"}`}>
      <div className="rightbar-wrapper">
        {username ? <ProfileRightbar /> : <HomeRightbar />}
      </div>
    </aside>
  );
}
