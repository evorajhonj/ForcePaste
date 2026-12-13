/**
 * ForcePaste Animated Tutorial
 * Displays an interactive tutorial for first-time users
 */

class ForcePasteTutorial {
    constructor() {
        this.currentStep = 0;
        this.currentTarget = null;
        this.currentPosition = null;
        this.scrollUpdateTimeout = null;
        this.tutorialSteps = [
            {
                title: "Welcome to ForcePaste!",
                text: "Let's take a quick tour to get you started.",
                target: null,
                position: 'center',
                action: null
            },
            {
                title: "Navigation Tabs",
                text: "Use these tabs to switch between <strong>Settings</strong>, <strong>Snippets</strong>, and <strong>Shortcuts</strong>.",
                target: '.tab-bar',
                position: 'bottom',
                action: null
            },
            {
                title: "Typing Settings",
                text: "Adjust your typing speed and delays. Settings auto-save as you change them.",
                target: '#panel-settings',
                position: 'bottom',
                action: () => {
                    const settingsTab = document.querySelector('.tab[data-tab="settings"]');
                    if (settingsTab) settingsTab.click();
                }
            },
            {
                title: "Snippets Tab",
                text: "Store frequently used text for quick access.",
                target: '.tab[data-tab="snippets"]',
                position: 'bottom',
                action: () => {
                    const snippetsTab = document.querySelector('.tab[data-tab="snippets"]');
                    if (snippetsTab) snippetsTab.click();
                }
            },
            {
                title: "Keyboard Shortcuts",
                text: "View all available shortcuts here.",
                target: '.tab[data-tab="shortcuts"]',
                position: 'bottom',
                action: () => {
                    const shortcutsTab = document.querySelector('.tab[data-tab="shortcuts"]');
                    if (shortcutsTab) shortcutsTab.click();
                }
            },
            {
                title: "Theme Toggle",
                text: "Switch between light and dark themes.",
                target: '#themeSwitch',
                position: 'bottom',
                action: null
            },
            {
                title: "All Set!",
                text: "Press <strong>Alt+P</strong> on any webpage to open the quick action menu. Enjoy!",
                target: null,
                position: 'center',
                action: () => {
                    chrome.storage.sync.set({ tutorialComplete: true });
                }
            }
        ];

        // Overlay elements
        this.overlay = null;
        this.tooltip = null;

        // Bind methods
        this.nextStep = this.nextStep.bind(this);
        this.prevStep = this.prevStep.bind(this);
        this.skipTutorial = this.skipTutorial.bind(this);
        this.highlightElement = this.highlightElement.bind(this);
        this.updatePositionOnScroll = this.updatePositionOnScroll.bind(this);
    }

    /**
     * Check if tutorial should be shown
     */
    checkTutorialStatus() {
        return new Promise(resolve => {
            chrome.storage.sync.get({ tutorialComplete: false, firstLaunch: true }, (items) => {
                if (!items.tutorialComplete || items.firstLaunch) {
                    // Mark first launch as completed for future
                    chrome.storage.sync.set({ firstLaunch: false });
                    resolve(true);
                } else {
                    resolve(false);
                }
            });
        });
    }

    /**
     * Initialize tutorial
     */
    async init() {
        const shouldShow = await this.checkTutorialStatus();
        if (shouldShow) {
            // Give the UI a moment to settle before showing tutorial
            setTimeout(() => {
                this.createTutorialElements();
                this.showStep(0);
            }, 500);
        }
    }

