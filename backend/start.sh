#!/bin/bash
echo "===================================="
echo "Frisk Backend - Starting Server"
echo "===================================="
echo

cd "$(dirname "$0")"

# Check if venv exists
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

# Activate venv
source venv/bin/activate

# Install dependencies
echo "Installing dependencies..."
pip install -r requirements.txt -q

# Start the server
echo
echo "Starting FastAPI server..."
echo "API Documentation: http://localhost:8000/docs"
echo
python main.py
