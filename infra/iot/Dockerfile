FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY gateway.mjs ./
USER node
CMD ["node","--input-type=module","-e","import { start } from './gateway.mjs'; start()"]
