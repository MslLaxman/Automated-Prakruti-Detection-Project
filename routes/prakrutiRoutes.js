const express = require("express");
const { getPrakrutiResult } = require("../controllers/prakrutiController");
const router = express.Router();

// Routes
router.post("/detect", getPrakrutiResult);

module.exports = router;
