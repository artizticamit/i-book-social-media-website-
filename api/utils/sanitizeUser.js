const toPublicUser = (user) => {
  if (!user) return null;
  const doc = user._doc ? user._doc : user;
  return {
    _id: doc._id,
    username: doc.username,
    profilePicture: doc.profilePicture || "",
    coverPicture: doc.coverPicture || "",
    desc: doc.desc || "",
    city: doc.city || "",
    from: doc.from || "",
    relationship: doc.relationship,
    followerCount: typeof doc.followerCount === "number" ? doc.followerCount : 0,
    followingCount: typeof doc.followingCount === "number" ? doc.followingCount : 0,
    createdAt: doc.createdAt,
  };
};

const toPrivateUser = (user) => {
  if (!user) return null;
  const doc = user._doc ? user._doc : user;
  return {
    ...toPublicUser(doc),
    email: doc.email,
    authProvider: doc.authProvider || "local",
    isAdmin: Boolean(doc.isAdmin),
    savedPosts: Array.isArray(doc.savedPosts) ? doc.savedPosts.map((id) => id.toString()) : [],
    groups: Array.isArray(doc.groups) ? doc.groups.map((id) => id.toString()) : [],
  };
};

module.exports = { toPublicUser, toPrivateUser };
