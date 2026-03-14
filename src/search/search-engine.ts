import { MemoryManager } from '../memory/memory-manager';
import { NotionClient } from '../notion-sync/client';
import { PluginSettings } from '../main';
import { SearchResult } from '../memory/memory-manager';

export interface SearchOptions {
	query: string;
	subject?: string;
	limit?: number;
	timeRange?: {
		start: Date;
		end: Date;
	};
	includeMemories?: boolean;
	includeNotion?: boolean;
	includeObsidian?: boolean;
	similarityThreshold?: number;
}

export interface CrossToolSearchResult {
	content: string;
	source: 'memory' | 'notion' | 'obsidian';
	title: string;
	url?: string;
	similarity: number;
	timestamp: string;
	subject: string;
}

export class CrossToolSearch {
	private memoryManager: MemoryManager;
	private notionClient: NotionClient;
	private settings: PluginSettings;
	
	constructor(
		memoryManager: MemoryManager,
		notionClient: NotionClient,
		settings: PluginSettings
	) {
		this.memoryManager = memoryManager;
		this.notionClient = notionClient;
		this.settings = settings;
	}

	async search(options: SearchOptions): Promise<CrossToolSearchResult[]> {
		try {
			const {
				query,
				subject,
				limit = this.settings.maxSearchResults,
				timeRange,
				includeMemories = true,
				includeNotion = true,
				includeObsidian = true,
				similarityThreshold = this.settings.similarityThreshold
			} = options;

			const allResults: CrossToolSearchResult[] = [];

			// Search in memories
			if (includeMemories) {
				const memoryResults = await this.searchInMemories(query, {
					limit,
					subject,
					timeRange,
					threshold: similarityThreshold
				});
				allResults.push(...memoryResults);
			}

			// Search in Notion
			if (includeNotion && this.notionClient) {
				const notionResults = await this.searchInNotion(query, {
					limit,
					subject,
					timeRange
				});
				allResults.push(...notionResults);
			}

			// Search in Obsidian
			if (includeObsidian) {
				const obsidianResults = await this.searchInObsidian(query, {
					limit,
					subject,
					timeRange
				});
				allResults.push(...obsidianResults);
			}

			// Sort by similarity and apply final limit
			const rankedResults = this.rankResults(allResults, query);
			const finalResults = rankedResults.slice(0, limit);

			console.log(`Search completed: ${finalResults.length} results for "${query}"`);
			return finalResults;

		} catch (error) {
			console.error('Search failed:', error);
			return [];
		}
	}

	private async searchInMemories(
		query: string,
		options: {
			limit: number;
			subject?: string;
			timeRange?: { start: Date; end: Date };
			threshold: number;
		}
	): Promise<CrossToolSearchResult[]> {
		try {
			const searchResults = await this.memoryManager.semanticSearch(query, {
				limit: options.limit * 2, // Get more for better ranking
				subject: options.subject,
				timeRange: options.timeRange,
				threshold: options.threshold
			});

			return searchResults.map(result => ({
				content: result.content,
				source: 'memory',
				title: this.generateTitle(result.content),
				similarity: result.similarity,
				timestamp: result.metadata.timestamp,
				subject: result.metadata.subject
			}));

		} catch (error) {
			console.error('Memory search failed:', error);
			return [];
		}
	}

	private async searchInNotion(
		query: string,
		options: {
			limit: number;
			subject?: string;
			timeRange?: { start: Date; end: Date };
		}
	): Promise<CrossToolSearchResult[]> {
		try {
			if (!this.notionClient) return [];

			const notionPages = await this.notionClient.searchNotion(query);
			
			// Filter by criteria
			let filteredPages = notionPages.filter(page => {
				if (options.subject && !page.title.toLowerCase().includes(options.subject.toLowerCase())) {
					return false;
				}
				if (options.timeRange) {
					const pageDate = new Date(page.lastEdited);
					if (pageDate < options.timeRange.start || pageDate > options.timeRange.end) {
						return false;
					}
				}
				return true;
			});

			// Limit results
			filteredPages = filteredPages.slice(0, options.limit);

			return filteredPages.map(page => ({
				content: page.content.substring(0, 500) + '...', // Preview
				source: 'notion',
				title: page.title,
				url: page.url,
				similarity: 0.8, // Default similarity for Notion results
				timestamp: page.lastEdited,
				subject: page.tags[0] || 'General'
			}));

		} catch (error) {
			console.error('Notion search failed:', error);
			return [];
		}
	}

