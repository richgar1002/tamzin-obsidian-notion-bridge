import { App, Plugin, PluginSettingTab, Setting, Notice } from 'obsidian';
import { NotionClient } from './notion-sync/client';
import { MemoryManager } from './memory/memory-manager';
import { CrossToolSearch } from './search/search-engine';
import { SettingsTab } from './settings/settings';
import { LocalLLMIntegration } from './local-llm/integration';
import { NotionBridgeSearchModal, ContextModal, SyncModal, CaptureModal } from './ui/modals';

interface PluginSettings {
	// Notion Integration
	notionToken: string;
	notionDatabaseId: string;
	
	// Sync Settings
	syncInterval: number; // minutes
	syncDirection: 'obsidian-to-notion' | 'notion-to-obsidian' | 'both';
	
	// Memory Settings
	maxMemories: number;
	similarityThreshold: number;
	defaultContextLimit: number;
	
	// Auto-capture Settings
	autoCapture: boolean;
	autoCaptureInterval: number; // minutes
	
	// Search Settings
	maxSearchResults: number;
	
	// Local LLM Settings
	localLLM: {
		enabled: boolean;
		provider: 'ollama' | 'lmstudio' | 'koboldcpp' | 'localai';
		host: string;
		port: number;
		model: string;
		contextWindow: number;
		offlineMode: boolean;
	};
	
	// Advanced Settings
	enableDebug: boolean;
	logLevel: 'debug' | 'info' | 'warn' | 'error';
	
	// Privacy Settings
	privacyMode: boolean;
	dataRetention: number; // days
	enableAnalytics: boolean;
}

const DEFAULT_SETTINGS: PluginSettings = {
	notionToken: '',
	notionDatabaseId: '',
	syncInterval: 60,
	syncDirection: 'both',
	maxMemories: 1000,
	similarityThreshold: 0.7,
	defaultContextLimit: 5,
	autoCapture: false,
	autoCaptureInterval: 30,
	maxSearchResults: 20,
	localLLM: {
		enabled: false,
		provider: 'ollama',
		host: 'localhost',
		port: 11434,
		model: 'llama2',
		contextWindow: 4096,
		offlineMode: true
	},
	enableDebug: false,
	logLevel: 'info',
	privacyMode: false,
	dataRetention: 30,
	enableAnalytics: true
};

export default class NotionBridgePlugin extends Plugin {
	settings: PluginSettings;
	notionClient: NotionClient;
	memoryManager: MemoryManager;
	searchEngine: CrossToolSearch;
	localLLMIntegration: LocalLLMIntegration;
	
	// Sync intervals
	syncIntervalId: NodeJS.Timeout | null = null;
	autoCaptureIntervalId: NodeJS.Timeout | null = null;
	
	// Debug logger
	logger: {
		debug: (message: string, ...args: any[]) => void;
		info: (message: string, ...args: any[]) => void;
		warn: (message: string, ...args: any[]) => void;
		error: (message: string, ...args: any[]) => void;
	};

	onload() {
		this.logger = {
			debug: (message: string, ...args: any[]) => {
				if (this.settings.enableDebug) {
					console.log(`[Notion Bridge Debug] ${message}`, ...args);
				}
			},
			info: (message: string, ...args: any[]) => console.log(`[Notion Bridge] ${message}`, ...args),
			warn: (message: string, ...args: any[]) => console.warn(`[Notion Bridge] ${message}`, ...args),
			error: (message: string, ...args: any[]) => console.error(`[Notion Bridge] ${message}`, ...args)
		};

		this.logger.info('Loading Notion Bridge plugin...');
		
		// Load settings
		this.loadSettings().then(async () => {
			// Initialize components
			await this.initializeComponents();
			
			// Setup UI
			this.setupUI();
			
			// Setup sync
			this.setupSync();
			
			// Setup auto-capture if enabled
			if (this.settings.autoCapture) {
				this.setupAutoCapture();
			}
			
			this.logger.info('Notion Bridge plugin loaded successfully!');
		});
	}

