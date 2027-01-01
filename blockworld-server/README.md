# BLOCKWORLD — Servidor online

Servidor que concentra **multiplayer online** (salas automáticas, até 40 por jogo),
contas, jogos publicados, chat e o **aplicativo** (Electron) para jogar.

## Conteúdo desta pasta

```
server.cjs            entrada do servidor (node server.cjs)
package.json          dependência: express
Dockerfile            imagem para Render/VPS
.dockerignore
server/               servidor (index.js, multiplayer.js, ...)
src/                  worldModel.js, characterPhysics.js, projectMerge.js
```

## Rodar localmente

```bash
npm install
npm start                 # escuta em 127.0.0.1:4317 (local)
npm run start:online      # escuta em 0.0.0.0:3000 (hospedado)
```

Teste rápido: `http://127.0.0.1:4317/api/health` deve responder `{"ok":true,...}`.

## Publicar (Render — HTTPS grátis)

1. Crie um repositório no GitHub e envie o conteúdo **desta pasta**
   (`blockworld-server/`) na raiz do repositório.
2. No Render: **New > Blueprint** → selecione o repositório (usa o `render.yaml`).
   Ou **New > Web Service** → Runtime **Docker** → *Dockerfile Path* `./Dockerfile`,
   *Health Check Path* `/api/health`.
3. Aguarde o deploy → a URL pública será algo como
   `https://blockworld-server-xxxx.onrender.com`.
4. Abra o app BLOCKWORLD (Electron) → **Servidor online (multiplayer)** → cole a
   URL → **Conectar ao servidor**.

## Variáveis de ambiente

| Variável | Uso |
| --- | --- |
| `PORT` | Porta HTTP (o Render define automaticamente). |
| `BW_HOST` | Interface de escuta (`127.0.0.1` local, `0.0.0.0` hospedado). |
| `BW_ONLINE=1` | Força o modo hospedado. |
| `BLOCKWORLD_DATA` | Pasta do SQLite. No Docker/Render: `/data` (disco persistente). |
| `BW_HTTPS=1` | Força cookies `Secure` (HTTPS). |
| `OPENAI_API_KEY` | Moderação visual de imagens na publicação (opcional). |

> Plano free do Render hiberna após ~15 min sem tráfego e o disco persistente é
> pago. Para sempre ativo, use plano pago ou VPS com o Dockerfile.
