#!/bin/bash
cd "$(dirname "$0")"
source venv/bin/activate
PORT=${1:-5003}
echo "Starting Lute Experimental on port $PORT..."
echo "Data Directory: /home/axm/.local/share/Lute3_experimental"
python -m lute.main --port "$PORT"
