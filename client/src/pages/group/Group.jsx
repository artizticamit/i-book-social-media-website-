import "./group.css";
import React, { useEffect, useState, useContext } from "react";
import Topbar from "../../components/topbar/Topbar";
import Sidebar from "../../components/sidebar/Sidebar";
import GroupCard from "../../components/groupCard/GroupCard";
import { AuthContext } from "../../context/AuthContext";
import api from "../../api";

function Group() {
  const [openMenu, setOpenMenu] = useState(true);
  const { user: currentUser, dispatch } = useContext(AuthContext);
  const [groupList, setGroupList] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupDesc, setGroupDesc] = useState("");
  const [render, setRender] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [searchData, setSearchData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!currentUser) return;

    let cancelled = false;
    const fetchGroups = async () => {
      try {
        const res = await api.get(`/api/group/groups/${currentUser._id}`);
        if (!cancelled && Array.isArray(res.data)) {
          setGroupList(res.data);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to fetch groups:", err.message);
        }
      }
    };
    fetchGroups();

    return () => {
      cancelled = true;
    };
  }, [currentUser, render]);

  const toggleForm = () => {
    setError("");
    setShowForm((prev) => !prev);
  };

  const handleForm = async (e) => {
    e.preventDefault();
    if (!currentUser || !groupName.trim()) return;
    setError("");

    try {
      const res = await api.post("/api/group", {
        name: groupName.trim(),
        desc: groupDesc.trim(),
      });
      if (res.data && res.data._id) {
        dispatch({ type: "JOIN_GROUP", payload: res.data._id });
      }
      setGroupName("");
      setGroupDesc("");
      setShowForm(false);
      setRender((prev) => !prev);
    } catch (err) {
      const message =
        (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
        "Failed to create group";
      setError(typeof message === "string" ? message : "Failed to create group");
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    const id = searchInput.trim();
    if (!id) return;
    setError("");

    try {
      const res = await api.get(`/api/group/${encodeURIComponent(id)}`);
      setSearchData(res.data);
    } catch (err) {
      setSearchData(null);
      setError("Group not found");
    }
  };

  return (
    <>
      {showForm && (
        <div className="group-create-form">
          <div className="overlay" onClick={toggleForm}></div>
          <div className="group-create-form-container">
            <form className="form" onSubmit={handleForm}>
              <div className="group-form-name">
                <label htmlFor="name">Name</label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  placeholder="Name"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  required
                />
              </div>
              <div className="group-form-desc">
                <label htmlFor="desc">Description</label>
                <input
                  id="desc"
                  type="text"
                  name="desc"
                  placeholder="Description"
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                />
              </div>
              {error && <div style={{ color: "crimson", fontSize: "13px" }}>{error}</div>}
              <button type="submit">Submit</button>
            </form>
            <button type="button" className="overlay-close" onClick={toggleForm}>
              Close
            </button>
          </div>
        </div>
      )}
      <Topbar menu={openMenu} setmenu={setOpenMenu} />
      <div className="group-container">
        <Sidebar open={openMenu} />
        <div className="group-page">
          <div className="group-card-wrapper">
            <div className="group-header">
              <h1>Groups</h1>
              <form className="group-search" onSubmit={handleSearch}>
                <input
                  type="text"
                  value={searchInput}
                  placeholder="Search: Enter group ID"
                  className="group-search-input"
                  onChange={(e) => setSearchInput(e.target.value)}
                />
                <input
                  type="submit"
                  value="Search"
                  className="group-search-btn"
                />
              </form>
              <div className="group-create" onClick={toggleForm}>
                Create Group
              </div>
            </div>
          </div>

          {error && !showForm && (
            <div style={{ color: "crimson", margin: "8px 0" }}>{error}</div>
          )}

          {searchData && (
            <div className="group-search-list-container">
              <div>Searched Group</div>
              <GroupCard group={searchData} />
              <hr className="mg-t-30" />
            </div>
          )}

          <div>My groups</div>
          {groupList.map((group) => (
            <GroupCard key={group._id} group={group} />
          ))}
        </div>
      </div>
    </>
  );
}

export default Group;