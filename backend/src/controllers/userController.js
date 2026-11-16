const User = require('../models/User');
const { sendSuccess, sendError } = require('../utils/responseUtils');

class UserController {
  async updateProfile(req, res, next) {
    try {
      const { name, avatar } = req.body;
      const updateData = {};
      if (name) updateData.name = name.trim();
      if (avatar !== undefined) updateData.avatar = avatar;

      const user = await User.findByIdAndUpdate(req.user._id, updateData, {
        new: true,
        runValidators: true
      });

      return sendSuccess(res, 200, 'Profile updated successfully', user);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new UserController();

