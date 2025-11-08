FROM node:18-alpine AS base

WORKDIR /usr/src/app

# install dependencies (production)
COPY package*.json ./
RUN npm ci --production

# copy source
COPY . ./

ENV NODE_ENV=production

# expose port used by backend (server.js listens on 3002)
EXPOSE 3002

CMD ["node", "src/server.js"]