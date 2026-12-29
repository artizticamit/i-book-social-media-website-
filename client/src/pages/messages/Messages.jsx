import "./messages.css";
import React, { useState, useEffect, useContext } from "react";
import { AuthContext } from "../../context/AuthContext";
import OnlineUsers from "../../components/onlineUsers/OnlineUsers";
import Topbar from "../../components/topbar/Topbar";
import MessageBox from "../../components/messageBox/MessageBox";
import api from "../../api";

function Messages() {
  const { user: currentUser } = useContext(AuthContext);
  const [friendsList, setFriendsList] = useState([]);
  const [clicked, setClicked] = useState(null);

  useEffect(() => {
    if (!currentUser || !currentUser._id) return;

    let cancelled = false;
    const fetchFriends = async () => {
      try {
        const friends = await api.get(`/api/user/friends/${currentUser._id}`);
        if (!cancelled && Array.isArray(friends.data)) {
          setFriendsList(friends.data);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Error while fetching friends data:", err.message);
        }
      }
    };

    fetchFriends();
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  const handleClick = (friend) => {
    setClicked(friend);
  };

  return (
    <div className="main-container">
      <Topbar />
      <h1>Messages</h1>

      <div className="messages-container">
        <div className={`message-box ${!clicked ? "center-align" : ""}`}>
          {clicked ? (
            <MessageBox friendData={clicked} setClicked={setClicked} />
          ) : (
            <span className="message-box-text">
              Click on any user to start chatting
            </span>
          )}
        </div>
        <div className="friends-list">
          {friendsList.length > 0 ? (
            friendsList.map((friendData) => (
              <div key={friendData._id}>
                <OnlineUsers user={friendData} handleClick={handleClick} />
              </div>
            ))
          ) : (
            <h2>Follow someone to start messaging...</h2>
          )}
        </div>
      </div>
    </div>
  );
}

export default Messages;