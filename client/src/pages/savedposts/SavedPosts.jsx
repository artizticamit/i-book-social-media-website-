import "./savedposts.css";
import React, { useContext, useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import Topbar from "../../components/topbar/Topbar";
import Sidebar from "../../components/sidebar/Sidebar";
import Post from "../../components/post/Post";
import api from "../../api";

export default function SavedPosts() {
  const [openMenu, setOpenMenu] = useState(true);
  const { user: currentUser } = useContext(AuthContext);
  const { userId } = useParams();
  const navigate = useNavigate();

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (currentUser && userId !== currentUser._id) {
      navigate("/", { replace: true });
    }
  }, [currentUser, userId, navigate]);

  useEffect(() => {
    if (!currentUser || userId !== currentUser._id) return;

    let cancelled = false;
    const fetchSavedPosts = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/api/posts/savedposts/${currentUser._id}`);
        if (!cancelled && Array.isArray(res.data)) {
          setPosts(res.data);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to fetch saved posts:", err.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchSavedPosts();
    return () => {
      cancelled = true;
    };
  }, [currentUser, userId]);

  const handleDeletePost = (postId) => {
    setPosts((prev) => prev.filter((post) => post._id !== postId));
  };

  const handleUpdatePost = (updatedPost) => {
    setPosts((prev) =>
      prev.map((post) => (post._id === updatedPost._id ? updatedPost : post))
    );
  };

  return (
    <>
      <Topbar menu={openMenu} setmenu={setOpenMenu} />
      <div className="savedposts-container">
        <Sidebar open={openMenu} />
        <div style={{ flex: 1, padding: "16px" }}>
          <h2>Saved Posts</h2>
          {loading && <div className="text">Loading saved posts...</div>}
          {!loading && posts.length === 0 && (
            <div className="text">No saved posts</div>
          )}
          {posts.map((post) => (
            <Post
              key={post._id}
              post={post}
              handleDeletePost={handleDeletePost}
              handleUpdatePost={handleUpdatePost}
            />
          ))}
        </div>
      </div>
    </>
  );
}
