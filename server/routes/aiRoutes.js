const express = require('express');
const router = express.Router();
const { generateEmail, getHistory } = require('../controllers/aiController');
const { protect } = require('../middleware/authMiddleware');
const upload = require("../middleware/uploadMiddleware");


router.post("/generate-email",protect,upload.single("resume"),generateEmail);
router.get('/history', protect, getHistory);

module.exports = router;
