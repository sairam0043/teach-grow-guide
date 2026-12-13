const express = require('express');
const multer = require('multer');
const Upload = require('../schemas/uploadSchema');

const router = express.Router();

// Use memory storage for uploads to avoid ephemeral disk wipes
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowed = /^image\/(jpeg|jpg|png|gif|webp)$/i.test(file.mimetype);
    if (allowed) cb(null, true);
    else cb(new Error('Only image files (JPEG, PNG, GIF, WebP) are allowed.'));
  }
});

const uploadVideo = multer({
  storage,
  limits: { fileSize: 30 * 1024 * 1024 }, // 30MB limit
  fileFilter: (req, file, cb) => {
    const isVideo = /^video\/(mp4|webm|quicktime|ogg)$/i.test(file.mimetype) || /\.(mp4|webm|mov|ogg)$/i.test(file.originalname);
    if (isVideo) cb(null, true);
    else cb(new Error('Only video files (MP4, WebM, MOV) are allowed.'));
  }
});

const uploadDoc = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const isImage = /^image\/(jpeg|jpg|png)$/i.test(file.mimetype);
    const isPdf = file.mimetype === 'application/pdf';
    if (isImage || isPdf) cb(null, true);
    else cb(new Error('Only PDF, JPEG, and PNG document files are allowed.'));
  }
});

const uploadChat = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB limit
  fileFilter: (req, file, cb) => {
    const ext = file.originalname.toLowerCase().split('.').pop();
    const blocked = ['exe', 'bat', 'cmd', 'sh', 'vbs', 'msi', 'com', 'scr', 'ps1', 'jar', 'apk'];
    if (blocked.includes(ext)) {
      return cb(new Error('Executable and script files are not permitted for security reasons.'));
    }
    cb(null, true);
  }
});

function getFileTypeFromMimeAndName(mimeType, filename) {
  if (!mimeType) mimeType = '';
  if (!filename) filename = '';
  const lowerName = filename.toLowerCase();

  if (/^image\//i.test(mimeType) || /\.(jpeg|jpg|png|webp|gif|svg|bmp)$/i.test(lowerName)) {
    return 'image';
  }
  if (mimeType === 'application/pdf' || lowerName.endsWith('.pdf')) {
    return 'pdf';
  }
  if (
    /word|document/i.test(mimeType) ||
    /\.(doc|docx|odt|rtf|txt)$/i.test(lowerName)
  ) {
    return 'doc';
  }
  if (
    /excel|spreadsheet|csv/i.test(mimeType) ||
    /\.(xls|xlsx|csv|ods)$/i.test(lowerName)
  ) {
    return 'spreadsheet';
  }
  if (
    /powerpoint|presentation/i.test(mimeType) ||
    /\.(ppt|pptx|odp)$/i.test(lowerName)
  ) {
    return 'presentation';
  }
  if (
    /zip|rar|tar|gzip|7z/i.test(mimeType) ||
    /\.(zip|rar|7z|tar|gz)$/i.test(lowerName)
  ) {
    return 'archive';
  }
  return 'file';
}

// GET /api/upload/file/:id - serve uploaded files directly from MongoDB
router.get('/file/:id', async (req, res) => {
  try {
    const file = await Upload.findById(req.params.id);
    if (!file) {
      return res.status(404).json({ message: 'File not found' });
    }
    // Set headers to serve inline (so PDFs display properly in browser)
    res.set({
      'Content-Type': file.contentType,
      'Content-Length': file.data.length,
      'Cache-Control': 'public, max-age=31536000' // cache for 1 year
    });
    res.send(file.data);
  } catch (error) {
    res.status(500).json({ message: 'Failed to retrieve file', error: error.message });
  }
});

// POST /api/upload/photo - single file for tutor profile photo
router.post('/photo', upload.single('photo'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No image file uploaded.' });
    }
    
    // Save binary data to MongoDB
    const newUpload = new Upload({
      filename: `tutor-photo-${Date.now()}-${req.file.originalname}`,
      contentType: req.file.mimetype,
      data: req.file.buffer
    });
    const saved = await newUpload.save();

    const configuredBaseUrl = (process.env.BACKEND_URL || '').trim().replace(/\/$/, '');
    const forwardedProto = req.get('x-forwarded-proto');
    const protocol = (forwardedProto || req.protocol || 'http').split(',')[0].trim();
    const inferredBaseUrl = `${protocol}://${req.get('host')}`;
    const baseUrl = configuredBaseUrl || inferredBaseUrl;
    
    const photoUrl = `${baseUrl}/api/upload/file/${saved._id}`;
    res.json({ id: saved._id, url: photoUrl, filename: saved.filename });
  } catch (error) {
    res.status(500).json({ message: 'Upload failed', error: error.message });
  }
});

