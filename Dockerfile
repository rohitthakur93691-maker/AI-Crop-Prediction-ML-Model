# Stage 1: Build React + Vite frontend
FROM node:22-slim AS client-builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Stage 2: Build Node.js server + native SQLite + train ML models
FROM node:22-slim
WORKDIR /app
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

COPY server/package*.json ./server/
RUN cd server && npm ci

COPY server/ ./server/
COPY --from=client-builder /app/client/dist ./client/dist

# Generate dataset & train ML models during image build
RUN cd server && npm run generate-data && npm run train

ENV NODE_ENV=production
ENV PORT=5001
EXPOSE 5001

CMD ["node", "server/index.js"]
