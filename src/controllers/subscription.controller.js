const subscriptionModel = require('../models/subscription.model');
const bus = require('../utils/eventBus');

module.exports = {
  list: async (req, res) => {
    try {
      const userId = req.user.id;
      const subs = await subscriptionModel.getByUserId(userId);
      return res.json({ subscriptions: subs });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ message: 'Server error' });
    }
  },

  create: async (req, res) => {
    try {
      const userId = req.user.id;
      const payload = { ...req.body, user_id: userId };
      const result = await subscriptionModel.create(payload);
      // result: { created: boolean, subscription: {...} }
      const createdFlag = result.created === true;
      const subscription = result.subscription;
      // emit event for admin listeners only when newly created
      if (createdFlag) {
        try { bus.emit('subscription:created', { user_id: userId, subscription }); } catch(e){ console.error('emit error', e) }
        return res.status(201).json({ subscription, created: true });
      }
      // existed already
      return res.status(200).json({ subscription, created: false, message: 'Subscription already exists' });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ message: 'Server error' });
    }
  },

  remove: async (req, res) => {
    try {
      const userId = req.user.id;
      const id = req.params.id;
      const ok = await subscriptionModel.deleteById(id, userId);
      if (!ok) return res.status(404).json({ message: 'Not found or not permitted' });
      try { bus.emit('subscription:deleted', { user_id: userId, subscription_id: id }); } catch(e){ console.error('emit error', e) }
      return res.json({ success: true });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ message: 'Server error' });
    }
  },
};
