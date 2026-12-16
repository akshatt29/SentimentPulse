FROM node:22-alpine

WORKDIR /app

COPY backend/package*.json ./
RUN npm ci --omit=dev

COPY backend/src ./src
COPY datasets /datasets

ENV NODE_ENV=production
EXPOSE 5000

CMD ["node", "src/server.js"]
