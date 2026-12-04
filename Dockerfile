FROM node:20-alpine

WORKDIR /app

# 项目无 npm 依赖，直接把静态游戏和 server.js 拷进去
COPY . .

ENV NODE_ENV=production
ENV PORT=8787

EXPOSE 8787

USER node

CMD ["node", "server.js"]
