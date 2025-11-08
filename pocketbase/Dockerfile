# Build PocketBase image by downloading the latest linux_amd64 release from GitHub releases
# This avoids pulling the GHCR image that may require auth.
FROM alpine:3.18

# tools to download and unpack release
RUN apk add --no-cache ca-certificates curl unzip bash

WORKDIR /pocketbase

# Download the latest linux_amd64 release by querying GitHub API and extract the download URL.
# We use simple shell parsing (grep/cut) to find the linux_amd64 asset.
RUN set -eux; \
    api_url="https://api.github.com/repos/pocketbase/pocketbase/releases/latest"; \
    echo "Querying $api_url"; \
    dl_url=$(curl -sL "$api_url" | grep "browser_download_url" | grep linux_amd64 | head -n1 | cut -d '"' -f4); \
    if [ -z "$dl_url" ]; then echo "Failed to find linux_amd64 asset in releases" >&2; exit 1; fi; \
    echo "Downloading $dl_url"; \
    curl -sL "$dl_url" -o /tmp/pocketbase.zip; \
    unzip /tmp/pocketbase.zip -d /pocketbase; \
    rm -f /tmp/pocketbase.zip; \
    chmod +x /pocketbase/pocketbase

VOLUME ["/pb_data"]
EXPOSE 8090

# Ensure binary path (some releases include folder, normalize)
RUN if [ -f /pocketbase/pocketbase ]; then ln -sf /pocketbase/pocketbase /pocketbase/bin-pocketbase; fi

CMD ["/pocketbase/pocketbase", "serve", "--dir", "/pb_data", "--http", "0.0.0.0:8090"]
