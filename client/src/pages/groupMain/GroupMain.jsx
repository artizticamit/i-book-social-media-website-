import "./groupMain.css";
import React, { useEffect, useState, useContext } from "react";
import { useParams } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import GroupMembers from "../../components/groupMembers/GroupMembers";
import Topbar from "../../components/topbar/Topbar";
import api from "../../api";

function GroupMain() {
  const { groupId } = useParams();
  const [groupData, setGroupData] = useState(null);
  const [groupLeaveStatus, setGroupLeaveStatus] = useState("Join");
  const { user: currentUser, dispatch } = useContext(AuthContext);
  const [adminData, setAdminData] = useState(null);
  const [membersList, setMembersList] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!groupId) return;

    let cancelled = false;
    const fetchGroupData = async () => {
      setError("");
      try {
        const res = await api.get(`/api/group/${encodeURIComponent(groupId)}`);
        if (!cancelled) {
          setGroupData(res.data);
        }
      } catch (err) {
        if (!cancelled) {
          setError("Group not found");
        }
      }
    };
    fetchGroupData();

    return () => {
      cancelled = true;
    };
  }, [groupId]);

  useEffect(() => {
    if (currentUser && groupId) {
      const userGroups = Array.isArray(currentUser.groups) ? currentUser.groups : [];
      setGroupLeaveStatus(userGroups.includes(groupId) ? "Leave" : "Join");
    }
  }, [currentUser, groupId]);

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

  const handleJoinLeave = async () => {
    if (!groupData || !currentUser) return;

    try {
      if (groupLeaveStatus === "Join") {
        await api.put(`/api/group/${groupData._id}/join`);
        dispatch({ type: "JOIN_GROUP", payload: groupData._id });
        setGroupLeaveStatus("Leave");
        setMembersList((prev) =>
          groupData.admin === currentUser._id || prev.some((m) => m._id === currentUser._id)
            ? prev
            : [...prev, { _id: currentUser._id, username: currentUser.username }]
        );
      } else {
        await api.put(`/api/group/${groupData._id}/leave`);
        dispatch({ type: "LEAVE_GROUP", payload: groupData._id });
        setGroupLeaveStatus("Join");
        setMembersList((prev) => prev.filter((m) => m._id !== currentUser._id));
      }
    } catch (err) {
      console.error("Failed to update group membership:", err.message);
    }
  };

  return (
    <>
      <Topbar />
      <div className="groupmain-container">
        {error ? (
          <div style={{ padding: "24px", textAlign: "center" }}>{error}</div>
        ) : (
          <>
            <div className="groupmain-header">
              <div className="group-header-name-container">
                <div className="group-header-name">
                  {groupData && groupData.name}
                </div>
                <span className="group-header-groupId">
                  {groupData && groupData._id}
                </span>
                <div className="groupmain-header-desc">
                  {groupData && groupData.desc}
                </div>
              </div>
              <div className="groupmain-header-join-container">
                <button
                  type="button"
                  className="groupmain-header-join-btn"
                  onClick={handleJoinLeave}
                >
                  {groupLeaveStatus}
                </button>
              </div>
            </div>
            <div className="groupmain-body">
              <div className="groupmain-posts">Post</div>
              <div className="groupmain-members-container">
                <span className="groupmain-members-text">Members</span>
                <div className="groupmain-members-admin">
                  {adminData && adminData.username}
                </div>
                <div className="groupmain-members-list">
                  {membersList.map((member) => (
                    <GroupMembers key={member._id} user={member} />
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}

export default GroupMain;