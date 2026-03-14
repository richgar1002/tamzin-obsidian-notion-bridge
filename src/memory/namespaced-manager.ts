import { PluginSettings } from '../settings/settings';
import chroma from 'chromadb';
import natural from 'natural';

export interface NamespacedMemory {
	id: string;
	namespace: string;
	subnamespace: string;
	content: string;
	embedding: number[];
	tags: string[];
	metadata: {
		timestamp: string;
		subject: string;
		agent_id: string;
		source: string;
		file_path?: string;
		categories: string[];
		priority: number;
	};
	similarity?: number;
}

export interface NamespaceSearchOptions {
	namespace: string;
	subnamespace?: string;
	tags?: string[];
	categories?: string[];
	dateRange?: {
		start: Date;
		end: Date;
	};
	limit?: number;
	threshold?: number;
}

export class NamespacedMemoryManager {
	private chromaClient: chroma.Client;
	private collection: chroma.Collection;
	private settings: PluginSettings;
	private keywordExtractor: natural.Rake;
	
	constructor(settings: PluginSettings) {
		this.settings = settings;
		this.keywordExtractor = new natural.Rake();
		
		// Initialize ChromaDB client
		this.chromaClient = new chroma.Client({
			path: 'http://localhost:8000'
		});
	}

	async captureNamespacedInteraction(
		namespace: string,
		subnamespace: string,
		content: string,
		metadata: Partial<NamespacedMemory['metadata']>
	): Promise<string> {
		try {
			// Generate keywords
			this.keywordExtractor.extractKeywords(content);
			const tags = this.keywordExtractor.getScoredKeywords()
				.slice(0, 10)
				.map(keyword => keyword[0]);

			// Generate embedding
			const embedding = await this.generateEmbedding(content);
			
			// Create namespaced memory entry
			const memoryEntry: NamespacedMemory = {
				id: this.generateId(),
				namespace,
				subnamespace,
				content,
				embedding,
				tags,
				metadata: {
					timestamp: new Date().toISOString(),
					subject: metadata.subject || 'General',
					agent_id: metadata.agent_id || namespace,
					source: metadata.source || 'obsidian',
					file_path: metadata.file_path,
					categories: metadata.categories || [],
					priority: metadata.priority || 1
				}
			};
			
			// Store in ChromaDB with namespace tags
			await this.storeNamespacedMemory(memoryEntry);
			
			console.log(`Namespaced memory captured: ${namespace}/${subnamespace} - ${memoryEntry.id}`);
			return memoryEntry.id;
			
		} catch (error) {
			console.error('Failed to capture namespaced interaction:', error);
			throw error;
		}
	}

	private async storeNamespacedMemory(memoryEntry: NamespacedMemory): Promise<void> {
		try {
			if (!this.collection) {
				this.collection = await this.chromaClient.getOrCreateCollection({
					name: 'obsidian-notion-namespaced-memories'
				});
			}
			
			await this.collection.add({
				embeddings: [memoryEntry.embedding],
				metadatas: [{
					...memoryEntry.metadata,
					id: memoryEntry.id,
					namespace: memoryEntry.namespace,
					subnamespace: memoryEntry.subnamespace,
					tags: memoryEntry.tags.join(','),
					content_preview: memoryEntry.content.substring(0, 100) + '...'
				}],
				documents: [memoryEntry.content],
				ids: [memoryEntry.id]
			});
			
		} catch (error) {
			console.error('Failed to store namespaced memory:', error);
			throw error;
		}
	}

	async searchInNamespace(options: NamespaceSearchOptions): Promise<NamespacedMemory[]> {
		try {
			const {
				namespace,
				subnamespace,
				tags = [],
				categories = [],
				dateRange,
				limit = this.settings.maxSearchResults,
				threshold = this.settings.similarityThreshold
			} = options;

			// Build ChromaDB where clause
			const whereClause: any = { namespace: { $eq: namespace } };
			
			if (subnamespace) {
				whereClause.subnamespace = { $eq: subnamespace };
			}
			
			if (tags.length > 0) {
				whereClause.tags = { $in: tags };
			}
			
			if (categories.length > 0) {
				whereClause.categories = { $in: categories };
			}
			
			if (dateRange) {
				whereClause.timestamp = {
					$gte: dateRange.start.toISOString(),
					$lte: dateRange.end.toISOString()
				};
			}

			// Build query with namespace-specific embedding
			const queryEmbedding = await this.generateEmbedding(this.buildNamespaceQuery(options));
			
			const results = await this.collection.query({
				queryEmbeddings: [queryEmbedding],
				nResults: limit * 2, // Get more for better ranking
				where: whereClause
			});

			// Process results
			const memories: NamespacedMemory[] = [];
			
			for (let i = 0; i < results.documents[0].length; i++) {
				const content = results.documents[0][i];
				const metadata = results.metadatas[0][i];
				const distance = results.distances[0][i];
				
				const similarity = 1 - distance;
				
				if (similarity >= threshold) {
					memories.push({
						id: metadata.id,
						namespace: metadata.namespace,
						subnamespace: metadata.subnamespace,
						content,
						tags: metadata.tags ? metadata.tags.split(',') : [],
						metadata: {
							timestamp: metadata.timestamp,
							subject: metadata.subject,
							agent_id: metadata.agent_id,
							source: metadata.source,
							file_path: metadata.file_path,
							categories: metadata.categories || [],
							priority: metadata.priority
						},
						similarity
					});
				}
			}

			// Sort by similarity and priority
			memories.sort((a, b) => {
				if (a.similarity !== b.similarity) {
					return b.similarity - a.similarity;
				}
				return b.metadata.priority - a.metadata.priority;
			});

			return memories.slice(0, limit);

		} catch (error) {
			console.error('Namespaced search failed:', error);
			return [];
		}
	}

