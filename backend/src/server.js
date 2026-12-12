require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./modules/auth/authRoutes');
const sakhiRoutes = require('./modules/sakhi/sakhiRoutes');
const leaderRoutes = require('./modules/leader/leaderRoutes');
const syncRoutes = require('./modules/sync/syncRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(helmet());
app.use(
    cors({
        origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
        credentials: true,
    })
);
app.use(express.json({ limit: '1mb' }));

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
});

app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'sakhisetu-backend', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/sakhi', sakhiRoutes);
app.use('/api/leader', leaderRoutes);
app.use('/api/sync', syncRoutes);

app.use((err, _req, res, _next) => {
    console.error('[Unhandled Server Error]', err);
    res.status(err.statusCode || 500).json({
        error: err.message || 'Internal server error.',
    });
});

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`SakhiSetu backend running on http://localhost:${PORT}`);
    });
}

module.exports = app;
