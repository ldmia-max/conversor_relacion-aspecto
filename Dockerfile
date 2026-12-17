# --- 1. Compilar la interfaz (React + Vite) -----------------------------------
FROM node:24-alpine AS compilacion
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src ./src
COPY public ./public
RUN npm run build

# --- 2. Imagen final: solo lo necesario para ejecutar -------------------------
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3001 \
    DATA_DIR=/app/resultados
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server.js prompts.txt ./
COPY --from=compilacion /app/dist ./dist
# Carpeta de datos: montar aquí el volumen persistente.
RUN mkdir -p /app/resultados && chown node:node /app/resultados
USER node
EXPOSE 3001
# Sin --env-file: en el servidor las variables las define Dokploy.
CMD ["node", "server.js"]
