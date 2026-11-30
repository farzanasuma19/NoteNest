
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const connectDB = require('./config/db');

const User = require('./models/User');
const Resource = require('./models/Resource');
const Comment = require('./models/Comment');

const app = express();

app.use(cors());
app.use(express.json());

const uploadDirectory = path.join(__dirname, 'uploads');

if (!fs.existsSync(uploadDirectory)) {
    fs.mkdirSync(uploadDirectory, { recursive: true });
}

app.use('/uploads', express.static(uploadDirectory));

const categories = [
    { category_id: 1, category_name: 'Lecture Notes' },
    { category_id: 2, category_name: 'Previous Questions' },
    { category_id: 3, category_name: 'Lab Reports' },
    { category_id: 4, category_name: 'Study Materials' }
];

const allowedExtensions = [
    '.pdf',
    '.doc',
    '.docx',
    '.ppt',
    '.pptx',
    '.jpg',
    '.jpeg',
    '.png'
];

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDirectory);
    },
    filename: (req, file, cb) => {
        const uniqueName =
            Date.now() +
            '-' +
            Math.round(Math.random() * 1E9) +
            path.extname(file.originalname).toLowerCase();

        cb(null, uniqueName);
    }
});

const fileFilter = (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    if (allowedExtensions.includes(extension)) {
        cb(null, true);
    } else {
        cb(new Error('Only PDF, DOC, DOCX, PPT, PPTX and image files are allowed.'));
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 20 * 1024 * 1024
    }
});

const authenticateToken = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({
            success: false,
            message: 'Please login first'
        });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.user_id);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'User not found'
            });
        }

        req.user = user;
        next();
    } catch (error) {
        return res.status(403).json({
            success: false,
            message: 'Invalid or expired token'
        });
    }
};

app.get('/', (req, res) => {
    res.send('NoteNest Backend is Running!');
});

app.get('/api/db-test', (req, res) => {
    res.json({
        success: true,
        message: 'MongoDB connected successfully!',
        database: 'notenest'
    });
});

app.get('/api/categories', (req, res) => {
    res.json(categories);
});

app.get('/api/resources', async (req, res) => {
    try {
        const resources = await Resource.find()
            .populate('uploadedBy', 'name student_id')
            .sort({ createdAt: -1 })
            .lean();

        const formattedResources = resources.map(resource => ({
            resource_id: resource._id,
            title: resource.title,
            description: resource.description,
            file_path: resource.filePath,
            original_file_name: resource.originalFileName,
            file_type: resource.fileType,
            image_path: resource.imagePath,
            department: resource.department,
            semester: resource.semester,
            category_name: resource.category,
            uploaded_by: resource.uploadedBy ? resource.uploadedBy.name : '',
            uploaded_by_id: resource.uploadedBy ? resource.uploadedBy._id : null,
            likes_count: resource.likesCount,
            comments_count: resource.commentsCount,
            created_at: resource.createdAt
        }));

        res.json(formattedResources);
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to load resources',
            error: error.message
        });
    }
});

app.post('/api/resources/upload', authenticateToken, (req, res, next) => {
    upload.single('resourceFile')(req, res, async (error) => {
        if (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        try {
            const {
                title,
                description,
                department,
                semester,
                category
            } = req.body;

            if (!title || !category || !req.file) {
                if (req.file) {
                    fs.unlinkSync(req.file.path);
                }

                return res.status(400).json({
                    success: false,
                    message: 'Title, category and resource file are required'
                });
            }

            const resource = await Resource.create({
                title: title.trim(),
                description: description || '',
                filePath: `/uploads/${req.file.filename}`,
                originalFileName: req.file.originalname,
                fileType: path.extname(req.file.originalname).toLowerCase(),
                department: department || req.user.department || 'CSE',
                semester: semester || '',
                category,
                uploadedBy: req.user._id
            });

            res.status(201).json({
                success: true,
                message: 'Resource uploaded successfully!',
                resource
            });
        } catch (error) {
            if (req.file && fs.existsSync(req.file.path)) {
                fs.unlinkSync(req.file.path);
            }

            res.status(500).json({
                success: false,
                message: 'Resource upload failed',
                error: error.message
            });
        }
    });
});

app.get('/api/resources/:id/comments', async (req, res) => {
    try {
        const resource = await Resource.findById(req.params.id);

        if (!resource) {
            return res.status(404).json({
                success: false,
                message: 'Resource not found'
            });
        }

        const comments = await Comment.find({
            resource: req.params.id
        })
            .populate('user', 'name student_id')
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            comments
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to load comments',
            error: error.message
        });
    }
});

app.post('/api/resources/:id/comments', authenticateToken, async (req, res) => {
    try {
        const { text } = req.body;

        if (!text || !text.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Comment cannot be empty'
            });
        }

        const resource = await Resource.findById(req.params.id);

        if (!resource) {
            return res.status(404).json({
                success: false,
                message: 'Resource not found'
            });
        }

        const comment = await Comment.create({
            resource: resource._id,
            user: req.user._id,
            text: text.trim()
        });

        await Resource.findByIdAndUpdate(resource._id, {
            $inc: { commentsCount: 1 }
        });

        const populatedComment = await Comment.findById(comment._id)
            .populate('user', 'name student_id');

        res.status(201).json({
            success: true,
            message: 'Comment added successfully!',
            comment: populatedComment
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to add comment',
            error: error.message
        });
    }
});

app.get('/api/resources/:id/download', async (req, res) => {
    try {
        const resource = await Resource.findById(req.params.id);

        if (!resource || !resource.filePath) {
            return res.status(404).json({
                success: false,
                message: 'Resource file not found'
            });
        }

        const fileName = path.basename(resource.filePath);
        const fileLocation = path.join(uploadDirectory, fileName);

        if (!fs.existsSync(fileLocation)) {
            return res.status(404).json({
                success: false,
                message: 'File does not exist on server'
            });
        }

        res.download(
            fileLocation,
            resource.originalFileName || fileName
        );
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Download failed',
            error: error.message
        });
    }
});

app.post('/api/register', async (req, res) => {
    try {
        const { student_id, name, email, password, department } = req.body;

        if (!student_id || !name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please fill in all required fields'
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 6 characters'
            });
        }

        const existingUser = await User.findOne({
            $or: [
                { student_id: student_id.trim() },
                { email: email.trim().toLowerCase() }
            ]
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'Student ID or Email already exists'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            student_id: student_id.trim(),
            name: name.trim(),
            email: email.trim().toLowerCase(),
            password: hashedPassword,
            department: department || 'CSE'
        });

        res.status(201).json({
            success: true,
            message: 'Registration successful!',
            user_id: user._id
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'Student ID or Email already exists'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Registration failed',
            error: error.message
        });
    }
});

app.post('/api/login', async (req, res) => {
    try {
        const { identifier, password } = req.body;

        if (!identifier || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please enter your Student ID/Email and password'
            });
        }

        const user = await User.findOne({
            $or: [
                { student_id: identifier.trim() },
                { email: identifier.trim().toLowerCase() }
            ]
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid Student ID/Email or Password'
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid Student ID/Email or Password'
            });
        }

        const token = jwt.sign(
            { user_id: user._id.toString() },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );

        res.json({
            success: true,
            message: 'Login successful!',
            token,
            user: {
                user_id: user._id,
                student_id: user.student_id,
                name: user.name,
                email: user.email,
                department: user.department
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Login failed',
            error: error.message
        });
    }
});

app.use((error, req, res, next) => {
    res.status(500).json({
        success: false,
        message: error.message || 'Something went wrong'
    });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    await connectDB();

    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
};

startServer();
