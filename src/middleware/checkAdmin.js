const userModel = require('../models/user.model');

module.exports = async function (req, res, next) {
  try {
    const id = req.user?.id;
    if (!id) return res.status(401).json({ message: 'Missing user in token' });
    const user = await userModel.findById(id);
    if (!user) return res.status(401).json({ message: 'User not found' });
    if (!user.is_admin) return res.status(403).json({ message: 'Admin privileges required' });
    req.userFull = user;
    return next();
  } catch (err) {
    console.error('checkAdmin error', err);
    return res.status(500).json({ message: 'Server error' });
  }
};
