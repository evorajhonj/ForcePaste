// ForcePaste content script for keyboard shortcuts and compact popup menu
(function() {
    'use strict';

    // State variables
    let quickActionMenu = null;
    let menuOverlay = null;
    let activeElement = null;
    let currentFocusIndex = -1;
    let menuItems = [];
    let submenuVisible = false;
    let activeSubmenu = null;
    let snippetsCache = [];
    let extensionActive = true;
    let lastSnippetLoadAttempt = 0;
    let reconnectionAttempts = 0; // Track how many times we've tried to reconnect
    let reconnectInterval = null; // Store the reconnection interval ID
    let keepAliveInterval = null; // Store the keep-alive ping interval ID

    // Notification management functions
    function showNotification(message, type = 'info', duration = 3000) {
        const container = document.getElementById('tf-notification-container');
        if (!container) return;

        // Clear any existing notification
        hideNotification();

        // Create notification element
        const notification = document.createElement('div');
        notification.className = `tf-notification tf-notification-${type}`;
        notification.innerHTML = `
            <div class="tf-notification-content">
                <span class="tf-notification-icon">${getNotificationIcon(type)}</span>
                <span class="tf-notification-message">${message}</span>
            </div>
        `;

        container.appendChild(notification);
        container.style.display = 'block';

        // Auto-hide after duration (if duration > 0)
        if (duration > 0) {
            setTimeout(() => {
                hideNotification();
            }, duration);
        }
    }

    function hideNotification() {
        const container = document.getElementById('tf-notification-container');
        if (!container) return;

        container.innerHTML = '';
        container.style.display = 'none';
    }

    function getNotificationIcon(type) {
        const icons = {
            'success': '✅',
            'warning': '⚠️',
            'error': '❌',
            'info': 'ℹ️'
        };
        return icons[type] || icons['info'];
    }

    // Check if Chrome API is available
    function isChromeApiAvailable() {
        return typeof chrome !== 'undefined' &&
               chrome !== null &&
               typeof chrome.runtime !== 'undefined' &&
               chrome.runtime !== null &&
               typeof chrome.runtime.sendMessage === 'function';
    }

    // Check if we're on a file:// URL
    function isLocalFileUrl() {
        return window.location.protocol === 'file:';
    }
    
    // Get local file mode status
    function getLocalFileStatus() {
        // For file:// URLs, we need special handling
        if (isLocalFileUrl()) {
            return { 
                isLocalFile: true,
                needsPermission: true,
                message: "You're using ForcePaste on a local file. To enable full functionality, go to chrome://extensions and check 'Allow access to file URLs' for ForcePaste."
            };
        }
        return { isLocalFile: false, needsPermission: false };
    }

    // Check if extension context is still valid
    function isExtensionContextValid() {
        if (!isChromeApiAvailable()) {
            return false;
        }

        try {
            // Try to access chrome.runtime.id - if context is invalidated, this will be undefined
            return chrome.runtime && chrome.runtime.id !== undefined;
        } catch (e) {
            // Any error accessing runtime indicates invalidated context
            return false;
        }
    }

    // Safe message sending function with error handling and reconnection attempt
    function sendMessageSafely(message, callback) {
        // First, check if the extension context is still valid
        if (!isExtensionContextValid()) {
            console.warn('ForcePaste: Extension context is invalid');
            extensionActive = false;
            
            showStatusMessage('Extension updated. Please refresh the page.', 'warning', 5000);

            if (typeof callback === 'function') {
                callback({ error: 'Extension context invalidated' });
            }
            
            // Don't attempt reconnection if context is permanently invalid
            return;
        }
        
        if (!isChromeApiAvailable()) {
            console.warn('ForcePaste: Chrome API not available');
            extensionActive = false;

            // If there's a callback, call it with error
            if (typeof callback === 'function') {
                callback({ error: 'Chrome API not available' });
            }
            
            // Schedule a reconnection attempt after a short delay
            setTimeout(attemptReconnection, 1000);
            return;
        }

        try {
            chrome.runtime.sendMessage(message, response => {
                // Check for extension context invalidated error
                if (chrome.runtime.lastError) {
                    const errorMessage = chrome.runtime.lastError.message || 'Unknown error';
                    console.warn('ForcePaste:', chrome.runtime.lastError);
                    extensionActive = false;
                    
                    // For file:// URLs, provide more specific guidance
                    if (isLocalFileUrl()) {
                        console.info('ForcePaste: To use with local files, enable "Allow access to file URLs" in chrome://extensions');
                    }

                    if (typeof callback === 'function') {
                        callback({ error: chrome.runtime.lastError });
                    }
                    
                    // Handle different types of errors appropriately
                    if (errorMessage.includes('Extension context invalidated')) {
                        // Context invalidated - extension was reloaded/disabled
                        console.info('ForcePaste: Extension context invalidated. Extension may have been reloaded.');
                        showStatusMessage('Extension updated. Please refresh the page.', 'warning', 5000);
                        // Don't attempt reconnection as context is permanently invalid
                        return;
                    } else if (errorMessage.includes('Could not establish connection')) {
                        // Connection issue - attempt reconnection
                        setTimeout(attemptReconnection, 1000);
                    }
                    return;
                }

                // Success case - mark extension as active
                extensionActive = true;
                if (typeof callback === 'function') {
                    callback(response);
                }
            });
        } catch (e) {
            console.warn('ForcePaste: Error sending message', e);
            extensionActive = false;

            if (typeof callback === 'function') {
                callback({ error: e.message });
            }
            
            // Check if context is invalidated
            if (e.message && e.message.includes('Extension context invalidated')) {
                showStatusMessage('Extension updated. Please refresh the page.', 'warning', 5000);
            }
            
            // Only attempt reconnection for connection issues, not context invalidation
            if (!e.message || !e.message.includes('Extension context invalidated')) {
                setTimeout(attemptReconnection, 1000);
            }
        }
    }
    


    // Send keep-alive ping to prevent service worker termination
    function startKeepAlivePings() {
        // Clear any existing interval
        if (keepAliveInterval) {
            clearInterval(keepAliveInterval);
        }
        
        // Set new interval - ping every 20 seconds
        // This is slightly shorter than the background script's 25 second interval
        keepAliveInterval = setInterval(() => {
            // Only send pings if extension is active
            if (extensionActive && isChromeApiAvailable()) {
                try {
                    chrome.runtime.sendMessage({ action: 'keepAlive' }, response => {
                        if (chrome.runtime.lastError) {
                            // Check if extension context was invalidated
                            if (chrome.runtime.lastError.message && 
                                chrome.runtime.lastError.message.includes('Extension context invalidated')) {
                                console.log('ForcePaste: Extension context invalidated - stopping keep-alive pings');
                                
                                // Extension was reloaded/disabled, stop pings and reconnection attempts
                                if (keepAliveInterval) {
                                    clearInterval(keepAliveInterval);
                                    keepAliveInterval = null;
                                }
                                if (reconnectInterval) {
                                    clearInterval(reconnectInterval);
                                    reconnectInterval = null;
                                }
                                
                                extensionActive = false;
                                showStatusMessage('Extension reloaded. Please refresh this page.', 'info', 10000);
                                return;
                            }
                            
                            // Other errors - try to reconnect but don't spam
                            if (reconnectionAttempts < 5) {
                                console.warn('ForcePaste: Keep-alive ping failed, will attempt reconnection');
                                extensionActive = false;
                                attemptReconnection();
                            }
                        } else {
                            // Keep-alive successful
                            if (!extensionActive) {
                                console.log('ForcePaste: Extension reconnected via keep-alive ping');
                                extensionActive = true;
                                reconnectionAttempts = 0;
                                loadSnippets();
                                
                                // Exit fallback mode if necessary
                            }
                        }
                    });
                } catch (err) {
                    // Check if the error is due to extension context invalidation
                    if (err.message && err.message.includes('Extension context invalidated')) {
                        console.log('ForcePaste: Extension context invalidated (caught) - stopping keep-alive pings');
                        
                        // Extension was reloaded/disabled, stop pings and reconnection attempts
                        if (keepAliveInterval) {
                            clearInterval(keepAliveInterval);
                            keepAliveInterval = null;
                        }
                        if (reconnectInterval) {
                            clearInterval(reconnectInterval);
                            reconnectInterval = null;
                        }
                        
                        extensionActive = false;
                        showStatusMessage('Extension reloaded. Please refresh this page.', 'info', 10000);
                        return;
                    }
                    
                    // Other errors - try to reconnect but don't spam
                    if (reconnectionAttempts < 5) {
                        console.warn('ForcePaste: Error sending keep-alive ping, will attempt reconnection:', err);
                        extensionActive = false;
                    }
                }
            }
        }, 20000);
    }

    // Attempt to reconnect to the extension
    function attemptReconnection() {
        if (extensionActive) return; // Already reconnected
        
        // First check if the extension context is still valid
        if (!isExtensionContextValid()) {
            console.log('ForcePaste: Extension context is invalid - extension was likely reloaded or disabled');
            
            // Clear all intervals and stop reconnecting
            if (reconnectInterval) {
                clearInterval(reconnectInterval);
                reconnectInterval = null;
            }
            if (keepAliveInterval) {
                clearInterval(keepAliveInterval);
                keepAliveInterval = null;
            }
            
            // Show helpful message
            showStatusMessage('Extension context lost. Please refresh the page.', 'warning', 10000);
            return;
        }
        
        // Increment reconnection attempts counter
        reconnectionAttempts++;
        
        // Log with attempt number
        console.log(`ForcePaste: Attempting to reconnect... (Attempt ${reconnectionAttempts})`);
        
        // Check if we're on a file:// URL first
        if (isLocalFileUrl()) {
            console.info('ForcePaste: Local file detected. Please enable "Allow access to file URLs" in extension settings.');
        }
        

        
        // Check for extension context invalidation - stop trying if extension was reloaded/disabled
        if (reconnectionAttempts > 5) {
            console.log('ForcePaste: Too many failed reconnection attempts, stopping. Please refresh the page if extension was reloaded.');
            
            // Clear all intervals and stop reconnecting
            if (reconnectInterval) {
                clearInterval(reconnectInterval);
                reconnectInterval = null;
            }
            if (keepAliveInterval) {
                clearInterval(keepAliveInterval);
                keepAliveInterval = null;
            }
            
            // Show final message
            showStatusMessage('ForcePaste: Extension disconnected. Refresh page if needed.', 'warning', 10000);
            return;
        }
        
        // Send a simple ping message to check if context is valid again
        if (isChromeApiAvailable()) {
            try {
                chrome.runtime.sendMessage({ action: 'ping' }, response => {
                    if (chrome.runtime.lastError) {
                        // Check if this is an "Extension context invalidated" error
                        if (chrome.runtime.lastError.message && 
                            chrome.runtime.lastError.message.includes('Extension context invalidated')) {
                            console.log('ForcePaste: Extension context invalidated - stopping reconnection attempts');
                            
                            // Clear all intervals
                            if (reconnectInterval) {
                                clearInterval(reconnectInterval);
                                reconnectInterval = null;
                            }
                            if (keepAliveInterval) {
                                clearInterval(keepAliveInterval);
                                keepAliveInterval = null;
                            }
                            
                            extensionActive = false;
                            showStatusMessage('Extension reloaded. Please refresh this page.', 'info', 10000);
                            return;
                        }
                        
                        console.warn('ForcePaste: Reconnection failed, will retry later');
                        
                        // Exponential backoff with max of 30 seconds
                        const delay = Math.min(2000 * Math.pow(1.5, Math.min(reconnectionAttempts, 10) - 1), 30000);
                        
                        // Don't schedule another immediate reconnection if we have the reconnection interval
                        if (!reconnectInterval) {
                            setTimeout(attemptReconnection, delay);
                        }
                    } else {
                        console.log('ForcePaste: Reconnection successful');
                        extensionActive = true;
                        reconnectionAttempts = 0; // Reset counter
                        loadSnippets(); // Reload snippets after successful reconnection
                        
                        // If we were in fallback mode, disable it
                    }
                });
            } catch (e) {
                // Check if this is an "Extension context invalidated" error
                if (e.message && e.message.includes('Extension context invalidated')) {
                    console.log('ForcePaste: Extension context invalidated (caught) - stopping reconnection attempts');
                    
                    // Clear all intervals
                    if (reconnectInterval) {
                        clearInterval(reconnectInterval);
                        reconnectInterval = null;
                    }
                    if (keepAliveInterval) {
                        clearInterval(keepAliveInterval);
                        keepAliveInterval = null;
                    }
                    
                    extensionActive = false;
                    showStatusMessage('Extension reloaded. Please refresh this page.', 'info', 10000);
                    return;
                }
                
                console.warn('ForcePaste: Reconnection attempt failed', e);
                
                // Don't schedule another immediate reconnection if we have the reconnection interval
                if (!reconnectInterval) {
                    const delay = Math.min(2000 * Math.pow(1.5, Math.min(reconnectionAttempts, 10) - 1), 30000);
                    setTimeout(attemptReconnection, delay);
                }
            }
        } else {
            // Don't schedule another immediate reconnection if we have the reconnection interval
            if (!reconnectInterval) {
                const delay = Math.min(2000 * Math.pow(1.5, Math.min(reconnectionAttempts, 10) - 1), 30000);
                setTimeout(attemptReconnection, delay);
            }
        }
    }

    // Create compact popup menu in the DOM
    function createQuickActionMenu() {
        // Check if menu already exists and remove it to ensure fresh state
        const existingMenu = document.getElementById('tf-quick-action-menu');
        if (existingMenu) {
            existingMenu.remove();
        }
        
        const existingOverlay = document.querySelector('.tf-menu-overlay');
        if (existingOverlay) {
            existingOverlay.remove();
        }

        // Create overlay to detect clicks outside menu
        menuOverlay = document.createElement('div');
        menuOverlay.className = 'tf-menu-overlay';
        menuOverlay.addEventListener('mousedown', hideMenu);
        menuOverlay.addEventListener('contextmenu', (e) => e.preventDefault());
        document.body.appendChild(menuOverlay);

        // Create menu container
        const menu = document.createElement('div');
        menu.id = 'tf-quick-action-menu';
        menu.className = 'tf-popup-menu';
        menu.setAttribute('role', 'menu');
        menu.setAttribute('tabindex', '-1'); // Make sure menu container can receive focus
        menu.setAttribute('aria-label', 'ForcePaste Actions');

        // Add keyboard event listener directly to menu
        menu.addEventListener('keydown', handleKeyDown);

        // Create menu content
        const menuContent = document.createElement('div');
        menuContent.className = 'tf-popup-menu-content';

        // Create notification container
        const notificationContainer = document.createElement('div');
        notificationContainer.id = 'tf-notification-container';
        notificationContainer.className = 'tf-notification-container';
        notificationContainer.style.display = 'none'; // Hidden by default

        // Create menu items
        const menuItemsContainer = document.createElement('div');
        menuItemsContainer.className = 'tf-popup-menu-items';

        const actions = [
            { id: 'start-typing', text: 'Start typing', icon: '▶️', action: 'startTyping' },
            { id: 'stop-typing', text: 'Stop typing', icon: '⏹️', action: 'stopTyping' },
            { id: 'force-paste', text: 'Force paste', icon: '📋', action: 'forcePaste' },
            { id: 'type-by-snippet', text: 'Type by snippet', icon: '📝', hasSubmenu: true },
            { id: 'paste-by-snippet', text: 'Paste by snippet', icon: '📌', hasSubmenu: true }
        ];

        actions.forEach((action, index) => {
            const item = document.createElement('button');
            item.id = `tf-qa-${action.id}`;
            item.className = 'tf-popup-menu-item';
            item.setAttribute('role', 'menuitem');
            item.setAttribute('tabindex', index === 0 ? '0' : '-1'); // First item should be focusable
            if (action.hasSubmenu) {
                item.classList.add('tf-has-submenu');
                item.setAttribute('aria-haspopup', 'true');
            }

            const iconSpan = document.createElement('span');
            iconSpan.className = 'tf-icon';
            iconSpan.textContent = action.icon;
            iconSpan.setAttribute('aria-hidden', 'true');

            const textSpan = document.createElement('span');
            textSpan.textContent = action.text;

            item.appendChild(iconSpan);
            item.appendChild(textSpan);

            // Store the action for later use
            item.dataset.action = action.action || action.id;
            item.dataset.hasSubmenu = action.hasSubmenu || false;

            // Mouse events
            item.addEventListener('mousedown', (e) => {
                e.preventDefault(); // Prevent focus change
                e.stopPropagation();
                handleMenuItemActivation(item, index);
            });

            item.addEventListener('mouseover', () => {
                setFocusedMenuItem(index);
            });

            // Add keyboard event handlers
            item.addEventListener('focus', () => {
                // Update current focus index when an item receives focus directly
                currentFocusIndex = index;
                setFocusedMenuItem(index);
            });

            item.addEventListener('keydown', (e) => {
                // Handle Enter and Space for activation
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleMenuItemActivation(item, index);
                }

                // Let the main keydown handler handle navigation keys
            });

            menuItemsContainer.appendChild(item);
        });

        menuContent.appendChild(notificationContainer);
        menuContent.appendChild(menuItemsContainer);
        menu.appendChild(menuContent);
        document.body.appendChild(menu);

        // Cache menu items for keyboard navigation
        menuItems = Array.from(menuItemsContainer.querySelectorAll('.tf-popup-menu-item'));

        return menu;
    }

    // Set the currently focused menu item
    function setFocusedMenuItem(index) {
        // Remove focus from all items
        menuItems.forEach(item => {
            item.classList.remove('focused');
            item.setAttribute('tabindex', '-1'); // Make sure all items can receive focus
        });

        // Set focus to the current item
        if (index >= 0 && index < menuItems.length) {
            currentFocusIndex = index;
            const currentItem = menuItems[index];

            // Add visual focus class
            currentItem.classList.add('focused');

            // Set actual DOM focus
            currentItem.setAttribute('tabindex', '0');
            try {
                currentItem.focus({ preventScroll: true });
            } catch (e) {
                console.warn('ForcePaste: Failed to set focus', e);
            }

            // Handle submenu display on keyboard navigation
            if (currentItem.dataset.hasSubmenu === 'true') {
                showSubmenu(currentItem.id.replace('tf-qa-', ''), currentItem);
            } else if (activeSubmenu) {
                hideSubmenu();
            }
        }
    }    // Show the compact popup menu
    function showMenu(e) {
        console.log('ForcePaste: showMenu called');
        
        // Check if extension API is available first
        if (!isChromeApiAvailable()) {
            // Create menu first so we can show notifications
            if (!quickActionMenu) {
                quickActionMenu = createQuickActionMenu();
            }
            
            // Show menu and notifications
            menuOverlay.classList.add('show');
            quickActionMenu.classList.add('show');
            
            // Use a more helpful message for local files
            if (isLocalFileUrl()) {
                showNotification('ForcePaste needs permission to access local files. Please enable "Allow access to file URLs" in extension settings.', 'warning', 0);
            } else {
                showNotification('ForcePaste extension is not available. Please try refreshing the page.', 'error', 0);
            }
            return;
        }

        // Store the currently focused element to restore later
        activeElement = document.activeElement;

        // Create menu if it doesn't exist yet
        if (!quickActionMenu) {
            quickActionMenu = createQuickActionMenu();
        }

        // Position menu near cursor if event provided
        if (e && e.clientX && e.clientY) {
            // Ensure menu stays within viewport
            const menuWidth = 180; // From CSS
            const menuHeight = 220; // Estimated height
            const viewportWidth = window.innerWidth;
            const viewportHeight = window.innerHeight;

            // Initial position at cursor
            let left = e.clientX;
            let top = e.clientY;

            // Adjust if menu would go off-screen
            if (left + menuWidth > viewportWidth) {
                left = viewportWidth - menuWidth - 10;
            }

            if (top + menuHeight > viewportHeight) {
                top = viewportHeight - menuHeight - 10;
            }

            // Set position
            quickActionMenu.style.top = `${top}px`;
            quickActionMenu.style.left = `${left}px`;
            quickActionMenu.style.transform = 'none';
        } else {
            // Default to center if no event
            quickActionMenu.style.top = '50%';
            quickActionMenu.style.left = '50%';
            quickActionMenu.style.transform = 'translate(-50%, -50%)';
        }

        // Show menu
        menuOverlay.classList.add('show');
        quickActionMenu.classList.add('show');

        
        // Reset focus (with slight delay to ensure DOM is ready)
        currentFocusIndex = 0;
        setTimeout(() => {
            setFocusedMenuItem(currentFocusIndex);
        }, 10);

        // Prevent default browser behavior
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        
        // Check if extension is active before trying to load snippets
        if (!extensionActive) {
            // Try to reconnect first
            attemptReconnection();
            // Show a small notification that we're reconnecting
            showStatusMessage('Reconnecting to extension...', 'info');
        }
        
        // Preload snippets for faster submenu display
        loadSnippets();
    }

    // Hide the popup menu
    function hideMenu() {
        if (quickActionMenu) {
            quickActionMenu.classList.remove('show');
        }
        if (menuOverlay) {
            menuOverlay.classList.remove('show');
        }
        
        // Clear any active notifications when menu is hidden
        hideNotification();
        if (activeSubmenu) {
            activeSubmenu.remove();
            activeSubmenu = null;
        }
        submenuVisible = false;

        // Restore focus
        restoreFocus();
    }

    // Start a periodic reconnection loop
    function startReconnectionLoop() {
        // Clear any existing interval
        if (reconnectInterval) {
            clearInterval(reconnectInterval);
        }
        
        // Try to reconnect every 30 seconds
        reconnectInterval = setInterval(() => {
            if (!extensionActive) {
                attemptReconnection();
            } else {
                // If we're connected, we don't need this aggressive reconnection loop
                // The keep-alive pings will handle maintaining the connection
                clearInterval(reconnectInterval);
                reconnectInterval = null;
                
                // Make sure keep-alive pings are running
                startKeepAlivePings();
            }
        }, 30000);
    }

    // Preload snippets to avoid delay when opening submenu
    function loadSnippets() {
        // Only attempt to load snippets if extension is believed to be active
        // or we haven't tried in a while
        if (!extensionActive && Date.now() - lastSnippetLoadAttempt < 30000) {
            return; // Don't spam requests if we know extension is down
        }
        
        lastSnippetLoadAttempt = Date.now();
        
        // Try to load from extension first
        sendMessageSafely({ action: 'getSnippets' }, response => {
            if (response && !response.error && response.snippets) {
                snippetsCache = response.snippets;
                extensionActive = true; // Mark as active if we got a successful response
            }
        });
    }

    // Show submenu for snippet options
    function showSubmenu(actionId, parentItem) {
        // If extension is not active, don't try to show submenu
        if (!extensionActive) {
            const item = document.createElement('div');
            item.className = 'tf-popup-menu-item';
            item.textContent = 'Extension not available';
            item.style.color = '#ff0000';
            item.style.fontStyle = 'italic';
            return;
        }

        // Remove any existing submenu
        if (activeSubmenu) {
            activeSubmenu.remove();
        }

        // Create new submenu
        const submenu = document.createElement('div');
        submenu.className = 'tf-popup-submenu';
        submenu.id = `tf-submenu-${actionId}`;
        submenu.setAttribute('role', 'menu');

        // Position relative to parent item
        const rect = parentItem.getBoundingClientRect();
        submenu.style.top = `${rect.top}px`;

        // Check if we need to show submenu on the left
        const viewportWidth = window.innerWidth;
        if (rect.right + 180 > viewportWidth) { // 180px is submenu width
            submenu.style.left = 'auto';
            submenu.style.right = `${viewportWidth - rect.left + 2}px`;
        } else {
            submenu.style.left = `${rect.right + 2}px`;
        }

        // Add loading indicator
        const loadingItem = document.createElement('div');
        loadingItem.className = 'tf-popup-menu-item';
        loadingItem.textContent = 'Loading snippets...';
        loadingItem.style.fontStyle = 'italic';
        submenu.appendChild(loadingItem);

        document.body.appendChild(submenu);
        submenu.classList.add('show');
        activeSubmenu = submenu;
        submenuVisible = true;

        // Populate with snippets
        if (snippetsCache.length > 0) {
            // Remove loading indicator
            submenu.innerHTML = '';
            populateSubmenu(submenu, actionId);
        } else {
            // Fetch snippets if not cached
            sendMessageSafely({ action: 'getSnippets' }, response => {
                // Remove loading indicator
                submenu.innerHTML = '';

                if (response && !response.error && response.snippets) {
                    snippetsCache = response.snippets;
                    populateSubmenu(submenu, actionId);
                } else {
                    // Error or no snippets available
                    const noSnippets = document.createElement('div');
                    noSnippets.className = 'tf-popup-menu-item';
                    noSnippets.textContent = response && response.error ?
                        'Error loading snippets' : 'No snippets available';
                    noSnippets.style.color = response && response.error ? '#ff0000' : '#888';
                    noSnippets.style.fontStyle = 'italic';
                    submenu.appendChild(noSnippets);
                }
            });
        }
    }

    // Populate submenu with snippet options
    function populateSubmenu(submenu, actionId) {
        if (snippetsCache.length === 0) {
            const noSnippets = document.createElement('div');
            noSnippets.className = 'tf-popup-menu-item';
            noSnippets.textContent = 'No snippets available';
            noSnippets.style.color = '#888';
            noSnippets.style.fontStyle = 'italic';
            submenu.appendChild(noSnippets);
            return;
        }

        snippetsCache.forEach((snippet, index) => {
            const item = document.createElement('button');
            item.className = 'tf-popup-menu-item';
            item.setAttribute('role', 'menuitem');
            item.textContent = snippet.name || `Snippet ${index + 1}`;
            item.setAttribute('tabindex', '-1');

            const actionType = actionId === 'type-by-snippet'
                ? 'typeSnippet'
                : 'pasteSnippet';

            item.dataset.action = actionType;
            item.dataset.index = index;

            item.addEventListener('mousedown', (e) => {
                e.preventDefault(); // Prevent focus change
                e.stopPropagation();
                handleSnippetSelection(actionType, index);
            });

            submenu.appendChild(item);
        });
    }

    // Hide submenu
    function hideSubmenu() {
        if (activeSubmenu) {
            activeSubmenu.remove();
            activeSubmenu = null;
            submenuVisible = false;
        }
    }

    // Handle menu item activation (click or Enter key)
    function handleMenuItemActivation(item, index) {
        const action = item.dataset.action;
        const hasSubmenu = item.dataset.hasSubmenu === 'true';

        if (hasSubmenu) {
            // Don't do anything on click for submenu items - handled by mouseover
            return;
        }

        // Execute the action
        if (action) {
            if (extensionActive) {
                sendMessageSafely({ action });
            } else {
                showStatusMessage('This feature requires extension connection', 'error');
            }
        }

        // Hide menu after action
        hideMenu();
    }

    // Handle snippet selection
    function handleSnippetSelection(actionType, index) {
        if (!extensionActive) {
            // Try to use local snippets cache
            if (snippetsCache && snippetsCache[index]) {
                const snippet = snippetsCache[index];
                const content = snippet.content;
                
                // Get the active element
                const activeElement = document.activeElement;
                
                if (!activeElement || 
                    !(activeElement.tagName === 'INPUT' || 
                      activeElement.tagName === 'TEXTAREA' || 
                      activeElement.isContentEditable)) {
                    showStatusMessage('Please focus on a text field first', 'error');
                    hideMenu();
                    return;
                }
                
                // Use fallback functionality based on action type
                if (actionType === 'typeSnippet') {
                    typeTextWithFallback(content, activeElement);
                    showStatusMessage('Typing snippet in fallback mode', 'info');
                } else if (actionType === 'pasteSnippet') {
                    // For contentEditable elements
                    if (activeElement.isContentEditable) {
                        document.execCommand('insertText', false, content);
                    } 
                    // For standard input elements
                    else if (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA') {
                        const start = activeElement.selectionStart;
                        const end = activeElement.selectionEnd;
                        activeElement.value = activeElement.value.substring(0, start) + 
                                            content + 
                                            activeElement.value.substring(end);
                        activeElement.selectionStart = activeElement.selectionEnd = start + content.length;
                        
                        // Trigger input event
                        const event = new Event('input', { bubbles: true });
                        activeElement.dispatchEvent(event);
                    }
                    
                    showStatusMessage('Snippet pasted in fallback mode', 'success');
                }
            } else {
                showStatusMessage('Cannot access snippets without extension connection', 'error');
            }
            hideMenu();
            return;
        }

        sendMessageSafely({
            action: actionType,
            index: index
        });

        hideMenu();
    }

    // Helper function to restore focus to the original input element
    function restoreFocus() {
        if (activeElement &&
            (activeElement.tagName === 'INPUT' ||
             activeElement.tagName === 'TEXTAREA' ||
             activeElement.isContentEditable)) {

            setTimeout(() => {
                try {
                    activeElement.focus();

                    // For contentEditable elements, try to restore the cursor position
                    if (activeElement.isContentEditable) {
                        const selection = window.getSelection();
                        if (selection.rangeCount > 0) {
                            // We had a selection, preserve it
                            const range = selection.getRangeAt(0);
                            selection.removeAllRanges();
                            selection.addRange(range);
                        } else {
                            // No previous selection, put cursor at end
                            const range = document.createRange();
                            range.selectNodeContents(activeElement);
                            range.collapse(false);
                            selection.removeAllRanges();
                            selection.addRange(range);
                        }
                    }
                } catch (e) {
                    console.warn('ForcePaste: Failed to restore focus', e);
                }
            }, 10);
        }
    }

    // Handle keyboard navigation
    function handleKeyDown(e) {
        // Debug: Log all Alt key combinations
        if (e.altKey) {
            console.log('ForcePaste: Alt key detected with:', e.key, e.code, e.keyCode);
        }
        
        // Alt+P shortcut to show menu (case-insensitive)
        if (e.altKey && (e.code === 'KeyP' || e.key === 'p' || e.key === 'P')) {
            console.log('ForcePaste: Alt+P detected, showing menu');
            e.preventDefault();
            e.stopPropagation();
            showMenu(e);
            return;
        }

        // If menu is not visible, don't handle other keys
        if (!quickActionMenu || !quickActionMenu.classList.contains('show')) {
            return;
        }

        // Escape key to close menu
        if (e.key === 'Escape') {
            hideMenu();
            e.preventDefault();
            e.stopPropagation();
            return;
        }

        // Tab key should move through menu items
        if (e.key === 'Tab') {
            e.preventDefault(); // Prevent default Tab behavior
            e.stopPropagation();
            const direction = e.shiftKey ? -1 : 1;
            const newIndex = (currentFocusIndex + direction + menuItems.length) % menuItems.length;
            setFocusedMenuItem(newIndex);
            return;
        }

        // Up/Down arrows for navigation
        if (e.key === 'ArrowUp') {
            const newIndex = (currentFocusIndex <= 0) ? menuItems.length - 1 : currentFocusIndex - 1;
            setFocusedMenuItem(newIndex);
            e.preventDefault();
            e.stopPropagation();
        } else if (e.key === 'ArrowDown') {
            const newIndex = (currentFocusIndex >= menuItems.length - 1) ? 0 : currentFocusIndex + 1;
            setFocusedMenuItem(newIndex);
            e.preventDefault();
            e.stopPropagation();
        }        // Left/Right arrows for submenu navigation
        if (e.key === 'ArrowRight' && currentFocusIndex >= 0) {
            const item = menuItems[currentFocusIndex];
            if (item.dataset.hasSubmenu === 'true') {
                showSubmenu(item.id.replace('tf-qa-', ''), item);
                e.preventDefault();
                e.stopPropagation();
            }
        } else if (e.key === 'ArrowLeft') {
            if (submenuVisible) {
                hideSubmenu();
                e.preventDefault();
                e.stopPropagation();
            }
        }

        // Enter key to select item
        if (e.key === 'Enter' && currentFocusIndex >= 0) {
            const item = menuItems[currentFocusIndex];
            handleMenuItemActivation(item, currentFocusIndex);
            e.preventDefault();
            e.stopPropagation();
        }
    }

    // Show status message as a floating notification
    function showStatusMessage(message, type = 'info', duration = 3000) {
        // Create status message element if it doesn't exist
        let statusEl = document.getElementById('tf-status-message');
        if (!statusEl) {
            statusEl = document.createElement('div');
            statusEl.id = 'tf-status-message';
            document.body.appendChild(statusEl);
            
            // Add styles if they don't exist
            if (!document.getElementById('tf-status-styles')) {
                const styles = document.createElement('style');
                styles.id = 'tf-status-styles';
                styles.textContent = `
                    #tf-status-message {
                        position: fixed;
                        bottom: 20px;
                        right: 20px;
                        padding: 8px 12px;
                        background-color: rgba(0, 0, 0, 0.75);
                        color: white;
                        font-size: 14px;
                        border-radius: 4px;
                        z-index: 99999;
                        opacity: 0;
                        transition: opacity 0.3s ease-in-out;
                        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                        max-width: 300px;
                        pointer-events: none;
                        box-shadow: 0 2px 8px rgba(0,0,0,0.2);
                    }
                    #tf-status-message.info {
                        background-color: rgba(0, 0, 0, 0.75);
                    }
                    #tf-status-message.warning {
                        background-color: rgba(255, 193, 7, 0.9);
                        color: #333;
                    }
                    #tf-status-message.success {
                        background-color: rgba(40, 167, 69, 0.9);
                    }
                    #tf-status-message.error {
                        background-color: rgba(220, 53, 69, 0.9);
                    }
                    #tf-status-message.show {
                        opacity: 1;
                    }
                `;
                document.head.appendChild(styles);
            }
        }
        
        // Set message and type
        statusEl.textContent = message;
        statusEl.className = type + ' show';
        
        // Clear previous timeout
        if (statusEl.timeout) {
            clearTimeout(statusEl.timeout);
        }
        
        // Auto hide after specified duration
        statusEl.timeout = setTimeout(() => {
            statusEl.classList.remove('show');
        }, duration);
    }

    // Initialize
    function init() {
        try {
            // Add keyboard event listener with capture to ensure it gets the event first
            document.addEventListener('keydown', handleKeyDown, true);
            console.log('ForcePaste keyboard shortcuts initialized (Alt+P)');

            // Check if extension API is available
            extensionActive = isChromeApiAvailable();

            // Special handling for file:// URLs
            if (isLocalFileUrl()) {
                console.info('ForcePaste: Running on a local file. If features don\'t work, enable "Allow access to file URLs" in extension settings.');
                
                // Add a discreet indicator for local file mode
                const indicator = document.createElement('div');
                indicator.id = 'tf-local-file-indicator';
                indicator.style.cssText = `
                    position: fixed;
                    bottom: 5px;
                    left: 5px;
                    background-color: rgba(44, 171, 227, 0.2);
                    color: #2cabe3;
                    font-size: 11px;
                    padding: 3px 6px;
                    border-radius: 3px;
                    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                    z-index: 9998;
                    pointer-events: none;
                `;
                indicator.textContent = 'ForcePaste: Local File Mode';
                document.body.appendChild(indicator);
            }

            if (!extensionActive) {
                console.warn('ForcePaste: Chrome API not available at initialization');
            }
            
            // Start a periodic reconnection attempt if needed
            startReconnectionLoop();
            
            // Start the keep-alive ping mechanism to keep the service worker active
            startKeepAlivePings();
        } catch (e) {
            console.error('ForcePaste: Failed to initialize', e);
        }
    }

    // Run initialization when ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        // DOM already loaded
        init();
    }
})();
