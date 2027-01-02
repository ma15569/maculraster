import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

// Serve the static documentation site and library bundles
app.use(
  express.static(__dirname, {
    dotfiles: 'ignore',
    index: 'index.html',
  })
);

// Fallback to index.html for root/unknown GET navigation routes
app.use((req, res, next) => {
  if (req.method === 'GET' && !path.extname(req.path)) {
    return res.sendFile(path.join(__dirname, 'index.html'));
  }
  return next();
});

app.listen(PORT, HOST, () => {
  console.log(`maculraster static server listening on http://${HOST}:${PORT}`);
});