    /**
     * Create tutorial overlay and tooltip
     */
    createTutorialElements() {
        // Create overlay
        this.overlay = document.createElement('div');
        this.overlay.className = 'tutorial-overlay';
        document.body.appendChild(this.overlay);

        // Create tooltip
        this.tooltip = document.createElement('div');
        this.tooltip.className = 'tutorial-tooltip';

        // Create progress indicator
        this.progressContainer = document.createElement('div');
        this.progressContainer.className = 'tutorial-progress';
        this.progressBar = document.createElement('div');
        this.progressBar.className = 'tutorial-progress-bar';
        this.progressContainer.appendChild(this.progressBar);
        this.tooltip.appendChild(this.progressContainer);

        // Create tooltip content
        const tooltipContent = document.createElement('div');
        tooltipContent.className = 'tutorial-tooltip-content';
        this.tooltip.appendChild(tooltipContent);

        // Create step counter
        this.stepCounter = document.createElement('div');
        this.stepCounter.className = 'tutorial-step-counter';
        tooltipContent.appendChild(this.stepCounter);

        // Create tooltip title
        this.tooltipTitle = document.createElement('h3');
        this.tooltipTitle.className = 'tutorial-tooltip-title';
        tooltipContent.appendChild(this.tooltipTitle);

        // Create tooltip text
        this.tooltipText = document.createElement('div');
        this.tooltipText.className = 'tutorial-tooltip-text';
        tooltipContent.appendChild(this.tooltipText);

        // Create tooltip buttons
        const tooltipButtons = document.createElement('div');
        tooltipButtons.className = 'tutorial-tooltip-buttons';
        tooltipContent.appendChild(tooltipButtons);

        // Previous button
        this.prevButton = document.createElement('button');
        this.prevButton.textContent = 'Prev';
        this.prevButton.className = 'tutorial-btn tutorial-btn-secondary';
        this.prevButton.addEventListener('click', this.prevStep);
        tooltipButtons.appendChild(this.prevButton);

        // Skip button
        this.skipButton = document.createElement('button');
        this.skipButton.textContent = 'Skip';
        this.skipButton.className = 'tutorial-btn tutorial-btn-text';
        this.skipButton.addEventListener('click', this.skipTutorial);
        tooltipButtons.appendChild(this.skipButton);

        // Next button
        this.nextButton = document.createElement('button');
        this.nextButton.textContent = 'Next';
        this.nextButton.className = 'tutorial-btn tutorial-btn-primary';
        this.nextButton.addEventListener('click', this.nextStep);
        tooltipButtons.appendChild(this.nextButton);

        // Add tooltip to body
        document.body.appendChild(this.tooltip);

        // Note: Removed complex scroll handling - keeping it simple

        // Add styles
        this.addTutorialStyles();
    }

