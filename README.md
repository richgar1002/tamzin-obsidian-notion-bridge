# Notion Bridge Plugin for Obsidian

A powerful plugin that bridges Notion and Obsidian with advanced memory management, AI integration, and local LLM support.

## Features

### 🔁 **Bi-directional Sync**
- Sync between Notion databases and Obsidian vaults
- Choose sync direction: both ways, Notion → Obsidian, or Obsidian → Notion
- Automatic scheduling with customizable intervals
- Conflict resolution and merge capabilities

### 🧠 **AI Memory Management**
- Vector-based memory system using ChromaDB
- Semantic search with similarity scoring
- Automatic interaction capture
- Context generation for AI conversations
- Optimized for local LLM processing

### 🤖 **Local LLM Integration**
- Support for Ollama, LM Studio, KoboldCpp, and LocalAI
- Offline processing with privacy-first approach
- Context optimization for limited token windows
- Automatic prompt compression and optimization

### 🔍 **Cross-Tool Search**
- Search across Notion, Obsidian, and memories simultaneously
- Advanced filtering by subject, time range, and tags
- Smart ranking by relevance and recency
- Preview and quick actions

### 🛡️ **Privacy & Security**
- Optional privacy mode (data stays local)
- Configurable data retention policies
- Anonymous usage analytics
- Export/import capabilities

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

## Configuration

### Environment Variables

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

## Installation

### From Obsidian Community Plugin
1. Open Obsidian Settings
2. Go to Community Plugins
3. Browse and search for "Notion Bridge"
4. Install and enable the plugin

### Manual Installation
1. Download the plugin files
2. Place them in your Obsidian vault's `.obsidian/plugins/` folder
3. Rename the folder to `obsidian-notion-bridge`
4. Enable the plugin in Obsidian Settings

## Setup

### Notion Integration
1. Create a Notion integration at [notion.so/integrations](https://notion.so/integrations)
2. Copy the integration token
3. Create a Notion database for syncing
4. Note the database ID (found in the URL)
5. Configure the plugin with your token and database ID

### Local LLM Setup
Choose your preferred local LLM provider:

#### Ollama
```bash
# Install Ollama
curl -fsSL https://ollama.com/install.sh | sh

# Start Ollama service
ollama serve

# Download a model (e.g., Llama 2)
ollama pull llama2
```

#### LM Studio
1. Download and install LM Studio
2. Download a model (e.g., Mistral 7B)
3. Start the local server on port 1234

#### KoboldCpp
1. Download KoboldCpp
2. Load a model
3. Start the server

#### LocalAI
1. Install LocalAI
2. Configure models
3. Start the service

## Usage

### Quick Actions
- **Search Modal**: Click the ribbon icon or use `Ctrl+Shift+S`
- **Sync**: Use the sync command or enable auto-sync
- **Capture**: Capture interactions for memory management
- **Generate Context**: Generate context for AI conversations

### Memory Management
- Automatic capture of interactions
- Manual capture of specific content
- Semantic search with similarity scoring
- Context generation for AI conversations

### Local LLM Integration
- Generate responses with memory context
- Optimize prompts for local LLM constraints
- Offline processing with privacy
- Multiple provider support

## Troubleshooting

### Sync Not Working
1. Check Notion token and database ID
2. Verify internet connection
3. Ensure Notion database has proper permissions
4. Check plugin debug logs

### Local LLM Not Connecting
1. Verify LLM service is running
2. Check host and port settings
3. Confirm model is loaded

### Memory Issues
1. Check ChromaDB service is running
2. Verify disk space availability
3. Clear memory cache if needed

## Contributing

We welcome contributions! Please:
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT License - see the LICENSE file for details.

---

Built with ❤️ for the Obsidian and Notion communities.
