import { PluginSettings } from '../settings/settings';

export interface LLMProvider {
	name: string;
	host: string;
	port: number;
	model: string;
	contextWindow: number;
}

export interface LLMResponse {
	content: string;
	tokensUsed: number;
	model: string;
	error?: string;
}

export interface LLMGenerationOptions {
	maxTokens?: number;
	temperature?: number;
	topP?: number;
	topK?: number;
	stop?: string[];
}

export abstract class BaseLLMProvider {
	protected settings: PluginSettings;
	protected config: LLMProvider;
	
	constructor(settings: PluginSettings, config: LLMProvider) {
		this.settings = settings;
		this.config = config;
	}
	
	abstract generate(prompt: string, context: string, options?: LLMGenerationOptions): Promise<LLMResponse>;
	abstract healthCheck(): Promise<boolean>;
	abstract getContextWindow(): number;
}

export class OllamaProvider extends BaseLLMProvider {
	async generate(prompt: string, context: string, options: LLMGenerationOptions = {}): Promise<LLMResponse> {
		try {
			const response = await fetch(`http://${this.config.host}:${this.config.port}/api/generate`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify({
					model: this.config.model,
					prompt: `${context}\n\n${prompt}`,
					stream: false,
					options: {
						temperature: options.temperature || 0.7,
						top_p: options.topP || 0.9,
						top_k: options.topK || 40,
						num_predict: options.maxTokens || 512,
						stop: options.stop || [],
					}
				})
			});

			if (!response.ok) {
				throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
			}

			const data = await response.json();
			return {
				content: data.response,
				tokensUsed: data.prompt_eval_count + data.eval_count,
				model: this.config.model
			};
		} catch (error) {
			return {
				content: '',
				tokensUsed: 0,
				model: this.config.model,
				error: error instanceof Error ? error.message : 'Unknown error'
			};
		}
	}

	async healthCheck(): Promise<boolean> {
		try {
			const response = await fetch(`http://${this.config.host}:${this.config.port}/api/tags`);
			return response.ok;
		} catch {
			return false;
		}
	}

	getContextWindow(): number {
		return this.config.contextWindow;
	}
}

export class LMStudioProvider extends BaseLLMProvider {
	async generate(prompt: string, context: string, options: LLMGenerationOptions = {}): Promise<LLMResponse> {
		try {
			const response = await fetch(`http://${this.config.host}:${this.config.port}/api/generate`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify({
					model: this.config.model,
					prompt: `${context}\n\n${prompt}`,
					options: {
						temperature: options.temperature || 0.7,
						max_tokens: options.maxTokens || 512,
					}
				})
			});

			if (!response.ok) {
				throw new Error(`LM Studio API error: ${response.status} ${response.statusText}`);
			}

			const data = await response.json();
			return {
				content: data.text,
				tokensUsed: data.tokens_used || 0,
				model: this.config.model
			};
		} catch (error) {
			return {
				content: '',
				tokensUsed: 0,
				model: this.config.model,
				error: error instanceof Error ? error.message : 'Unknown error'
			};
		}
	}

	async healthCheck(): Promise<boolean> {
		try {
			const response = await fetch(`http://${this.config.host}:${this.config.port}/models`);
			return response.ok;
		} catch {
			return false;
		}
	}

	getContextWindow(): number {
		return this.config.contextWindow;
	}
}

export class KoboldCppProvider extends BaseLLMProvider {
	async generate(prompt: string, context: string, options: LLMGenerationOptions = {}): Promise<LLMResponse> {
		try {
			const response = await fetch(`http://${this.config.host}:${this.config.port}/api/v1/generate`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify({
					prompt: `${context}\n\n${prompt}`,
					max_length: options.maxTokens || 512,
					temperature: options.temperature || 0.7,
					top_p: options.topP || 0.9,
					top_k: options.topK || 40,
				})
			});

			if (!response.ok) {
				throw new Error(`KoboldCpp API error: ${response.status} ${response.statusText}`);
			}

			const data = await response.json();
			return {
				content: data.results?.[0]?.text || '',
				tokensUsed: data.results?.[0]?.tokens_used || 0,
				model: this.config.model
			};
		} catch (error) {
			return {
				content: '',
				tokensUsed: 0,
				model: this.config.model,
				error: error instanceof Error ? error.message : 'Unknown error'
			};
		}
	}

	async healthCheck(): Promise<boolean> {
		try {
			const response = await fetch(`http://${this.config.host}:${this.config.port}/api/v1/model`);
			return response.ok;
		} catch {
			return false;
		}
	}

	getContextWindow(): number {
		return this.config.contextWindow;
	}
}