    /**
     * Add tutorial-specific styles
     */
    addTutorialStyles() {
        const styleElement = document.createElement('style');
        styleElement.textContent = `
            .tutorial-overlay {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0, 0, 0, 0.4);
                z-index: 10000;
                pointer-events: none;
                transition: all 0.3s ease;
            }

            .tutorial-highlight {
                position: absolute;
                box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.6);
                border-radius: 4px;
                z-index: 10001;
                pointer-events: none;
                transition: all 0.2s ease;
                border: 2px solid #3b82f6;
                animation: highlight-appear 0.3s ease;
            }

            @keyframes highlight-appear {
                0% {
                    opacity: 0;
                    border-width: 0;
                }
                100% {
                    opacity: 1;
                    border-width: 2px;
                }
            }

            .tutorial-highlight.snippet-highlight {
                border-radius: 8px;
                margin: -3px;
                border: 3px solid rgba(59, 130, 246, 0.6);
                box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.75), 0 0 20px rgba(59, 130, 246, 0.3);
            }

            .highlight-pulse {
                animation: highlight-pulse 2s infinite ease-in-out;
                box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.6);
                border: 3px solid #3b82f6;
            }

            @keyframes highlight-pulse {
                0% { 
                    border-color: #3b82f6;
                    border-width: 2px;
                }
                50% { 
                    border-color: #1d4ed8;
                    border-width: 3px;
                }
                100% { 
                    border-color: #3b82f6;
                    border-width: 2px;
                }
            }

            .tutorial-tooltip {
                position: fixed;
                z-index: 10002;
                width: 220px;
                max-width: 80vw;
                background: white;
                border-radius: 8px;
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
                transition: all 0.3s ease;
                animation: tooltip-appear 0.4s ease;
                max-height: 80vh;
                overflow-y: auto;
                scrollbar-width: none;
                -ms-overflow-style: none;
                font-size: 13px;
                border: 1px solid rgba(0, 0, 0, 0.1);
            }

            .tutorial-tooltip::-webkit-scrollbar {
                display: none;
            }

            @keyframes tooltip-appear {
                0% { 
                    opacity: 0; 
                    transform: translateY(10px);
                }
                100% { 
                    opacity: 1; 
                    transform: translateY(0);
                }
            }

            .tutorial-tooltip::after {
                content: '';
                position: absolute;
                width: 12px;
                height: 12px;
                background: inherit;
                transform: rotate(45deg);
                z-index: 10003;
                border: inherit;
                filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.1));
            }

            .tutorial-tooltip.position-right::after {
                top: 50%;
                left: -6px;
                margin-top: -6px;
                box-shadow: -3px 3px 6px rgba(0, 0, 0, 0.1);
            }

            .tutorial-tooltip.position-left::after {
                top: 50%;
                right: -6px;
                margin-top: -6px;
                box-shadow: 3px -3px 6px rgba(0, 0, 0, 0.1);
            }

            .tutorial-tooltip.position-top::after {
                bottom: -6px;
                left: 50%;
                margin-left: -6px;
                box-shadow: 3px 3px 6px rgba(0, 0, 0, 0.1);
            }

            .tutorial-tooltip.position-bottom::after {
                top: -6px;
                left: 50%;
                margin-left: -6px;
                box-shadow: -3px -3px 6px rgba(0, 0, 0, 0.1);
            }

            .tutorial-tooltip.position-center::after {
                display: none;
            }            .tutorial-tooltip-content {
                padding: 12px;
            }

            .tutorial-step-counter {
                font-size: 10px;
                color: #94a3b8;
                text-transform: uppercase;
                letter-spacing: 0.3px;
                margin-bottom: 4px;
                font-weight: 500;
            }

            .tutorial-tooltip-title {
                margin: 0 0 6px 0;
                font-size: 14px;
                font-weight: 600;
                color: #1a1a1a;
                line-height: 1.3;
            }

            .tutorial-tooltip-text {
                margin-bottom: 10px;
                color: #4a4a4a;
                line-height: 1.4;
                font-size: 12px;
            }

            .tutorial-tooltip-buttons {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 8px;
            }

            .tutorial-btn {
                padding: 6px 12px;
                border: none;
                border-radius: 4px;
                cursor: pointer;
                font-weight: 500;
                transition: all 0.2s ease;
                font-size: 11px;
                min-width: 50px;
                position: relative;
            }

            .tutorial-btn:hover {
                opacity: 0.9;
            }

            .tutorial-btn:active {
                transform: scale(0.98);
            }

            .tutorial-btn:focus {
                outline: 2px solid rgba(59, 130, 246, 0.5);
                outline-offset: 1px;
            }

            .tutorial-btn-primary {
                background: #3b82f6;
                color: white;
            }

            .tutorial-btn-primary:hover {
                background: #2563eb;
            }

            .tutorial-btn-secondary {
                background: #f8fafc;
                color: #475569;
                border: 1px solid #e2e8f0;
            }

            .tutorial-btn-secondary:hover {
                background: #f1f5f9;
                border-color: #cbd5e1;
            }

            .tutorial-btn-text {
                background: transparent;
                color: #64748b;
                padding: 8px 12px;
            }

            .tutorial-btn-text:hover {
                background: rgba(148, 163, 184, 0.1);
                color: #475569;
            }

            /* Dark theme support */
            [data-theme="dark"] .tutorial-overlay {
                background: rgba(0, 0, 0, 0.5);
            }

            [data-theme="dark"] .tutorial-tooltip {
                background: #1e293b;
                border: 1px solid rgba(148, 163, 184, 0.2);
                box-shadow: 0 10px 25px rgba(0, 0, 0, 0.5),
                           0 0 0 1px rgba(148, 163, 184, 0.1);
            }

            [data-theme="dark"] .tutorial-tooltip::after {
                background: #1e293b;
                border: inherit;
            }

            [data-theme="dark"] .tutorial-tooltip-title {
                color: #f1f5f9;
            }

            [data-theme="dark"] .tutorial-tooltip-text {
                color: #cbd5e1;
            }

            [data-theme="dark"] .tutorial-step-counter {
                color: #64748b;
            }

            [data-theme="dark"] .tutorial-btn-secondary {
                background: #334155;
                color: #e2e8f0;
                border: 1px solid #475569;
            }

            [data-theme="dark"] .tutorial-btn-secondary:hover {
                background: #475569;
                border-color: #64748b;
            }

            [data-theme="dark"] .tutorial-btn-text {
                color: #94a3b8;
            }

            [data-theme="dark"] .tutorial-btn-text:hover {
                background: rgba(148, 163, 184, 0.2);
                color: #cbd5e1;
            }

            [data-theme="dark"] .tutorial-highlight {
                box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.7);
                border: 2px solid #60a5fa;
            }

            [data-theme="dark"] .highlight-pulse {
                box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.7);
                border: 3px solid #60a5fa;
            }

            /* Compact mode for very small popups */
            .tutorial-tooltip.compact-mode {
                position: fixed !important;
                box-sizing: border-box;
                width: calc(100vw - 16px) !important;
                margin: 8px;
                border-radius: 8px;
            }

            .tutorial-tooltip.compact-mode .tutorial-tooltip-content {
                padding: 12px;
            }

            .tutorial-tooltip.compact-mode .tutorial-tooltip-title {
                font-size: 16px;
                margin-bottom: 6px;
            }

            .tutorial-tooltip.compact-mode .tutorial-tooltip-text {
                font-size: 13px;
                margin-bottom: 12px;
                line-height: 1.4;
            }

            .tutorial-tooltip.compact-mode .tutorial-btn {
                padding: 8px 12px;
                font-size: 12px;
                min-width: 50px;
            }

            .tutorial-tooltip.compact-mode::after {
                display: none;
            }

            /* Progress indicator */
            .tutorial-progress {
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                height: 2px;
                background: rgba(203, 213, 225, 0.3);
                border-radius: 8px 8px 0 0;
                overflow: hidden;
            }

            .tutorial-progress-bar {
                height: 100%;
                background: #3b82f6;
                transition: width 0.3s ease;
                border-radius: inherit;
            }
        `;
        document.head.appendChild(styleElement);
    }

