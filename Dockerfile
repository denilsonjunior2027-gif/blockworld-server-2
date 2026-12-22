FROM node:24-slim
WORKDIR /app
COPY server.cjs ./server.cjs
ENV BW_HOST=0.0.0.0 PORT=10000 BLOCKWORLD_DATA=/data
EXPOSE 10000
CMD ["node", "server.cjs"]