	private async searchInObsidian(
		query: string,
		options: {
			limit: number;
			subject?: string;
			timeRange?: { start: Date; end: Date };
		}
	): Promise<CrossToolSearchResult[]> {
		try {
			// Implementation for Obsidian search
			// This would use Obsidian's built-in search API
			const obsidianResults = await this.performObsidianSearch(query);
			
			// Filter by criteria
			let filteredResults = obsidianResults.filter(result => {
				if (options.subject && !result.title.toLowerCase().includes(options.subject.toLowerCase())) {
					return false;
				}
				// Time range filtering would require file metadata
				return true;
			});

			// Limit results
			filteredResults = filteredResults.slice(0, options.limit);

			return filteredResults.map(result => ({
				content: result.content.substring(0, 500) + '...', // Preview
				source: 'obsidian',
				title: result.title,
				similarity: 0.7, // Default similarity for Obsidian results
				timestamp: result.modified,
				subject: options.subject || 'General'
			}));

		} catch (error) {
			console.error('Obsidian search failed:', error);
			return [];
		}
	}

	private async performObsidianSearch(query: string): Promise<Array<{
		title: string;
		content: string;
		modified: string;
	}>> {
		try {
			// This would use Obsidian's internal search
			// For now, return mock results
			return [
				{
					title: 'Sample Note',
					content: 'This is a sample note content that matches the search query.',
					modified: new Date().toISOString()
				}
			];
		} catch (error) {
			console.error('Obsidian search implementation failed:', error);
			return [];
		}
	}

	private rankResults(
		results: CrossToolSearchResult[],
		query: string
	): CrossToolSearchResult[] {
		// Rank results based on:
		// 1. Similarity score
		// 2. Source relevance
		// 3. Recency
		// 4. Content quality

		return results.sort((a, b) => {
			// Primary sort: similarity
			if (a.similarity !== b.similarity) {
				return b.similarity - a.similarity;
			}

			// Secondary sort: source preference (memories > notion > obsidian)
			const sourceWeight = { memory: 3, notion: 2, obsidian: 1 };
			const aWeight = sourceWeight[a.source];
			const bWeight = sourceWeight[b.source];

			if (aWeight !== bWeight) {
				return bWeight - aWeight;
			}

			// Tertiary sort: recency (newer first)
			const aDate = new Date(a.timestamp).getTime();
			const bDate = new Date(b.timestamp).getTime();
			return bDate - aDate;
		});
	}

	private generateTitle(content: string): string {
		// Generate a title from content
		const firstLine = content.split('\n')[0];
		if (firstLine.length > 0) {
			return firstLine.length > 50 ? firstLine.substring(0, 50) + '...' : firstLine;
		}
		return 'Untitled';
	}

	async generateContextForTopic(
		topic: string,
		options: {
			limit?: number;
			timeRange?: { start: Date; end: Date };
			includeMemories?: boolean;
			includeNotion?: boolean;
			includeObsidian?: boolean;
		} = {}
	): Promise<string> {
		try {
			const {
				limit = this.settings.defaultContextLimit,
				includeMemories = true,
				includeNotion = true,
				includeObsidian = true
			} = options;

			// Search for relevant content
			const searchResults = await this.search({
				query: topic,
				limit: limit * 2, // Get more for better context
				...options
			});

			// Filter results by source preferences
			const filteredResults = searchResults.filter(result => {
				if (result.source === 'memory' && includeMemories) return true;
				if (result.source === 'notion' && includeNotion) return true;
				if (result.source === 'obsidian' && includeObsidian) return true;
				return false;
			});

			// Take top results
			const topResults = filteredResults.slice(0, limit);

			// Format context for LLM
			let context = `Context for "${topic}":\n\n`;
			
			topResults.forEach((result, index) => {
				context += `---\n`;
				context += `Source: ${result.source.toUpperCase()}\n`;
				context += `Title: ${result.title}\n`;
				context += `Subject: ${result.subject}\n`;
				context += `Relevance: ${(result.similarity * 100).toFixed(1)}%\n`;
				context += `Timestamp: ${new Date(result.timestamp).toLocaleDateString()}\n`;
				context += `Content Preview:\n${result.content}\n\n`;
			});

			return context;

		} catch (error) {
			console.error('Failed to generate context:', error);
			return `Error generating context for "${topic}".`;
		}
	}

	async getSearchStats(): Promise<{
		totalSearches: number;
		avgResultsPerSearch: number;
		mostSearchedTopics: string[];
		sourceDistribution: { [key: string]: number };
	}> {
		try {
			// This would track search statistics over time
			// For now, return mock data
			return {
				totalSearches: 0,
				avgResultsPerSearch: 0,
				mostSearchedTopics: [],
				sourceDistribution: { memory: 0, notion: 0, obsidian: 0 }
			};
		} catch (error) {
			console.error('Failed to get search stats:', error);
			return {
				totalSearches: 0,
				avgResultsPerSearch: 0,
				mostSearchedTopics: [],
				sourceDistribution: { memory: 0, notion: 0, obsidian: 0 }
			};
		}
	}
}