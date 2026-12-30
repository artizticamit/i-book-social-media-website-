import "./home.css";
import Topbar from "../../components/topbar/Topbar.jsx";
import Sidebar from "../../components/sidebar/Sidebar.jsx";
import Feed from "../../components/feed/Feed.jsx";
import Rightbar, { SuggestionsStrip } from "../../components/rightbar/Rightbar.jsx";
import React, { useState, useContext, useEffect } from "react";
import { AuthContext } from "../../context/AuthContext";
import { useIsMobile } from "../../hooks/useMediaQuery";

export default function Home() {
  const isMobile = useIsMobile(960);
  const [openMenu, setOpenMenu] = useState(!isMobile);
  const { user } = useContext(AuthContext);

  useEffect(() => {
    setOpenMenu(!isMobile);
  }, [isMobile]);

  return (
    <>
      <Topbar menu={openMenu} setmenu={setOpenMenu} />
      <div className="home-container">
        <Sidebar open={openMenu} onClose={() => isMobile && setOpenMenu(false)} />
        <Feed topSlot={<SuggestionsStrip />} />
        <Rightbar user={user} />
      </div>
    </>
  );
}
