# Express backend — retired

This Node/Express API has been replaced by the FastAPI stack in `app/api`.

Do not start `npm run dev` from this folder. Root scripts now run:

```bash
cd app/api && source venv/bin/activate && uvicorn app.main:app --reload --port 3000
```

Legacy SQLite (if present) lives at `data/journalism-matters.db` and is copied into `app/api/data/` on first FastAPI boot when the new DB file is missing.
