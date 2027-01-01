# BLOCKWORLD — servidor online (multiplayer + contas + jogos publicados).
# Build: docker build -t blockworld-server .
# Run:   docker run -p 3000:3000 -v blockworld-data:/data blockworld-server
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund

COPY . .

# Dados persistentes (SQLite). No Render, monte um Persistent Disk em /data.
ENV BLOCKWORLD_DATA=/data
ENV BW_ONLINE=1
ENV NODE_OPTIONS=--max-old-space-size=512
VOLUME ["/data"]
EXPOSE 3000

CMD ["node", "server.cjs"]
