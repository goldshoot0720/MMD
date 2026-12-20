import { spawn } from 'node:child_process';

export function studio() {
  const assets = new Map(Bun.embeddedFiles.map(file =>
    ['/' + file.name.replaceAll('\\', '/').replace(/^dist\//, ''), file]));
  if (!assets.has('/v2.html')) throw new Error('找不到內嵌舞台');
  const server = Bun.serve({
    hostname: '127.0.0.1', port: 0,
    fetch(request) {
      const path = decodeURIComponent(new URL(request.url).pathname);
      const file = assets.get(path === '/' ? '/v2.html' : path);
      if (!file) return new Response(null, { status: 404 });
      const headers = { 'Content-Type': file.type || 'application/octet-stream', 'Accept-Ranges': 'bytes' };
      // Browsers request partial audio while seeking on the timeline.
      const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('Range') || '');
      if (!range) return new Response(file, { headers });
      const start = Number(range[1]);
      const end = Math.min(file.size - 1, range[2] ? Number(range[2]) : Infinity);
      if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + file.size } });
      headers['Content-Range'] = `bytes ${start}-${end}/${file.size}`;
      return new Response(file.slice(start, end + 1), { status: 206, headers });
    }
  });
  const url = `http://127.0.0.1:${server.port}/v2.html`;
  console.log(url, ' · Ctrl+C 停止');
  if (process.env.BROWSER === 'none') return;
  const windows = process.platform === 'win32';
  const opener = spawn(windows ? 'rundll32.exe' : '/usr/bin/open',
    windows ? ['url.dll,FileProtocolHandler', url] : [url], { stdio: 'ignore' });
  opener.on('error', () => console.error('請在瀏覽器開啟', url));
  opener.unref();
}
