# Memory Bridge

Bi-directional sync between Notion, Obsidian, and ChromaDB for AI agents.

## Quick Start

```bash
# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your settings

# Run the API
python api.py
```

## Environment Variables

```env
# Required for Notion sync
NOTION_TOKEN=secret_xxxxx
NOTION_DATABASE_ID=xxxxx

# Optional - defaults shown
OBSIDIAN_VAULT_PATH=./obsidian_vault
CHROMA_PATH=./chroma_data
SYNC_INTERVAL_MINUTES=30
SYNC_DIRECTION=both

# Memory settings
MAX_MEMORIES=10000
SIMILARITY_THRESHOLD=0.7
DEFAULT_CONTEXT_LIMIT=4000

# LLM (optional)
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=nomic-embed-text
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/memory` | POST | Add a memory |
| `/search` | POST | Search memories |
| `/stats` | GET | Get memory stats |
| `/sync/obsidian` | POST | Sync Obsidian → ChromaDB |
| `/sync/notion` | POST | Sync Notion → ChromaDB |
| `/sync/all` | POST | Sync both |
| `/health` | GET | Health check |

## Example Usage

```bash
# Add a memory
curl -X POST http://localhost:8000/memory \
  -H "Content-Type: application/json" \
  -d '{"content": "Richard prefers concise responses", "source": "agent"}'

# Search
curl -X POST http://localhost:8000/search \
  -H "Content-Type: application/json" \
  -d '{"query": "Richard preferences", "n_results": 5}'
```

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Notion    │────▶│   Chroma   │◀────│  Obsidian   │
│   (pages)   │     │    (DB)    │     │   (notes)   │
└─────────────┘     └──────┬──────┘     └─────────────┘
                            │
                     ┌──────▼──────┐
                     │  REST API   │
                     │ (FastAPI)    │
                     └─────────────┘
```
