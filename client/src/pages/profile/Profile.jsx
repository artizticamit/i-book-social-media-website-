import "./profile.css";
import Topbar from "../../components/topbar/Topbar.jsx";
import Sidebar from "../../components/sidebar/Sidebar.jsx";
import Feed from "../../components/feed/Feed.jsx";
import Rightbar from "../../components/rightbar/Rightbar.jsx";
import React, { useState, useEffect, useContext } from "react";
import { useParams } from "react-router-dom";
import { CircularProgress } from "@mui/material";
import { AuthContext } from "../../context/AuthContext";
import api, { PF } from "../../api";

export default function Profile() {
  const [openMenu, setOpenMenu] = useState(true);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { username } = useParams();
  const { user: currentUser, dispatch } = useContext(AuthContext);

  useEffect(() => {
    let cancelled = false;
    const fetchUser = async () => {
      setError("");
      try {
        const res = await api.get(`/api/user?username=${encodeURIComponent(username)}`);
        if (!cancelled) {
          setUser(res.data);
        }
      } catch (err) {
        if (!cancelled) {
          setUser(null);
          setError("User not found");
        }
      }
    };
    fetchUser();

    return () => {
      cancelled = true;
    };
  }, [username]);

  const handleUpload = () => {
    const input = document.getElementById("fileInput");
    if (input) input.click();
  };

  const handleProfilePhotoUpdate = async (event) => {
    const selectedFile = event.target.files && event.target.files[0];
    if (!selectedFile || !currentUser || !user || currentUser._id !== user._id) {
      return;
    }

    setLoading(true);
    setError("");

    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      const uploadRes = await api.post("/api/upload", formData);
      const newProfilePicture = uploadRes.data.filename;

      const updateRes = await api.put(`/api/user/${currentUser._id}`, {
        profilePicture: newProfilePicture,
      });

      const updatedUser = updateRes.data;
      setUser(updatedUser);
      dispatch({ type: "UPDATE_USER", payload: updatedUser });
    } catch (err) {
      const message =
        (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
        "Failed to update profile photo";
      setError(typeof message === "string" ? message : "Failed to update profile photo");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Topbar menu={openMenu} setmenu={setOpenMenu} />
      <div className="profile-container">
        <Sidebar open={openMenu} />
        <div className="profile-right">
          {error && !user ? (
            <div style={{ padding: "24px", textAlign: "center" }}>{error}</div>
          ) : (
            user && (
              <>
                <div className="profile-right-top">
                  <div className="profile-cover">
                    {user.coverPicture && (
                      <img
                        src={PF + user.coverPicture}
                        alt={`${user.username} cover`}
                        className="profile-cover-img"
                      />
                    )}
                    <div className="profile-img-container">
                      {currentUser && currentUser._id === user._id && (
                        <span
                          className="profile-img-upload-text"
                          onClick={handleUpload}
                        >
                          Upload
                        </span>
                      )}
                      {loading ? (
                        <CircularProgress />
                      ) : (
                        <img
                          src={
                            user.profilePicture
                              ? PF + user.profilePicture
                              : PF + "person/noAvatar.png"
                          }
                          alt={user.username}
                          className="profile-user-img"
                        />
                      )}
                      <input
                        type="file"
                        id="fileInput"
                        accept=".png,.jpeg,.jpg,.webp,.gif"
                        style={{ display: "none" }}
                        onChange={handleProfilePhotoUpdate}
                      />
                    </div>
                  </div>
                </div>
                <div className="profile-info">
                  <h4 className="profile-info-name">{user.username}</h4>
                  {error && (
                    <div style={{ color: "crimson", fontSize: "13px" }}>{error}</div>
                  )}
                </div>
                <div className="profile-right-bottom">
                  <Feed username={username} />
                  <Rightbar user={user} username={username} />
                </div>
              </>
            )
          )}
        </div>
      </div>
    </>
  );
}