    /**
     * Update tooltip and highlight positions when scrolling occurs
     */
    updatePositionOnScroll() {
        // Debounce scroll updates to avoid performance issues
        if (this.scrollUpdateTimeout) {
            clearTimeout(this.scrollUpdateTimeout);
        }
        
        this.scrollUpdateTimeout = setTimeout(() => {
            // Only update if we have an active target and are not in compact mode
            if (this.currentTarget && this.currentPosition && !this.tooltip.classList.contains('compact-mode')) {
                // Re-highlight the current element to update positions
                this.highlightElement(this.currentTarget, this.currentPosition);
            }
        }, 16); // ~60fps for smooth updates
    }

    /**
     * Show tutorial step
     * @param {number} index Step index
     */
    showStep(index) {
        this.currentStep = index;
        const step = this.tutorialSteps[index];

        // Update tooltip content
        this.stepCounter.textContent = `Step ${index + 1} of ${this.tutorialSteps.length}`;
        this.tooltipTitle.textContent = step.title;
        this.tooltipText.innerHTML = step.text;

        // Update progress indicator
        const progress = ((index + 1) / this.tutorialSteps.length) * 100;
        this.progressBar.style.width = progress + '%';

        // Update buttons
        this.prevButton.style.display = index === 0 ? 'none' : 'block';
        this.nextButton.textContent = index === this.tutorialSteps.length - 1 ? 'Finish' : 'Next';

        // Run step action if exists (like scrolling elements into view)
        if (step.action) {
            step.action();
        }

        // Removed auto-scrolling for typing settings step to prevent unwanted scrolling

        // Make the overlay fully transparent for the settings and snippet steps
        if (index >= 1 && index <= 4) {
            // These are settings and snippet steps - make overlay more transparent
            this.overlay.style.background = 'rgba(0, 0, 0, 0.3)';
        } else {
            // Other steps - use normal overlay opacity
            this.overlay.style.background = 'rgba(0, 0, 0, 0.5)';
        }

        // Check if we're in a very small popup and adjust
        if (window.innerWidth < 300 || window.innerHeight < 300) {
            // For very small popups, position tooltip in center and make it fill most of the space
            this.tooltip.style.top = '10px';
            this.tooltip.style.left = '10px';
            this.tooltip.style.width = (window.innerWidth - 20) + 'px';
            this.tooltip.style.maxHeight = (window.innerHeight - 20) + 'px';
            this.tooltip.classList.add('compact-mode');
        } else {
            // Normal positioning for regular sized popups
            this.tooltip.classList.remove('compact-mode');
            this.tooltip.style.width = '';
            this.tooltip.style.maxHeight = '';
            this.highlightElement(step.target, step.position);
        }
    }

