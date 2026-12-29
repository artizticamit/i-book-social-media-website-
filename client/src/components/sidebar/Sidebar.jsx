import "./sidebar.css";
import {
  Home,
  Explore,
  Star,
  LocalFireDepartment,
  Group,
} from "@mui/icons-material";
import CloseFriend from "../closeFriend/CloseFriend";
import React, { useEffect, useState, useContext } from "react";
import { Link } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import api from "../../api";

export default function Sidebar({ open = true }) {
  const style = {
    textDecoration: "none",
    color: "inherit",
  };

  const { user: currentUser } = useContext(AuthContext);
  const [friends, setFriends] = useState([]);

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

  return (
    <div
      className="sidebar-container"
      style={{ transform: open ? "translateX(0%)" : "translateX(-100%)" }}
    >
      <div className="sidebarWrapper">
        <ul className="sidebar-list">
          <li className="sidebar-list-item">
            <Link style={style} to="/" className="sidebar-list-item-link">
              <Home className="sidebar-list-icon" />
              <span className="sidebar-list-item-text">Home</span>
            </Link>
          </li>
          <li className="sidebar-list-item">
            <Explore className="sidebar-list-icon" />
            <span className="sidebar-list-item-text">Explore</span>
          </li>
          <li className="sidebar-list-item">
            <Star className="sidebar-list-icon" />
            <span className="sidebar-list-item-text">Popular</span>
          </li>
          <li className="sidebar-list-item">
            <LocalFireDepartment className="sidebar-list-icon" />
            <span className="sidebar-list-item-text">Hot Posts</span>
          </li>
          {currentUser && (
            <li className="sidebar-list-item">
              <Link
                className="sidebar-list-item-link"
                to={`/savedposts/${currentUser._id}`}
              >
                <LocalFireDepartment className="sidebar-list-icon" />
                <span className="sidebar-list-item-text">Saved Posts</span>
              </Link>
            </li>
          )}
          <li className="sidebar-list-item">
            <Link to="/group" className="sidebar-list-item-link">
              <Group className="sidebar-list-icon" />
              <span className="sidebar-list-item-text">Group</span>
            </Link>
          </li>
        </ul>
        <hr className="sidebar-hr" />
        <ul className="sidebar-friend-list">
          {friends.map((u) => (
            <CloseFriend key={u._id} user={u} />
          ))}
        </ul>
      </div>
    </div>
  );
}
