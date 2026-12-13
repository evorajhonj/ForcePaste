document.addEventListener('DOMContentLoaded', () => {
    const typingSpeed = document.getElementById('typing-speed');
    const minDelay = document.getElementById('min-delay');
    const maxDelay = document.getElementById('max-delay');
    const reset = document.getElementById('reset');
    const speedDisplay = document.getElementById('speed-display');
    const snippetName = document.getElementById('snippet-name');
    const newSnippet = document.getElementById('new-snippet');
    const addSnippet = document.getElementById('add-snippet');
    const snippetList = document.getElementById('snippet-list');
    const deleteAllSnippets = document.getElementById('delete-all-snippets');
    const themeSwitch = document.getElementById('themeSwitch');

    // Modal elements
    const modal = document.getElementById('confirmation-modal');
    const modalTitle = document.getElementById('modal-title');
    const modalMessage = document.getElementById('modal-message');
    const modalCancel = document.getElementById('modal-cancel');
    const modalConfirm = document.getElementById('modal-confirm');

    const defaultSettings = {
        typingSpeed: 70,
        minTypingSpeed: 30,
        maxTypingSpeed: 300,
        snippets: [],
        theme: 'default'
    };

    // Safe message sending with context validation
    const sendMessageSafely = (message, callback) => {
        try {
            // Check if extension context is valid
            if (!chrome.runtime || !chrome.runtime.id) {
                console.warn('ForcePaste: Extension context invalidated');
                if (callback) callback({ error: 'Extension context invalidated' });
                showMessage('Extension was reloaded. Please close and reopen this popup.', 'warning');
                return;
            }

            chrome.runtime.sendMessage(message, response => {
                if (chrome.runtime.lastError) {
                    const errorMessage = chrome.runtime.lastError.message || 'Unknown error';
                    console.warn('ForcePaste message error:', chrome.runtime.lastError);
                    
                    if (errorMessage.includes('Extension context invalidated')) {
                        showMessage('Extension was reloaded. Please close and reopen this popup.', 'warning');
                    }
                    
                    if (callback) callback({ error: chrome.runtime.lastError });
                    return;
                }
                
                if (callback) callback(response);
            });
        } catch (e) {
            console.warn('ForcePaste: Error sending message', e);
            if (callback) callback({ error: e.message });
        }
    };

    // Theme Management
    const initTheme = () => {
        chrome.storage.sync.get({ theme: 'default' }, (items) => {
            setTheme(items.theme);
        });
    };

    const setTheme = (theme) => {
        // Temporarily disable transitions to avoid flicker
        document.body.classList.add('no-anim');
        
        // Set data-theme attribute
        document.body.setAttribute('data-theme', theme);
        
        // Remove old classes if they exist (cleanup)
        document.body.classList.remove('theme--dark', 'theme--default');

        requestAnimationFrame(() => {
            // Allow layout to settle before re-enabling animations
            document.body.classList.remove('no-anim');
        });
        chrome.storage.sync.set({ theme });
    };

    const toggleTheme = () => {
        chrome.storage.sync.get({ theme: 'light' }, (items) => {
            const newTheme = items.theme === 'dark' ? 'light' : 'dark';
            setTheme(newTheme);
            // Save the new theme to Chrome storage
            chrome.storage.sync.set({ theme: newTheme });
            showMessage(`Switched to ${newTheme} theme`, 'success');
        });
    };

    // Custom confirmation modal
    const showConfirmation = (title, message, onConfirm, confirmText = 'Delete') => {
        return new Promise((resolve) => {
            modalTitle.textContent = title;
            modalMessage.textContent = message;
            modalConfirm.textContent = confirmText;

            modal.classList.add('show');

            const handleConfirm = () => {
                modal.classList.remove('show');
                cleanup();
                resolve(true);
            };

            const handleCancel = () => {
                modal.classList.remove('show');
                cleanup();
                resolve(false);
            };

            const cleanup = () => {
                modalConfirm.removeEventListener('click', handleConfirm);
                modalCancel.removeEventListener('click', handleCancel);
                modal.removeEventListener('click', handleBackdropClick);
            };

            const handleBackdropClick = (e) => {
                if (e.target === modal) {
                    handleCancel();
                }
            };

            modalConfirm.addEventListener('click', handleConfirm);
            modalCancel.addEventListener('click', handleCancel);
            modal.addEventListener('click', handleBackdropClick);
        });
    };

    const updateSliderLabel = (slider, labelId) => {
        const label = document.getElementById(labelId);
        if (label) {
            label.textContent = slider.value;
        }
    };

    // Debounce function for auto-save
    let saveTimeout = null;
    const autoSave = () => {
        if (saveTimeout) clearTimeout(saveTimeout);
        saveTimeout = setTimeout(() => {
            const options = {
                typingSpeed: parseInt(typingSpeed.value, 10),
                minTypingSpeed: parseInt(minDelay.value, 10),
                maxTypingSpeed: parseInt(maxDelay.value, 10)
            };
            chrome.storage.sync.set(options, () => {
                sendMessageSafely({ command: 'update-menu' });
            });
        }, 300);
    };

    // Update speed display and label, then auto-save
    typingSpeed.addEventListener('input', () => {
        updateSliderLabel(typingSpeed, 'typing-speed-label');
        if (speedDisplay) speedDisplay.textContent = typingSpeed.value;
        autoSave();
    });
    minDelay.addEventListener('input', () => {
        updateSliderLabel(minDelay, 'min-delay-label');
        autoSave();
    });
    maxDelay.addEventListener('input', () => {
        updateSliderLabel(maxDelay, 'max-delay-label');
        autoSave();
    });

    const restoreOptions = () => {
        chrome.storage.sync.get(defaultSettings, (items) => {
            typingSpeed.value = items.typingSpeed;
            minDelay.value = items.minTypingSpeed;
            maxDelay.value = items.maxTypingSpeed;
            updateSliderLabel(typingSpeed, 'typing-speed-label');
            updateSliderLabel(minDelay, 'min-delay-label');
            updateSliderLabel(maxDelay, 'max-delay-label');
            // Update the large speed display
            if (speedDisplay) speedDisplay.textContent = items.typingSpeed;
            loadSnippets(items.snippets);
        });
    };

    const loadSnippets = (snippets) => {
        snippetList.innerHTML = '';
        
        // Control visibility of delete all button
        if (snippets.length >= 2) {
            deleteAllSnippets.style.display = 'flex';
        } else {
            deleteAllSnippets.style.display = 'none';
        }
        
        // Show all snippets in popup
        snippets.forEach((snippet, index) => {
            if (snippet && typeof snippet.name === 'string' && typeof snippet.content === 'string') {
                const li = document.createElement('li');
                li.className = 'list-item';

                const preview = snippet.content.length > 25
                    ? snippet.content.substring(0, 25) + '...'
                    : snippet.content;

                li.innerHTML = `
                    <div class="list-item-content">
                        <div class="list-item-title"></div>
                        <div class="list-item-subtitle"></div>
                    </div>
                    <div class="list-item-actions">
                        <button class="item-action-btn edit" data-index="${index}" data-action="edit" aria-label="Edit snippet" title="Edit">
                            <span class="material-icons">edit</span>
                        </button>
                        <button class="item-action-btn delete" data-index="${index}" data-action="delete" aria-label="Delete snippet" title="Delete">
                            <span class="material-icons">delete</span>
                        </button>
                    </div>
                `;
                li.querySelector('.list-item-title').textContent = snippet.name;
                li.querySelector('.list-item-subtitle').textContent = preview;
                snippetList.appendChild(li);
            }
        });

        // Show message if no snippets
        if (snippets.length === 0) {
            const li = document.createElement('li');
            li.className = 'empty-state';
            li.innerHTML = `
                <span class="material-icons">folder_open</span>
                <span>No snippets yet</span>
            `;
            snippetList.appendChild(li);
        }
    };

    const showMessage = (message, type = 'success') => {
        // Remove any existing notifications
        const existingNotifications = document.querySelectorAll('.notification');
        existingNotifications.forEach(notification => {
            notification.remove();
        });

        // Create notification container
        const notification = document.createElement('div');
        notification.className = `notification notification--${type}`;
        
        // Get appropriate icon for message type
        const icons = {
            success: 'check_circle',
            error: 'error',
            warning: 'warning',
            info: 'info'
        };
        
        const icon = icons[type] || icons.info;
        
        // Create notification content
        notification.innerHTML = `
            <div class="notification__content">
                <div class="notification__icon">
                    <span class="material-icons">${icon}</span>
                </div>
                <div class="notification__message"></div>
                <button class="notification__close" aria-label="Close notification">
                    <span class="material-icons">close</span>
                </button>
            </div>
        `;
        
        notification.querySelector('.notification__message').textContent = message;
        notification.setAttribute('role', type === 'error' ? 'alert' : 'status');

        // Add to document
        document.body.appendChild(notification);
        
        // Trigger animation
        requestAnimationFrame(() => {
            notification.classList.add('notification--show');
        });
        
        // Add close functionality
        const closeBtn = notification.querySelector('.notification__close');
        closeBtn.addEventListener('click', () => {
            hideNotification(notification);
        });
        
        // Auto-hide after delay
        const hideTimeout = setTimeout(() => {
            hideNotification(notification);
        }, type === 'error' ? 5000 : 3000);
        
        // Function to hide notification
        function hideNotification(notificationElement) {
            clearTimeout(hideTimeout);
            notificationElement.classList.add('notification--hide');
            setTimeout(() => {
                if (notificationElement.parentNode) {
                    notificationElement.remove();
                }
            }, 300);
        }
    };

    const resetOptions = () => {
        typingSpeed.value = defaultSettings.typingSpeed;
        minDelay.value = defaultSettings.minTypingSpeed;
        maxDelay.value = defaultSettings.maxTypingSpeed;
        updateSliderLabel(typingSpeed, 'typing-speed-label');
        updateSliderLabel(minDelay, 'min-delay-label');
        updateSliderLabel(maxDelay, 'max-delay-label');
        // Update speed display
        if (speedDisplay) speedDisplay.textContent = defaultSettings.typingSpeed;
        // Save the reset values
        autoSave();
        showMessage('Settings reset to defaults!', 'success');
    };

    // Show tutorial function
    const showTutorial = async () => {
        // Reset tutorial status and reload popup
        if (typeof ForcePasteTutorial !== 'undefined') {
            await ForcePasteTutorial.resetTutorial();
            showMessage('Tutorial will start now...', 'info');
            setTimeout(() => {
                window.location.reload();
            }, 1000);
        } else {
            showMessage('Tutorial not available', 'error');
        }
    };

    // Show keyboard shortcuts section
    const showKeyboardShortcuts = () => {
        const shortcutsCard = document.getElementById('keyboard-shortcuts-card');
        const mainContent = document.querySelector('.app-content');
        
        // Hide other cards and show shortcuts
        const allCards = mainContent.querySelectorAll('.card');
        allCards.forEach(card => {
            if (card.id !== 'keyboard-shortcuts-card') {
                card.style.display = 'none';
            }
        });
        
        shortcutsCard.style.display = 'block';
        shortcutsCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    // Show help menu with tutorial option
    const showHelpMenu = () => {
        const helpMenu = document.getElementById('help-menu');
        if (helpMenu) helpMenu.classList.add('show');
    };

    const hideHelpMenu = () => {
        const helpMenu = document.getElementById('help-menu');
        if (helpMenu) helpMenu.classList.remove('show');
    };

    // Initialize Help Menu Listeners
    const initHelpMenu = () => {
        const helpBtn = document.getElementById('help-btn');
        const helpMenu = document.getElementById('help-menu');
        const closeHelpMenuBtn = document.getElementById('close-help-menu');
        const startTutorialBtn = document.getElementById('start-tutorial');
        const resetAppBtn = document.getElementById('reset-app');

        if (helpBtn) {
            helpBtn.addEventListener('click', showHelpMenu);
        }

        if (closeHelpMenuBtn) {
            closeHelpMenuBtn.addEventListener('click', hideHelpMenu);
        }

        if (startTutorialBtn) {
            startTutorialBtn.addEventListener('click', () => {
                hideHelpMenu();
                showTutorial();
            });
        }

        if (resetAppBtn) {
            resetAppBtn.addEventListener('click', () => {
                hideHelpMenu();
                showConfirmation('Reset Application', 'This will reset all settings and delete all snippets. Are you sure?', 'Reset').then((confirmed) => {
                    if (confirmed) {
                        chrome.storage.sync.clear(() => {
                            showMessage('Application reset successfully', 'success');
                            setTimeout(() => {
                                window.location.reload();
                            }, 1000);
                        });
                    }
                });
            });
        }

        // Close on click outside
        if (helpMenu) {
            helpMenu.addEventListener('click', (e) => {
                if (e.target === helpMenu) {
                    hideHelpMenu();
                }
            });
        }
    };

    // Reset the snippet form to its default state
    const resetSnippetForm = () => {
        snippetName.value = '';
        newSnippet.value = '';
        addSnippet.innerHTML = '<span class="material-icons">add</span> Add Snippet';
        addSnippet.classList.remove('edit-mode', 'btn-ghost');
        addSnippet.classList.add('btn-primary');
        delete addSnippet.dataset.editIndex;
        
        // Remove cancel button if it exists
        const cancelBtn = document.getElementById('cancel-edit');
        if (cancelBtn) {
            cancelBtn.remove();
        }
    };

    // Event Listeners
    reset.addEventListener('click', resetOptions);
    themeSwitch.addEventListener('click', toggleTheme);

    // Keyboard shortcuts close button
    const closeShortcuts = document.getElementById('close-shortcuts');
    if (closeShortcuts) {
        closeShortcuts.addEventListener('click', () => {
            const shortcutsCard = document.getElementById('keyboard-shortcuts-card');
            const mainContent = document.querySelector('.app-content');
            
            // Hide shortcuts card and show all other cards
            shortcutsCard.style.display = 'none';
            const allCards = mainContent.querySelectorAll('.card');
            allCards.forEach(card => {
                if (card.id !== 'keyboard-shortcuts-card') {
                    card.style.display = 'block';
                }
            });
        });
    }

    // Add or update snippet functionality
    addSnippet.addEventListener('click', () => {
        const name = snippetName.value.trim();
        const content = newSnippet.value.trim();

        if (!name || !content) {
            showMessage('Please enter both name and content', 'error');
            return;
        }

        chrome.storage.sync.get({ snippets: [] }, (items) => {
            const snippets = items.snippets || [];
            
            // Check if we're in edit mode
            if (addSnippet.classList.contains('edit-mode') && addSnippet.dataset.editIndex) {
                const editIndex = parseInt(addSnippet.dataset.editIndex, 10);
                if (!isNaN(editIndex) && editIndex >= 0 && editIndex < snippets.length) {
                    // Update existing snippet
                    snippets[editIndex] = { name, content };
                    chrome.storage.sync.set({ snippets }, () => {
                        loadSnippets(snippets);
                        resetSnippetForm();
                        showMessage('Snippet updated!', 'success');
                        sendMessageSafely({ command: 'update-menu' });
                    });
                    return;
                }
            }
            
            // Add new snippet
            snippets.push({ name, content });
            chrome.storage.sync.set({ snippets }, () => {
                loadSnippets(snippets);
                resetSnippetForm();
                showMessage('Snippet added!', 'success');
                sendMessageSafely({ command: 'update-menu' });
            });
        });
    });

    // Handle snippet actions (edit or delete)
    snippetList.addEventListener('click', (e) => {
        const button = e.target.closest('[data-action]');
        if (!button) return;

        const action = button.getAttribute('data-action');
        const index = parseInt(button.getAttribute('data-index'), 10);
        if (isNaN(index)) return;

        if (action === 'delete') {
            showConfirmation('Delete Snippet', 'Are you sure you want to delete this snippet?').then((confirmed) => {
                if (confirmed) {
                    chrome.storage.sync.get({ snippets: [] }, (items) => {
                        const snippets = items.snippets || [];
                        snippets.splice(index, 1);
                        chrome.storage.sync.set({ snippets }, () => {
                            loadSnippets(snippets);
                            showMessage('Snippet deleted!', 'success');
                            sendMessageSafely({ command: 'update-menu' });
                        });
                    });
                }
            });
        } else if (action === 'edit') {
            // Edit snippet functionality
            chrome.storage.sync.get({ snippets: [] }, (items) => {
                const snippets = items.snippets || [];
                const snippet = snippets[index];
                
                if (!snippet) return;

                // Switch to snippets tab if not already there
                const snippetsTab = document.querySelector('.tab-btn[data-tab="snippets"]');
                if (snippetsTab && !snippetsTab.classList.contains('active')) {
                    snippetsTab.click();
                }
                
                // Load the snippet into the edit form
                snippetName.value = snippet.name;
                newSnippet.value = snippet.content;
                
                // Change the add button to update mode
                addSnippet.innerHTML = '<span class="material-icons">save</span> Update';
                addSnippet.classList.add('edit-mode');
                addSnippet.classList.remove('btn-primary');
                addSnippet.classList.add('btn-ghost');
                addSnippet.dataset.editIndex = index;
                
                // Add a cancel button if it doesn't exist
                if (!document.getElementById('cancel-edit')) {
                    const cancelBtn = document.createElement('button');
                    cancelBtn.id = 'cancel-edit';
                    cancelBtn.className = 'btn btn-danger';
                    cancelBtn.setAttribute('aria-label', 'Cancel edit');
                    cancelBtn.innerHTML = '<span class="material-icons">close</span>';
                    cancelBtn.style.marginLeft = '8px';
                    addSnippet.parentNode.appendChild(cancelBtn);
                    
                    // Add event listener to cancel button
                    cancelBtn.addEventListener('click', () => {
                        resetSnippetForm();
                        cancelBtn.remove();
                    });
                }
                
                // Scroll to form and focus
                snippetName.scrollIntoView({ behavior: 'smooth', block: 'center' });
                snippetName.focus();
                
                showMessage('Editing snippet: ' + snippet.name, 'info');
            });
        }
    });

    // Delete all snippets
    deleteAllSnippets.addEventListener('click', () => {
        chrome.storage.sync.get({ snippets: [] }, (items) => {
            const snippets = items.snippets || [];
            if (snippets.length === 0) {
                showMessage('No snippets to delete', 'error');
                return;
            }

            showConfirmation('Delete All Snippets', 'Are you sure you want to delete all snippets?').then((confirmed) => {
                if (confirmed) {
                    chrome.storage.sync.set({ snippets: [] }, () => {
                        loadSnippets([]);
                        showMessage('All snippets deleted!', 'success');
                        sendMessageSafely({ command: 'update-menu' });
                    });
                }
            });
        });
    });

    // ===== TAB NAVIGATION =====
    const initTabs = () => {
        const tabBtns = document.querySelectorAll('.tab');
        const tabPanels = document.querySelectorAll('.panel');

        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const targetTab = btn.dataset.tab;
                
                // Update active states
                tabBtns.forEach(b => b.classList.remove('active'));
                tabPanels.forEach(p => p.classList.remove('active'));
                
                btn.classList.add('active');
                document.getElementById(`panel-${targetTab}`).classList.add('active');
                
                // Save active tab to storage
                chrome.storage.local.set({ activeTab: targetTab });
            });
        });

        // Restore last active tab
        chrome.storage.local.get({ activeTab: 'settings' }, (items) => {
            const activeTab = items.activeTab;
            const targetBtn = document.querySelector(`.tab[data-tab="${activeTab}"]`);
            if (targetBtn) {
                targetBtn.click();
            }
        });
    };

    // Initialize everything
    initTheme();
    initTabs();
    initHelpMenu();
    restoreOptions();
});
