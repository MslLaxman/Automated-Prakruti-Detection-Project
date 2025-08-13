const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

// Route for practitioner login
router.post('/login', authController.practitionerLogin);

module.exports = router;
