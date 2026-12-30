import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowBack } from "@mui/icons-material";
import Topbar from "../../components/topbar/Topbar";
import Sidebar from "../../components/sidebar/Sidebar";
import Post from "../../components/post/Post";
import { useIsMobile } from "../../hooks/useMediaQuery";
import api from "../../api";

export default function PostDetail() {
  const { postId } = useParams();
  const navigate = useNavigate();
  const isMobile = useIsMobile(960);
  const [openMenu, setOpenMenu] = useState(!isMobile);
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setOpenMenu(!isMobile);
  }, [isMobile]);

  useEffect(() => {
    let cancelled = false;
    const loadPost = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await api.get(`/api/posts/${encodeURIComponent(postId)}`);
        if (!cancelled) {
          setPost(res.data);
        }
      } catch (err) {
        if (!cancelled) {
          setError("Post not found");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    loadPost();
    return () => {
      cancelled = true;
    };
  }, [postId]);

  return (
    <>
      <Topbar menu={openMenu} setmenu={setOpenMenu} />
      <div className="ib-layout">
        <Sidebar open={openMenu} onClose={() => isMobile && setOpenMenu(false)} />
        <main className="feed-container">
          <div className="feed-wrapper">
            <button
              type="button"
              className="ib-btn ib-btn-ghost ib-btn-sm"
              style={{ marginBottom: "12px" }}
              onClick={() => navigate(-1)}
            >
              <ArrowBack fontSize="small" />
              <span>Back</span>
            </button>

            {loading && <div className="ib-empty-state">Loading post...</div>}
            {!loading && error && <div className="ib-error-banner">{error}</div>}
            {!loading && post && (
              <Post
                post={post}
                defaultShowComments
                handleDeletePost={() => navigate("/", { replace: true })}
                handleUpdatePost={(updated) => setPost(updated)}
              />
            )}
          </div>
        </main>
      </div>
    </>
  );
}
