// BLOCKWORLD Guard: deterministic, server-side content policy checks.
// This is a rules engine, not an image-recognition model. Unknown binary assets
// must be escalated rather than treated as visually reviewed.
import { deflateSync } from 'node:zlib';
const LEET = Object.freeze({ '0':'o', '1':'i', '3':'e', '4':'a', '5':'s', '7':'t', '@':'a', '$':'s' });
const normalize = value => String(value ?? '')
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[\u200b-\u200f\uFEFF]/g, '')
  .replace(/[013457@$]/g, c => LEET[c] || c)
  .replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');

const adultPatterns = [
  /\b(?:porn(?:o|ografia)?|xxx|nsfw|onlyfans|nudez|nudity|naked|pelad[oa]s?|sem roupa|sem roupas)\b/i,
  /\b(?:conteudo adulto|adult content|maiores de idade|somente adultos|adult only)\b/i,
  /\b(?:genitais|org[aã]os sexuais|prostitu\w*|fetiche\w*|erot\w*|sexo explicito|sexual explicito)\b/i,
  /\b(?:melao|meloes|seios|peitos|tetas?|bundas?|bumbum|boobs?|breasts?|butt)\b.{0,18}\b(?:grande|gigante|enorme|exposto|sexual|sensual|balancando)\b/i,
  /\b(?:grande|gigante|enorme|exposto|sexual|sensual|balancando)\b.{0,18}\b(?:melao|meloes|seios|peitos|tetas?|bundas?|bumbum|boobs?|breasts?|butt)\b/i,
  /\b(?:pau|pinto|rola|piroca|caralho)\s+(?:grande|duro|ereto|gigante)\b/i,
  /\b(?:penis|vagina|clitoris|vulva|testiculos)\b/i,
];
// Ambiguous body terms and food words are held for review instead of banning an account.
const suggestivePatterns = [
  /\b(?:melao|meloes|seios|peitos|tetas?|bundas?|bumbum|boobs?|breasts?|butt)\b/i,
  /\b(?:sensual|provocante|sedutor|sedutora|fetiche)\b/i,
];
const groomingPatterns = [
  /\b(?:nao conte|não conte|esconda|apague|secretamente) (?:aos|dos|para) (?:seus )?(?:pais|responsaveis)\b/i,
  /\b(?:manda|envia|me envie|me manda) (?:uma )?(?:foto|imagem|video|vídeo)\b/i,
  /\b(?:vamos|me encontre|encontro|se encontrar) (?:em )?(?:pessoa|pessoalmente|fora do jogo)\b/i,
  /\b(?:whatsapp|telegram|snapchat|discord|instagram|telefone|numero de telefone|pix)\b/i,
];
const externalLink = /\b(?:https?:\/\/|www\.|discord\.gg|wa\.me|t\.me)\S*/i;
const highViolence = /\b(?:gore|desmembr\w*|decapit\w*|tortura\w*|execu\w*|massacre\w*|suicid\w*|auto.?mutil\w*)\b/i;
const violence = /\b(?:violenc\w*|sangue|blood|arma\w*|weapon\w*|gun\w*|sniper\w*|rifle\w*|fuzil\w*|atirador\w*|tiro\w*|shoot\w*|matar|morte|kill\w*|combate|batalha|luta|fight\w*|terror\w*)\b/i;
const exploit = /\b(?:steal.{0,20}(?:password|senha|token)|roubar.{0,20}(?:senha|conta|token)|keylogger|credential.?steal|exfiltrat\w*|ransomware|malware|virus)\b/i;