    /**
     * Highlight an element and position tooltip
     * @param {string|null} selector Element selector
     * @param {string} position Tooltip position (top, right, bottom, left, center)
     */
    highlightElement(selector, position) {
        // Store current target and position for scroll updates
        this.currentTarget = selector;
        this.currentPosition = position;
        
        // Remove any existing highlight
        const existingHighlight = document.querySelector('.tutorial-highlight');
        if (existingHighlight) {
            existingHighlight.remove();
        }

        // Get the popup dimensions
        const popupWidth = window.innerWidth;
        const popupHeight = window.innerHeight;
        const tooltipWidth = Math.min(240, popupWidth * 0.8); // Adaptive width based on popup size
        const tooltipHalfWidth = tooltipWidth / 2;
        const tooltipHeight = 150; // Reduced estimated average height
        const tooltipHalfHeight = tooltipHeight / 2;
        const padding = 10; // Reduced padding from edges for smaller spaces

        if (!selector || position === 'center') {
            // Center the tooltip if no target or explicitly using center position
            this.tooltip.className = 'tutorial-tooltip position-center';

            if (!selector) {
                // Full center of screen for welcome/finish steps
                this.tooltip.style.top = '50%';
                this.tooltip.style.left = '50%';
                this.tooltip.style.transform = 'translate(-50%, -50%)';
            } else {
                // For elements with center position, position tooltip directly over the element
                // with a slight offset to ensure it doesn't completely cover the element
                this.tooltip.style.top = (rect.top - tooltipHeight - 10) + 'px';
                this.tooltip.style.left = (rect.left + rect.width/2 - tooltipWidth/2) + 'px';
                this.tooltip.style.transform = 'none';

                // Ensure tooltip stays within viewport
                if (parseFloat(this.tooltip.style.top) < 10) {
                    // If not enough space above, position below
                    this.tooltip.style.top = (rect.bottom + 10) + 'px';
                }

                if (parseFloat(this.tooltip.style.left) < 10) {
                    this.tooltip.style.left = '10px';
                }

                if (parseFloat(this.tooltip.style.left) + tooltipWidth > popupWidth - 10) {
                    this.tooltip.style.left = (popupWidth - tooltipWidth - 10) + 'px';
                }
            }

            this.tooltip.style.right = 'auto';
            this.tooltip.style.bottom = 'auto';
            return;
        }

        // Find target element with better fallback selectors
        let targetElement = document.querySelector(selector);
        
        // If primary selector fails, try smart fallback strategies
        if (!targetElement && selector.includes(',')) {
            // Handle multiple selectors separated by commas
            const selectors = selector.split(',').map(s => s.trim());
            for (const fallbackSelector of selectors) {
                targetElement = document.querySelector(fallbackSelector);
                if (targetElement) {
                    console.log(`Found target using fallback selector: ${fallbackSelector}`);
                    break;
                }
            }
        }
        
        // Additional fallbacks for common cases
        if (!targetElement) {
            if (selector.includes('card') || selector.includes('setting')) {
                const fallbacks = ['.setting-item', '.panel', '.settings', '.form-group'];
                for (const fallback of fallbacks) {
                    targetElement = document.querySelector(fallback);
                    if (targetElement) break;
                }
            } else if (selector.includes('save') || selector.includes('Save')) {
                // Look for save buttons by text content
                const buttons = document.querySelectorAll('button, .btn, [type="submit"]');
                for (const btn of buttons) {
                    if (btn.textContent.toLowerCase().includes('save') || 
                        btn.value?.toLowerCase().includes('save') ||
                        btn.id?.toLowerCase().includes('save')) {
                        targetElement = btn;
                        break;
                    }
                }
            } else if (selector.includes('snippet') || selector.includes('new')) {
                // Look for snippet/new buttons by text content or attributes
                const buttons = document.querySelectorAll('button, .btn, [type="button"]');
                for (const btn of buttons) {
                    const text = btn.textContent.toLowerCase();
                    const id = btn.id?.toLowerCase() || '';
                    const className = btn.className?.toLowerCase() || '';
                    if (text.includes('new') || text.includes('add') || text.includes('snippet') ||
                        id.includes('snippet') || className.includes('snippet') ||
                        id.includes('new') || className.includes('new')) {
                        targetElement = btn;
                        break;
                    }
                }
            } else if (selector.includes('button')) {
                const fallbacks = ['button', '.btn', '[type="submit"]', '[type="button"]'];
                for (const fallback of fallbacks) {
                    targetElement = document.querySelector(fallback);
                    if (targetElement) break;
                }
            }
        }
        
        if (!targetElement) {
            console.error(`Tutorial target not found: ${selector}`);
            console.log('Available .setting-item elements:', document.querySelectorAll('.setting-item').length);
            console.log('Body classes:', document.body.className);
            console.log('Document ready state:', document.readyState);
            console.log('All setting items:', Array.from(document.querySelectorAll('.setting-item')).map(el => {
                return {
                    tagName: el.tagName,
                    className: el.className,
                    id: el.id,
                    visible: el.offsetHeight > 0 && el.offsetWidth > 0
                };
            }));
            
            // Try to continue tutorial by skipping this step
            console.log('Attempting to skip problematic step...');
            setTimeout(() => {
                this.nextStep();
            }, 1000);
            return;
        }

        // Get element position
        let rect = targetElement.getBoundingClientRect();
        
        // For range inputs, expand to include the parent setting-item
        if (targetElement.type === 'range' && targetElement.closest('.setting-item')) {
            rect = targetElement.closest('.setting-item').getBoundingClientRect();
        }

        // Create enhanced rectangle for better visibility
        const enhancedRect = {
            top: Math.max(0, rect.top - 2),
            left: Math.max(0, rect.left - 2),
            width: rect.width + 4,
            height: rect.height + 4
        };

        // Check if element is visible in viewport - only scroll if completely hidden
        const isVisible = rect.top >= 0 && rect.left >= 0 && 
                         rect.bottom <= window.innerHeight && 
                         rect.right <= window.innerWidth;
        
        // Only scroll if element is completely out of view (but not for snippet library to prevent unwanted scrolling)
        const isSnippetLibrary = selector && (selector.includes('nth-of-type(2)') || selector.includes('last-of-type'));
        if (!isVisible && targetElement.scrollIntoView && !isSnippetLibrary) {
            targetElement.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
            // Update rect after scrolling
            rect = targetElement.getBoundingClientRect();
        }

        // Special case handling for specific elements that might be problematic
        if (selector === '#snippet-list') {
            // For snippet list, always use top position to avoid overlapping
            position = 'top';

            // If top doesn't have space, use bottom as fallback
            if (rect.top < tooltipHeight + padding * 2) {
                position = 'bottom';
            }
        }

        // Special handling for typing settings elements - always use 'top' position to avoid covering indicators
        if (selector === '#typing-speed' || selector === '#min-delay' || selector === '#max-delay' || selector === '.delay-settings-group') {
            // Force top position for all range controls to avoid covering value indicators
            position = 'top';
            
            // For delay settings group, create a highlight that encompasses both inputs
            if (selector === '.delay-settings-group') {
                const minDelay = document.querySelector('#min-delay');
                const maxDelay = document.querySelector('#max-delay');
                if (minDelay && maxDelay) {
                    // Create a highlight that encompasses both inputs
                    const minRect = minDelay.getBoundingClientRect();
                    const maxRect = maxDelay.getBoundingClientRect();

                    // Adjust the original rect to cover both elements
                    enhancedRect.top = Math.min(minRect.top, maxRect.top) - 4;
                    enhancedRect.left = Math.min(minRect.left, maxRect.left) - 4;
                    enhancedRect.width = Math.max(minRect.right, maxRect.right) - enhancedRect.left + 8;
                    enhancedRect.height = Math.max(minRect.bottom, maxRect.bottom) - enhancedRect.top + 8;
                }
            }
            
            // Only auto-adjust if there's truly no space above (less than 80px to account for tooltip)
            if (rect.top < 80) {
                // If not enough space above, position to the side instead of below to avoid covering indicators
                if (rect.left > popupWidth / 2) {
                    position = 'left';
                } else {
                    position = 'right';
                }
            }
        }

        // For settings section as a whole, use bottom position
        if (selector === '.setting-item:first-of-type' || selector === '#panel-settings') {
            position = 'bottom';
        }

        // Create highlight with proper z-index and positioning
        const highlight = document.createElement('div');
        highlight.className = 'tutorial-highlight';

        highlight.style.top = enhancedRect.top + 'px';
        highlight.style.left = enhancedRect.left + 'px';
        highlight.style.width = enhancedRect.width + 'px';
        highlight.style.height = enhancedRect.height + 'px';

        // Add pulsing effect for settings fields to draw more attention
        if (selector === '#typing-speed' || selector === '#min-delay' || selector === '#max-delay' || selector === '#panel-settings') {
            highlight.classList.add('highlight-pulse');
        }

        // Add special class for snippet area to handle its unique shape
        if (selector === '#snippet-list') {
            highlight.classList.add('snippet-highlight');
        }

        document.body.appendChild(highlight);

        // Position tooltip
        this.tooltip.className = `tutorial-tooltip position-${position}`;

        // Clear all positioning first
        this.tooltip.style.top = 'auto';
        this.tooltip.style.left = 'auto';
        this.tooltip.style.right = 'auto';
        this.tooltip.style.bottom = 'auto';
        this.tooltip.style.transform = 'none';

        // Calculate safe positions
        switch (position) {
            case 'top':
                // Position above the element
                if (rect.top > tooltipHeight + padding) {
                    // Enough space above
                    this.tooltip.style.bottom = (popupHeight - rect.top + padding) + 'px';
                    // Center horizontally but ensure it stays within popup
                    const leftPos = Math.max(padding, Math.min(popupWidth - tooltipWidth - padding, rect.left + (rect.width / 2) - tooltipHalfWidth));
                    this.tooltip.style.left = leftPos + 'px';
                } else {
                    // Not enough space above, switch to bottom
                    position = 'bottom';
                    this.tooltip.className = `tutorial-tooltip position-bottom`;
                    this.tooltip.style.top = (rect.bottom + padding) + 'px';
                    const leftPos = Math.max(padding, Math.min(popupWidth - tooltipWidth - padding, rect.left + (rect.width / 2) - tooltipHalfWidth));
                    this.tooltip.style.left = leftPos + 'px';
                }
                break;

            case 'right':
                // Position to the right
                if (rect.right + tooltipWidth + padding < popupWidth) {
                    // Enough space to the right
                    this.tooltip.style.left = (rect.right + padding) + 'px';
                    // Center vertically but ensure it stays within popup
                    const topPos = Math.max(padding, Math.min(popupHeight - tooltipHeight - padding, rect.top + (rect.height / 2) - tooltipHalfHeight));
                    this.tooltip.style.top = topPos + 'px';
                } else {
                    // Not enough space to the right, switch to left
                    position = 'left';
                    this.tooltip.className = `tutorial-tooltip position-left`;
                    this.tooltip.style.right = (popupWidth - rect.left + padding) + 'px';
                    const topPos = Math.max(padding, Math.min(popupHeight - tooltipHeight - padding, rect.top + (rect.height / 2) - tooltipHalfHeight));
                    this.tooltip.style.top = topPos + 'px';
                }
                break;

            case 'bottom':
                // Position below the element
                if (rect.bottom + tooltipHeight + padding < popupHeight) {
                    // Enough space below
                    this.tooltip.style.top = (rect.bottom + padding) + 'px';
                    // Center horizontally but ensure it stays within popup
                    const leftPos = Math.max(padding, Math.min(popupWidth - tooltipWidth - padding, rect.left + (rect.width / 2) - tooltipHalfWidth));
                    this.tooltip.style.left = leftPos + 'px';
                } else {
                    // Not enough space below, switch to top
                    position = 'top';
                    this.tooltip.className = `tutorial-tooltip position-top`;
                    this.tooltip.style.bottom = (popupHeight - rect.top + padding) + 'px';
                    const leftPos = Math.max(padding, Math.min(popupWidth - tooltipWidth - padding, rect.left + (rect.width / 2) - tooltipHalfWidth));
                    this.tooltip.style.left = leftPos + 'px';
                }
                break;

            case 'left':
                // Position to the left
                if (rect.left > tooltipWidth + padding) {
                    // Enough space to the left
                    this.tooltip.style.right = (popupWidth - rect.left + padding) + 'px';
                    // Center vertically but ensure it stays within popup
                    const topPos = Math.max(padding, Math.min(popupHeight - tooltipHeight - padding, rect.top + (rect.height / 2) - tooltipHalfHeight));
                    this.tooltip.style.top = topPos + 'px';
                } else if (rect.top > tooltipHeight + padding) {
                    // Try positioning above if there's not enough space on left
                    position = 'top';
                    this.tooltip.className = `tutorial-tooltip position-top`;
                    this.tooltip.style.bottom = (popupHeight - rect.top + padding) + 'px';
                    const leftPos = Math.max(padding, Math.min(popupWidth - tooltipWidth - padding, rect.left + (rect.width / 2) - tooltipHalfWidth));
                    this.tooltip.style.left = leftPos + 'px';
                } else {
                    // Default to right if neither left nor top have enough space
                    position = 'right';
                    this.tooltip.className = `tutorial-tooltip position-right`;
                    this.tooltip.style.left = (rect.right + padding) + 'px';
                    const topPos = Math.max(padding, Math.min(popupHeight - tooltipHeight - padding, rect.top + (rect.height / 2) - tooltipHalfHeight));
                    this.tooltip.style.top = topPos + 'px';
                }
                break;
        }        // Ensure tooltip is within viewport (less aggressive to preserve positioning intent)
        const tooltipRect = this.tooltip.getBoundingClientRect();

        // Only adjust if significantly outside viewport to preserve positioning for range controls
        if (tooltipRect.top < 5) {
            this.tooltip.style.top = '5px';
        }

        if (tooltipRect.bottom > window.innerHeight - 5) {
            // For range controls positioned on top, avoid moving them down as it would cover indicators
            if (selector === '#typing-speed' || selector === '#min-delay' || selector === '#max-delay') {
                // Keep above position even if it clips slightly
                if (tooltipRect.bottom > window.innerHeight + 10) {
                    this.tooltip.style.top = (window.innerHeight - tooltipRect.height - 5) + 'px';
                }
            } else {
                this.tooltip.style.top = (window.innerHeight - tooltipRect.height - 5) + 'px';
            }
        }

        if (tooltipRect.left < 5) {
            this.tooltip.style.left = '5px';
        }

        if (tooltipRect.right > window.innerWidth - 5) {
            this.tooltip.style.left = (window.innerWidth - tooltipRect.width - 5) + 'px';
        }

        // Double-check for overlaps with other significant UI elements
        if (this.currentStep === 4) { // The snippet list step (now step 4 after consolidation)
            // Ensure extra space is provided
            if (position === 'left' || position === 'right') {
                // Add more space between the tooltip and the highlighted element
                if (position === 'left') {
                    this.tooltip.style.right = (parseInt(this.tooltip.style.right) + 5) + 'px';
                } else {
                    this.tooltip.style.left = (parseInt(this.tooltip.style.left) + 5) + 'px';
                }
            }
        }
    }

