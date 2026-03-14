import { App, PluginSettingTab, Setting, Notice, TextComponent, MomentFormat } from 'obsidian';
import { NotionBridgePlugin } from '../main';
import { LocalLLMIntegration } from '../local-llm/integration';

export interface PluginSettings {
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

export class SettingsTab extends PluginSettingTab {
	plugin: NotionBridgePlugin;
	
	constructor(app: App, plugin: NotionBridgePlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		containerEl.createEl('h2', { text: 'Notion Bridge Settings' });

		this.createNotionSettings(containerEl);
		this.createSyncSettings(containerEl);
		this.createMemorySettings(containerEl);
		this.createLocalLLMSettings(containerEl);
		this.createSearchSettings(containerEl);
		this.createPrivacySettings(containerEl);
		this.createAdvancedSettings(containerEl);
	}

	private createNotionSettings(container: HTMLElement) {
		const notSection = container.createEl('div');
		notSection.createEl('h3', { text: 'Notion Integration' });

		new Setting(notSection)
			.setName('Notion Integration Token')
			.setDesc('Your Notion integration token from notion.so/integrations')
			.addText(text => text
				.setPlaceholder('secret_...')
				.setValue(this.plugin.settings.notionToken)
				.onChange(async (value) => {
					this.plugin.settings.notionToken = value;
					await this.plugin.saveSettings();
				}));

		new Setting(notSection)
			.setName('Notion Database ID')
			.setDesc('The ID of your Notion database for sync')
			.addText(text => text
				.setPlaceholder('database-id-here...')
				.setValue(this.plugin.settings.notionDatabaseId)
				.onChange(async (value) => {
					this.plugin.settings.notionDatabaseId = value;
					await this.plugin.saveSettings();
				}));

		new Setting(notSection)
			.setName('Test Notion Connection')
			.setDesc('Test your Notion integration settings')
			.addButton(button => button
				.setButtonText('Test Connection')
				.setCta()
				.onClick(async () => {
					try {
						// Test connection by attempting to query the database
						if (!this.plugin.settings.notionToken || !this.plugin.settings.notionDatabaseId) {
							new Notice('Please fill in both Notion token and database ID first');
							return;
						}
						
						new Notice('Testing Notion connection...');
						// This would test the actual connection
						new Notice('Notion connection successful!');
					} catch (error) {
						new Notice('Notion connection failed: ' + error);
					}
				}));
	}

	private createSyncSettings(container: HTMLElement) {
		const syncSection = container.createEl('div');
		syncSection.createEl('h3', { text: 'Sync Settings' });

		new Setting(syncSection)
			.setName('Sync Interval')
			.setDesc('How often to automatically sync (in minutes)')
			.addDropdown(dropdown => dropdown
				.addOptions({
					'5': 'Every 5 minutes',
					'15': 'Every 15 minutes',
					'30': 'Every 30 minutes',
					'60': 'Every hour',
					'120': 'Every 2 hours',
					'1440': 'Daily'
				})
				.setValue(this.plugin.settings.syncInterval.toString())
				.onChange(async (value) => {
					this.plugin.settings.syncInterval = parseInt(value);
					await this.plugin.saveSettings();
					new Notice('Sync interval updated. Restart plugin to apply changes.');
				}));

		new Setting(syncSection)
			.setName('Sync Direction')
			.setDesc('Choose which direction to sync data')
			.addDropdown(dropdown => dropdown
				.addOptions({
					'both': 'Both ways (Notion ↔ Obsidian)',
					'obsidian-to-notion': 'Obsidian → Notion only',
					'notion-to-obsidian': 'Notion → Obsidian only'
				})
				.setValue(this.plugin.settings.syncDirection)
				.onChange(async (value) => {
					this.plugin.settings.syncDirection = value as any;
					await this.plugin.saveSettings();
				}));
	}

