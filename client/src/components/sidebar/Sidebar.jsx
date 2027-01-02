import "./sidebar.css";
import {
  Home,
  Bookmark,
  Groups,
  Message,
  Person,
  Search,
} from "@mui/icons-material";
import CloseFriend from "../closeFriend/CloseFriend";
import React, { useEffect, useState, useContext } from "react";
import { Link, useLocation } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import api from "../../api";

export default function Sidebar({ open = true, onClose }) {
  const { user: currentUser } = useContext(AuthContext);
  const { totalUnread } = useSocket();
  const [friends, setFriends] = useState([]);
  const location = useLocation();

  useEffect(() => {
    let cancelled = false;

    const fetchFriends = async () => {
      if (!currentUser || !currentUser._id) {
        setFriends([]);
        return;
      }
      try {
        const res = await api.get(`/api/user/friends/${currentUser._id}`);
        if (!cancelled) {
          setFriends(Array.isArray(res.data) ? res.data : []);
        }
      } catch (err) {
        if (!cancelled) {
          setFriends([]);
        }
      }
    };

    fetchFriends();
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  const handleNavClick = () => {
    if (typeof onClose === "function") {
      onClose();
    }
  };

  const isActive = (path) => location.pathname === path;

  return (
    <>
      {open && (
        <div
          className="sidebar-mobile-backdrop"
          onClick={handleNavClick}
          aria-hidden="true"
        />
      )}
      <aside className={`sidebar-container ${open ? "is-open" : "is-closed"}`}>
        <div className="sidebarWrapper">
          <nav className="sidebar-list" aria-label="Main navigation">
            <Link
              to="/"
              onClick={handleNavClick}
              className={`sidebar-list-item ${isActive("/") ? "active" : ""}`}
            >
              <Home className="sidebar-list-icon" />
              <span className="sidebar-list-item-text">Home</span>
            </Link>

            <Link
              to="/search"
              onClick={handleNavClick}
              className={`sidebar-list-item ${isActive("/search") ? "active" : ""}`}
            >
              <Search className="sidebar-list-icon" />
              <span className="sidebar-list-item-text">Search</span>
            </Link>

            {currentUser && (
              <Link
                to={`/profile/${currentUser.username}`}
                onClick={handleNavClick}
                className={`sidebar-list-item ${
                  isActive(`/profile/${currentUser.username}`) ? "active" : ""
                }`}
              >
                <Person className="sidebar-list-icon" />
                <span className="sidebar-list-item-text">Profile</span>
              </Link>
            )}

            {currentUser && (
              <Link
                to={`/savedposts/${currentUser._id}`}
                onClick={handleNavClick}
                className={`sidebar-list-item ${
                  location.pathname.toLowerCase().startsWith("/savedposts") ? "active" : ""
                }`}
              >
                <Bookmark className="sidebar-list-icon" />
                <span className="sidebar-list-item-text">Saved Posts</span>
              </Link>
            )}

            <Link
              to="/group"
              onClick={handleNavClick}
              className={`sidebar-list-item ${
                location.pathname.startsWith("/group") ? "active" : ""
              }`}
            >
              <Groups className="sidebar-list-icon" />
              <span className="sidebar-list-item-text">Groups</span>
            </Link>

            <Link
              to="/messages"
              onClick={handleNavClick}
              className={`sidebar-list-item ${isActive("/messages") ? "active" : ""}`}
            >
              <Message className="sidebar-list-icon" />
              <span className="sidebar-list-item-text">Messages</span>
              {totalUnread > 0 && (
                <span className="sidebar-unread-pill">
                  {totalUnread > 99 ? "99+" : totalUnread}
                </span>
              )}
            </Link>
          </nav>

          <hr className="sidebar-hr" />

          <div className="sidebar-section-heading">
            Friends ({friends.length})
          </div>

          {friends.length === 0 ? (
            <div className="sidebar-empty-friends">
              Follow users to see them here.
            </div>
          ) : (
            <ul className="sidebar-friend-list">
              {friends.map((u) => (
                <CloseFriend key={u._id} user={u} onNavigate={handleNavClick} />
              ))}
            </ul>
          )}
        </div>
      </aside>
    </>
  );
}
