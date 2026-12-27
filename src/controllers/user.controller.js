// Returns the logged-in user. authenticate has already loaded req.user.
exports.getMe = (req, res) => {
  res.json({ success: true, data: { user: req.user } });
};
