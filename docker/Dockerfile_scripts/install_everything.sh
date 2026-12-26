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
apt-get update -y
apt-get install -y mecab mecab-ipadic-utf8
apt-get clean && rm -rf /var/lib/apt/lists/*

# Plugins
pip install lute3-mandarin
pip install lute3-thai
pip install lute3-khmer
