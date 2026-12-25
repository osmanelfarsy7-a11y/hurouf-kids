const http = require('http');
const fs = require('fs');
const path = require('path');

const port = process.env.PORT || 3000;
const root = __dirname;
const html = fs.readFileSync(path.join(root, 'index.html'));
const voicesDir = path.join(root, 'voices');

const MIME = {
  '.mp3': 'audio/mpeg',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

function serveVoice(req, res, name) {
  if (!/^[0-9]{2}\.mp3$/.test(name)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('not found');
  }
  const file = path.join(voicesDir, name);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('not found');
    }
    const headers = {
      'Content-Type': MIME['.mp3'],
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=31536000, immutable'
    };
    const range = req.headers.range;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (m) {
        let start = m[1] === '' ? null : parseInt(m[1], 10);
        let end = m[2] === '' ? null : parseInt(m[2], 10);
        if (start === null && end !== null) {
          start = Math.max(0, st.size - end);
          end = st.size - 1;
        } else {
          if (start === null) start = 0;
          if (end === null || end >= st.size) end = st.size - 1;
        }
        if (start > end || start >= st.size) {
          res.writeHead(416, { 'Content-Range': 'bytes */' + st.size });
          return res.end();
        }
        headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + st.size;
        headers['Content-Length'] = end - start + 1;
        res.writeHead(206, headers);
        if (req.method === 'HEAD') return res.end();
        return fs.createReadStream(file, { start, end }).pipe(res);
      }
    }
    headers['Content-Length'] = st.size;
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];

  if (url === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('ok');
  }

  if (url.indexOf('/voices/') === 0) {
    return serveVoice(req, res, url.slice('/voices/'.length));
  }

  res.writeHead(200, {
    'Content-Type': MIME['.html'],
    'Content-Length': html.length,
    'Cache-Control': 'public, max-age=600'
  });
  if (req.method === 'HEAD') return res.end();
  res.end(html);
});

server.listen(port, '0.0.0.0', () => {
  console.log('listening on ' + port);
});
