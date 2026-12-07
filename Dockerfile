# game-demos in a container, for running it locally the way a deployment
# would (no infrastructure is defined yet). One process: the game service with
# the web app's production build mounted.
#
#   docker build -t game-demos .
#   docker run --rm -p 3300:3300 game-demos

FROM node:24.15.0-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY packages/sdk/package.json packages/sdk/
COPY packages/sdk/additions/package.json packages/sdk/additions/
COPY packages/shared/package.json packages/shared/
COPY services/game/package.json services/game/
COPY apps/web/package.json apps/web/
COPY catalog/package.json catalog/
COPY games games
RUN find games -type f ! -name package.json -delete && npm ci --ignore-scripts
COPY . .
RUN npm run build && npm prune --omit=dev --ignore-scripts

FROM node:24.15.0-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3300
COPY --from=build --chown=node:node /app /app
USER node
EXPOSE 3300
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 CMD sh /app/scripts/healthcheck.sh
# tsx directly (not npm start), so SIGTERM reaches the service.
CMD ["node", "node_modules/tsx/dist/cli.mjs", "services/game/src/main.ts", "--prod"]
