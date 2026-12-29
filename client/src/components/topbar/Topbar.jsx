import "./topbar.css";
import {
  Search,
  Person,
  Message,
  Notifications,
  ToggleOffOutlined,
} from "@mui/icons-material";
import { Link, useNavigate } from "react-router-dom";
import React, { useState, useRef, useEffect, useContext } from "react";
import DehazeIcon from "@mui/icons-material/Dehaze";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import { AuthContext } from "../../context/AuthContext";
import { useLogout } from "../../hooks/useLogout";
import { PF } from "../../api";

export default function Topbar({ menu, setmenu }) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const topbarRef = useRef(null);

  const { user: currentUser } = useContext(AuthContext);
  const { logout } = useLogout();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const handleToggleMenu = () => {
    if (typeof setmenu === "function") {
      setmenu(!menu);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (topbarRef.current && !topbarRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };

    document.addEventListener("click", handleClickOutside);
    return () => {
      document.removeEventListener("click", handleClickOutside);
    };
  }, []);

  return (
    <div className="container" ref={topbarRef}>
      {typeof setmenu === "function" && (
        <button
          type="button"
          className="menu-btn"
          aria-label="Toggle menu"
          onClick={handleToggleMenu}
        >
          <DehazeIcon />
        </button>
      )}

      <Link
        to="/"
        style={{ textDecoration: "none" }}
        className="icon-container-link-wrapper"
      >
        <div className="icon-container">
          <span className="icon">I-Book</span>
        </div>
      </Link>

      <div className="searchbar-container">
        <div className="search-icon">
          <Search />
        </div>
        <input
          type="text"
          placeholder="Search i-Book"
          className="search-box"
        />
        <span className="search-border"></span>
      </div>

      <div className="menu-container">
        <div className="profile menu-items">
          {currentUser ? (
            <Link to={`/profile/${currentUser.username}`} style={{ color: "inherit" }}>
              <Person />
            </Link>
          ) : (
            <Person />
          )}
        </div>
        <div className="messages menu-items">
          <Link to="/messages" style={{ color: "inherit" }}>
            <Message />
          </Link>
          <span className="flag"></span>
        </div>
        <div className="notifications menu-items">
          <Notifications />
          <span className="flag"></span>
        </div>
      </div>

      <div className="topbar-right">
        <div className="dark-white-toggle">
          <ToggleOffOutlined className="toggle-icon" />
        </div>

        <div className="profile-icon">
          <AccountCircleIcon
            sx={{ fontSize: 40 }}
            onClick={() => setDropdownOpen((prev) => !prev)}
          />

          {dropdownOpen && currentUser && (
            <div className={`dropdown-items ${dropdownOpen ? "show" : ""}`}>
              <div className="image-container">
                <Link
                  to={`/profile/${currentUser.username}`}
                  onClick={() => setDropdownOpen(false)}
                >
                  <img
                    className="image"
                    src={
                      currentUser.profilePicture
                        ? PF + currentUser.profilePicture
                        : PF + "person/noAvatar.png"
                    }
                    alt={currentUser.username}
                  />
                </Link>
                <span className="tooltip-text">View Profile</span>
              </div>
              <div className="logout">
                <button type="button" onClick={handleLogout}>
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
