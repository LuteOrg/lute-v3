#!/bin/sh
#
# Install all the extra stuff when using INSTALL_EVERYTHING
# in the Dockerfile.
#
# set -e: without it, a failed step (e.g. a flaky "apt-get update"
# truncating the Packages index, hit in practice) is silently
# swallowed - the script still exits 0 on its last command, so the
# Docker RUN layer is cached as "successful" with mecab/Japanese
# support silently missing, no error anywhere.
set -e

# Mecab
#
# Retry the whole update+install cycle, not just install: the flaky
# part seen in practice is "apt-get update" itself truncating the
# large (8-12MB) main Packages index ("Error reading from server" /
# "Input/output error" mid-download, same CDN edge every time, over
# both http and https) - a stale/partial index from a failed update
# can then make install fail or resolve the wrong thing, so each
# attempt redoes both steps together rather than assuming a prior
# update is still good. After a few tries against the default mirror,
# fall back to ftp.us.debian.org, which avoided the bad edge entirely
# when this was hit - a single geographic mirror isn't the right
# permanent default for everyone, so it's a fallback, not the primary.
#
# libmecab-dev: not just mecab + mecab-ipadic-utf8. Without it,
# mecab-config is missing, and natto-py (which the Japanese parser
# plugin needs) shells out to mecab-config to locate libmecab.so at
# runtime -- without it, natto-py raises
# "OSError: libmecab.so could not be found, please use MECAB_PATH"
# and the Japanese parser silently doesn't appear in "Enabled
# parsers" at startup, no error anywhere in the build log.
mecab_installed=false
for i in 1 2 3 4 5 6 7 8; do
    if [ "$i" = 5 ]; then
        echo "Switching to ftp.us.debian.org after 4 failed attempts on the default mirror..." >&2
        # Security suite excluded: ftp.us.debian.org doesn't mirror
        # debian-security (404s), so only redirect the main/updates
        # line(s) that were actually the flaky ones.
        sed -i '/security/!s|deb.debian.org|ftp.us.debian.org|g' /etc/apt/sources.list.d/debian.sources 2>/dev/null \
            || sed -i '/security/!s|deb.debian.org|ftp.us.debian.org|g' /etc/apt/sources.list
    fi
    if apt-get update -y && apt-get install -y mecab mecab-ipadic-utf8 libmecab-dev; then
        mecab_installed=true
        break
    fi
    echo "mecab update+install failed (attempt $i/8), retrying..." >&2
    sleep 5
done
if [ "$mecab_installed" != "true" ]; then
    echo "Failed to install mecab packages after 8 attempts." >&2
    exit 1
fi
apt-get clean && rm -rf /var/lib/apt/lists/*

# Plugins
pip install lute3-mandarin
pip install lute3-thai
pip install lute3-khmer
