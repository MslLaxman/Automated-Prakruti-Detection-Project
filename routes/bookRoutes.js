const express = require("express");
const { searchBooks } = require("../controllers/bookController");
const router = express.Router();

// Routes
router.get("/search", searchBooks);

module.exports = router;
