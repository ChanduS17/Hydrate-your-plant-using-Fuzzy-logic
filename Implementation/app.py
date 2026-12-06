import os
import sys

# Ensure backend directory is in the Python path
backend_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "backend")
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from backend.app import app

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5055))
    print(f"Starting Plant Care Fuzzy Logic Companion on http://127.0.0.1:{port}")
    app.run(host="0.0.0.0", port=port, debug=True)
