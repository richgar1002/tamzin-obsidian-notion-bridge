import { PluginSettings } from '../main';
import chroma from 'chromadb';
import natural from 'natural';
import { TfNodeModel, tensor2d } from '@tensorflow/tfjs-node';
import * as tf from '@tensorflow/tfjs-core';

export interface MemoryEntry {
	id: string;
	content: string;
	embedding: number[];
	keywords: string[];
	metadata: {
		timestamp: string;
		subject: string;
		agent_id: string;
		source: string;
		file_path?: string;
		tags: string[];
		importance: number;
	};
	similarity?: number;
}

export interface SearchResult {
	content: string;
	metadata: MemoryEntry['metadata'];
	similarity: number;
	id: string;
}

export interface ContextOptions {
	limit?: number;
	threshold?: number;
	subject?: string;
	timeRange?: {
		start: Date;
		end: Date;
	};
	includeKeywords?: boolean;
}

export class MemoryManager {
	private chromaClient: chroma.Client;
	private collection: chroma.Collection;
	private settings: PluginSettings;
	private keywordExtractor: natural.Rake;
	private tfModel: TfNodeModel | null = null;
	
	constructor(settings: PluginSettings) {
		this.settings = settings;
		this.keywordExtractor = new natural.Rake();
		
		// Initialize ChromaDB client
		this.chromaClient = new chroma.Client({
			path: 'http://localhost:8000' // ChromaDB server
		});
		
		// Initialize TensorFlow.js for embeddings
		this.initializeTensorFlow();
	}

	async initializeTensorFlow() {
		try {
			// Load a pre-trained model for embeddings
			// Using a simple text embedding model
			await tf.ready();
			this.tfModel = await tf.loadLayersModel('https://storage.googleapis.com/tfjs-models/tfjs/nnlm_en_dim128_v1/default/1/model.json');
			console.log('TensorFlow.js initialized successfully');
		} catch (error) {
			console.warn('Failed to load TensorFlow.js model:', error);
			// Fallback to simple text processing
		}
	}

	async captureInteraction(content: string, metadata: Partial<MemoryEntry['metadata']>): Promise<string> {
		try {
			// Generate keywords
			this.keywordExtractor.extractKeywords(content);
			const keywords = this.keywordExtractor.getScoredKeywords().slice(0, 10).map(keyword => keyword[0]);
			
			// Generate embedding
			const embedding = await this.generateEmbedding(content);
			
			// Create memory entry
			const memoryEntry: MemoryEntry = {
				id: this.generateId(),
				content,
				embedding,
				keywords,
				metadata: {
					timestamp: new Date().toISOString(),
					subject: metadata.subject || 'General',
					agent_id: metadata.agent_id || 'main',
					source: metadata.source || 'obsidian',
					file_path: metadata.file_path,
					tags: metadata.tags || [],
					importance: metadata.importance || 1
				}
			};
			
			// Store in ChromaDB
			await this.storeMemory(memoryEntry);
			
			console.log(`Memory captured: ${memoryEntry.id}`);
			return memoryEntry.id;
			
		} catch (error) {
			console.error('Failed to capture interaction:', error);
			throw error;
		}
	}

	async generateEmbedding(text: string): Promise<number[]> {
		try {
			if (this.tfModel) {
				// Use TensorFlow.js for embeddings
				const tokens = this.tokenizeText(text);
				const inputTensor = this.prepareInput(tokens);
				const prediction = this.tfModel.predict(inputTensor) as tf.Tensor;
				return Array.from(await prediction.data());
			} else {
				// Fallback to simple embedding generation
				return this.generateSimpleEmbedding(text);
			}
		} catch (error) {
			console.warn('Failed to generate embedding, using fallback:', error);
			return this.generateSimpleEmbedding(text);
		}
	}

	private tokenizeText(text: string): string[] {
		// Simple tokenization - can be enhanced
		return text.toLowerCase()
			.replace(/[^\w\s]/g, ' ')
			.split(/\s+/)
			.filter(token => token.length > 2);
	}

