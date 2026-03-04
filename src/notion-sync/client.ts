import { Client } from '@notionhq/client';
import { App, TFile } from 'obsidian';
import { PluginSettings } from '../main';

export interface NotionPage {
	id: string;
	title: string;
	content: string;
	url: string;
	lastEdited: string;
	tags: string[];
}

export interface SyncResult {
	success: boolean;
	pagesCreated: number;
	pagesUpdated: number;
	errors: string[];
}

export class NotionClient {
	private client: Client;
	private databaseId: string;
	
	constructor(private notionToken: string, private databaseId: string) {
		this.client = new Client({
			auth: notionToken,
		});
		this.databaseId = databaseId;
	}

	async syncToObsidian(): Promise<SyncResult> {
		try {
			const result: SyncResult = {
				success: true,
				pagesCreated: 0,
				pagesUpdated: 0,
				errors: []
			};

			// Query Notion database
			const pages = await this.queryDatabase();
			
			for (const page of pages) {
				try {
					const obsidianFile = await this.createOrUpdateFile(page);
					if (obsidianFile) {
						result.pagesCreated++;
					} else {
						result.pagesUpdated++;
					}
				} catch (error) {
					result.errors.push(`Failed to sync page ${page.title}: ${error}`);
				}
			}

			return result;
		} catch (error) {
			throw new Error(`Notion sync failed: ${error}`);
		}
	}

	async syncFromObsidian(): Promise<SyncResult> {
		try {
			const result: SyncResult = {
				success: true,
				pagesCreated: 0,
				pagesUpdated: 0,
				errors: []
			};

			// Get recent Obsidian files
			const recentFiles = await this.getRecentObsidianFiles();
			
			for (const file of recentFiles) {
				try {
					const notionPage = await this.createOrUpdateNotionPage(file);
					if (notionPage) {
						result.pagesCreated++;
					} else {
						result.pagesUpdated++;
					}
				} catch (error) {
					result.errors.push(`Failed to sync file ${file.name}: ${error}`);
				}
			}

			return result;
		} catch (error) {
			throw new Error(`Obsidian to Notion sync failed: ${error}`);
		}
	}

	private async queryDatabase(): Promise<NotionPage[]> {
		const pages: NotionPage[] = [];
		let startCursor: string | null = null;

		do {
			const response = await this.client.databases.query({
				database_id: this.databaseId,
				filter: {
					property: "Status",
					select: {
						equals: "Published"
					}
				},
				start_cursor: startCursor || undefined,
				page_size: 100
			});

			for (const page of response.results) {
				if (page.object === 'page' && page.properties) {
					const notionPage = this.parseNotionPage(page);
					if (notionPage) {
						pages.push(notionPage);
					}
				}
			}

			startCursor = response.next_cursor;
		} while (startCursor);

		return pages;
	}

	private parseNotionPage(page: any): NotionPage | null {
		try {
			const title = this.extractTitle(page);
			const content = this.extractContent(page);
			const tags = this.extractTags(page);
			const lastEdited = page.last_edited_time || new Date().toISOString();
			const url = page.url || '';

			return {
				id: page.id,
				title,
				content,
				url,
				lastEdited,
				tags
			};
		} catch (error) {
			console.error('Error parsing Notion page:', error);
			return null;
		}
	}

	private extractTitle(page: any): string {
		const titleProperty = page.properties?.Title || page.properties?.name;
		if (titleProperty?.title?.[0]?.text?.content) {
			return titleProperty.title[0].text.content;
		}
		return 'Untitled';
	}

	private extractContent(page: any): string {
		let content = '';
		
		// Extract content from different property types
		for (const [key, property] of Object.entries(page.properties as any)) {
			switch (property.type) {
				case 'rich_text':
					if (property.rich_text?.[0]?.text?.content) {
						content += `\n${property.rich_text[0].text.content}\n`;
					}
					break;
				case 'title':
					if (property.title?.[0]?.text?.content) {
						content += `\n${property.title[0].text.content}\n`;
					}
					break;
				case 'paragraph':
					if (property.paragraph?.rich_text?.[0]?.text?.content) {
						content += `\n${property.paragraph.rich_text[0].text.content}\n`;
					}
					break;
			}
		}

		// Extract content from blocks
		if (page.content) {
			for (const block of page.content) {
				if (block.paragraph?.rich_text?.[0]?.text?.content) {
					content += `\n${block.paragraph.rich_text[0].text.content}\n`;
				}
			}
		}

		return content.trim();
	}

	private extractTags(page: any): string[] {
		const tags: string[] = [];
		const tagsProperty = page.properties?.Tags || page.properties?.tags;
		
		if (tagsProperty?.type === 'multi_select') {
			for (const tag of tagsProperty.multi_select || []) {
				if (tag.name) {
					tags.push(tag.name);
				}
			}
		}
		
		return tags;
	}

	private async createOrUpdateFile(page: NotionPage): Promise<TFile | null> {
		const vault = this.app.vault;
		const fileName = this.sanitizeFileName(page.title);
		const filePath = `Notion Sync/${fileName}.md`;

		try {
			// Create directory if it doesn't exist
			await vault.createFolder('Notion Sync');
			
			// Create or update file
			const fileExists = await vault.adapter.exists(filePath);
			const fileContent = this.formatMarkdown(page);
			
			if (fileExists) {
				await vault.modify(
					await vault.getAbstractFileByPath(filePath) as TFile,
					fileContent
				);
				return null; // Updated, not created
			} else {
				const file = await vault.create(filePath, fileContent);
				return file; // Created
			}
		} catch (error) {
			console.error(`Error creating/updating file ${filePath}:`, error);
			return null;
		}
	}

	private sanitizeFileName(title: string): string {
		return title
			.replace(/[<>:"/\\|?*]/g, '-')
			.replace(/\s+/g, '-')
			.toLowerCase()
			.substring(0, 100);
	}

	private formatMarkdown(page: NotionPage): string {
		let markdown = `# ${page.title}\n\n`;
		
		if (page.url) {
			markdown += `**Source:** [Notion Page](${page.url})\n\n`;
		}
		
		if (page.tags.length > 0) {
			markdown += `**Tags:** ${page.tags.map(tag => `#${tag}`).join(' ')}\n\n`;
		}
		
		markdown += `---\n\n`;
		markdown += page.content;
		
		return markdown;
	}

	private async getRecentObsidianFiles(): Promise<Array<{name: string, content: string, path: string}>> {
		// Implementation for getting recent Obsidian files
		// This would involve watching the vault for changes
		return [];
	}

	private async createOrUpdateNotionPage(file: {name: string, content: string, path: string}): Promise<boolean> {
		// Implementation for creating/updating Notion pages from Obsidian files
		return false;
	}

	async searchNotion(query: string): Promise<NotionPage[]> {
		try {
			const response = await this.client.search({
				query,
				filter: {
					property: "object",
					value: "page"
				}
			});

			const pages: NotionPage[] = [];
			for (const page of response.results) {
				if (page.object === 'page' && page.properties) {
					const notionPage = this.parseNotionPage(page);
					if (notionPage) {
						pages.push(notionPage);
					}
				}
			}

			return pages;
		} catch (error) {
			console.error('Notion search failed:', error);
			return [];
		}
	}
}