    /**
     * Go to next tutorial step
     */
    nextStep() {
        const nextIndex = this.currentStep + 1;

        // Run step action if exists
        const currentStep = this.tutorialSteps[this.currentStep];
        if (currentStep.action) {
            currentStep.action();

            // Allow a slight delay for any scrolling to complete
            setTimeout(() => {
                if (nextIndex >= this.tutorialSteps.length) {
                    this.completeTutorial();
                } else {
                    this.showStep(nextIndex);
                }
            }, 150);
        } else {
            // No action to wait for, proceed immediately
            if (nextIndex >= this.tutorialSteps.length) {
                this.completeTutorial();
            } else {
                this.showStep(nextIndex);
            }
        }
    }

    /**
     * Go to previous tutorial step
     */
    prevStep() {
        const prevIndex = this.currentStep - 1;
        if (prevIndex >= 0) {
            this.showStep(prevIndex);
        }
    }

    /**
     * Skip the tutorial
     */
    skipTutorial() {
        // Skip confirmation dialog for better UX
        this.completeTutorial();
    }

    /**
     * Complete and close the tutorial
     */
    completeTutorial() {
        // Clear current target and position
        this.currentTarget = null;
        this.currentPosition = null;
        
        // Clear any pending scroll update timeout
        if (this.scrollUpdateTimeout) {
            clearTimeout(this.scrollUpdateTimeout);
            this.scrollUpdateTimeout = null;
        }
        
        // Mark tutorial as complete
        chrome.storage.sync.set({ tutorialComplete: true });

        // Remove tutorial elements with animation
        this.tooltip.style.opacity = '0';
        this.tooltip.style.transform = 'translateY(20px)';
        this.overlay.style.opacity = '0';

        // Remove elements after animation completes
        setTimeout(() => {
            if (this.tooltip && this.tooltip.parentNode) {
                this.tooltip.parentNode.removeChild(this.tooltip);
            }
            if (this.overlay && this.overlay.parentNode) {
                this.overlay.parentNode.removeChild(this.overlay);
            }

            const highlight = document.querySelector('.tutorial-highlight');
            if (highlight) {
                highlight.remove();
            }
        }, 300);
    }

