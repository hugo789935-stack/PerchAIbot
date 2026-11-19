// Listens on 127.0.0.1:<port> on this Mac, catches the Perch sign-in callback the browser lands on,
// and replays it into the server sandbox with scripts/perch_login.sh finish. Exits after one callback or 10 min.
const http = require('http');
const { spawn } = require('child_process');
const port = Number(process.argv[2]);
const repo = process.argv[3];
const srv = http.createServer((req, res) => {
  if (!req.url.startsWith('/callback?')) { res.writeHead(404); return res.end(); }
  const url = `http://127.0.0.1:${port}${req.url}`;
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end('<h2 style="font-family:sans-serif">Listo. Ya puedes cerrar esta pestaña y volver al chat.</h2>');
  const p = spawn('sh', [`${repo}/scripts/perch_login.sh`, 'finish'], { cwd: repo });
  p.stdout.pipe(process.stdout); p.stderr.pipe(process.stderr);
  p.stdin.end(url + '\n');
  p.on('exit', c => { console.log('finish exit', c); srv.close(); process.exit(c || 0); });
});
srv.listen(port, '127.0.0.1', () => console.log('listening', port));
setTimeout(() => { console.log('timed out'); process.exit(3); }, 10 * 60e3).unref();
