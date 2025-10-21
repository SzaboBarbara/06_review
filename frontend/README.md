# Product Management Frontend

This is a minimal React + Vite frontend that talks to the provided FastAPI backend.

## Assumptions
- Backend runs at http://localhost:8000
- FastAPI exposes the endpoints in `main.py` (GET /products, POST /products, GET/PUT/PATCH/DELETE /products/{id})

## Quick start

1. Install dependencies:
```powershell
npm install
```

2. Start the dev server:
```powershell
npm run dev
```

The dev server runs at http://localhost:5173 by default.

## Notes
- CORS is allowed from http://localhost:5173 in the backend.
- This is a minimal UI for listing products. Dialogs for create/edit/delete can be added next if needed.