    /**
     * Reset tutorial status to show it again
     */
    static resetTutorial() {
        return new Promise(resolve => {
            chrome.storage.sync.set({ tutorialComplete: false }, resolve);
        });
    }
}

// Initialize tutorial when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    // Wait for the booting class to be removed and UI to stabilize
    const waitForUI = () => {
        if (document.body.classList.contains('booting')) {
            // Still booting, wait longer
            setTimeout(waitForUI, 100);
            return;
        }
        
        // UI is ready, wait a bit more for any animations to settle and verify elements exist
        setTimeout(() => {
            // Verify essential elements exist before starting tutorial
            const essentialElements = [
                '.setting-item',  // At least one setting item should exist
                '#typing-speed',  // Typing speed control
                '#min-delay',  // Min delay control  
                '#max-delay',  // Max delay control
                '.tab-bar'  // Tab navigation
            ];
            
            let allElementsFound = true;
            const missingElements = [];
            
            for (const selector of essentialElements) {
                if (!document.querySelector(selector)) {
                    allElementsFound = false;
                    missingElements.push(selector);
                }
            }
            
            if (!allElementsFound) {
                console.warn('Tutorial delayed: Missing essential elements:', missingElements);
                console.log('Retrying in 500ms...');
                setTimeout(() => {
                    const tutorial = new ForcePasteTutorial();
                    tutorial.init();
                }, 500);
                return;
            }
            
            console.log('All essential elements found, starting tutorial');
            const tutorial = new ForcePasteTutorial();
            tutorial.init();

            // Add reset tutorial option to the page (for testing)
            // Uncomment for testing
            /*
            const resetButton = document.createElement('button');
            resetButton.textContent = 'Reset Tutorial';
            resetButton.style.position = 'fixed';
            resetButton.style.bottom = '10px';
            resetButton.style.right = '10px';
            resetButton.addEventListener('click', async () => {
                await ForcePasteTutorial.resetTutorial();
                alert('Tutorial reset. It will show next time you open ForcePaste.');
            });
            document.body.appendChild(resetButton);
            */
        }, 200);
    };
    
    waitForUI();
});
