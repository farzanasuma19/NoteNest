
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const nodemailer = require('nodemailer');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

require('dotenv').config({
    path: path.join(__dirname, '.env')
});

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

const transporter = nodemailer.createTransport({
    host: 'smtp-relay.brevo.com',
    port: 587,
    secure: false,
    auth: {
        user: process.env.BREVO_SMTP_USER,
        pass: process.env.BREVO_SMTP_KEY
    }
});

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

const generateOtp = () => {
    return crypto.randomInt(100000, 1000000).toString();
};

const hashOtp = (otp) => {
    return crypto.createHash('sha256').update(otp).digest('hex');
};

const sendOtpEmail = async (user, otp) => {
    await transporter.sendMail({
        from: `"NoteNest" <${process.env.BREVO_SENDER_EMAIL}>`,
        to: user.email,
        subject: 'Your NoteNest Login Verification Code',
        text: `Hello ${user.name},

Your NoteNest login verification code is: ${otp}

This code will expire in 5 minutes.

If you did not try to log in, please ignore this email.

NoteNest Team`,
        html: `
            <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;padding:25px;border:1px solid #e2e8f0;border-radius:12px;">
                <h2 style="color:#2563eb;">NoteNest</h2>
                <p>Hello ${user.name},</p>
                <p>Your login verification code is:</p>
                <h1 style="letter-spacing:8px;color:#2563eb;text-align:center;">${otp}</h1>
                <p>This code will expire in <b>5 minutes</b>.</p>
                <p>If you did not try to log in, please ignore this email.</p>
                <hr style="border:0;border-top:1px solid #e2e8f0;">
                <p style="color:#64748b;font-size:12px;">NoteNest Team</p>
            </div>
        `
    });
};

const createLoginToken = (user) => {
    return jwt.sign(
        { user_id: user._id.toString() },
        process.env.JWT_SECRET,
        { expiresIn: '1d' }
    );
};

