FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install --no-audit --no-fund
COPY . .
# Build-time config (baked into the bundle) — passed from ayon_transport.env by docker compose
ARG VITE_API_BASE_URL=""
ARG VITE_BUSINESS_WHATSAPP="01949308449"
ARG VITE_BUSINESS_BKASH="01730038838"
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_BUSINESS_WHATSAPP=$VITE_BUSINESS_WHATSAPP \
    VITE_BUSINESS_BKASH=$VITE_BUSINESS_BKASH
RUN npm run build

FROM nginx:alpine
# Runtime config: nginx's entrypoint substitutes these ${VARS} into the template at start-up
# Defaults; overridden by docker compose from ayon_transport.env
ENV FRONTEND_BIND_ADDR=0.0.0.0 \
    FRONTEND_PORT=80 \
    BACKEND_UPSTREAM=http://127.0.0.1:8080
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
