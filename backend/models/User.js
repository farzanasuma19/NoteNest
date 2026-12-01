
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    student_id: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: true
    },
    department: {
        type: String,
        default: 'CSE'
    },
    loginOtpHash: {
        type: String,
        default: null
    },
    loginOtpExpires: {
        type: Date,
        default: null
    },
    loginOtpAttempts: {
        type: Number,
        default: 0
    },
    loginOtpResendAfter: {
        type: Date,
        default: null
    },
    lastLoginAt: {
        type: Date,
        default: null
    },
    loginHistory: [{
        loginAt: {
            type: Date,
            default: Date.now
        }
    }]
}, {
    timestamps: true
});

module.exports = mongoose.model('User', userSchema);