export class LocalAIProvider extends BaseLLMProvider {
	async generate(prompt: string, context: string, options: LLMGenerationOptions = {}): Promise<LLMResponse> {
		try {
			const response = await fetch(`http://${this.config.host}:${this.config.port}/v1/completions`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify({
					model: this.config.model,
					prompt: `${context}\n\n${prompt}`,
					max_tokens: options.maxTokens || 512,
					temperature: options.temperature || 0.7,
					top_p: options.topP || 0.9,
				})
			});

			if (!response.ok) {
				throw new Error(`LocalAI API error: ${response.status} ${response.statusText}`);
			}

			const data = await response.json();
			return {
				content: data.choices?.[0]?.text || '',
				tokensUsed: data.usage?.total_tokens || 0,
				model: this.config.model
			};
		} catch (error) {
			return {
				content: '',
				tokensUsed: 0,
				model: this.config.model,
				error: error instanceof Error ? error.message : 'Unknown error'
			};
		}
	}

	async healthCheck(): Promise<boolean> {
		try {
			const response = await fetch(`http://${this.config.host}:${this.config.port}/v1/models`);
			return response.ok;
		} catch {
			return false;
		}
	}

	getContextWindow(): number {
		return this.config.contextWindow;
	}
}

export class LocalLLMIntegration {
	private providers: Map<string, BaseLLMProvider> = new Map();
	private currentProvider: BaseLLMProvider | null = null;

	constructor(private settings: PluginSettings) {}

	async initialize(): Promise<void> {
		if (!this.settings.localLLM.enabled) {
			return;
		}

		const config: LLMProvider = {
			name: this.settings.localLLM.provider,
			host: this.settings.localLLM.host,
			port: this.settings.localLLM.port,
			model: this.settings.localLLM.model,
			contextWindow: this.settings.localLLM.contextWindow
		};

		try {
			let provider: BaseLLMProvider;

			switch (this.settings.localLLM.provider) {
				case 'ollama':
					provider = new OllamaProvider(this.settings, config);
					break;
				case 'lmstudio':
					provider = new LMStudioProvider(this.settings, config);
					break;
				case 'koboldcpp':
					provider = new KoboldCppProvider(this.settings, config);
					break;
				case 'localai':
					provider = new LocalAIProvider(this.settings, config);
					break;
				default:
					throw new Error(`Unsupported LLM provider: ${this.settings.localLLM.provider}`);
			}

			// Test connection
			const isHealthy = await provider.healthCheck();
			if (!isHealthy) {
				throw new Error(`Failed to connect to ${this.settings.localLLM.provider} at ${config.host}:${config.port}`);
			}

			this.providers.set(this.settings.localLLM.provider, provider);
			this.currentProvider = provider;

			console.log(`Local LLM integration initialized: ${this.settings.localLLM.provider}`);
		} catch (error) {
			console.error('Failed to initialize local LLM integration:', error);
			throw error;
		}
	}

	async generateWithMemory(
		prompt: string,
		topic: string,
		options: LLMGenerationOptions = {}
	): Promise<LLMResponse> {
		if (!this.currentProvider) {
			throw new Error('Local LLM integration not initialized');
		}

		try {
			// Generate optimized context
			const context = await this.generateOptimizedContext(topic, options.maxTokens);

			// Generate response
			return await this.currentProvider.generate(prompt, context, options);
		} catch (error) {
			console.error('Failed to generate with local LLM:', error);
			throw error;
		}
	}

	private async generateOptimizedContext(topic: string, maxTokens?: number): Promise<string> {
		// This would use the memory manager to generate context
		// For now, return a simple context
		return `Context about ${topic}: [Context would be generated here]`;
	}

	async healthCheck(): Promise<boolean> {
		if (!this.currentProvider) {
			return false;
		}

		return await this.currentProvider.healthCheck();
	}

	getContextWindow(): number {
		if (!this.currentProvider) {
			return 0;
		}

		return this.currentProvider.getContextWindow();
	}

	async switchProvider(providerName: string): Promise<void> {
		if (!this.providers.has(providerName)) {
			throw new Error(`Provider not available: ${providerName}`);
		}

		const provider = this.providers.get(providerName)!;
		const isHealthy = await provider.healthCheck();

		if (!isHealthy) {
			throw new Error(`Provider not healthy: ${providerName}`);
		}

		this.currentProvider = provider;
		this.settings.localLLM.provider = providerName;
		await this.settings.saveSettings();
	}

	getAvailableProviders(): string[] {
		return Array.from(this.providers.keys());
	}

	getCurrentProvider(): string | null {
		return this.currentProvider ? this.settings.localLLM.provider : null;
	}

	async optimizePromptForLocalLLM(
		prompt: string,
		maxTokens: number = 4096
	): Promise<string> {
		// Simple prompt optimization
		// In a real implementation, this would use more sophisticated techniques
		
		const tokenCount = this.estimateTokenCount(prompt);
		
		if (tokenCount <= maxTokens) {
			return prompt;
		}

		// Simple truncation
		return this.truncatePrompt(prompt, maxTokens);
	}

	private estimateTokenCount(text: string): number {
		// Rough estimation: 1 token ≈ 4 characters on average
		return Math.ceil(text.length / 4);
	}

	private truncatePrompt(text: string, maxTokens: number): string {
		const maxChars = maxTokens * 4;
		if (text.length <= maxChars) {
			return text;
		}

		// Try to truncate at sentence boundaries
		const sentences = text.split(/[.!?]+/);
		let truncated = '';
		let currentTokens = 0;

		for (const sentence of sentences) {
			const sentenceTokens = this.estimateTokenCount(sentence);
			if (currentTokens + sentenceTokens <= maxTokens) {
				truncated += sentence + '. ';
				currentTokens += sentenceTokens;
			} else {
				break;
			}
		}

		return truncated.trim() + '...';
	}
}