	private prepareInput(tokens: string[]): tf.Tensor2D {
		// Simple input preparation
		const maxLength = 50;
		const paddedTokens = tokens.slice(0, maxLength).concat(
			Array(maxLength - tokens.length).fill('')
		);
		
		return tensor2d([paddedTokens.map(() => 1)], [1, maxLength]);
	}

	private generateSimpleEmbedding(text: string): number[] {
		// Simple embedding based on word frequency
		const words = text.toLowerCase().split(/\s+/);
		const wordFreq: { [key: string]: number } = {};
		
		words.forEach(word => {
			if (word.length > 2) {
				wordFreq[word] = (wordFreq[word] || 0) + 1;
			}
		});
		
		// Convert to 128-dimensional vector
		const embedding: number[] = new Array(128).fill(0);
		const keys = Object.keys(wordFreq).slice(0, 128);
		
		keys.forEach((key, index) => {
			if (index < 128) {
				embedding[index] = wordFreq[key] / words.length;
			}
		});
		
		return embedding;
	}

	async storeMemory(memoryEntry: MemoryEntry): Promise<void> {
		try {
			// Initialize or get collection
			if (!this.collection) {
				this.collection = await this.chromaClient.getOrCreateCollection({
					name: 'obsidian-notion-memories'
				});
			}
			
			// Store the memory
			await this.collection.add({
				embeddings: [memoryEntry.embedding],
				metadatas: [{
					...memoryEntry.metadata,
					id: memoryEntry.id,
					content_preview: memoryEntry.content.substring(0, 100) + '...'
				}],
				documents: [memoryEntry.content]
			});
			
		} catch (error) {
			console.error('Failed to store memory:', error);
			throw error;
		}
	}

	async semanticSearch(query: string, options: ContextOptions = {}): Promise<SearchResult[]> {
		try {
			const {
				limit = this.settings.maxSearchResults,
				threshold = this.settings.similarityThreshold,
				subject,
				timeRange
			} = options;
			
			// Generate query embedding
			const queryEmbedding = await this.generateEmbedding(query);
			
			// Build search filters
			const whereClause: any = {};
			if (subject) {
				whereClause.subject = { $eq: subject };
			}
			if (timeRange) {
				whereClause.timestamp = {
					$gte: timeRange.start.toISOString(),
					$lte: timeRange.end.toISOString()
				};
			}
			
			// Perform semantic search
			const results = await this.collection.query({
				queryEmbeddings: [queryEmbedding],
				nResults: limit,
				where: whereClause
			});
			
			// Process and score results
			const searchResults: SearchResult[] = [];
			
			for (let i = 0; i < results.documents[0].length; i++) {
				const content = results.documents[0][i];
				const metadata = results.metadatas[0][i];
				const distance = results.distances[0][i];
				
				// Convert distance to similarity (0-1)
				const similarity = 1 - distance;
				
				// Filter by threshold
				if (similarity >= threshold) {
					searchResults.push({
						content,
						metadata: metadata as MemoryEntry['metadata'],
						similarity,
						id: metadata.id
					});
				}
			}
			
			// Sort by similarity
			searchResults.sort((a, b) => b.similarity - a.similarity);
			
			console.log(`Found ${searchResults.length} results for query: "${query}"`);
			return searchResults;
			
		} catch (error) {
			console.error('Semantic search failed:', error);
			return [];
		}
	}