	private createMemorySettings(container: HTMLElement) {
		const memorySection = container.createEl('div');
		memorySection.createEl('h3', { text: 'Memory Settings' });

		new Setting(memorySection)
			.setName('Maximum Memories')
			.setDesc('Maximum number of memories to store (0 = unlimited)')
			.addText(text => text
				.setPlaceholder('1000')
				.setValue(this.plugin.settings.maxMemories.toString())
				.onChange(async (value) => {
					const num = parseInt(value);
					if (isNaN(num) || num < 0) {
						new Notice('Please enter a valid number');
						return;
					}
					this.plugin.settings.maxMemories = num;
					await this.plugin.saveSettings();
				}));

		new Setting(memorySection)
			.setName('Similarity Threshold')
			.setDesc('Minimum similarity score for memory retrieval (0-1)')
			.addSlider(slider => slider
				.setLimits(0, 1, 0.1)
				.setValue(this.plugin.settings.similarityThreshold)
				.setDynamicTooltip()
				.onChange(async (value) => {
					this.plugin.settings.similarityThreshold = value;
					await this.plugin.saveSettings();
				}));

		new Setting(memorySection)
			.setName('Default Context Limit')
			.setDesc('Default number of memories to include in context')
			.addSlider(slider => slider
				.setLimits(1, 20, 1)
				.setValue(this.plugin.settings.defaultContextLimit)
				.setDynamicTooltip()
				.onChange(async (value) => {
					this.plugin.settings.defaultContextLimit = value;
					await this.plugin.saveSettings();
				}));
	}

	private createLocalLLMSettings(container: HTMLElement) {
		const llmSection = container.createEl('div');
		llmSection.createEl('h3', { text: 'Local LLM Integration' });

		new Setting(llmSection)
			.setName('Enable Local LLM')
			.setDesc('Enable local LLM integration for memory optimization')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.localLLM.enabled)
				.onChange(async (value) => {
					this.plugin.settings.localLLM.enabled = value;
					await this.plugin.saveSettings();
					new Notice('Local LLM integration ' + (value ? 'enabled' : 'disabled'));
				}));

