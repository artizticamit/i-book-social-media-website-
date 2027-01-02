import "./topbar.css";
import {
  Search,
  Person,
  Message,
  LightMode,
  DarkMode,
  Close,
  Logout,
  Bookmark,
  Groups,
  Article,
  Menu as MenuIcon,
  ArrowForward,
} from "@mui/icons-material";
import { Link, useNavigate } from "react-router-dom";
import React, { useState, useRef, useEffect, useContext, useMemo } from "react";
import moment from "moment";
import { AuthContext } from "../../context/AuthContext";
import { useThemeMode } from "../../context/ThemeContext";
import { useSocket } from "../../context/SocketContext";
import { useLogout } from "../../hooks/useLogout";
import api, { getMediaUrl, DEFAULT_AVATAR, handleAvatarError } from "../../api";

export default function Topbar({ menu, setmenu }) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState({ users: [], posts: [], groups: [] });
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const topbarRef = useRef(null);
  const searchInputRef = useRef(null);
  const mobileSearchInputRef = useRef(null);

  const { user: currentUser } = useContext(AuthContext);
  const { isDark, toggleTheme } = useThemeMode();
  const { totalUnread } = useSocket();
  const { logout } = useLogout();
  const navigate = useNavigate();

  const handleLogout = () => {
    setDropdownOpen(false);
    logout();
    navigate("/login");
  };

  const handleToggleMenu = () => {
    if (typeof setmenu === "function") {
      setmenu((prev) => !prev);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (topbarRef.current && !topbarRef.current.contains(event.target)) {
        setDropdownOpen(false);
        setSearchOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (mobileSearchOpen && mobileSearchInputRef.current) {
      mobileSearchInputRef.current.focus();
    }
  }, [mobileSearchOpen]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed || !currentUser) {
      setSuggestions({ users: [], posts: [], groups: [] });
      setSearchLoading(false);
      setActiveIndex(-1);
      return undefined;
    }

    let cancelled = false;
    setSearchLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(
          `/api/search?q=${encodeURIComponent(trimmed)}&userLimit=5&postLimit=5&groupLimit=3`
        );
        if (!cancelled && res.data) {
          setSuggestions({
            users: Array.isArray(res.data.users) ? res.data.users : [],
            posts: Array.isArray(res.data.posts) ? res.data.posts : [],
            groups: Array.isArray(res.data.groups) ? res.data.groups : [],
          });
          setActiveIndex(-1);
        }
      } catch (err) {
        if (!cancelled) {
          setSuggestions({ users: [], posts: [], groups: [] });
        }
      } finally {
        if (!cancelled) {
          setSearchLoading(false);
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, currentUser]);

  const flatItems = useMemo(() => {
    const items = [];
    suggestions.users.forEach((u) => {
      items.push({ type: "user", key: `u-${u._id}`, href: `/profile/${u.username}`, data: u });
    });
    suggestions.posts.forEach((p) => {
      items.push({ type: "post", key: `p-${p._id}`, href: `/post/${p._id}`, data: p });
    });
    suggestions.groups.forEach((g) => {
      items.push({ type: "group", key: `g-${g._id}`, href: `/group/${g._id}`, data: g });
    });
    return items;
  }, [suggestions]);

  const closeSearch = () => {
    setSearchOpen(false);
    setMobileSearchOpen(false);
    setActiveIndex(-1);
  };

  const handleSelectItem = (href) => {
    closeSearch();
    navigate(href);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    if (activeIndex >= 0 && flatItems[activeIndex]) {
      handleSelectItem(flatItems[activeIndex].href);
      return;
    }
    closeSearch();
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === "Escape") {
      setSearchOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (!searchOpen || flatItems.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? flatItems.length - 1 : prev - 1));
    }
  };

  const trimmedQuery = query.trim();
  const hasAnyResults = flatItems.length > 0;

  const renderSuggestionsDropdown = () => {
    if (!searchOpen || !trimmedQuery) return null;

    let runningIndex = -1;

    return (
      <div className="search-dropdown" role="listbox" aria-label="Search suggestions">
        {searchLoading && (
          <div className="search-dropdown-state">Searching...</div>
        )}

        {!searchLoading && !hasAnyResults && (
          <div className="search-dropdown-state">
            No users, posts, or groups match &ldquo;{trimmedQuery}&rdquo;
          </div>
        )}

        {!searchLoading && suggestions.users.length > 0 && (
          <div className="search-section">
            <div className="search-section-label">Users</div>
            {suggestions.users.map((u) => {
              runningIndex += 1;
              const isActive = runningIndex === activeIndex;
              return (
                <button
                  key={u._id}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  className={`search-item ${isActive ? "active" : ""}`}
                  onClick={() => handleSelectItem(`/profile/${u.username}`)}
                >
                  <img
                    className="search-item-avatar"
                    src={getMediaUrl(u.profilePicture, DEFAULT_AVATAR)}
                    alt={u.username}
                    referrerPolicy="no-referrer"
                    onError={handleAvatarError}
                  />
                  <div className="search-item-text">
                    <span className="search-item-title">{u.username}</span>
                    <span className="search-item-meta">
                      {u.city ? `${u.city} · ` : ""}
                      {u.followerCount || 0} follower{u.followerCount === 1 ? "" : "s"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {!searchLoading && suggestions.posts.length > 0 && (
          <div className="search-section">
            <div className="search-section-label">Posts</div>
            {suggestions.posts.map((p) => {
              runningIndex += 1;
              const isActive = runningIndex === activeIndex;
              const snippet = p.desc
                ? p.desc.length > 72
                  ? `${p.desc.slice(0, 72)}...`
                  : p.desc
                : "Photo post";
              return (
                <button
                  key={p._id}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  className={`search-item ${isActive ? "active" : ""}`}
                  onClick={() => handleSelectItem(`/post/${p._id}`)}
                >
                  {p.img ? (
                    <img
                      className="search-item-thumb"
                      src={getMediaUrl(p.img)}
                      alt=""
                    />
                  ) : (
                    <span className="search-item-icon-wrap">
                      <Article fontSize="small" />
                    </span>
                  )}
                  <div className="search-item-text">
                    <span className="search-item-title">{snippet}</span>
                    <span className="search-item-meta">
                      by {p.author?.username || "Unknown"}
                      {p.group ? ` in ${p.group.name}` : ""} · {moment(p.createdAt).fromNow()}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {!searchLoading && suggestions.groups.length > 0 && (
          <div className="search-section">
            <div className="search-section-label">Groups</div>
            {suggestions.groups.map((g) => {
              runningIndex += 1;
              const isActive = runningIndex === activeIndex;
              return (
                <button
                  key={g._id}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  className={`search-item ${isActive ? "active" : ""}`}
                  onClick={() => handleSelectItem(`/group/${g._id}`)}
                >
                  <span className="search-item-icon-wrap group">
                    <Groups fontSize="small" />
                  </span>
                  <div className="search-item-text">
                    <span className="search-item-title">{g.name}</span>
                    <span className="search-item-meta">
                      {Array.isArray(g.members) ? g.members.length : 0} member
                      {Array.isArray(g.members) && g.members.length === 1 ? "" : "s"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {!searchLoading && (
          <button
            type="button"
            className="search-view-all"
            onClick={() => {
              closeSearch();
              navigate(`/search?q=${encodeURIComponent(trimmedQuery)}`);
            }}
          >
            <span>See all results for &ldquo;{trimmedQuery}&rdquo;</span>
            <ArrowForward fontSize="small" />
          </button>
        )}
      </div>
    );
  };

  return (
    <header className="topbar-root" ref={topbarRef}>
      <div className="topbar-inner">
        <div className="topbar-left">
          {typeof setmenu === "function" && (
            <button
              type="button"
              className="topbar-icon-btn menu-btn"
              aria-label={menu ? "Close menu" : "Open menu"}
              onClick={handleToggleMenu}
            >
              {menu ? <Close /> : <MenuIcon />}
            </button>
          )}
          <Link to="/" className="topbar-brand">
            <span className="topbar-brand-badge">iB</span>
            <span className="topbar-brand-text">i-Book</span>
          </Link>
        </div>

        <div className="topbar-search-desktop">
          <form className="searchbar-container" onSubmit={handleSearchSubmit}>
            <Search className="search-icon" fontSize="small" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search users, posts, or groups..."
              className="search-box"
              aria-label="Search i-Book"
            />
            {query && (
              <button
                type="button"
                className="search-clear-btn"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  setSuggestions({ users: [], posts: [], groups: [] });
                  searchInputRef.current?.focus();
                }}
              >
                <Close fontSize="small" />
              </button>
            )}
          </form>
          {renderSuggestionsDropdown()}
        </div>

        <div className="topbar-right">
          <button
            type="button"
            className="topbar-icon-btn mobile-search-trigger"
            aria-label="Search"
            onClick={() => {
              setMobileSearchOpen((prev) => !prev);
              setSearchOpen(true);
              setDropdownOpen(false);
            }}
          >
            {mobileSearchOpen ? <Close /> : <Search />}
          </button>

          <Link
            to={currentUser ? `/profile/${currentUser.username}` : "/login"}
            className="topbar-icon-btn desktop-nav-icon"
            title="Profile"
            aria-label="Profile"
          >
            <Person />
          </Link>

          <Link
            to="/messages"
            className="topbar-icon-btn desktop-nav-icon topbar-msg-btn"
            title="Messages"
            aria-label="Messages"
          >
            <Message />
            {totalUnread > 0 && (
              <span className="topbar-unread-badge">
                {totalUnread > 99 ? "99+" : totalUnread}
              </span>
            )}
          </Link>

          <button
            type="button"
            className="topbar-icon-btn theme-toggle-btn"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Light mode" : "Dark mode"}
          >
            {isDark ? <LightMode fontSize="small" /> : <DarkMode fontSize="small" />}
          </button>

          <div className="profile-menu-wrapper">
            <button
              type="button"
              className="topbar-avatar-btn"
              onClick={() => {
                setDropdownOpen((prev) => !prev);
                setSearchOpen(false);
              }}
              aria-label="Account menu"
              aria-expanded={dropdownOpen}
            >
              <img
                className="topbar-avatar-img"
                src={getMediaUrl(currentUser?.profilePicture, DEFAULT_AVATAR)}
                alt={currentUser?.username || "User"}
                referrerPolicy="no-referrer"
                onError={handleAvatarError}
              />
            </button>

            {dropdownOpen && currentUser && (
              <div className="profile-dropdown">
                <div className="profile-dropdown-header">
                  <img
                    className="profile-dropdown-avatar"
                    src={getMediaUrl(currentUser.profilePicture, DEFAULT_AVATAR)}
                    alt={currentUser.username}
                    referrerPolicy="no-referrer"
                    onError={handleAvatarError}
                  />
                  <div className="profile-dropdown-info">
                    <div className="profile-dropdown-name">{currentUser.username}</div>
                    <div className="profile-dropdown-email">{currentUser.email || ""}</div>
                  </div>
                </div>

                <div className="profile-dropdown-divider" />

                <Link
                  to={`/profile/${currentUser.username}`}
                  className="profile-dropdown-item"
                  onClick={() => setDropdownOpen(false)}
                >
                  <Person fontSize="small" />
                  <span>View Profile</span>
                </Link>
                <Link
                  to={`/savedposts/${currentUser._id}`}
                  className="profile-dropdown-item"
                  onClick={() => setDropdownOpen(false)}
                >
                  <Bookmark fontSize="small" />
                  <span>Saved Posts</span>
                </Link>
                <Link
                  to="/group"
                  className="profile-dropdown-item"
                  onClick={() => setDropdownOpen(false)}
                >
                  <Groups fontSize="small" />
                  <span>Groups</span>
                </Link>
                <Link
                  to="/messages"
                  className="profile-dropdown-item"
                  onClick={() => setDropdownOpen(false)}
                >
                  <Message fontSize="small" />
                  <span>Messages</span>
                  {totalUnread > 0 && (
                    <span className="sidebar-unread-pill" style={{ marginLeft: "auto" }}>
                      {totalUnread > 99 ? "99+" : totalUnread}
                    </span>
                  )}
                </Link>
                <button
                  type="button"
                  className="profile-dropdown-item"
                  onClick={toggleTheme}
                >
                  {isDark ? <LightMode fontSize="small" /> : <DarkMode fontSize="small" />}
                  <span>{isDark ? "Light Mode" : "Dark Mode"}</span>
                </button>

                <div className="profile-dropdown-divider" />

                <button
                  type="button"
                  className="profile-dropdown-item danger"
                  onClick={handleLogout}
                >
                  <Logout fontSize="small" />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {mobileSearchOpen && (
        <div className="mobile-search-panel">
          <form className="searchbar-container mobile" onSubmit={handleSearchSubmit}>
            <Search className="search-icon" fontSize="small" />
            <input
              ref={mobileSearchInputRef}
              type="text"
              value={query}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search users, posts, or groups..."
              className="search-box"
              aria-label="Search i-Book"
            />
            {query && (
              <button
                type="button"
                className="search-clear-btn"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  setSuggestions({ users: [], posts: [], groups: [] });
                  mobileSearchInputRef.current?.focus();
                }}
              >
                <Close fontSize="small" />
              </button>
            )}
          </form>
          {renderSuggestionsDropdown()}
        </div>
      )}
    </header>
  );
}