	async generateContext(topic: string, options: ContextOptions = {}): Promise<string> {
		try {
			const { 
				limit = this.settings.defaultContextLimit,
				includeKeywords = true 
			} = options;
			
			// Find relevant memories
			const relevantMemories = await this.semanticSearch(topic, {
				...options,
				limit
			});
			
			if (relevantMemories.length === 0) {
				return `No relevant memories found for "${topic}".`;
			}
			
			// Format context for LLM
			let context = `Relevant context for "${topic}":\n\n`;
			
			relevantMemories.forEach((memory, index) => {
				context += `---\n`;
				context += `Memory ${index + 1} (Similarity: ${(memory.similarity * 100).toFixed(1)}%)\n`;
				context += `Timestamp: ${memory.metadata.timestamp}\n`;
				context += `Subject: ${memory.metadata.subject}\n`;
				
				if (includeKeywords && memory.keywords.length > 0) {
					context += `Keywords: ${memory.keywords.join(', ')}\n`;
				}
				
				context += `\nContent:\n${memory.content}\n\n`;
			});
			
			return context;
			
		} catch (error) {
			console.error('Failed to generate context:', error);
			return `Error generating context for "${topic}".`;
		}
	}

	async getMemoryStats(): Promise<{
		totalMemories: number;
		memoriesBySubject: { [subject: string]: number };
		memoriesBySource: { [source: string]: number };
		averageSimilarity: number;
	}> {
		try {
			// Get all memories (with pagination for large datasets)
			const allMemories = await this.collection.get();
			const metadatas = allMetadatas.metadatas || [];
			
			const stats = {
				totalMemories: metadatas.length,
				memoriesBySubject: {},
				memoriesBySource: {},
				averageSimilarity: 0
			};
			
			let totalSimilarity = 0;
			let similarityCount = 0;
			
			metadatas.forEach(metadata => {
				// Count by subject
				stats.memoriesBySubject[metadata.subject] = 
					(stats.memoriesBySubject[metadata.subject] || 0) + 1;
				
				// Count by source
				stats.memoriesBySource[metadata.source] = 
					(stats.memoriesBySource[metadata.source] || 0) + 1;
				
				// Calculate average similarity
				if (metadata.similarity) {
					totalSimilarity += metadata.similarity;
					similarityCount++;
				}
			});
			
			stats.averageSimilarity = similarityCount > 0 ? 
				totalSimilarity / similarityCount : 0;
			
			return stats;
			
		} catch (error) {
			console.error('Failed to get memory stats:', error);
			return {
				totalMemories: 0,
				memoriesBySubject: {},
				memoriesBySource: {},
				averageSimilarity: 0
			};
		}
	}

	async cleanup(): Promise<void> {
		try {
			// Close ChromaDB connection
			if (this.chromaClient) {
				await this.chromaClient.close();
			}
			
			// Cleanup TensorFlow.js
			if (this.tfModel) {
				this.tfModel.dispose();
			}
			
			console.log('Memory manager cleaned up successfully');
			
		} catch (error) {
			console.error('Failed to cleanup memory manager:', error);
		}
	}

	private generateId(): string {
		return `memory_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
	}

	// Utility method for local LLM context optimization
	async optimizeForLocalLLM(
		context: string, 
		maxTokens: number = 8000
	): Promise<string> {
		try {
			// Simple token counting (can be enhanced with proper tokenizer)
			const tokenCount = this.estimateTokenCount(context);
			
			if (tokenCount <= maxTokens) {
				return context;
			}
			
			// Compress context to fit token limit
			return await this.compressContext(context, maxTokens);
			
		} catch (error) {
			console.error('Failed to optimize context for local LLM:', error);
			return context;
		}
	}

	private estimateTokenCount(text: string): number {
		// Rough estimation: 1 token ≈ 4 characters on average
		return Math.ceil(text.length / 4);
	}

	private async compressContext(context: string, maxTokens: number): Promise<string> {
		// Simple context compression
		// In a real implementation, this would use proper summarization
		
		const sentences = context.split(/[.!?]+/).filter(s => s.trim().length > 0);
		const compressed: string[] = [];
		let currentTokenCount = 0;
		
		for (const sentence of sentences) {
			const sentenceTokens = this.estimateTokenCount(sentence);
			
			if (currentTokenCount + sentenceTokens <= maxTokens) {
				compressed.push(sentence.trim());
				currentTokenCount += sentenceTokens;
			} else {
				break;
			}
		}
		
		return compressed.join('. ') + '.';
	}
}