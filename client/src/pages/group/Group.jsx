import "./group.css";
import React, { useEffect, useState, useContext, useCallback } from "react";
import { Add, Search, Close, Groups, Explore } from "@mui/icons-material";
import { CircularProgress } from "@mui/material";
import Topbar from "../../components/topbar/Topbar";
import Sidebar from "../../components/sidebar/Sidebar";
import GroupCard from "../../components/groupCard/GroupCard";
import { AuthContext } from "../../context/AuthContext";
import { useIsMobile } from "../../hooks/useMediaQuery";
import api from "../../api";

function Group() {
  const isMobile = useIsMobile(960);
  const [openMenu, setOpenMenu] = useState(!isMobile);
  const { user: currentUser, dispatch } = useContext(AuthContext);

  const [groupList, setGroupList] = useState([]);
  const [discoverList, setDiscoverList] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupDesc, setGroupDesc] = useState("");
  const [createBusy, setCreateBusy] = useState(false);
  const [modalError, setModalError] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [searchBusy, setSearchBusy] = useState(false);
  const [pageError, setPageError] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    setOpenMenu(!isMobile);
  }, [isMobile]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2600);
  };

  const fetchAllGroups = useCallback(async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const [mineRes, discoverRes] = await Promise.all([
        api.get(`/api/group/groups/${currentUser._id}`),
        api.get("/api/group/discover?limit=12"),
      ]);
      const mine = Array.isArray(mineRes.data) ? mineRes.data : [];
      const discover = Array.isArray(discoverRes.data) ? discoverRes.data : [];
      setGroupList(mine);
      const mineIds = new Set(mine.map((g) => g._id));
      setDiscoverList(discover.filter((g) => !mineIds.has(g._id)));
    } catch (err) {
      console.error("Failed to fetch groups:", err.message);
      setPageError("Could not load groups right now.");
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchAllGroups();
  }, [fetchAllGroups]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape" && showForm && !createBusy) {
        setShowForm(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showForm, createBusy]);

  const toggleForm = () => {
    setModalError("");
    setShowForm((prev) => !prev);
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    const trimmedName = groupName.trim();
    if (trimmedName.length < 2) {
      setModalError("Group name must be at least 2 characters.");
      return;
    }
    if (!currentUser || createBusy) return;

    setCreateBusy(true);
    setModalError("");
    try {
      const res = await api.post("/api/group", {
        name: trimmedName,
        desc: groupDesc.trim(),
      });
      if (res.data && res.data._id) {
        dispatch({ type: "JOIN_GROUP", payload: res.data._id });
      }
      setGroupName("");
      setGroupDesc("");
      setShowForm(false);
      showToast(`Created "${trimmedName}"`);
      fetchAllGroups();
    } catch (err) {
      const message =
        (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
        "Failed to create group";
      setModalError(typeof message === "string" ? message : "Failed to create group");
    } finally {
      setCreateBusy(false);
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (!q) {
      setSearchResults(null);
      setPageError("");
      return;
    }

    setSearchBusy(true);
    setPageError("");
    try {
      const res = await api.get(`/api/group/search?q=${encodeURIComponent(q)}`);
      setSearchResults(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setSearchResults([]);
      setPageError("Failed to search groups.");
    } finally {
      setSearchBusy(false);
    }
  };

  const handleJoinGroup = async (group) => {
    if (!currentUser || !group?._id) return;
    try {
      await api.put(`/api/group/${group._id}/join`);
      dispatch({ type: "JOIN_GROUP", payload: group._id });
      showToast(`Joined "${group.name}"`);
      fetchAllGroups();
      if (searchResults) {
        setSearchResults((prev) =>
          prev.map((g) =>
            g._id === group._id
              ? { ...g, members: [...(g.members || []), currentUser._id] }
              : g
          )
        );
      }
    } catch (err) {
      setPageError("Could not join group.");
    }
  };

  return (
    <>
      <Topbar menu={openMenu} setmenu={setOpenMenu} />
      <div className="ib-layout">
        <Sidebar open={openMenu} onClose={() => isMobile && setOpenMenu(false)} />

        <main className="group-page">
          <div className="group-page-inner">
            <header className="group-hero-header">
              <div>
                <h1 className="group-page-title">Groups</h1>
                <p className="group-page-subtitle">
                  Create communities, join conversations, and connect with people sharing your interests.
                </p>
              </div>
              <button
                type="button"
                className="ib-btn ib-btn-primary group-create-btn"
                onClick={toggleForm}
              >
                <Add fontSize="small" />
                <span>Create Group</span>
              </button>
            </header>

            <form className="group-search-bar" onSubmit={handleSearch}>
              <Search className="group-search-icon" fontSize="small" />
              <input
                type="text"
                value={searchInput}
                placeholder="Search groups by name, description, or ID..."
                className="group-search-input"
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  if (!e.target.value.trim()) setSearchResults(null);
                }}
              />
              {searchInput && (
                <button
                  type="button"
                  className="ib-modal-close"
                  aria-label="Clear group search"
                  onClick={() => {
                    setSearchInput("");
                    setSearchResults(null);
                  }}
                >
                  <Close fontSize="small" />
                </button>
              )}
              <button
                type="submit"
                className="ib-btn ib-btn-secondary ib-btn-sm"
                disabled={searchBusy}
              >
                {searchBusy ? "..." : "Search"}
              </button>
            </form>

            {toast && <div className="group-toast">{toast}</div>}
            {pageError && <div className="ib-error-banner">{pageError}</div>}

            {searchResults !== null && (
              <section className="group-section">
                <div className="group-section-header">
                  <h2 className="group-section-title">
                    Search Results ({searchResults.length})
                  </h2>
                  <button
                    type="button"
                    className="ib-btn ib-btn-ghost ib-btn-sm"
                    onClick={() => {
                      setSearchInput("");
                      setSearchResults(null);
                    }}
                  >
                    Clear
                  </button>
                </div>
                {searchResults.length === 0 ? (
                  <div className="group-empty-card">
                    No groups matched &ldquo;{searchInput.trim()}&rdquo;.
                  </div>
                ) : (
                  <div className="group-grid">
                    {searchResults.map((group) => (
                      <GroupCard
                        key={group._id}
                        group={group}
                        currentUserId={currentUser?._id}
                        onJoin={handleJoinGroup}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            <section className="group-section">
              <div className="group-section-header">
                <h2 className="group-section-title">
                  <Groups fontSize="small" />
                  <span>My Groups</span>
                  <span className="rightbar-count-pill">{groupList.length}</span>
                </h2>
              </div>

              {loading ? (
                <div className="ib-empty-state">
                  <CircularProgress size={26} />
                </div>
              ) : groupList.length === 0 ? (
                <div className="group-empty-card">
                  <p>You haven&apos;t joined any groups yet.</p>
                  <button
                    type="button"
                    className="ib-btn ib-btn-primary ib-btn-sm"
                    onClick={toggleForm}
                  >
                    <Add fontSize="small" />
                    <span>Create your first group</span>
                  </button>
                </div>
              ) : (
                <div className="group-grid">
                  {groupList.map((group) => (
                    <GroupCard
                      key={group._id}
                      group={group}
                      currentUserId={currentUser?._id}
                    />
                  ))}
                </div>
              )}
            </section>

            {!loading && discoverList.length > 0 && (
              <section className="group-section">
                <div className="group-section-header">
                  <h2 className="group-section-title">
                    <Explore fontSize="small" />
                    <span>Discover Groups</span>
                    <span className="rightbar-count-pill">{discoverList.length}</span>
                  </h2>
                </div>
                <div className="group-grid">
                  {discoverList.map((group) => (
                    <GroupCard
                      key={group._id}
                      group={group}
                      currentUserId={currentUser?._id}
                      onJoin={handleJoinGroup}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        </main>
      </div>

      {/* Create Group Modal Popup */}
      {showForm && (
        <div
          className="ib-modal-backdrop"
          onClick={() => !createBusy && setShowForm(false)}
        >
          <div className="ib-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ib-modal-header">
              <div className="group-modal-title-wrap">
                <span className="group-modal-icon">
                  <Groups fontSize="small" />
                </span>
                <div>
                  <h2 className="ib-modal-title">Create a New Group</h2>
                  <p className="group-modal-sub">
                    Give your community a clear name and purpose.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="ib-modal-close"
                disabled={createBusy}
                onClick={() => setShowForm(false)}
                aria-label="Close modal"
              >
                <Close fontSize="small" />
              </button>
            </div>

            <form onSubmit={handleCreateGroup}>
              <div className="ib-modal-body">
                <div className="ib-field">
                  <label className="ib-label" htmlFor="group-name-input">
                    <span>Group Name *</span>
                    <span>{groupName.length}/80</span>
                  </label>
                  <input
                    id="group-name-input"
                    type="text"
                    className="ib-input"
                    maxLength={80}
                    placeholder="e.g. Weekend Photographers"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    autoFocus
                    required
                  />
                </div>

                <div className="ib-field">
                  <label className="ib-label" htmlFor="group-desc-input">
                    <span>Description</span>
                    <span>{groupDesc.length}/300</span>
                  </label>
                  <textarea
                    id="group-desc-input"
                    className="ib-textarea"
                    maxLength={300}
                    placeholder="What is this group about?"
                    value={groupDesc}
                    onChange={(e) => setGroupDesc(e.target.value)}
                  />
                </div>

                {modalError && <div className="ib-error-banner">{modalError}</div>}
              </div>

              <div className="ib-modal-footer">
                <button
                  type="button"
                  className="ib-btn ib-btn-secondary"
                  disabled={createBusy}
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ib-btn ib-btn-primary"
                  disabled={createBusy || groupName.trim().length < 2}
                >
                  {createBusy ? (
                    <>
                      <CircularProgress size={16} color="inherit" />
                      <span>Creating...</span>
                    </>
                  ) : (
                    <>
                      <Add fontSize="small" />
                      <span>Create Group</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default Group;
