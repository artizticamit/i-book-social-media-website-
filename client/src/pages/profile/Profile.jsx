import "./profile.css";
import Topbar from "../../components/topbar/Topbar.jsx";
import Sidebar from "../../components/sidebar/Sidebar.jsx";
import Feed from "../../components/feed/Feed.jsx";
import Rightbar from "../../components/rightbar/Rightbar.jsx";
import ImageCropModal, {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
} from "../../components/imageCropModal/ImageCropModal";
import React, { useState, useEffect, useContext, useRef } from "react";
import { useParams } from "react-router-dom";
import { CircularProgress } from "@mui/material";
import { PhotoCamera, EditOutlined, Close } from "@mui/icons-material";
import { AuthContext } from "../../context/AuthContext";
import { useIsMobile } from "../../hooks/useMediaQuery";
import api, { getMediaUrl, DEFAULT_AVATAR, handleAvatarError } from "../../api";

export default function Profile() {
  const isMobile = useIsMobile(960);
  const [openMenu, setOpenMenu] = useState(!isMobile);
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [cropModal, setCropModal] = useState(null); // { type: 'avatar' | 'cover', src }
  const [cropError, setCropError] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    desc: "",
    city: "",
    from: "",
    relationship: "",
  });
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState("");

  const avatarInputRef = useRef(null);
  const coverInputRef = useRef(null);

  const { username } = useParams();
  const { user: currentUser, dispatch } = useContext(AuthContext);
  const isOwnProfile = Boolean(currentUser && user && currentUser._id === user._id);

  useEffect(() => {
    setOpenMenu(!isMobile);
  }, [isMobile]);

  useEffect(() => {
    let cancelled = false;
    const fetchUser = async () => {
      setLoadingUser(true);
      setError("");
      try {
        const res = await api.get(`/api/user?username=${encodeURIComponent(username)}`);
        if (!cancelled) setUser(res.data);
      } catch (err) {
        if (!cancelled) {
          setUser(null);
          setError("User not found");
        }
      } finally {
        if (!cancelled) setLoadingUser(false);
      }
    };
    fetchUser();
    return () => {
      cancelled = true;
    };
  }, [username]);

  useEffect(() => {
    return () => {
      if (cropModal?.src) URL.revokeObjectURL(cropModal.src);
    };
  }, [cropModal]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape" && editOpen && !editBusy) {
        setEditOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editOpen, editBusy]);

  const showSuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(""), 2800);
  };

  const handleFileChosen = (type, event) => {
    const selectedFile = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!selectedFile || !isOwnProfile) return;

    if (!ALLOWED_IMAGE_TYPES.includes(selectedFile.type)) {
      setError("Please select a JPEG, PNG, WebP, or GIF image.");
      return;
    }
    if (selectedFile.size > MAX_IMAGE_BYTES) {
      setError("Image size must be 5 MB or less.");
      return;
    }

    setError("");
    setCropError("");
    const objectUrl = URL.createObjectURL(selectedFile);
    setCropModal({ type, src: objectUrl });
  };

  const handleSaveCroppedPhoto = async (blob) => {
    if (!cropModal || !currentUser || uploading) return;

    setUploading(true);
    setCropError("");
    try {
      const isAvatar = cropModal.type === "avatar";
      const formData = new FormData();
      formData.append("file", blob, isAvatar ? "avatar.jpg" : "cover.jpg");

      const uploadRes = await api.post("/api/upload", formData);
      const filename = uploadRes.data.filename;

      const payload = isAvatar
        ? { profilePicture: filename }
        : { coverPicture: filename };

      const updateRes = await api.put(`/api/user/${currentUser._id}`, payload);
      setUser(updateRes.data);
      dispatch({ type: "UPDATE_USER", payload: updateRes.data });
      setCropModal(null);
      showSuccess(isAvatar ? "Profile photo updated" : "Cover photo updated");
    } catch (err) {
      const message =
        (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
        err.message ||
        "Failed to upload photo";
      setCropError(typeof message === "string" ? message : "Failed to upload photo");
    } finally {
      setUploading(false);
    }
  };

  const openEditModal = () => {
    if (!user) return;
    setEditForm({
      desc: user.desc || "",
      city: user.city || "",
      from: user.from || "",
      relationship: user.relationship ? String(user.relationship) : "",
    });
    setEditError("");
    setEditOpen(true);
  };

  const handleEditProfileSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser || editBusy) return;

    setEditBusy(true);
    setEditError("");
    try {
      const payload = {
        desc: editForm.desc.trim(),
        city: editForm.city.trim(),
        from: editForm.from.trim(),
      };
      if (editForm.relationship) {
        payload.relationship = Number(editForm.relationship);
      }

      const res = await api.put(`/api/user/${currentUser._id}`, payload);
      setUser(res.data);
      dispatch({ type: "UPDATE_USER", payload: res.data });
      setEditOpen(false);
      showSuccess("Profile details saved");
    } catch (err) {
      const message =
        (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
        "Failed to update profile";
      setEditError(typeof message === "string" ? message : "Failed to update profile");
    } finally {
      setEditBusy(false);
    }
  };

  return (
    <>
      <Topbar menu={openMenu} setmenu={setOpenMenu} />
      <div className="ib-layout">
        <Sidebar open={openMenu} onClose={() => isMobile && setOpenMenu(false)} />

        <div className="profile-right">
          {loadingUser ? (
            <div className="ib-empty-state">
              <CircularProgress size={28} />
            </div>
          ) : error && !user ? (
            <div className="profile-not-found">{error}</div>
          ) : (
            user && (
              <>
                <section className="profile-header-card">
                  <div className="profile-cover">
                    {user.coverPicture ? (
                      <img
                        src={getMediaUrl(user.coverPicture)}
                        alt={`${user.username} cover`}
                        className="profile-cover-img"
                      />
                    ) : (
                      <div className="profile-cover-placeholder" />
                    )}

                    {isOwnProfile && (
                      <>
                        <button
                          type="button"
                          className="profile-cover-upload-btn"
                          onClick={() => coverInputRef.current?.click()}
                        >
                          <PhotoCamera sx={{ fontSize: 17 }} />
                          <span>Edit cover</span>
                        </button>
                        <input
                          ref={coverInputRef}
                          type="file"
                          accept=".png,.jpeg,.jpg,.webp,.gif"
                          style={{ display: "none" }}
                          onChange={(e) => handleFileChosen("cover", e)}
                        />
                      </>
                    )}
                  </div>

                  <div className="profile-summary-row">
                    <div className="profile-avatar-wrap">
                      <img
                        src={getMediaUrl(user.profilePicture, DEFAULT_AVATAR)}
                        alt={user.username}
                        className="profile-user-img"
                        referrerPolicy="no-referrer"
                        onError={handleAvatarError}
                      />
                      {isOwnProfile && (
                        <>
                          <button
                            type="button"
                            className="profile-avatar-edit-btn"
                            aria-label="Update profile picture"
                            title="Update profile picture"
                            onClick={() => avatarInputRef.current?.click()}
                          >
                            <PhotoCamera sx={{ fontSize: 18 }} />
                          </button>
                          <input
                            ref={avatarInputRef}
                            type="file"
                            accept=".png,.jpeg,.jpg,.webp,.gif"
                            style={{ display: "none" }}
                            onChange={(e) => handleFileChosen("avatar", e)}
                          />
                        </>
                      )}
                    </div>

                    <div className="profile-identity">
                      <h1 className="profile-info-name">{user.username}</h1>
                      {user.desc && <p className="profile-info-desc">{user.desc}</p>}
                      <div className="profile-info-stats">
                        <span>
                          <strong>{user.followerCount || 0}</strong> follower
                          {user.followerCount === 1 ? "" : "s"}
                        </span>
                        <span>·</span>
                        <span>
                          <strong>{user.followingCount || 0}</strong> following
                        </span>
                      </div>
                    </div>

                    {isOwnProfile && (
                      <button
                        type="button"
                        className="ib-btn ib-btn-secondary profile-edit-details-btn"
                        onClick={openEditModal}
                      >
                        <EditOutlined fontSize="small" />
                        <span>Edit profile</span>
                      </button>
                    )}
                  </div>

                  {(error || successMsg) && (
                    <div className="profile-feedback-bar">
                      {error && <div className="ib-error-banner">{error}</div>}
                      {successMsg && <div className="profile-success-banner">{successMsg}</div>}
                    </div>
                  )}
                </section>

                <div className="profile-right-bottom">
                  <Feed username={username} />
                  <Rightbar user={user} username={username} />
                </div>
              </>
            )
          )}
        </div>
      </div>

      {cropModal && (
        <ImageCropModal
          title={
            cropModal.type === "avatar"
              ? "Update Profile Photo"
              : "Update Cover Photo"
          }
          src={cropModal.src}
          variant={cropModal.type}
          roundedGuide
          uploading={uploading}
          error={cropError}
          onClose={() => setCropModal(null)}
          onSave={handleSaveCroppedPhoto}
        />
      )}

      {editOpen && (
        <div
          className="ib-modal-backdrop"
          onClick={() => !editBusy && setEditOpen(false)}
        >
          <div className="ib-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ib-modal-header">
              <h2 className="ib-modal-title">Edit Profile</h2>
              <button
                type="button"
                className="ib-modal-close"
                disabled={editBusy}
                onClick={() => setEditOpen(false)}
                aria-label="Close"
              >
                <Close fontSize="small" />
              </button>
            </div>

            <form onSubmit={handleEditProfileSubmit}>
              <div className="ib-modal-body">
                <div className="ib-field">
                  <label className="ib-label" htmlFor="profile-desc">
                    <span>Bio</span>
                    <span>{editForm.desc.length}/160</span>
                  </label>
                  <textarea
                    id="profile-desc"
                    className="ib-textarea"
                    maxLength={160}
                    placeholder="Write a short bio..."
                    value={editForm.desc}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, desc: e.target.value }))
                    }
                  />
                </div>

                <div className="ib-field">
                  <label className="ib-label" htmlFor="profile-city">
                    Current City
                  </label>
                  <input
                    id="profile-city"
                    type="text"
                    className="ib-input"
                    maxLength={50}
                    placeholder="e.g. Bengaluru"
                    value={editForm.city}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, city: e.target.value }))
                    }
                  />
                </div>

                <div className="ib-field">
                  <label className="ib-label" htmlFor="profile-from">
                    From
                  </label>
                  <input
                    id="profile-from"
                    type="text"
                    className="ib-input"
                    maxLength={50}
                    placeholder="e.g. Jaipur"
                    value={editForm.from}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, from: e.target.value }))
                    }
                  />
                </div>

                <div className="ib-field">
                  <label className="ib-label" htmlFor="profile-relationship">
                    Relationship Status
                  </label>
                  <select
                    id="profile-relationship"
                    className="ib-select"
                    value={editForm.relationship}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        relationship: e.target.value,
                      }))
                    }
                  >
                    <option value="">Not specified</option>
                    <option value="1">Single</option>
                    <option value="2">In a relationship</option>
                    <option value="3">Complicated</option>
                  </select>
                </div>

                {editError && <div className="ib-error-banner">{editError}</div>}
              </div>

              <div className="ib-modal-footer">
                <button
                  type="button"
                  className="ib-btn ib-btn-secondary"
                  disabled={editBusy}
                  onClick={() => setEditOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ib-btn ib-btn-primary"
                  disabled={editBusy}
                >
                  {editBusy ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
