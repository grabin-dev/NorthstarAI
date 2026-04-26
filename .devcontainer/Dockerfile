FROM mcr.microsoft.com/devcontainers/typescript-node:22

# Enable corepack for pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Install useful tools
RUN apt-get update && apt-get install -y --no-install-recommends \
    postgresql-client \
    jq \
    && rm -rf /var/lib/apt/lists/*

# Set pnpm store inside a volume-mountable path
ENV PNPM_HOME="/home/node/.local/share/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

USER node
