/* Yorkville Driver rooms: a Cloudflare Worker (README.md). One Durable Object per room code; core.js says what a room does.
   wss://…/r/<CODE>?as=play&key=<the player's own random key> or ?as=watch */
import { DurableObject } from 'cloudflare:workers';
import { CODE, RoomCore, okOrigin } from './core.js';

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.core = new RoomCore(() => ctx.getWebSockets());
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'q'));     /* "still there?" is answered without waking the room */
  }
  async fetch(request) {
    const q = new URL(request.url).searchParams, role = q.get('as') === 'watch' ? 'watch' : 'play', key = q.get('key') || '';
    const pair = new WebSocketPair(), no = this.core.full(role, key);
    if (no) { pair[1].accept(); pair[1].close(4003, no); return new Response(null, { status: 101, webSocket: pair[0] }); }
    this.ctx.acceptWebSocket(pair[1]); this.core.enter(pair[1], role, key);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  webSocketMessage(ws, msg) { this.core.message(ws, msg); }
  webSocketClose(ws, code) { this.core.drop(ws); try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch (e) { /* closed already */ } }
  webSocketError(ws) { this.core.drop(ws); }
}

export default {
  async fetch(request, env) {
    const u = new URL(request.url), code = (/^\/r\/([^/]+)$/.exec(u.pathname) || [])[1];
    if (!code) return new Response('Yorkville Driver rooms', { status: u.pathname === '/' ? 200 : 404 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket only', { status: 426 });
    if (!okOrigin(request.headers.get('Origin'), env.ALLOWED_ORIGINS)) return new Response('Not from here', { status: 403 });
    if (!CODE.test(code) || (u.searchParams.get('as') !== 'watch' && !/^[\w-]{16,40}$/.test(u.searchParams.get('key') || ''))) return new Response('Bad code', { status: 400 });
    if (env.JOINS) { const { success } = await env.JOINS.limit({ key: request.headers.get('CF-Connecting-IP') || 'local' }); if (!success) return new Response('Slow down', { status: 429 }); }
    return env.ROOMS.getByName(code).fetch(request);
  },
};