const formatUser = (user) => ({
    user_id: user._id,
    student_id: user.student_id,
    name: user.name,
    email: user.email,
    department: user.department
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

app.post('/api/resources/upload', authenticateToken, (req, res) => {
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
            message: 'Registration successful! You can now login with email OTP verification.',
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

        const cleanIdentifier = identifier.trim();

        const user = await User.findOne({
            $or: [
                { student_id: cleanIdentifier },
                { email: cleanIdentifier.toLowerCase() }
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

        if (
            !process.env.BREVO_SMTP_USER ||
            !process.env.BREVO_SMTP_KEY ||
            !process.env.BREVO_SENDER_EMAIL ||
            !process.env.JWT_SECRET
        ) {
            return res.status(500).json({
                success: false,
                message: 'Brevo SMTP configuration is missing in backend .env'
            });
        }

        const otp = generateOtp();

        user.loginOtpHash = hashOtp(otp);
        user.loginOtpExpires = new Date(Date.now() + 5 * 60 * 1000);
        user.loginOtpAttempts = 0;
        user.loginOtpResendAfter = new Date(Date.now() + 60 * 1000);

        await user.save();

        try {
            await sendOtpEmail(user, otp);
        } catch (emailError) {
            user.loginOtpHash = null;
            user.loginOtpExpires = null;
            user.loginOtpAttempts = 0;
            user.loginOtpResendAfter = null;
            await user.save();

            console.error('OTP email error:', emailError.message);

            return res.status(500).json({
                success: false,
                message: 'Could not send OTP email. Please check your Brevo SMTP configuration and verified sender.'
            });
        }

        const challengeToken = jwt.sign(
            {
                user_id: user._id.toString(),
                purpose: 'login-otp'
            },
            process.env.JWT_SECRET,
            { expiresIn: '5m' }
        );

        res.json({
            success: true,
            requiresOtp: true,
            challengeToken,
            message: `A verification code has been sent to ${user.email.replace(/^(.{2}).+(@.+)$/, '$1****$2')}`
        });
    } catch (error) {
        console.error('Login error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Login failed. Please try again.'
        });
    }
});

app.post('/api/verify-login-otp', async (req, res) => {
    try {
        const { challengeToken, otp } = req.body;

        if (!challengeToken || !otp) {
            return res.status(400).json({
                success: false,
                message: 'Verification code is required'
            });
        }

        let decoded;

        try {
            decoded = jwt.verify(challengeToken, process.env.JWT_SECRET);
        } catch (error) {
            return res.status(401).json({
                success: false,
                message: 'Verification session expired. Please login again.'
            });
        }

        if (decoded.purpose !== 'login-otp') {
            return res.status(401).json({
                success: false,
                message: 'Invalid verification session'
            });
        }

        const user = await User.findById(decoded.user_id);

        if (!user || !user.loginOtpHash || !user.loginOtpExpires) {
            return res.status(400).json({
                success: false,
                message: 'No active OTP found. Please login again.'
            });
        }

        if (user.loginOtpExpires.getTime() < Date.now()) {
            user.loginOtpHash = null;
            user.loginOtpExpires = null;
            user.loginOtpAttempts = 0;
            user.loginOtpResendAfter = null;
            await user.save();

            return res.status(400).json({
                success: false,
                message: 'OTP has expired. Please login again.'
            });
        }

        if (user.loginOtpAttempts >= 5) {
            user.loginOtpHash = null;
            user.loginOtpExpires = null;
            user.loginOtpAttempts = 0;
            user.loginOtpResendAfter = null;
            await user.save();

            return res.status(429).json({
                success: false,
                message: 'Too many incorrect attempts. Please login again.'
            });
        }

        const submittedHash = hashOtp(String(otp).trim());

        if (submittedHash !== user.loginOtpHash) {
            user.loginOtpAttempts += 1;
            await user.save();

            return res.status(400).json({
                success: false,
                message: `Incorrect OTP. ${5 - user.loginOtpAttempts} attempts remaining.`
            });
        }

        user.loginOtpHash = null;
        user.loginOtpExpires = null;
        user.loginOtpAttempts = 0;
        user.loginOtpResendAfter = null;

        user.lastLoginAt = new Date();
        user.loginHistory.push({
            loginAt: new Date()
        });

        if (user.loginHistory.length > 10) {
            user.loginHistory = user.loginHistory.slice(-10);
        }

        await user.save();

        const token = createLoginToken(user);

        res.json({
            success: true,
            message: 'Login successful!',
            token,
            user: formatUser(user),
            lastLoginAt: user.lastLoginAt
        });
    } catch (error) {
        console.error('OTP verification error:', error.message);

        res.status(500).json({
            success: false,
            message: 'OTP verification failed. Please try again.'
        });
    }
});

app.post('/api/resend-login-otp', async (req, res) => {
    try {
        const { challengeToken } = req.body;

        if (!challengeToken) {
            return res.status(400).json({
                success: false,
                message: 'Verification session is missing'
            });
        }

        let decoded;

        try {
            decoded = jwt.verify(challengeToken, process.env.JWT_SECRET);
        } catch (error) {
            return res.status(401).json({
                success: false,
                message: 'Verification session expired. Please login again.'
            });
        }

        if (decoded.purpose !== 'login-otp') {
            return res.status(401).json({
                success: false,
                message: 'Invalid verification session'
            });
        }

        const user = await User.findById(decoded.user_id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        if (!user.loginOtpHash || !user.loginOtpExpires) {
            return res.status(400).json({
                success: false,
                message: 'No active OTP request. Please login again.'
            });
        }

        if (user.loginOtpResendAfter && user.loginOtpResendAfter.getTime() > Date.now()) {
            const remainingSeconds = Math.ceil(
                (user.loginOtpResendAfter.getTime() - Date.now()) / 1000
            );

            return res.status(429).json({
                success: false,
                message: `Please wait ${remainingSeconds} seconds before requesting another OTP.`
            });
        }

        const otp = generateOtp();

        user.loginOtpHash = hashOtp(otp);
        user.loginOtpExpires = new Date(Date.now() + 5 * 60 * 1000);
        user.loginOtpAttempts = 0;
        user.loginOtpResendAfter = new Date(Date.now() + 60 * 1000);

        await user.save();

        try {
            await sendOtpEmail(user, otp);
        } catch (emailError) {
            user.loginOtpHash = null;
            user.loginOtpExpires = null;
            user.loginOtpAttempts = 0;
            user.loginOtpResendAfter = null;
            await user.save();

            console.error('Resend email error:', emailError.message);

            return res.status(500).json({
                success: false,
                message: 'Could not resend OTP. Please check your Brevo settings.'
            });
        }

        res.json({
            success: true,
            message: 'A new OTP has been sent to your email.'
        });
    } catch (error) {
        console.error('Resend OTP error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Could not resend OTP'
        });
    }
});

app.get('/api/auth/activity', authenticateToken, (req, res) => {
    res.json({
        success: true,
        user: formatUser(req.user),
        lastLoginAt: req.user.lastLoginAt,
        loginHistory: req.user.loginHistory || []
    });
});

app.use((error, req, res, next) => {
    console.error('Server error:', error.message);

    res.status(500).json({
        success: false,
        message: error.message || 'Something went wrong'
    });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);

            transporter.verify()
                .then(() => {
                    console.log('Brevo SMTP connection is ready!');
                })
                .catch((error) => {
                    console.error('Brevo SMTP connection failed:', error.message);
                });
        });
    } catch (error) {
        console.error('Server startup failed:', error.message);
        process.exit(1);
    }
};

startServer();
