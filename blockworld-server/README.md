# BLOCKWORLD — Servidor online

Servidor que concentra **multiplayer online** (salas automáticas, até 40 por jogo),
contas, jogos publicados e chat. O app BLOCKWORLD (Electron) conecta nele.

## Conteúdo desta pasta

```
server.cjs      TODO o servidor embutido (autossuficiente) — rode com: node server.cjs
package.json    única dependência: express
Dockerfile      imagem para Render/VPS (CMD node server.cjs)
render.yaml     Blueprint do Render (disco /data + health check /api/health)
.dockerignore / .gitignore
```

Só isso já basta: não precisa de `server/`, `src/`, `electron/` nem `dist/`.

## Rodar localmente

```bash
npm install
npm start                 # 127.0.0.1:4317 (local)
npm run start:online      # 0.0.0.0:3000 (hospedado)
```

Teste: `http://127.0.0.1:4317/api/health` → `{"ok":true,...}`.

## Publicar (Render — HTTPS grátis)

1. Envie o conteúdo **desta pasta** para a raiz de um repositório no GitHub.
2. No Render: **New > Blueprint** → selecione o repositório (usa o `render.yaml`).
   Ou **New > Web Service** → Runtime **Docker** → *Dockerfile Path* `./Dockerfile`,
   *Health Check Path* `/api/health`.
3. Aguarde o deploy → URL tipo `https://blockworld-server-xxxx.onrender.com`.
4. No app BLOCKWORLD: **Servidor online (multiplayer)** → cole a URL → **Conectar**.

> O Render usa `node server.cjs` (definido no Dockerfile). Em outra hospedagem
> (Railway/Fly/VPS), use `node server.cjs` e defina `PORT` e `BLOCKWORLD_DATA`.

## Variáveis de ambiente

| Variável | Uso |
| --- | --- |
| `PORT` | Porta HTTP (o Render define automaticamente). |
| `BW_HOST` | Interface de escuta (`127.0.0.1` local, `0.0.0.0` hospedado). |
| `BW_ONLINE=1` | Força o modo hospedado (trust proxy, cookies HTTPS). |
| `BLOCKWORLD_DATA` | Pasta do SQLite. No Docker/Render: `/data` (disco persistente). |
| `OPENAI_API_KEY` | Moderação visual de imagens na publicação (opcional). |

> Plano free do Render hiberna após ~15 min sem tráfego e o disco persistente é
> pago. Para sempre ativo, use plano pago ou VPS com o Dockerfile.