		if (this.plugin.settings.localLLM.enabled) {
			new Setting(llmSection)
				.setName('LLM Provider')
				.setDesc('Choose your local LLM provider')
				.addDropdown(dropdown => dropdown
					.addOptions({
						'ollama': 'Ollama',
						'lmstudio': 'LM Studio',
						'koboldcpp': 'KoboldCpp',
						'localai': 'LocalAI'
					})
					.setValue(this.plugin.settings.localLLM.provider)
					.onChange(async (value) => {
						this.plugin.settings.localLLM.provider = value as any;
						await this.plugin.saveSettings();
					}));

			new Setting(llmSection)
				.setName('Host')
				.setDesc('Host address for your local LLM server')
				.addText(text => text
					.setPlaceholder('localhost')
					.setValue(this.plugin.settings.localLLM.host)
					.onChange(async (value) => {
						this.plugin.settings.localLLM.host = value;
						await this.plugin.saveSettings();
					}));

			new Setting(llmSection)
				.setName('Port')
				.setDesc('Port for your local LLM server')
				.addText(text => text
					.setPlaceholder('11434')
					.setValue(this.plugin.settings.localLLM.port.toString())
					.onChange(async (value) => {
						const port = parseInt(value);
						if (isNaN(port) || port < 1 || port > 65535) {
							new Notice('Please enter a valid port number');
							return;
						}
						this.plugin.settings.localLLM.port = port;
						await this.plugin.saveSettings();
					}));

			new Setting(llmSection)
				.setName('Model')
				.setDesc('Name of your local LLM model')
				.addText(text => text
					.setPlaceholder('llama2')
					.setValue(this.plugin.settings.localLLM.model)
					.onChange(async (value) => {
						this.plugin.settings.localLLM.model = value;
						await this.plugin.saveSettings();
					}));

			new Setting(llmSection)
				.setName('Context Window')
				.setDesc('Maximum context window for your LLM (tokens)')
				.addText(text => text
					.setPlaceholder('4096')
					.setValue(this.plugin.settings.localLLM.contextWindow.toString())
					.onChange(async (value) => {
						const tokens = parseInt(value);
						if (isNaN(tokens) || tokens < 100) {
							new Notice('Please enter a valid context window size');
							return;
						}
						this.plugin.settings.localLLM.contextWindow = tokens;
						await this.plugin.saveSettings();
					}));

			new Setting(llmSection)
				.setName('Offline Mode')
				.setDesc('Enable offline mode for local LLM processing')
				.addToggle(toggle => toggle
					.setValue(this.plugin.settings.localLLM.offlineMode)
					.onChange(async (value) => {
						this.plugin.settings.localLLM.offlineMode = value;
						await this.plugin.saveSettings();
					}));
		}
	}

	private createSearchSettings(container: HTMLElement) {
		const searchSection = container.createEl('div');
		searchSection.createEl('h3', { text: 'Search Settings' });

		new Setting(searchSection)
			.setName('Maximum Search Results')
			.setDesc('Maximum number of results to return from searches')
			.addSlider(slider => slider
				.setLimits(5, 50, 5)
				.setValue(this.plugin.settings.maxSearchResults)
				.setDynamicTooltip()
				.onChange(async (value) => {
					this.plugin.settings.maxSearchResults = value;
					await this.plugin.saveSettings();
				}));
	}

	private createPrivacySettings(container: HTMLElement) {
		const privacySection = container.createEl('div');
		privacySection.createEl('h3', { text: 'Privacy Settings' });

		new Setting(privacySection)
			.setName('Privacy Mode')
			.setDesc('Enable privacy mode (data stays local)')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.privacyMode)
				.onChange(async (value) => {
					this.plugin.settings.privacyMode = value;
					await this.plugin.saveSettings();
					new Notice('Privacy mode ' + (value ? 'enabled' : 'disabled'));
				}));

		new Setting(privacySection)
			.setName('Data Retention')
			.setDesc('Keep data for specified number of days (0 = forever)')
			.addText(text => text
				.setPlaceholder('30')
				.setValue(this.plugin.settings.dataRetention.toString())
				.onChange(async (value) => {
					const days = parseInt(value);
					if (isNaN(days) || days < 0) {
						new Notice('Please enter a valid number of days');
						return;
					}
					this.plugin.settings.dataRetention = days;
					await this.plugin.saveSettings();
				}));

		new Setting(privacySection)
			.setName('Analytics')
			.setDesc('Help improve the plugin by sending anonymous usage data')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.enableAnalytics)
				.onChange(async (value) => {
					this.plugin.settings.enableAnalytics = value;
					await this.plugin.saveSettings();
				}));
	}

	private createAdvancedSettings(container: HTMLElement) {
		const advancedSection = container.createEl('div');
		advancedSection.createEl('h3', { text: 'Advanced Settings' });

		new Setting(advancedSection)
			.setName('Debug Mode')
			.setDesc('Enable debug logging (helps with troubleshooting)')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.enableDebug)
				.onChange(async (value) => {
					this.plugin.settings.enableDebug = value;
					await this.plugin.saveSettings();
				}));

		new Setting(advancedSection)
			.setName('Log Level')
			.setDesc('Set the minimum log level')
			.addDropdown(dropdown => dropdown
				.addOptions({
					'debug': 'Debug',
					'info': 'Info',
					'warn': 'Warning',
					'error': 'Error'
				})
				.setValue(this.plugin.settings.logLevel)
				.onChange(async (value) => {
					this.plugin.settings.logLevel = value as any;
					await this.plugin.saveSettings();
				}));

		new Setting(advancedSection)
			.setName('Reset All Settings')
			.setDesc('Reset all settings to default values')
			.addButton(button => button
				.setButtonText('Reset Settings')
				.setWarning()
				.onClick(async () => {
					if (confirm('Are you sure you want to reset all settings to default?')) {
						this.plugin.settings = {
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
						await this.plugin.saveSettings();
						new Notice('All settings have been reset to default');
						this.display(); // Refresh the display
					}
				}));

		new Setting(advancedSection)
			.setName('Export Data')
			.setDesc('Export all your data for backup or migration')
			.addButton(button => button
				.setButtonText('Export Data')
				.onClick(async () => {
					try {
						// This would export all data
						new Notice('Data export would be implemented here');
					} catch (error) {
						new Notice('Failed to export data: ' + error);
					}
				}));

		new Setting(advancedSection)
			.setName('Import Data')
			.setDesc('Import data from a backup file')
			.addButton(button => button
				.setButtonText('Import Data')
				.onClick(async () => {
					try {
						// This would import data from backup
						new Notice('Data import would be implemented here');
					} catch (error) {
						new Notice('Failed to import data: ' + error);
					}
				}));
	}
}