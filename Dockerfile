FROM node:22.23.4 AS builder
WORKDIR /opt/smalltown/server
COPY server/package.json server/package-lock.json* ./
RUN npm install
COPY server/tsconfig.json ./
COPY server/src ./src
RUN npm run build

FROM node:22.23.4 AS runner
ENV NODE_ENV=production
WORKDIR /opt/smalltown/server
COPY server/package.json server/package-lock.json* ./
RUN npm install --omit=dev
COPY --from=builder /opt/smalltown/server/dist ./dist

WORKDIR /app
EXPOSE 80 9000
CMD ["node", "/opt/smalltown/server/dist/server.js"]
