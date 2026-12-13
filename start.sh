#!/bin/bash
cd "$(dirname "$0")"
if [ -f "venv/bin/activate" ]; then
    source venv/bin/activate
elif [ -f "/home/axm/myenv/bin/activate" ]; then
    source /home/axm/myenv/bin/activate
fi
PORT=${1:-5003}
export PYTHONUNBUFFERED=1
echo "Starting Lute Experimental on port $PORT..."
echo "Data Directory: /home/axm/.local/share/Lute3_experimental"
exec python -m lute.main --port "$PORT"
