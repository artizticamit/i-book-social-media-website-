import "./feed.css";
import Post from "../post/Post";
import Share from "../share/Share";
import React, { useState, useEffect, useContext } from "react";
import { AuthContext } from "../../context/AuthContext";
import api from "../../api";

export default function Feed({ username }) {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const { user } = useContext(AuthContext);

  const handleDeletePost = (postId) => {
    setPosts((prev) => prev.filter((post) => post._id !== postId));
  };

  const handlePostCreated = (newPost) => {
    if (newPost && newPost._id) {
      setPosts((prev) => [newPost, ...prev]);
    }
  };

  const handlePostUpdated = (updatedPost) => {
    if (updatedPost && updatedPost._id) {
      setPosts((prev) =>
        prev.map((post) => (post._id === updatedPost._id ? updatedPost : post))
      );
    }
  };

  useEffect(() => {
    if (!username && (!user || !user._id)) {
      setPosts([]);
      return;
    }

    let cancelled = false;
    const fetchPosts = async () => {
      setLoading(true);
      try {
        const res = username
          ? await api.get(`/api/posts/profile/${username}`)
          : await api.get(`/api/posts/timeline/${user._id}`);

        if (!cancelled && Array.isArray(res.data)) {
          setPosts(res.data);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to fetch posts:", err.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchPosts();
    return () => {
      cancelled = true;
    };
  }, [username, user]);

  return (
    <div className="feed-container">
      <div className="feed-wrapper">
        {user && (!username || user.username === username) && (
          <Share onPostCreated={handlePostCreated} />
        )}
        {loading && posts.length === 0 && (
          <div style={{ textAlign: "center", padding: "16px" }}>Loading posts...</div>
        )}
        {!loading && posts.length === 0 && (
          <div style={{ textAlign: "center", padding: "16px", color: "#666" }}>
            No posts yet.
          </div>
        )}
        {posts.map((p) => (
          <Post
            key={p._id}
            post={p}
            handleDeletePost={handleDeletePost}
            handleUpdatePost={handlePostUpdated}
          />
        ))}
      </div>
    </div>
  );
}
