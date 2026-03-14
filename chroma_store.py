"""
ChromaDB Vector Store for Semantic Memory
"""
import chromadb
from chromadb.config import Settings
from datetime import datetime
from typing import List, Dict, Any, Optional
import config

class MemoryStore:
    def __init__(self):
        self.client = chromadb.PersistentClient(path=config.CHROMA_PATH)
        
        # Collections
        self.obsidian_collection = self.client.get_or_create_collection(
            name="obsidian_notes",
            metadata={"description": "Notes from Obsidian vault"}
        )
        
        self.notion_collection = self.client.get_or_create_collection(
            name="notion_pages",
            metadata={"description": "Pages from Notion"}
        )
        
        self.memories_collection = self.client.get_or_create_collection(
            name="general_memories",
            metadata={"description": "General memories and interactions"}
        )
    
    def add_obsidian_note(self, note_id: str, content: str, metadata: Dict = None):
        """Add a note from Obsidian"""
        self.obsidian_collection.add(
            documents=[content],
            ids=[note_id],
            metadatas=[{
                "source": "obsidian",
                "content": content[:500],  # Store snippet
                "timestamp": datetime.now().isoformat(),
                **(metadata or {})
            }]
        )
    
    def add_notion_page(self, page_id: str, content: str, metadata: Dict = None):
        """Add a page from Notion"""
        self.notion_collection.add(
            documents=[content],
            ids=[page_id],
            metadatas=[{
                "source": "notion",
                "content": content[:500],
                "timestamp": datetime.now().isoformat(),
                **(metadata or {})
            }]
        )
    
    def add_memory(self, memory_id: str, content: str, metadata: Dict = None):
        """Add a general memory"""
        self.memories_collection.add(
            documents=[content],
            ids=[memory_id],
            metadatas=[{
                "timestamp": datetime.now().isoformat(),
                **(metadata or {})
            }]
        )
    
    def search_all(self, query: str, n_results: int = 5) -> List[Dict]:
        """Search across all collections"""
        results = []
        
        # Search each collection
        for collection, name in [
            (self.obsidian_collection, "obsidian"),
            (self.notion_collection, "notion"),
            (self.memories_collection, "memory")
        ]:
            try:
                search_results = collection.query(
                    query_texts=[query],
                    n_results=n_results
                )
                
                if search_results['documents']:
                    for i, doc in enumerate(search_results['documents'][0]):
                        results.append({
                            "source": name,
                            "content": doc,
                            "id": search_results['ids'][0][i],
                            "metadata": search_results['metadatas'][0][i] if search_results['metadatas'] else {},
                            "distance": search_results['distances'][0][i] if search_results['distances'] else None
                        })
            except Exception as e:
                print(f"Error searching {name}: {e}")
        
        # Sort by distance (lower = more similar)
        results.sort(key=lambda x: x.get('distance', 999))
        
        return results[:n_results * 3]  # Return from all collections
    
    def search_obsidian(self, query: str, n_results: int = 5) -> List[Dict]:
        """Search Obsidian notes only"""
        return self._search_collection(self.obsidian_collection, query, n_results)
    
    def search_notion(self, query: str, n_results: int = 5) -> List[Dict]:
        """Search Notion pages only"""
        return self._search_collection(self.notion_collection, query, n_results)
    
    def _search_collection(self, collection, query: str, n_results: int) -> List[Dict]:
        """Helper to search a collection"""
        try:
            results = collection.query(query_texts=[query], n_results=n_results)
            
            if not results['documents']:
                return []
            
            return [{
                "content": doc,
                "id": results['ids'][0][i],
                "metadata": results['metadatas'][0][i] if results['metadatas'] else {},
                "distance": results['distances'][0][i] if results['distances'] else None
            } for i, doc in enumerate(results['documents'][0])]
        except Exception as e:
            print(f"Search error: {e}")
            return []
    
    def get_stats(self) -> Dict:
        """Get collection statistics"""
        return {
            "obsidian_notes": self.obsidian_collection.count(),
            "notion_pages": self.notion_collection.count(),
            "memories": self.memories_collection.count()
        }
    
    def delete_all(self):
        """Clear all collections - use with caution"""
        self.client.delete_collection("obsidian_notes")
        self.client.delete_collection("notion_pages")
        self.client.delete_collection("general_memories")


# Singleton instance
_memory_store = None

def get_memory_store() -> MemoryStore:
    global _memory_store
    if _memory_store is None:
        _memory_store = MemoryStore()
    return _memory_store
