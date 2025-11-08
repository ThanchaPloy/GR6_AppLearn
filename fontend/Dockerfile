### Multi-stage Dockerfile for the Vite React app (production build)
FROM node:18-alpine AS builder
WORKDIR /app

# Install deps
COPY package*.json ./
COPY vite.config.js ./
COPY ./.eslintrc* ./. 
# copy app source (fontend folder contains source)
COPY fontend/ ./fontend/
COPY public/ ./public/

RUN npm ci --silent

# build
RUN npm run build

# Production image: nginx to serve built files
FROM nginx:stable-alpine AS prod
COPY --from=builder /app/fontend/dist /usr/share/nginx/html

# Copy nginx configuration
COPY fontend/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