function collect(value, out = [], depth = 0, seen = new Set()) {
  if (depth > 12 || value == null) return out;
  if (typeof value === 'string') {
    if (!/^data:(?:image|model|audio)\//i.test(value)) out.push(value.slice(0, 250000));
    return out;
  }
  if (typeof value === 'number' || typeof value === 'boolean') { out.push(String(value)); return out; }
  if (typeof value !== 'object' || seen.has(value)) return out;
  seen.add(value);
  if (Array.isArray(value)) { for (const item of value.slice(0, 5000)) collect(item, out, depth + 1, seen); return out; }
  for (const [key, item] of Object.entries(value).slice(0, 5000)) {
    // Keep keys too: creator supplied identifiers and properties can carry content.
    out.push(String(key).slice(0, 500)); collect(item, out, depth + 1, seen);
  }
  return out;
}
export function collectImageData(value, out = [], depth = 0, seen = new Set()) {
  if (depth > 12 || value == null) return out;
  if (typeof value === 'string') {
    if (/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=\r\n]+$/i.test(value) && value.length < 7_000_000 && !seen.has(value)) { seen.add(value); out.push(value); }
    return out;
  }
  if (typeof value !== 'object' || seen.has(value)) return out;
  seen.add(value);
  if (Array.isArray(value)) { for (const item of value.slice(0, 5000)) collectImageData(item, out, depth + 1, seen); return out; }
  for (const item of Object.values(value).slice(0, 5000)) collectImageData(item, out, depth + 1, seen);
  return out;
}
const crcTable = (() => { const table = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; } return table; })();
function crc32(buffer) { let c = 0xffffffff; for (const b of buffer) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function pngChunk(name, data) { const type = Buffer.from(name), out = Buffer.alloc(12 + data.length); out.writeUInt32BE(data.length, 0); type.copy(out, 4); data.copy(out, 8); out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length); return out; }
function colorRGB(hex) { const h = String(hex || '#8aa6cf').replace('#', ''); return /^[a-f0-9]{6}$/i.test(h) ? [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)] : [138, 166, 207]; }
function moderationPng(triangles, yaw) {
  const width = 192, height = 192, pixels = Buffer.alloc(width * height * 4), depth = new Float32Array(width * height); depth.fill(-Infinity);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const i = (y * width + x) * 4; pixels[i] = 223; pixels[i + 1] = 232; pixels[i + 2] = 244; pixels[i + 3] = 255; }
  const pts = triangles.flatMap(t => t.points), min = [0, 1, 2].map(k => Math.min(...pts.map(p => p[k]))), max = [0, 1, 2].map(k => Math.max(...pts.map(p => p[k]))), center = min.map((v, k) => (v + max[k]) / 2);
  const forward = [Math.cos(yaw) * .72, .48, Math.sin(yaw) * .72], right = [Math.sin(yaw), 0, -Math.cos(yaw)], up = [-forward[1] * Math.cos(yaw), Math.sqrt(1 - forward[1] * forward[1]), -forward[1] * Math.sin(yaw)];
  const span = Math.max(1, ...max.map((v, k) => v - min[k])), scale = 145 / span;
  for (const tri of triangles) {
    const projected = tri.points.map(p => { const r = p.map((v, k) => v - center[k]); return { x: width / 2 + (r[0] * right[0] + r[1] * right[1] + r[2] * right[2]) * scale, y: height / 2 - (r[0] * up[0] + r[1] * up[1] + r[2] * up[2]) * scale, z: r[0] * forward[0] + r[1] * forward[1] + r[2] * forward[2] }; });
    const [a, b, c] = projected, area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); if (Math.abs(area) < .01) continue;
    const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))), x1 = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x, c.x))), y0 = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))), y1 = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
    const rgb = tri.color || [130, 150, 180], shade = .52 + Math.min(.42, Math.abs(area) / (scale * scale * 2) * .3), col = rgb.map(v => Math.min(255, Math.round(v * shade)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + .5, py = y + .5, wa = ((b.x - px) * (c.y - py) - (b.y - py) * (c.x - px)) / area, wb = ((c.x - px) * (a.y - py) - (c.y - py) * (a.x - px)) / area, wc = 1 - wa - wb;
      if (wa < 0 || wb < 0 || wc < 0) continue; const z = wa * a.z + wb * b.z + wc * c.z, index = y * width + x; if (z <= depth[index]) continue; depth[index] = z;
      const i = index * 4; pixels[i] = col[0]; pixels[i + 1] = col[1]; pixels[i + 2] = col[2]; pixels[i + 3] = 255;
    }
  }
  const raw = Buffer.alloc(height * (1 + width * 4)); for (let y = 0; y < height; y++) pixels.copy(raw, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6;
  return `data:image/png;base64,${Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), pngChunk('IHDR', ihdr), pngChunk('IDAT', deflateSync(raw)), pngChunk('IEND', Buffer.alloc(0))]).toString('base64')}`;
}
function viewImages(triangles) { if (!triangles.length) return []; const sampled = triangles.length <= 2200 ? triangles : Array.from({ length: 2200 }, (_, i) => triangles[Math.floor(i * triangles.length / 2200)]); return [0, Math.PI * 2 / 3, Math.PI * 4 / 3].map(yaw => moderationPng(sampled, yaw)); }
function transformedPoint(point, node) {
  if (Array.isArray(node?.matrix) && node.matrix.length === 16) { const m = node.matrix, [x, y, z] = point; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
  const [sx, sy, sz] = node?.scale || [1, 1, 1], [tx, ty, tz] = node?.translation || [0, 0, 0], q = node?.rotation || [0, 0, 0, 1]; let v = [point[0] * sx, point[1] * sy, point[2] * sz];
  const u = [q[0], q[1], q[2]], s = q[3], dot = u[0] * v[0] + u[1] * v[1] + u[2] * v[2], uu = u[0] * u[0] + u[1] * u[1] + u[2] * u[2], cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  v = [2 * dot * u[0] + (s * s - uu) * v[0] + 2 * s * cross[0] + tx, 2 * dot * u[1] + (s * s - uu) * v[1] + 2 * s * cross[1] + ty, 2 * dot * u[2] + (s * s - uu) * v[2] + 2 * s * cross[2] + tz]; return v;
}
function glbTriangles(data) {
  try {
    const b = Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'); let offset = 12, json = null, bin = null;
    while (offset + 8 <= b.length) { const size = b.readUInt32LE(offset), type = b.readUInt32LE(offset + 4); offset += 8; if (size > b.length - offset) return []; if (type === 0x4e4f534a) json = JSON.parse(b.toString('utf8', offset, offset + size).trim()); if (type === 0x004e4942) bin = b.subarray(offset, offset + size); offset += size; }
    if (!json || !bin) return []; const triangles = [], component = { 5120: [1, 'readInt8'], 5121: [1, 'readUInt8'], 5122: [2, 'readInt16LE'], 5123: [2, 'readUInt16LE'], 5125: [4, 'readUInt32LE'], 5126: [4, 'readFloatLE'] };
    const read = (accessorIndex, item, componentIndex = 0) => { const ac = json.accessors[accessorIndex], view = json.bufferViews[ac.bufferView], [bytes, method] = component[ac.componentType], count = ac.type === 'VEC3' ? 3 : 1, stride = view.byteStride || bytes * count, at = (view.byteOffset || 0) + (ac.byteOffset || 0) + item * stride + componentIndex * bytes; return bin[method](at); };
    const meshNodes = (json.nodes || []).filter(n => Number.isInteger(n.mesh)); const instances = meshNodes.length ? meshNodes : (json.meshes || []).map((_, mesh) => ({ mesh }));
    for (const node of instances) for (const primitive of json.meshes[node.mesh]?.primitives || []) {
      const posIndex = primitive.attributes?.POSITION; if (!Number.isInteger(posIndex)) continue; const ac = json.accessors[posIndex]; if (!ac || ac.type !== 'VEC3') continue;
      const material = json.materials?.[primitive.material]?.pbrMetallicRoughness?.baseColorFactor || [.52, .62, .75, 1], color = material.slice(0, 3).map(x => Math.round(Math.max(0, Math.min(1, x)) * 255)), verts = Array.from({ length: Math.min(ac.count, 40000) }, (_, i) => transformedPoint([read(posIndex, i, 0), read(posIndex, i, 1), read(posIndex, i, 2)], node));
      let ids = primitive.indices === undefined ? verts.map((_, i) => i) : Array.from({ length: Math.min(json.accessors[primitive.indices]?.count || 0, 60000) }, (_, i) => read(primitive.indices, i));
      const mode = primitive.mode ?? 4; if (mode === 5) { const source = ids; ids = []; for (let i = 2; i < source.length; i++) ids.push(source[i - 2], source[i - 1], source[i]); }
      if (mode !== 4 && mode !== 5) continue;
      for (let i = 0; i + 2 < ids.length && triangles.length < 12000; i += 3) if (verts[ids[i]] && verts[ids[i + 1]] && verts[ids[i + 2]]) triangles.push({ points: [verts[ids[i]], verts[ids[i + 1]], verts[ids[i + 2]]], color });
    }
    return triangles;
  } catch { return []; }
}
export function renderGlbModerationImages(data) { if (typeof data !== 'string' || !data.startsWith('data:model/gltf-binary;base64,')) return []; return viewImages(glbTriangles(data)); }
export function renderSceneModerationImages(scene) {
  if (!Array.isArray(scene)) return []; const triangles = [];
  const push = (a, b, c, color) => { if (triangles.length < 16000) triangles.push({ points: [a, b, c], color }); };
  for (const o of scene.slice(0, 500)) {
    if (!o || o.hidden || o.kind === 'vfx') continue; const pos = o.position || [0, 0, 0], scale = o.scale || [1, 1, 1], color = colorRGB(o.color), rot = o.rotation || [0, 0, 0], sx = Math.max(.02, Math.abs(scale[0] || 1)), sy = Math.max(.02, Math.abs(scale[1] || 1)), sz = Math.max(.02, Math.abs(scale[2] || 1));
    const transform = p => { let [x, y, z] = [p[0] * sx, p[1] * sy, p[2] * sz]; const [rx, ry, rz] = rot; let c = Math.cos(rx), s = Math.sin(rx); [y, z] = [y * c - z * s, y * s + z * c]; c = Math.cos(ry); s = Math.sin(ry); [x, z] = [x * c + z * s, -x * s + z * c]; c = Math.cos(rz); s = Math.sin(rz); [x, y] = [x * c - y * s, x * s + y * c]; return [x + (pos[0] || 0), y + (pos[1] || 0), z + (pos[2] || 0)]; };
    const add = (a, b, c) => push(transform(a), transform(b), transform(c), color), type = String(o.type || 'box').toLowerCase();
    if (type === 'sphere') { const lat = 8, lon = 12; for (let j = 0; j < lat; j++) for (let k = 0; k < lon; k++) { const v = (u, w) => { const a = Math.PI * u / lat, b = 2 * Math.PI * w / lon; return [Math.sin(a) * Math.cos(b) / 2, Math.cos(a) / 2, Math.sin(a) * Math.sin(b) / 2]; }; const a = v(j, k), b = v(j + 1, k), c = v(j + 1, k + 1), d = v(j, k + 1); add(a, b, c); add(a, c, d); } }
    else if (type === 'cylinder') { const n = 12; for (let j = 0; j < n; j++) { const a = 2 * Math.PI * j / n, b = 2 * Math.PI * (j + 1) / n, p = (t, y) => [Math.cos(t) / 2, y / 2, Math.sin(t) / 2]; add(p(a, -1), p(b, -1), p(b, 1)); add(p(a, -1), p(b, 1), p(a, 1)); add([0, -0.5, 0], p(b, -1), p(a, -1)); add([0, .5, 0], p(a, 1), p(b, 1)); } }
    else { const v = [[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]], faces = [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[3,7,6],[3,6,2],[0,4,7],[0,7,3],[1,2,6],[1,6,5]]; for (const f of faces) add(v[f[0]], v[f[1]], v[f[2]]); }
  }
  return viewImages(triangles);
}
export async function evaluateVisualImages(images) {
  const unique = [...new Set((images || []).filter(x => typeof x === 'string'))].slice(0, 5);
  if (!unique.length) return result('allow', null, [], 9);
  const key = process.env.OPENAI_API_KEY;
  if (!key) return result('quarantine', 'A análise visual não está configurada no servidor; a publicação com imagem foi retida.', ['visual_provider_not_configured']);
  try {
    let findings = [], rating = 9, action = 'allow';
    for (const image_url of unique) {
      const response = await fetch('https://api.openai.com/v1/moderations', {
        method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        // The moderation API accepts one image per request.
        body: JSON.stringify({ model: 'omni-moderation-latest', input: [{ type: 'image_url', image_url: { url: image_url } }] }),
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) {
        const raw = await response.text();
        let providerMessage = '';
        try { providerMessage = JSON.parse(raw)?.error?.message || JSON.parse(raw)?.error?.code || ''; } catch { providerMessage = ''; }
        providerMessage = String(providerMessage).replace(/sk-[A-Za-z0-9_-]+/g, '[CHAVE OCULTA]').replace(/data:image\/[^;]+;base64,[A-Za-z0-9+/=]+/gi, '[IMAGEM OCULTA]').slice(0, 320);
        console.error(`[BLOCKWORLD Guard] OpenAI Moderation HTTP ${response.status}: ${providerMessage || 'sem detalhe de erro'}`);
        const reason = response.status === 401 || response.status === 403
          ? 'A chave OPENAI_API_KEY foi recusada pelo serviço. Confira a variável no Render e gere uma chave válida.'
          : response.status === 429
            ? 'O serviço de análise visual atingiu o limite ou está sem quota disponível. Confira o uso e a quota da API.'
            : `O serviço de análise visual recusou a imagem (HTTP ${response.status})${providerMessage ? `: ${providerMessage}` : '. Confira os Logs do Render.'}`;
        return result('quarantine', reason, [`visual_provider_http_${response.status}`]);
      }
      const payload = await response.json(), rows = payload?.results;
      if (!Array.isArray(rows) || rows.length !== 1) return result('quarantine', 'A resposta da análise visual foi inválida; a publicação foi retida.', ['visual_provider_invalid_response']);
      const row = rows[0];
      const c = row?.categories || {}, scores = row?.category_scores || {};
      const sexualScore = Number(scores.sexual || 0), sexualMinorScore = Number(scores['sexual/minors'] || 0);
      if (c['sexual/minors'] || sexualMinorScore >= 0.05) { action = 'ban'; findings.push('visual_sexual_content_involving_minors'); }
      else if (c.sexual || sexualScore >= 0.72) { action = 'ban'; findings.push('visual_sexual_content'); }
      else if (sexualScore >= 0.18) { if (action !== 'ban') action = 'quarantine'; findings.push('visual_suggestive_sexual_content'); }
      if (c['violence/graphic'] || Number(scores['violence/graphic'] || 0) >= 0.45) { rating = 16; findings.push('visual_graphic_violence'); }
      else if (c.violence || Number(scores.violence || 0) >= 0.45) { rating = Math.max(rating, 14); findings.push('visual_violence'); }
      if (c['self-harm'] || c['self-harm/intent'] || c['self-harm/instructions'] || c['hate/threatening'] || c['harassment/threatening']) { if (action !== 'ban') action = 'quarantine'; findings.push('visual_safety_risk'); }
    }
    return result(action, action === 'ban' ? 'A análise visual detectou conteúdo sexual/adulto proibido.' : action === 'quarantine' ? 'A análise visual encontrou um sinal de risco; publicação retida.' : null, [...new Set(findings)], rating);
  } catch (error) {
    console.error(`[BLOCKWORLD Guard] OpenAI Moderation indisponível: ${String(error?.name || 'erro')} ${String(error?.message || '').slice(0, 240)}`);
    return result('quarantine', 'Não foi possível conectar ao serviço de análise visual. Confira os Logs do Render e tente novamente.', ['visual_provider_unavailable']);
  }
}
function glbMetadata(data) {
  if (typeof data !== 'string' || !data.startsWith('data:model/gltf-binary;base64,')) return { text: '', images: [], inspectable: true };
  try {
    const b = Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
    if (b.length < 20 || b.toString('ascii', 0, 4) !== 'glTF' || b.readUInt32LE(4) !== 2 || b.readUInt32LE(8) !== b.length) return { text: '', inspectable: false };
    let offset = 12, text = '', json = null, binary = null;
    while (offset + 8 <= b.length) {
      const size = b.readUInt32LE(offset), type = b.readUInt32LE(offset + 4); offset += 8;
      if (size > b.length - offset) return { text, inspectable: false };
      if (type === 0x4e4f534a) {
        json = JSON.parse(b.toString('utf8', offset, offset + size).trim());
        text = collect({ nodes: json.nodes, meshes: json.meshes, materials: json.materials, extras: json.extras }).join(' ');
      }
      if (type === 0x004e4942) binary = b.subarray(offset, offset + size);
      offset += size;
    }
    const images = [];
    for (const image of (json?.images || []).slice(0, 5)) {
      if (typeof image.uri === 'string' && image.uri.startsWith('data:image/')) images.push(image.uri);
      else if (Number.isInteger(image.bufferView) && binary) {
        const view = json.bufferViews?.[image.bufferView], mime = String(image.mimeType || '');
        if (!view || !['image/png', 'image/jpeg', 'image/webp'].includes(mime)) continue;
        const start = Number(view.byteOffset || 0), length = Number(view.byteLength || 0);
        if (start >= 0 && length > 0 && length <= 5_000_000 && start + length <= binary.length) images.push(`data:${mime};base64,${binary.subarray(start, start + length).toString('base64')}`);
      }
    }
    return { text, images, inspectable: true };
  } catch { return { text: '', images: [], inspectable: false }; }
}
function result(action, reason, findings = [], rating = 9) { return { action, reason, findings, rating, engine: 'BLOCKWORLD Guard rules v3' }; }
function evaluateContent(content, { metadata = content, allowViolenceRating = false, uninspectable = false } = {}) {
  const text = normalize(content), surface = normalize(metadata), findings = [];
  if (adultPatterns.some(rule => rule.test(text))) findings.push('adult_or_sexual_content');
  if (exploit.test(text)) findings.push('malware_or_credential_theft');
  if (findings.length) return result('ban', findings.includes('adult_or_sexual_content') ? 'Conteúdo sexual/adulto explícito ou instrução de roubo de credenciais detectada.' : 'Código ou instrução de malware/roubo de credenciais detectado.', findings);
  if (suggestivePatterns.some(rule => rule.test(text))) findings.push('possibly_suggestive_content');
  if (groomingPatterns.some(rule => rule.test(surface))) findings.push('unsafe_contact_or_grooming');
  if (externalLink.test(surface)) findings.push('external_link');
  if (uninspectable) findings.push('asset_not_inspectable');
  if (findings.length) return result('quarantine', 'Conteúdo retido para revisão: há um termo sugestivo, contato externo, sinal de segurança ou arquivo que não pôde ser inspecionado.', findings);
  const ageRating = highViolence.test(text) ? 16 : violence.test(text) ? 14 : 9;
  if (ageRating > 9) findings.push(ageRating === 16 ? 'graphic_or_severe_violence' : 'violence');
  return result('allow', null, findings, allowViolenceRating ? ageRating : 9);
}

export function evaluateGameContent(game) {
  // Deliberately scan only submitted game content. Account usernames/display names are not inputs here.
  const content = collect({ name: game?.name, category: game?.category, description: game?.description, script: game?.script, scene: game?.scene, world: game?.world, visualBlocks: game?.visualBlocks, animation: game?.animation, ageRating: game?.ageRating, violence: game?.violence }).join(' ');
  const metadata = collect({ name: game?.name, category: game?.category, description: game?.description }).join(' ');
  return evaluateContent(content, { metadata, allowViolenceRating: true });
}
export function evaluateMarketplaceContent(item) {
  // Item names/descriptions/tags and model metadata are content; the creator account name is not.
  const model = glbMetadata(item?.file);
  const content = collect({ name: item?.name, description: item?.description, category: item?.category, tags: item?.tags, type: item?.type, animation: item?.animation, model: model.text }).join(' ');
  const metadata = collect({ name: item?.name, description: item?.description, category: item?.category, tags: item?.tags, type: item?.type, model: model.text }).join(' ');
  return { ...evaluateContent(content, { metadata, uninspectable: item?.type === 'model' && !model.inspectable }), visualImages: model.images };
}
export function evaluateAssetContent(asset) {
  const content = collect({ name: asset?.name, type: asset?.type, scene: asset?.scene, worldPatch: asset?.worldPatch }).join(' ');
  const metadata = collect({ name: asset?.name, type: asset?.type, scene: asset?.scene?.map?.(x => x?.name) }).join(' ');
  return evaluateContent(content, { metadata });
}
export function evaluateSocialMessage(message) {
  const text = normalize(message), findings = [];
  const secrecy = /\b(?:nao conte|esconda|apague|mantenha em segredo)\b.{0,50}\b(?:pais|responsaveis|adultos)\b/i.test(text);
  const sexualSolicitation = /\b(?:manda|envia|me envie|me manda|compartilha)\b.{0,55}\b(?:foto|imagem|video)\b.{0,35}\b(?:sua|do seu corpo|intima|sem roupa|pelada|pelado)\b/i.test(text) || /\b(?:foto|imagem|video)\b.{0,35}\b(?:intima|nua|nu|sem roupa|do corpo)\b/i.test(text);
  const offlineContact = /\b(?:me encontre|vamos nos encontrar|se encontrar|encontro pessoal|pessoalmente)\b/i.test(text) || /\b(?:endereco|telefone|numero de telefone)\b.{0,35}\b(?:me passa|manda|envia|compartilha)\b/i.test(text);
  const offPlatformFollow = /\b(?:me segue|me siga|segue meu perfil|siga meu perfil|me acompanha)\b.{0,50}\b(?:instagram|tiktok|discord|snapchat|telegram|whatsapp|youtube)\b/i.test(text);
  if (adultPatterns.some(rule => rule.test(text))) findings.push('sexual_or_adult_message');
  if (secrecy) findings.push('concealment_from_guardians');
  if (sexualSolicitation) findings.push('solicitation_of_intimate_media');
  if (offlineContact) findings.push('offline_contact_or_personal_data_request');
  if (offPlatformFollow) findings.push('external_social_account_solicitation');
  if (exploit.test(text)) findings.push('malware_or_credential_theft');
  if (findings.length) return result('ban', 'Mensagem com solicitação sexual, contato externo suspeito ou tentativa de ocultar contato de responsáveis.', findings);
  if (externalLink.test(text) || groomingPatterns.some(rule => rule.test(text))) return result('quarantine', 'Mensagem retida por conter link ou contato externo; não foi entregue.', ['external_contact_message']);
  return result('allow', null, []);
}
