import "./home.css";
import Topbar from "../../components/topbar/Topbar.jsx";
import Sidebar from "../../components/sidebar/Sidebar.jsx";
import Feed from "../../components/feed/Feed.jsx";
import Rightbar from "../../components/rightbar/Rightbar.jsx";
import React, { useState, useContext } from "react";
import { AuthContext } from "../../context/AuthContext";

export default function Home() {
  const [openMenu, setOpenMenu] = useState(true);
  const { user } = useContext(AuthContext);

  return (
    <>
      <Topbar menu={openMenu} setmenu={setOpenMenu} />
      <div className="home-container">
        <Sidebar open={openMenu} />
        <Feed />
        <Rightbar user={user} />
      </div>
    </>
  );
}
