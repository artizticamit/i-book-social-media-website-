import "./groupMain.css";
import React, { useEffect, useState, useContext, useRef } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import {
  ArrowBack,
  ContentCopy,
  Check,
  PeopleOutline,
  DeleteOutline,
  Logout,
  GroupAdd,
  ForumOutlined,
  PhotoCamera,
} from "@mui/icons-material";
import { CircularProgress } from "@mui/material";
import { AuthContext } from "../../context/AuthContext";
import GroupMembers from "../../components/groupMembers/GroupMembers";
import { getGroupAccent, getGroupInitials } from "../../components/groupCard/GroupCard";
import ImageCropModal, {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
} from "../../components/imageCropModal/ImageCropModal";
import Share from "../../components/share/Share";
import Post from "../../components/post/Post";
import Topbar from "../../components/topbar/Topbar";
import Sidebar from "../../components/sidebar/Sidebar";
import { useIsMobile } from "../../hooks/useMediaQuery";
import api, { getMediaUrl } from "../../api";

function GroupMain() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const isMobile = useIsMobile(960);
  const [openMenu, setOpenMenu] = useState(!isMobile);

  const [groupData, setGroupData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isMember, setIsMember] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const { user: currentUser, dispatch } = useContext(AuthContext);
  const [adminData, setAdminData] = useState(null);
  const [membersList, setMembersList] = useState([]);
  const [posts, setPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [error, setError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [cropModal, setCropModal] = useState(null); // { type: 'avatar' | 'cover', src }
  const [cropError, setCropError] = useState("");
  const [uploading, setUploading] = useState(false);

  const avatarInputRef = useRef(null);
  const coverInputRef = useRef(null);

  useEffect(() => {
    setOpenMenu(!isMobile);
  }, [isMobile]);

  useEffect(() => {
    return () => {
      if (cropModal?.src) URL.revokeObjectURL(cropModal.src);
    };
  }, [cropModal]);

  useEffect(() => {
    if (!groupId) return;

    let cancelled = false;
    const fetchGroupData = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await api.get(`/api/group/${encodeURIComponent(groupId)}`);
        if (!cancelled) {
          setGroupData(res.data);
          if (currentUser && Array.isArray(res.data.members)) {
            setIsMember(
              res.data.members.some((id) => id.toString() === currentUser._id)
            );
          }
        }
      } catch (err) {
        if (!cancelled) {
          setGroupData(null);
          setError("Group not found");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    fetchGroupData();

    return () => {
      cancelled = true;
    };
  }, [groupId, currentUser]);

  useEffect(() => {
    if (!groupData || !groupData.admin) return;

    let cancelled = false;
    const fetchAdminData = async () => {
      try {
        const res = await api.get(`/api/user?userId=${groupData.admin}`);
        if (!cancelled) {
          setAdminData(res.data);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to fetch admin data:", err.message);
        }
      }
    };
    fetchAdminData();

    return () => {
      cancelled = true;
    };
  }, [groupData]);

  useEffect(() => {
    if (!groupData || !groupData._id) return;

    let cancelled = false;
    const fetchMembersList = async () => {
      try {
        const res = await api.get(`/api/group/${groupData._id}/members`);
        if (!cancelled && Array.isArray(res.data)) {
          setMembersList(
            res.data.filter((member) => member._id !== groupData.admin)
          );
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to fetch members list:", err.message);
        }
      }
    };
    fetchMembersList();

    return () => {
      cancelled = true;
    };
  }, [groupData]);

  useEffect(() => {
    if (!groupData || !groupData._id) {
      setPosts([]);
      return;
    }

    let cancelled = false;
    const fetchGroupPosts = async () => {
      setPostsLoading(true);
      try {
        const res = await api.get(`/api/group/${groupData._id}/posts`);
        if (!cancelled && Array.isArray(res.data)) {
          setPosts(res.data);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to fetch group posts:", err.message);
        }
      } finally {
        if (!cancelled) {
          setPostsLoading(false);
        }
      }
    };
    fetchGroupPosts();

    return () => {
      cancelled = true;
    };
  }, [groupData?._id]);

  const isGroupAdmin = Boolean(
    currentUser &&
      groupData?.admin &&
      (groupData.admin.toString() === currentUser._id || currentUser.isAdmin)
  );
  const canPost = Boolean(isMember || isGroupAdmin);

  const handleGroupPostCreated = (newPost) => {
    if (newPost && newPost._id) {
      setPosts((prev) => [newPost, ...prev]);
    }
  };

  const handleGroupPostDeleted = (postId) => {
    setPosts((prev) => prev.filter((p) => p._id !== postId));
  };

  const handleGroupPostUpdated = (updatedPost) => {
    if (updatedPost && updatedPost._id) {
      setPosts((prev) =>
        prev.map((p) => (p._id === updatedPost._id ? updatedPost : p))
      );
    }
  };

  const handleJoinLeave = async () => {
    if (!groupData || !currentUser || actionBusy) return;
    setActionBusy(true);
    try {
      if (!isMember) {
        await api.put(`/api/group/${groupData._id}/join`);
        dispatch({ type: "JOIN_GROUP", payload: groupData._id });
        setIsMember(true);
        setMembersList((prev) =>
          groupData.admin === currentUser._id || prev.some((m) => m._id === currentUser._id)
            ? prev
            : [
                ...prev,
                {
                  _id: currentUser._id,
                  username: currentUser.username,
                  profilePicture: currentUser.profilePicture || "",
                },
              ]
        );
      } else {
        await api.put(`/api/group/${groupData._id}/leave`);
        dispatch({ type: "LEAVE_GROUP", payload: groupData._id });
        setIsMember(false);
        setMembersList((prev) => prev.filter((m) => m._id !== currentUser._id));
      }
    } catch (err) {
      console.error("Failed to update group membership:", err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteGroup = async () => {
    if (!groupData || !isGroupAdmin || actionBusy) return;
    const confirmed = window.confirm(
      `Delete "${groupData.name}"? This cannot be undone.`
    );
    if (!confirmed) return;

    setActionBusy(true);
    try {
      await api.delete(`/api/group/${groupData._id}`);
      dispatch({ type: "LEAVE_GROUP", payload: groupData._id });
      navigate("/group", { replace: true });
    } catch (err) {
      console.error("Failed to delete group:", err.message);
      setActionBusy(false);
    }
  };

  const handleCopyId = async () => {
    if (!groupData?._id) return;
    try {
      await navigator.clipboard.writeText(groupData._id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      // Clipboard API unavailable
    }
  };

  const showSuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(""), 2800);
  };

  const handleFileChosen = (type, event) => {
    const selectedFile = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!selectedFile || !isGroupAdmin) return;

    if (!ALLOWED_IMAGE_TYPES.includes(selectedFile.type)) {
      setUploadError("Please select a JPEG, PNG, WebP, or GIF image.");
      return;
    }
    if (selectedFile.size > MAX_IMAGE_BYTES) {
      setUploadError("Image size must be 5 MB or less.");
      return;
    }

    setUploadError("");
    setCropError("");
    setCropModal({ type, src: URL.createObjectURL(selectedFile) });
  };

  const handleSaveGroupImage = async (blob) => {
    if (!cropModal || !groupData?._id || uploading) return;

    setUploading(true);
    setCropError("");
    try {
      const isAvatar = cropModal.type === "avatar";
      const formData = new FormData();
      formData.append("file", blob, isAvatar ? "group-avatar.jpg" : "group-cover.jpg");

      const uploadRes = await api.post("/api/upload", formData);
      const filename = uploadRes.data.filename;

      const payload = isAvatar
        ? { profilePicture: filename }
        : { coverPicture: filename };

      const updateRes = await api.put(`/api/group/${groupData._id}`, payload);
      setGroupData(updateRes.data);
      setCropModal(null);
      showSuccess(isAvatar ? "Group icon updated" : "Group banner updated");
    } catch (err) {
      const message =
        (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
        err.message ||
        "Failed to upload image";
      setCropError(typeof message === "string" ? message : "Failed to upload image");
    } finally {
      setUploading(false);
    }
  };

  const totalMembers = (adminData ? 1 : 0) + membersList.length;

  return (
    <>
      <Topbar menu={openMenu} setmenu={setOpenMenu} />
      <div className="ib-layout">
        <Sidebar open={openMenu} onClose={() => isMobile && setOpenMenu(false)} />
        <main className="groupmain-container">
          <div className="groupmain-inner">
            <Link to="/group" className="ib-btn ib-btn-ghost ib-btn-sm groupmain-back">
              <ArrowBack fontSize="small" />
              <span>All Groups</span>
            </Link>

            {loading ? (
              <div className="ib-empty-state">
                <CircularProgress size={28} />
              </div>
            ) : error ? (
              <div className="ib-error-banner">{error}</div>
            ) : (
              groupData && (
                <>
                  <header className="groupmain-hero">
                    <div
                      className="groupmain-banner"
                      style={
                        groupData.coverPicture
                          ? undefined
                          : { background: getGroupAccent(groupData.name) }
                      }
                    >
                      {groupData.coverPicture && (
                        <img
                          src={getMediaUrl(groupData.coverPicture)}
                          alt={`${groupData.name} banner`}
                          className="groupmain-banner-img"
                        />
                      )}
                      {isGroupAdmin && (
                        <>
                          <button
                            type="button"
                            className="groupmain-cover-upload-btn"
                            onClick={() => coverInputRef.current?.click()}
                          >
                            <PhotoCamera sx={{ fontSize: 16 }} />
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

                    <div className="groupmain-hero-content">
                      <div className="groupmain-avatar-wrap">
                        {groupData.profilePicture ? (
                          <img
                            src={getMediaUrl(groupData.profilePicture)}
                            alt={groupData.name}
                            className="groupmain-monogram-img"
                          />
                        ) : (
                          <div
                            className="groupmain-monogram"
                            style={{ background: getGroupAccent(groupData.name) }}
                          >
                            {getGroupInitials(groupData.name)}
                          </div>
                        )}
                        {isGroupAdmin && (
                          <>
                            <button
                              type="button"
                              className="groupmain-avatar-upload-btn"
                              aria-label="Update group photo"
                              title="Update group photo"
                              onClick={() => avatarInputRef.current?.click()}
                            >
                              <PhotoCamera sx={{ fontSize: 16 }} />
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

                      <div className="groupmain-hero-info">
                        <h1 className="groupmain-title">{groupData.name}</h1>
                        <p className="groupmain-desc">
                          {groupData.desc || "No description provided for this group."}
                        </p>
                        <div className="groupmain-meta-row">
                          <span className="groupmain-meta-pill">
                            <PeopleOutline sx={{ fontSize: 15 }} />
                            <span>
                              {totalMembers} {totalMembers === 1 ? "member" : "members"}
                            </span>
                          </span>
                          <span className="groupmain-meta-pill">
                            <ForumOutlined sx={{ fontSize: 15 }} />
                            <span>
                              {posts.length} {posts.length === 1 ? "post" : "posts"}
                            </span>
                          </span>
                          <button
                            type="button"
                            className="groupmain-id-chip"
                            onClick={handleCopyId}
                            title="Copy Group ID"
                          >
                            {copied ? (
                              <>
                                <Check sx={{ fontSize: 14 }} />
                                <span>ID copied</span>
                              </>
                            ) : (
                              <>
                                <ContentCopy sx={{ fontSize: 13 }} />
                                <span>ID: {groupData._id.slice(-8)}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="groupmain-actions">
                        <button
                          type="button"
                          className={`ib-btn ${
                            isMember ? "ib-btn-secondary" : "ib-btn-primary"
                          }`}
                          disabled={actionBusy}
                          onClick={handleJoinLeave}
                        >
                          {isMember ? (
                            <>
                              <Logout fontSize="small" />
                              <span>Leave</span>
                            </>
                          ) : (
                            <>
                              <GroupAdd fontSize="small" />
                              <span>Join Group</span>
                            </>
                          )}
                        </button>
                        {isGroupAdmin && (
                          <button
                            type="button"
                            className="ib-btn ib-btn-danger"
                            disabled={actionBusy}
                            onClick={handleDeleteGroup}
                          >
                            <DeleteOutline fontSize="small" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {(uploadError || successMsg) && (
                      <div className="groupmain-feedback-bar">
                        {uploadError && <div className="ib-error-banner">{uploadError}</div>}
                        {successMsg && <div className="profile-success-banner">{successMsg}</div>}
                      </div>
                    )}
                  </header>

                  <div className="groupmain-body">
                    <section className="groupmain-posts-column">
                      {canPost ? (
                        <Share
                          endpoint={`/api/group/${groupData._id}/posts`}
                          fileInputId={`group-share-file-${groupData._id}`}
                          placeholder={`Share something with ${groupData.name}...`}
                          onPostCreated={handleGroupPostCreated}
                        />
                      ) : (
                        <div className="groupmain-join-prompt">
                          <ForumOutlined fontSize="small" />
                          <span>Join this group to create posts and participate in discussions.</span>
                          <button
                            type="button"
                            className="ib-btn ib-btn-primary ib-btn-sm"
                            disabled={actionBusy}
                            onClick={handleJoinLeave}
                          >
                            Join
                          </button>
                        </div>
                      )}

                      {postsLoading && posts.length === 0 ? (
                        <div className="groupmain-card groupmain-empty-discussion">
                          <CircularProgress size={24} />
                        </div>
                      ) : posts.length === 0 ? (
                        <div className="groupmain-card groupmain-empty-discussion">
                          <ForumOutlined sx={{ fontSize: 34, opacity: 0.45, marginBottom: "8px" }} />
                          <p className="groupmain-empty-title">No group posts yet</p>
                          <p className="groupmain-empty-sub">
                            {canPost
                              ? "Start the conversation by sharing the first post in this group!"
                              : "Join this group to start the conversation."}
                          </p>
                        </div>
                      ) : (
                        posts.map((post) => (
                          <Post
                            key={post._id}
                            post={post}
                            hideGroupBadge
                            isGroupAdmin={isGroupAdmin}
                            handleDeletePost={handleGroupPostDeleted}
                            handleUpdatePost={handleGroupPostUpdated}
                          />
                        ))
                      )}
                    </section>

                    <aside className="groupmain-card groupmain-members-card">
                      <div className="groupmain-card-header">
                        <PeopleOutline fontSize="small" />
                        <h2>Members</h2>
                        <span className="rightbar-count-pill">{totalMembers}</span>
                      </div>
                      <div className="groupmain-members-list">
                        {adminData && <GroupMembers user={adminData} isAdmin />}
                        {membersList.map((member) => (
                          <GroupMembers key={member._id} user={member} />
                        ))}
                        {!adminData && membersList.length === 0 && (
                          <div className="ib-empty-state">No members yet.</div>
                        )}
                      </div>
                    </aside>
                  </div>
                </>
              )
            )}
          </div>
        </main>
      </div>

      {cropModal && (
        <ImageCropModal
          title={
            cropModal.type === "avatar"
              ? "Update Group Photo"
              : "Update Group Cover Banner"
          }
          src={cropModal.src}
          variant={cropModal.type}
          roundedGuide={false}
          outputWidth={cropModal.type === "avatar" ? 512 : 1200}
          outputHeight={cropModal.type === "avatar" ? 512 : 360}
          uploading={uploading}
          error={cropError}
          onClose={() => setCropModal(null)}
          onSave={handleSaveGroupImage}
        />
      )}
    </>
  );
}

export default GroupMain;