	async getContextForAgent(
		namespace: string,
		subnamespace: string,
		topic: string,
		options: {
			tags?: string[];
			categories?: string[];
			limit?: number;
		} = {}
	): Promise<string> {
		try {
			const { limit = this.settings.defaultContextLimit, tags = [], categories = [] } = options;
			
			// Search within specific namespace
			const relevantMemories = await this.searchInNamespace({
				namespace,
				subnamespace,
				tags,
				categories,
				limit
			});

			if (relevantMemories.length === 0) {
				return `No relevant memories found in ${namespace}/${subnamespace} for "${topic}".`;
			}

			// Format context for agent
			let context = `Context for ${namespace}/${subnamespace} - "${topic}":\n\n`;
			
			relevantMemories.forEach((memory, index) => {
				context += `---\n`;
				context += `Memory ${index + 1} (Similarity: ${(memory.similarity! * 100).toFixed(1)}%)\n`;
				context += `Timestamp: ${memory.metadata.timestamp}\n`;
				context += `Categories: ${memory.metadata.categories.join(', ')}\n`;
				context += `Tags: ${memory.tags.join(', ')}\n`;
				context += `Priority: ${memory.metadata.priority}\n`;
				context += `\nContent:\n${memory.content}\n\n`;
			});

			return context;
			
		} catch (error) {
			console.error('Failed to generate context for agent:', error);
			return `Error generating context for ${namespace}/${subnamespace}.`;
		}
	}

	async getNamespaceStats(): Promise<{
		totalNamespaces: number;
		memoriesByNamespace: { [key: string]: number };
		averageSimilarity: number;
	}> {
		try {
			const allMemories = await this.collection.get();
			const metadatas = allMemories.metadatas || [];
			
			const stats = {
				totalNamespaces: 0,
				memoriesByNamespace: {},
				averageSimilarity: 0
			};
			
			const namespaceSet = new Set<string>();
			let totalSimilarity = 0;
			let similarityCount = 0;

			metadatas.forEach(metadata => {
				// Count by namespace
				const namespace = metadata.namespace;
				stats.memoriesByNamespace[namespace] = 
					(stats.memoriesByNamespace[namespace] || 0) + 1;
				
				namespaceSet.add(namespace);
				
				// Calculate average similarity
				if (metadata.similarity) {
					totalSimilarity += metadata.similarity;
					similarityCount++;
				}
			});

			stats.totalNamespaces = namespaceSet.size;
			stats.averageSimilarity = similarityCount > 0 ? 
				totalSimilarity / similarityCount : 0;

			return stats;
			
		} catch (error) {
			console.error('Failed to get namespace stats:', error);
			return {
				totalNamespaces: 0,
				memoriesByNamespace: {},
				averageSimilarity: 0
			};
		}
	}

	private buildNamespaceQuery(options: NamespaceSearchOptions): string {
		const { namespace, subnamespace, tags, categories } = options;
		
		let query = `In ${namespace}`;
		if (subnamespace) {
			query += `/${subnamespace}`;
		}
		
		if (tags.length > 0) {
			query += ` with tags: ${tags.join(', ')}`;
		}
		
		if (categories.length > 0) {
			query += ` in categories: ${categories.join(', ')}`;
		}
		
		return query;
	}

	private async generateEmbedding(text: string): Promise<number[]> {
		// Implement embedding generation (same as before)
		// For now, return placeholder
		return new Array(128).fill(0.5);
	}

	private generateId(): string {
		return `memory_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
	}

	async cleanupNamespace(namespace: string): Promise<void> {
		try {
			// Implement cleanup logic for specific namespace
			console.log(`Cleaning up namespace: ${namespace}`);
			// This would involve filtering and deleting memories
		} catch (error) {
			console.error('Failed to cleanup namespace:', error);
		}
	}
}