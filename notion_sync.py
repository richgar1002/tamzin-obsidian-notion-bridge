"""
Notion Database Sync
Reads pages from Notion and syncs to ChromaDB
"""
from datetime import datetime
from typing import List, Dict, Optional
from notion_client import Client
from chroma_store import get_memory_store
import config

class NotionSync:
    def __init__(self, token: str = None, database_id: str = None):
        self.token = token or config.NOTION_TOKEN
        self.database_id = database_id or config.NOTION_DATABASE_ID
        self.store = get_memory_store()
        
        if self.token:
            self.client = Client(auth=self.token)
        else:
            self.client = None
            
    def is_configured(self) -> bool:
        """Check if Notion is properly configured"""
        return bool(self.token and self.database_id)
    
    def get_all_pages(self) -> List[Dict]:
        """Get all pages from Notion database"""
        if not self.is_configured():
            print("Notion not configured. Set NOTION_TOKEN and NOTION_DATABASE_ID")
            return []
            
        pages = []
        
        try:
            response = self.client.databases.query(
                database_id=self.database_id
            )
            
            for page in response.get('results', []):
                parsed = self._parse_page(page)
                if parsed:
                    pages.append(parsed)
                    
        except Exception as e:
            print(f"Error fetching Notion pages: {e}")
            
        return pages
    
    def _parse_page(self, page: dict) -> Optional[Dict]:
        """Parse a Notion page"""
        try:
            page_id = page['id']
            
            # Get properties
            properties = page.get('properties', {})
            
            # Extract title
            title = self._extract_title(properties)
            
            # Get page content (blocks)
            content = self._get_page_content(page_id)
            
            # Get metadata
            created_time = page.get('created_time', '')
            last_edited = page.get('last_edited_time', '')
            
            return {
                "id": page_id,
                "title": title,
                "content": content,
                "properties": properties,
                "created": created_time,
                "edited": last_edited,
                "url": page.get('url', '')
            }
            
        except Exception as e:
            print(f"Error parsing page: {e}")
            return None
    
    def _extract_title(self, properties: dict) -> str:
        """Extract title from Notion properties"""
        for prop_name, prop_value in properties.items():
            if prop_value.get('type') == 'title':
                title_array = prop_value.get('title', [])
                if title_array:
                    return title_array[0].get('plain_text', 'Untitled')
        return 'Untitled'
    
    def _get_page_content(self, page_id: str) -> str:
        """Get page content as text"""
        if not self.client:
            return ""
            
        try:
            blocks = self.client.blocks.children.list(block_id=page_id)
            content_parts = []
            
            for block in blocks.get('results', []):
                block_type = block.get('type')
                block_data = block.get(block_type, {})
                
                # Extract text based on block type
                if block_type == 'paragraph':
                    text = self._extract_rich_text(block_data.get('rich_text', []))
                    if text:
                        content_parts.append(text)
                        
                elif block_type == 'heading_1':
                    text = self._extract_rich_text(block_data.get('rich_text', []))
                    if text:
                        content_parts.append(f"# {text}")
                        
                elif block_type == 'heading_2':
                    text = self._extract_rich_text(block_data.get('rich_text', []))
                    if text:
                        content_parts.append(f"## {text}")
                        
                elif block_type == 'heading_3':
                    text = self._extract_rich_text(block_data.get('rich_text', []))
                    if text:
                        content_parts.append(f"### {text}")
                        
                elif block_type == 'bulleted_list_item':
                    text = self._extract_rich_text(block_data.get('rich_text', []))
                    if text:
                        content_parts.append(f"- {text}")
                        
                elif block_type == 'numbered_list_item':
                    text = self._extract_rich_text(block_data.get('rich_text', []))
                    if text:
                        content_parts.append(f"1. {text}")
                        
                elif block_type == 'code':
                    text = self._extract_rich_text(block_data.get('rich_text', []))
                    lang = block_data.get('language', '')
                    if text:
                        content_parts.append(f"```{lang}\n{text}\n```")
                        
                elif block_type == 'quote':
                    text = self._extract_rich_text(block_data.get('rich_text', []))
                    if text:
                        content_parts.append(f"> {text}")
            
            return '\n\n'.join(content_parts)
            
        except Exception as e:
            print(f"Error getting page content: {e}")
            return ""
    
    def _extract_rich_text(self, rich_text: list) -> str:
        """Extract plain text from Notion rich text array"""
        return ''.join([t.get('plain_text', '') for t in rich_text])
    
    def sync_to_chroma(self) -> Dict:
        """Sync all pages to ChromaDB"""
        pages = self.get_all_pages()
        
        synced = 0
        for page in pages:
            try:
                self.store.add_notion_page(
                    page_id=page["id"],
                    content=page["content"],
                    metadata={
                        "title": page["title"],
                        "edited": page["edited"],
                        "url": page["url"]
                    }
                )
                synced += 1
            except Exception as e:
                print(f"Error syncing page {page['id']}: {e}")
        
        return {
            "total_pages": len(pages),
            "synced": synced
        }
    
    def search_notion(self, query: str, n_results: int = 5) -> List[Dict]:
        """Search Notion using ChromaDB"""
        return self.store.search_notion(query, n_results)


def create_notion_sync(token: str = None, database_id: str = None) -> NotionSync:
    """Factory function"""
    return NotionSync(token, database_id)
