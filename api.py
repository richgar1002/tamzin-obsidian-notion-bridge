"""
Memory Bridge API
REST API for AI agents to interact with memory
"""
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from chroma_store import get_memory_store
from obsidian_sync import create_obsidian_sync
from notion_sync import create_notion_sync
import config

app = FastAPI(title="Memory Bridge API")

# Models
class MemoryInput(BaseModel):
    content: str
    source: str = "agent"  # agent, obsidian, notion
    metadata: Optional[dict] = None

class SearchInput(BaseModel):
    query: str
    n_results: int = 5
    source: Optional[str] = None  # all, obsidian, notion, memory

class SyncInput(BaseModel):
    source: str  # obsidian, notion, all

# Memory endpoints
@app.post("/memory")
def add_memory(memory: MemoryInput):
    """Add a memory to the store"""
    store = get_memory_store()
    
    import uuid
    memory_id = f"{memory.source}_{uuid.uuid4().hex[:8]}"
    
    store.add_memory(
        memory_id=memory_id,
        content=memory.content,
        metadata=memory.metadata
    )
    
    return {"status": "ok", "id": memory_id}

@app.post("/search")
def search_memory(search: SearchInput):
    """Search across all memories"""
    store = get_memory_store()
    
    if search.source == "obsidian":
        results = store.search_obsidian(search.query, search.n_results)
    elif search.source == "notion":
        results = store.search_notion(search.query, search.n_results)
    elif search.source == "memory":
        results = store._search_collection(store.memories_collection, search.query, search.n_results)
    else:
        # Search all
        results = store.search_all(search.query, search.n_results)
    
    return {
        "query": search.query,
        "results": results,
        "count": len(results)
    }

@app.get("/stats")
def get_stats():
    """Get memory statistics"""
    store = get_memory_store()
    return store.get_stats()

# Sync endpoints
@app.post("/sync/obsidian")
def sync_obsidian():
    """Sync Obsidian vault to ChromaDB"""
    try:
        obsidian = create_obsidian_sync()
        result = obsidian.sync_to_chroma()
        return {"status": "ok", **result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/sync/notion")
def sync_notion():
    """Sync Notion to ChromaDB"""
    try:
        notion = create_notion_sync()
        result = notion.sync_to_chroma()
        return {"status": "ok", **result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/sync/all")
def sync_all():
    """Sync both Obsidian and Notion"""
    results = {}
    
    try:
        obsidian = create_obsidian_sync()
        results["obsidian"] = obsidian.sync_to_chroma()
    except Exception as e:
        results["obsidian"] = {"error": str(e)}
    
    try:
        notion = create_notion_sync()
        results["notion"] = notion.sync_to_chroma()
    except Exception as e:
        results["notion"] = {"error": str(e)}
    
    return {"status": "ok", **results}

@app.get("/health")
def health_check():
    """Health check"""
    return {"status": "healthy"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
