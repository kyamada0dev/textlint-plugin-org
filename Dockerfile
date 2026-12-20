FROM node:24-slim AS build

WORKDIR /src
COPY package.json package-lock.json ./
# Skip the prepublish hook here; the build runs explicitly once sources are copied.
RUN npm ci --no-audit --no-fund --ignore-scripts
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm pack --ignore-scripts

FROM node:24-slim AS run

# Install the plugin built from this repository, not the version published on npm.
COPY --from=build /src/textlint-plugin-org-*.tgz /tmp/
RUN npm install -g --no-audit --no-fund \
      textlint \
      textlint-rule-preset-ja-technical-writing \
      /tmp/textlint-plugin-org-*.tgz \
    && rm /tmp/textlint-plugin-org-*.tgz
