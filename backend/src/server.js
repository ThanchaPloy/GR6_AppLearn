import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

// compute __dirname first so we can load the .env file before importing other modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '..', '.env') });

import express from 'express';
import cors from 'cors';

// import routers after dotenv is loaded so any module that reads process.env
// (like pbAdminClient) can see the values. Use dynamic import to ensure ordering.
const { default: apiRouter } = await import('./routes/api.js');

const app = express();
// Allow overriding the port with the PORT environment variable for local runs
const PORT = process.env.PORT ? Number(process.env.PORT) : 3002; // default 3002

app.use(cors({ origin: '*' }));
app.use(express.json());
app.use('/api', apiRouter);

app.get('/health', (_, res) => res.json({ ok: true, ts: new Date().toISOString() }));

// Start server on fixed port 3002
app.listen(PORT, () => {
	console.log(`API server listening on http://localhost:${PORT}`);
}).on('error', (err) => {
	if (err.code === 'EADDRINUSE') {
		console.error(`Port ${PORT} is in use. Please free the port and restart.`);
		process.exit(1);
	}
	console.error('Server error:', err);
	process.exit(1);
});