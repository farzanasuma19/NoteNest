
const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        default: ''
    },
    filePath: {
        type: String,
        required: true
    },
    originalFileName: {
        type: String,
        required: true
    },
    fileType: {
        type: String,
        default: ''
    },
    imagePath: {
        type: String,
        default: ''
    },
    department: {
        type: String,
        default: 'CSE'
    },
    semester: {
        type: String,
        default: ''
    },
    category: {
        type: String,
        required: true
    },
    uploadedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    likesCount: {
        type: Number,
        default: 0
    },
    commentsCount: {
        type: Number,
        default: 0
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Resource', resourceSchema);