	onunload() {
		this.logger.info('Unloading Notion Bridge plugin...');
		
		// Clear intervals
		if (this.syncIntervalId) {
			clearInterval(this.syncIntervalId);
		}
		if (this.autoCaptureIntervalId) {
			clearInterval(this.autoCaptureIntervalId);
		}
		
		// Cleanup components
		if (this.memoryManager) {
			this.memoryManager.cleanup();
		}
		
		this.logger.info('Notion Bridge plugin unloaded');
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	private async initializeComponents() {
		try {
			// Initialize Notion client
			if (this.settings.notionToken) {
				this.notionClient = new NotionClient(this.settings.notionToken, this.settings.notionDatabaseId);
				this.logger.info('Notion client initialized');
			} else {
				this.logger.warn('Notion token not configured');
			}

			// Initialize memory manager
			this.memoryManager = new MemoryManager(this.settings);
			this.logger.info('Memory manager initialized');

			// Initialize search engine
			this.searchEngine = new CrossToolSearch(this.memoryManager, this.notionClient, this.settings);
			this.logger.info('Search engine initialized');

			// Initialize local LLM integration if enabled
			if (this.settings.localLLM.enabled) {
				this.localLLMIntegration = new LocalLLMIntegration(this.settings);
				await this.localLLMIntegration.initialize();
				this.logger.info('Local LLM integration initialized');
			}

		} catch (error) {
			this.logger.error('Failed to initialize components:', error);
			new Notice('Failed to initialize Notion Bridge components');
		}
	}

	private setupUI() {
		// Add ribbon icon for quick access
		this.addRibbonIcon('notion', 'Notion Bridge', () => {
			this.openSearchModal();
		});

		// Add commands
		this.addCommand({
			id: 'open-notion-bridge-search',
			name: 'Open Notion Bridge Search',
			callback: () => this.openSearchModal()
		});

		this.addCommand({
			id: 'sync-notion-obsidian',
			name: 'Sync Notion ↔ Obsidian',
			callback: () => this.performSync()
		});

		this.addCommand({
			id: 'generate-context',
			name: 'Generate Context for Current Note',
			callback: () => this.generateContextForCurrentNote()
		});

		this.addCommand({
			id: 'capture-interaction',
			name: 'Capture Interaction',
			callback: () => this.captureInteraction()
		});

		// Register settings tab
		this.addSettingTab(new SettingsTab(this.app, this));
	}

	private setupSync() {
		if (this.settings.syncInterval > 0 && this.notionClient) {
			const intervalMs = this.settings.syncInterval * 60 * 1000;
			this.syncIntervalId = setInterval(() => {
				this.performSync();
			}, intervalMs);
			
			this.logger.info(`Auto-sync scheduled every ${this.settings.syncInterval} minutes`);
		}
	}

	private setupAutoCapture() {
		if (this.settings.autoCaptureInterval > 0) {
			const intervalMs = this.settings.autoCaptureInterval * 60 * 1000;
			this.autoCaptureIntervalId = setInterval(() => {
				this.captureRecentActivity();
			}, intervalMs);
			
			this.logger.info(`Auto-capture scheduled every ${this.settings.autoCaptureInterval} minutes`);
		}
	}

	private async performSync() {
		if (!this.notionClient) {
			new Notice('Notion client not configured');
			return;
		}

		try {
			const notice = new Notice('Syncing Notion ↔ Obsidian...', 0);
			
			let syncResult;
			if (this.settings.syncDirection === 'both' || this.settings.syncDirection === 'obsidian-to-notion') {
				this.logger.info('Syncing Obsidian → Notion');
				syncResult = await this.notionClient.syncFromObsidian();
			}
			
			if (this.settings.syncDirection === 'both' || this.settings.syncDirection === 'notion-to-obsidian') {
				this.logger.info('Syncing Notion → Obsidian');
				await this.notionClient.syncToObsidian();
			}
			
			notice.hide();
			new Notice('Sync completed successfully!');
			
		} catch (error) {
			this.logger.error('Sync failed:', error);
			new Notice('Sync failed. Check console for details.');
		}
	}

	private openSearchModal() {
		const modal = new NotionBridgeSearchModal(this.app, this.searchEngine, this.settings);
		modal.open();
	}

	private async generateContextForCurrentNote() {
		const activeFile = this.app.workspace.getActiveFile();
		if (!activeFile) {
			new Notice('No active file');
			return;
		}

		try {
			const content = await this.app.vault.read(activeFile);
			const title = activeFile.basename;
			
			// Get metadata
			const metadata = {
				title,
				tags: this.extractTags(content),
				subject: this.extractSubject(content),
				timestamp: new Date().toISOString()
			};

			// Generate context
			const context = await this.memoryManager.generateContext(
				metadata.subject || title,
				{ limit: this.settings.defaultContextLimit }
			);

			// Create context modal
			const contextModal = new ContextModal(this.app, context, () => {
				new Notice('Context copied to clipboard');
			});
			contextModal.open();

		} catch (error) {
			this.logger.error('Failed to generate context:', error);
			new Notice('Failed to generate context');
		}
	}

	private async captureInteraction() {
		const activeFile = this.app.workspace.getActiveFile();
		if (!activeFile) {
			new Notice('No active file');
			return;
		}

		try {
			const content = await this.app.vault.read(activeFile);
			const title = activeFile.basename;
			
			// Extract metadata
			const metadata = {
				title,
				tags: this.extractTags(content),
				subject: this.extractSubject(content),
				timestamp: new Date().toISOString(),
				source: 'obsidian',
				filePath: activeFile.path
			};

			// Capture in memory manager
			await this.memoryManager.captureInteraction(content, metadata);
			
			new Notice('Interaction captured successfully!');
			this.logger.info('Captured interaction from:', title);

		} catch (error) {
			this.logger.error('Failed to capture interaction:', error);
			new Notice('Failed to capture interaction');
		}
	}

	private captureRecentActivity() {
		// Implementation for capturing recent activity
		// This would monitor clipboard, file changes, etc.
		this.logger.debug('Auto-capturing recent activity...');
	}

	private extractTags(content: string): string[] {
		const tagRegex = /#(\w+)/g;
		const matches = content.match(tagRegex);
		return matches ? matches.map(tag => tag.substring(1)) : [];
	}

	private extractSubject(content: string): string {
		// Simple subject extraction - could be enhanced with NLP
		const firstLine = content.split('\n')[0];
		const titleMatch = firstLine.match(/^#\s+(.+)$/);
		return titleMatch ? titleMatch[1] : 'General';
	}
}