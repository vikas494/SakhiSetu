const fs = require('fs');
const path = require('path');
const multer = require('multer');

const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const EXCEL_EXT_REGEX = /\.(xlsx|xls)$/i;

const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        cb(null, uploadDir);
    },
    filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
        cb(null, `seller-materials-${unique}${ext}`);
    },
});

function fileFilter(_req, file, cb) {
    if (!EXCEL_EXT_REGEX.test(file.originalname || '')) {
        return cb(new Error('Only Excel files (.xlsx or .xls) are allowed.'));
    }
    return cb(null, true);
}

const uploadExcel = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB max
    },
});

module.exports = {
    uploadExcel,
};