// POST /api/upload/post-images - upload up to 5 post images
router.post('/post-images', upload.array('images', 5), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No image files uploaded.' });
    }
    if (req.files.length > 5) {
      return res.status(400).json({ message: 'Maximum 5 images allowed per post.' });
    }
    
    const configuredBaseUrl = (process.env.BACKEND_URL || '').trim().replace(/\/$/, '');
    const forwardedProto = req.get('x-forwarded-proto');
    const protocol = (forwardedProto || req.protocol || 'http').split(',')[0].trim();
    const inferredBaseUrl = `${protocol}://${req.get('host')}`;
    const baseUrl = configuredBaseUrl || inferredBaseUrl;
    
    const urls = [];
    for (const file of req.files) {
      const newUpload = new Upload({
        filename: `tutor-post-${Date.now()}-${file.originalname}`,
        contentType: file.mimetype,
        data: file.buffer
      });
      const saved = await newUpload.save();
      urls.push(`${baseUrl}/api/upload/file/${saved._id}`);
    }
    
    res.json({ urls });
  } catch (error) {
    res.status(500).json({ message: 'Post images upload failed', error: error.message });
  }
});

// POST /api/upload/video - single video file upload for tutor intro (up to 30MB)
router.post('/video', uploadVideo.single('video'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No video file uploaded.' });
    }
    
    const newUpload = new Upload({
      filename: `tutor-video-${Date.now()}-${req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
      contentType: req.file.mimetype || 'video/mp4',
      data: req.file.buffer
    });
    const saved = await newUpload.save();

    const configuredBaseUrl = (process.env.BACKEND_URL || '').trim().replace(/\/$/, '');
    const forwardedProto = req.get('x-forwarded-proto');
    const protocol = (forwardedProto || req.protocol || 'http').split(',')[0].trim();
    const inferredBaseUrl = `${protocol}://${req.get('host')}`;
    const baseUrl = configuredBaseUrl || inferredBaseUrl;

    const videoUrl = `${baseUrl}/api/upload/file/${saved._id}`;
    res.json({ url: videoUrl, filename: saved.filename });
  } catch (error) {
    res.status(500).json({ message: 'Video upload failed', error: error.message });
  }
});

// POST /api/upload/document - single file for tutor verification credential (PDF or Image)
router.post('/document', uploadDoc.single('document'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No document file uploaded.' });
    }
    
    // Save binary data to MongoDB
    const newUpload = new Upload({
      filename: `tutor-doc-${Date.now()}-${req.file.originalname}`,
      contentType: req.file.mimetype,
      data: req.file.buffer
    });
    const saved = await newUpload.save();

    const configuredBaseUrl = (process.env.BACKEND_URL || '').trim().replace(/\/$/, '');
    const forwardedProto = req.get('x-forwarded-proto');
    const protocol = (forwardedProto || req.protocol || 'http').split(',')[0].trim();
    const inferredBaseUrl = `${protocol}://${req.get('host')}`;
    const baseUrl = configuredBaseUrl || inferredBaseUrl;

    const docUrl = `${baseUrl}/api/upload/file/${saved._id}`;
    res.json({ id: saved._id, url: docUrl, filename: saved.filename });
  } catch (error) {
    res.status(500).json({ message: 'Document upload failed', error: error.message });
  }
});

// POST /api/upload/chat-attachment - upload files/images/pdfs for chat messages
router.post('/chat-attachment', uploadChat.array('files', 5), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No files were uploaded.' });
    }

    const configuredBaseUrl = (process.env.BACKEND_URL || '').trim().replace(/\/$/, '');
    const forwardedProto = req.get('x-forwarded-proto');
    const protocol = (forwardedProto || req.protocol || 'http').split(',')[0].trim();
    const inferredBaseUrl = `${protocol}://${req.get('host')}`;
    const baseUrl = configuredBaseUrl || inferredBaseUrl;

    const attachments = [];
    for (const file of req.files) {
      const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      const newUpload = new Upload({
        filename: `chat-${Date.now()}-${sanitizedName}`,
        contentType: file.mimetype || 'application/octet-stream',
        data: file.buffer
      });
      const saved = await newUpload.save();
      const fileType = getFileTypeFromMimeAndName(file.mimetype, file.originalname);

      attachments.push({
        url: `${baseUrl}/api/upload/file/${saved._id}`,
        fileId: saved._id,
        filename: file.originalname,
        fileType,
        mimeType: file.mimetype || 'application/octet-stream',
        size: file.size
      });
    }

    res.json({ attachments });
  } catch (error) {
    res.status(500).json({ message: 'Failed to upload chat attachments', error: error.message });
  }
});

router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'File size too large. Maximum file limit is 15MB.' });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({ message: 'Maximum 5 files can be uploaded at a time.' });
    }
  }
  if (err.message) {
    return res.status(400).json({ message: err.message });
  }
  next(err);
});

module.exports = router;
