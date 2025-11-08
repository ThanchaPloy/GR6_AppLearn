console.log('Current working directory:', process.cwd());
console.log('Script directory:', __dirname);
console.log('Args:', process.argv);

import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log('Resolved __dirname:', __dirname);
console.log('Looking for .env at:', path.join(__dirname, '.env'));
console.log('Looking for api.js at:', path.join(__dirname, 'src', 'routes', 'api.js'));