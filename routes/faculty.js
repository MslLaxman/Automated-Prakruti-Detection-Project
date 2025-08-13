const express = require("express");
const router = express.Router();
const authController = require('../controllers/authController');

// Route for faculty login
router.post("/login", authController.facultyLogin);

module.exports = router;
