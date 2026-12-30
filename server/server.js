
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
// const path = require('path');
const multer = require('multer');

const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const aiRoutes = require('./routes/aiRoutes');

// Load environment variables
dotenv.config();

// Validate required environment variables
const requiredEnvVars = ['MONGODB_URI', 'JWT_SECRET', 'GROQ_API_KEY'];
const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);

if (missingEnvVars.length > 0) {
    console.error(`Missing required environment variables: ${missingEnvVars.join(', ')}`);
    process.exit(1);
}

// Connect to MongoDB
connectDB();

const app = express();




app.use(cors({
    origin: process.env.FRONTEND_URL,
    credentials: true
}));


app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/ai', aiRoutes);

// // Absolute path to client build folder
// const __dirnamePath = path.resolve();
// const clientBuildPath = path.join(__dirnamePath, '..', 'client', 'dist');

// // Serve static files
// app.use(express.static(clientBuildPath));

// // For any route not starting with /api, send index.html
// app.get('*', (req, res) => {
//     if (!req.path.startsWith('/api')) {
//         res.sendFile(path.join(clientBuildPath, 'index.html'));
//     }
// });

// Single error handler for all errors
app.use((err, req, res, next) => {

    // Multer errors
    if (err instanceof multer.MulterError) {
        return res.status(400).json({
            message:
                err.code === "LIMIT_FILE_SIZE"
                    ? "Resume must be smaller than 5 MB."
                    : err.message,
        });
    }

    // Invalid file type
    if (err.message === "Only PDF resumes are allowed.") {
        return res.status(400).json({
            message: err.message,
        });
    }

    // Other server errors
    console.error(err.stack || err);

    return res.status(500).json({
        message: "Server Error",
        error: err.message,
    });
});

// Start server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
