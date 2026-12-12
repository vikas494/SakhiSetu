const fs = require('fs');
const path = require('path');
const multer = require('multer');

const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const EXCEL_EXT_REGEX = /\.(xlsx|xls)$/i;
const IMAGE_EXT_REGEX = /\.(png|jpg|jpeg|webp)$/i;
const IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);

function makeStorage(prefix) {
    return multer.diskStorage({
        destination: (_req, _file, cb) => {
            cb(null, uploadDir);
        },
        filename: (_req, file, cb) => {
            const ext = path.extname(file.originalname).toLowerCase();
            const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
            cb(null, `${prefix}-${unique}${ext}`);
        },
    });
}

const uploadExcel = multer({
    storage: makeStorage('seller-materials'),
    fileFilter: (_req, file, cb) => {
        if (!EXCEL_EXT_REGEX.test(file.originalname || '')) {
            return cb(new Error('Only Excel files (.xlsx or .xls) are allowed.'));
        }
        return cb(null, true);
    },
    limits: {
        fileSize: 5 * 1024 * 1024,
    },
});

const uploadImage = multer({
    storage: makeStorage('shg-media'),
    fileFilter: (_req, file, cb) => {
        const extOk = IMAGE_EXT_REGEX.test(file.originalname || '');
        const mimeOk = IMAGE_MIMES.has((file.mimetype || '').toLowerCase());
        if (!extOk || !mimeOk) {
            return cb(new Error('Only PNG, JPG, JPEG, or WEBP image files are allowed.'));
        }
        return cb(null, true);
    },
    limits: {
        fileSize: 5 * 1024 * 1024,
    },
});

module.exports = {
    uploadDir,
    uploadExcel,
    uploadImage,
};
