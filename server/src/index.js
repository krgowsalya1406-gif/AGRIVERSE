import { createApp } from './app.js';

const port = process.env.PORT || 3000;
createApp()
  .then((app) => app.listen(port, () => console.log(`AGRIVERSE running on http://localhost:${port}`)))
  .catch((e) => { console.error('Startup failed:', e.message); process.exit(1); });
