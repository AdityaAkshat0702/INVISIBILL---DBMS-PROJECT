const express = require('express');
const router = express.Router();
const subscriptionController = require('../controllers/subscription.controller');
const checkAuth = require('../middleware/checkAuth');

router.use(checkAuth);
router.get('/', subscriptionController.list);
router.post('/', subscriptionController.create);
router.delete('/:id', subscriptionController.remove);

module.exports = router;
