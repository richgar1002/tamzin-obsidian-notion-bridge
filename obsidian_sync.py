"""
Obsidian Vault Sync
Reads notes from Obsidian vault and syncs to ChromaDB
"""
import os
import re
from pathlib import Path
from datetime import datetime
from typing import List, Dict, Optional
import frontmatter
from chroma_store import get_memory_store

class ObsidianSync:
    def __init__(self, vault_path: str):
        self.vault_path = Path(vault_path)
        self.store = get_memory_store()
        
    def get_all_notes(self) -> List[Dict]:
        """Get all markdown notes from vault"""
        notes = []
        
        for md_file in self.vault_path.rglob("*.md"):
            # Skip templates and hidden files
            if any(part.startswith('.') for part in md_file.parts):
                continue
            if 'templates' in md_file.parts:
                continue
                
            try:
                note = self._parse_note(md_file)
                if note:
                    notes.append(note)
            except Exception as e:
                print(f"Error parsing {md_file}: {e}")
                
        return notes
    
    def _parse_note(self, file_path: Path) -> Optional[Dict]:
        """Parse a single markdown note"""
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                content = f.read()
                
            # Parse frontmatter if present
            post = frontmatter.loads(content)
            metadata = dict(post.metadata) if post.metadata else {}
            
            # Get title from filename or frontmatter
            title = metadata.get('title', file_path.stem)
            
            # Get plain text content
            text_content = post.content
            
            # Calculate note stats
            word_count = len(text_content.split())
            char_count = len(text_content)
            
            return {
                "id": str(file_path.relative_to(self.vault_path)),
                "path": str(file_path),
                "title": title,
                "content": text_content,
                "metadata": metadata,
                "word_count": word_count,
                "char_count": char_count,
                "modified": datetime.fromtimestamp(file_path.stat().st_mtime).isoformat()
            }
            
        except Exception as e:
            print(f"Error reading {file_path}: {e}")
            return None
    
    def sync_to_chroma(self) -> Dict:
        """Sync all notes to ChromaDB"""
        notes = self.get_all_notes()
        
        synced = 0
        for note in notes:
            try:
                self.store.add_obsidian_note(
                    note_id=note["id"],
                    content=note["content"],
                    metadata={
                        "title": note["title"],
                        "path": note["path"],
                        "modified": note["modified"],
                        "word_count": note["word_count"]
                    }
                )
                synced += 1
            except Exception as e:
                print(f"Error syncing {note['id']}: {e}")
        
        return {
            "total_notes": len(notes),
            "synced": synced
        }
    
    def get_note_by_path(self, relative_path: str) -> Optional[Dict]:
        """Get a specific note by relative path"""
        file_path = self.vault_path / relative_path
        if file_path.exists():
            return self._parse_note(file_path)
        return None
    
    def search_vault(self, query: str, n_results: int = 5) -> List[Dict]:
        """Search vault using ChromaDB"""
        return self.store.search_obsidian(query, n_results)


def create_obsidian_sync(vault_path: str = None) -> ObsidianSync:
    """Factory function"""
    if vault_path is None:
        from config import OBSIDIAN_VAULT_PATH
        vault_path = OBSIDIAN_VAULT_PATH
        
    return ObsidianSync(vault_path)
