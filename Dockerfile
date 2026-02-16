# ───────── BUILD STAGE ─────────
FROM node:lts-alpine AS build

# Establecer el directorio de trabajo
WORKDIR /app

# Copiar los archivos de definición de dependencias
COPY package*.json pnpm-lock.yaml* ./ 

# Instalar dependencias de producción
RUN npm install -g pnpm \
    && pnpm install --frozen-lockfile

# Copiar el resto del código fuente
COPY . .

# Compilar TypeScript
RUN pnpm run build

# ───────── PRODUCTION STAGE ─────────
FROM node:lts-alpine AS production

WORKDIR /app

# Establecer variables de entorno por defecto (pueden venir del .env montado)
ENV NODE_ENV=production

# Copiar sólo lo necesario desde la etapa de build
COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY package*.json ./ 

# Exponer el puerto que uses
EXPOSE 3000

# Comando para iniciar la aplicación
CMD ["node", "dist/server2.js"]
