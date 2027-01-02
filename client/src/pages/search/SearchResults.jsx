import "./searchResults.css";
import React, { useContext, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, PersonAdd, Check } from "@mui/icons-material";
import Topbar from "../../components/topbar/Topbar";
import Sidebar from "../../components/sidebar/Sidebar";
import Post from "../../components/post/Post";
import GroupCard from "../../components/groupCard/GroupCard";
import { AuthContext } from "../../context/AuthContext";
import { useIsMobile } from "../../hooks/useMediaQuery";
import api, { getMediaUrl, DEFAULT_AVATAR, handleAvatarError } from "../../api";

export default function SearchResults() {
  const isMobile = useIsMobile(960);
  const [openMenu, setOpenMenu] = useState(!isMobile);
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const [inputValue, setInputValue] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState("all");
  const [results, setResults] = useState({ users: [], posts: [], groups: [] });
  const [loading, setLoading] = useState(false);
  const [busyUserIds, setBusyUserIds] = useState({});
  const { user: currentUser, dispatch } = useContext(AuthContext);

  useEffect(() => {
    setOpenMenu(!isMobile);
  }, [isMobile]);

  useEffect(() => {
    setInputValue(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const q = initialQuery.trim();
    if (!q) {
      setResults({ users: [], posts: [], groups: [] });
      return undefined;
    }

    let cancelled = false;
    const runSearch = async () => {
      setLoading(true);
      try {
        const res = await api.get(
          `/api/search?q=${encodeURIComponent(q)}&userLimit=20&postLimit=25&groupLimit=15`
        );
        if (!cancelled && res.data) {
          setResults({
            users: Array.isArray(res.data.users) ? res.data.users : [],
            posts: Array.isArray(res.data.posts) ? res.data.posts : [],
            groups: Array.isArray(res.data.groups) ? res.data.groups : [],
          });
        }
      } catch (err) {
        if (!cancelled) {
          setResults({ users: [], posts: [], groups: [] });
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    runSearch();
    return () => {
      cancelled = true;
    };
  }, [initialQuery]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    setSearchParams(trimmed ? { q: trimmed } : {});
  };

  const handleToggleFollow = async (targetUser) => {
    if (!currentUser || busyUserIds[targetUser._id]) return;
    setBusyUserIds((prev) => ({ ...prev, [targetUser._id]: true }));
    try {
      if (targetUser.isFollowing) {
        await api.put(`/api/user/${targetUser._id}/unfollow`);
        setResults((prev) => ({
          ...prev,
          users: prev.users.map((u) =>
            u._id === targetUser._id
              ? {
                  ...u,
                  isFollowing: false,
                  followerCount: Math.max(0, (u.followerCount || 0) - 1),
                }
              : u
          ),
        }));
        dispatch({ type: "DECREMENT_FOLLOWING" });
      } else {
        await api.put(`/api/user/${targetUser._id}/follow`);
        setResults((prev) => ({
          ...prev,
          users: prev.users.map((u) =>
            u._id === targetUser._id
              ? {
                  ...u,
                  isFollowing: true,
                  followerCount: (u.followerCount || 0) + 1,
                }
              : u
          ),
        }));
        dispatch({ type: "INCREMENT_FOLLOWING" });
      }
    } catch (err) {
      console.error("Follow action failed:", err.message);
    } finally {
      setBusyUserIds((prev) => ({ ...prev, [targetUser._id]: false }));
    }
  };

  const totalCount =
    results.users.length + results.posts.length + results.groups.length;
  const trimmed = initialQuery.trim();

  return (
    <>
      <Topbar menu={openMenu} setmenu={setOpenMenu} />
      <div className="ib-layout">
        <Sidebar open={openMenu} onClose={() => isMobile && setOpenMenu(false)} />
        <main className="search-page">
          <div className="search-page-inner">
            <form className="search-page-form" onSubmit={handleSubmit}>
              <Search className="search-page-icon" />
              <input
                type="text"
                className="search-page-input"
                placeholder="Search users, posts, or groups..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
              />
              <button type="submit" className="ib-btn ib-btn-primary">
                Search
              </button>
            </form>

            {trimmed && (
              <div className="search-tabs">
                {[
                  { key: "all", label: `All (${totalCount})` },
                  { key: "users", label: `Users (${results.users.length})` },
                  { key: "posts", label: `Posts (${results.posts.length})` },
                  { key: "groups", label: `Groups (${results.groups.length})` },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    className={`search-tab ${activeTab === tab.key ? "active" : ""}`}
                    onClick={() => setActiveTab(tab.key)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {!trimmed && (
              <div className="search-empty-card">
                Search for any user by username/city, any post by keyword/author, or any group by name or ID.
              </div>
            )}

            {loading && <div className="ib-empty-state">Searching...</div>}

            {!loading && trimmed && totalCount === 0 && (
              <div className="search-empty-card">
                No results found for &ldquo;{trimmed}&rdquo;.
              </div>
            )}

            {!loading &&
              trimmed &&
              (activeTab === "all" || activeTab === "users") &&
              results.users.length > 0 && (
                <section className="search-result-section">
                  <h2 className="search-result-heading">Users</h2>
                  <div className="search-users-grid">
                    {results.users.map((u) => (
                      <div key={u._id} className="search-user-card">
                        <Link
                          to={`/profile/${u.username}`}
                          className="search-user-link"
                        >
                          <img
                            src={getMediaUrl(u.profilePicture, DEFAULT_AVATAR)}
                            alt={u.username}
                            className="search-user-avatar"
                            referrerPolicy="no-referrer"
                            onError={handleAvatarError}
                          />
                          <div className="search-user-info">
                            <div className="search-user-name">{u.username}</div>
                            <div className="search-user-meta">
                              {u.city ? `${u.city} · ` : ""}
                              {u.followerCount || 0} follower
                              {u.followerCount === 1 ? "" : "s"}
                            </div>
                          </div>
                        </Link>
                        {!u.isSelf && (
                          <button
                            type="button"
                            className={`ib-btn ib-btn-sm ${
                              u.isFollowing ? "ib-btn-secondary" : "ib-btn-primary"
                            }`}
                            disabled={Boolean(busyUserIds[u._id])}
                            onClick={() => handleToggleFollow(u)}
                          >
                            {u.isFollowing ? (
                              <>
                                <Check sx={{ fontSize: 15 }} />
                                <span>Following</span>
                              </>
                            ) : (
                              <>
                                <PersonAdd sx={{ fontSize: 15 }} />
                                <span>Follow</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

            {!loading &&
              trimmed &&
              (activeTab === "all" || activeTab === "groups") &&
              results.groups.length > 0 && (
                <section className="search-result-section">
                  <h2 className="search-result-heading">Groups</h2>
                  <div className="search-groups-grid">
                    {results.groups.map((g) => (
                      <GroupCard key={g._id} group={g} />
                    ))}
                  </div>
                </section>
              )}

            {!loading &&
              trimmed &&
              (activeTab === "all" || activeTab === "posts") &&
              results.posts.length > 0 && (
                <section className="search-result-section">
                  <h2 className="search-result-heading">Posts</h2>
                  {results.posts.map((p) => (
                    <Post
                      key={p._id}
                      post={p}
                      handleDeletePost={(postId) =>
                        setResults((prev) => ({
                          ...prev,
                          posts: prev.posts.filter((item) => item._id !== postId),
                        }))
                      }
                      handleUpdatePost={(updated) =>
                        setResults((prev) => ({
                          ...prev,
                          posts: prev.posts.map((item) =>
                            item._id === updated._id ? updated : item
                          ),
                        }))
                      }
                    />
                  ))}
                </section>
              )}
          </div>
        </main>
      </div>
    </>
  );
}
