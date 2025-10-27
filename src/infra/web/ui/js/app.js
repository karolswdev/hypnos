// CodeMachine Web UI Application
class CodeMachineUI {
    constructor() {
        this.ws = null;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 1000;
        this.autoScroll = true;
        this.outputVisible = true;
        this.currentWorkflow = null;
        this.selectedStep = null;
        this.agents = new Map();
        this.metrics = {
            totalCost: 0,
            totalTokens: 0,
            totalDuration: 0,
            completedSteps: 0,
            failedSteps: 0
        };

        this.initializeEventListeners();
        this.connectWebSocket();
        this.loadInitialData();
    }

    initializeEventListeners() {
        // Connection status
        this.updateConnectionStatus('connecting', 'Connecting...');

        // Control buttons
        document.getElementById('scrollToBottom').addEventListener('click', () => {
            this.scrollToBottom();
        });

        document.getElementById('toggleAutoScroll').addEventListener('click', (e) => {
            this.autoScroll = !this.autoScroll;
            e.target.textContent = `📍 Auto-scroll: ${this.autoScroll ? 'ON' : 'OFF'}`;
        });

        document.getElementById('clearOutput').addEventListener('click', () => {
            this.clearOutput();
        });

        document.getElementById('toggleOutput').addEventListener('click', (e) => {
            this.outputVisible = !this.outputVisible;
            const outputContainer = document.querySelector('.output-container');
            outputContainer.style.display = this.outputVisible ? 'block' : 'none';
            e.target.textContent = this.outputVisible ? '👁️' : '👁️‍🗨️';
        });

        document.getElementById('refreshMetrics').addEventListener('click', () => {
            this.loadMetrics();
        });

        // Agent selector
        document.getElementById('agentSelector').addEventListener('change', (e) => {
            this.loadAgentMemory(e.target.value);
        });

        // Modal controls
        document.getElementById('aboutLink').addEventListener('click', (e) => {
            e.preventDefault();
            this.showModal('aboutModal');
        });

        document.getElementById('helpLink').addEventListener('click', (e) => {
            e.preventDefault();
            this.showModal('helpModal');
        });

        document.getElementById('closeAboutModal').addEventListener('click', () => {
            this.hideModal('aboutModal');
        });

        document.getElementById('closeHelpModal').addEventListener('click', () => {
            this.hideModal('helpModal');
        });

        // Close modals when clicking outside
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    this.hideModal(modal.id);
                }
            });
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.hideAllModals();
            }
        });
    }

    connectWebSocket() {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/ws`;

        try {
            this.ws = new WebSocket(wsUrl);

            this.ws.onopen = () => {
                console.log('WebSocket connected');
                this.updateConnectionStatus('connected', 'Connected');
                this.reconnectAttempts = 0;
            };

            this.ws.onmessage = (event) => {
                this.handleWebSocketMessage(JSON.parse(event.data));
            };

            this.ws.onclose = () => {
                console.log('WebSocket disconnected');
                this.updateConnectionStatus('disconnected', 'Disconnected');
                this.attemptReconnect();
            };

            this.ws.onerror = (error) => {
                console.error('WebSocket error:', error);
                this.updateConnectionStatus('disconnected', 'Connection Error');
            };
        } catch (error) {
            console.error('Failed to connect WebSocket:', error);
            this.updateConnectionStatus('disconnected', 'Connection Failed');
            this.attemptReconnect();
        }
    }

    attemptReconnect() {
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);

            console.log(`Attempting to reconnect in ${delay}ms (attempt ${this.reconnectAttempts})`);
            this.updateConnectionStatus('disconnected', `Reconnecting... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);

            setTimeout(() => {
                this.connectWebSocket();
            }, delay);
        } else {
            this.updateConnectionStatus('disconnected', 'Connection Failed');
            console.log('Max reconnection attempts reached');
        }
    }

    handleWebSocketMessage(message) {
        switch (message.type) {
            case 'connected':
                console.log('WebSocket connection acknowledged');
                break;

            case 'workflow_state':
                this.handleWorkflowState(message.payload);
                break;

            case 'workflow_event':
                this.handleWorkflowEvent(message.payload);
                break;

            case 'error':
                console.error('WebSocket error:', message.payload);
                this.showError(message.payload.message);
                break;

            default:
                console.log('Unknown message type:', message.type, message);
        }
    }

    handleWorkflowState(workflow) {
        this.currentWorkflow = workflow;
        this.updateWorkflowOverview(workflow);
        this.updateTimeline(workflow.steps);
        this.updateAgents(workflow.steps);
    }

    handleWorkflowEvent(event) {
        switch (event.type) {
            case 'workflow_started':
                this.handleWorkflowStarted(event);
                break;

            case 'workflow_completed':
                this.handleWorkflowCompleted(event);
                break;

            case 'workflow_failed':
                this.handleWorkflowFailed(event);
                break;

            case 'step_started':
                this.handleStepStarted(event);
                break;

            case 'step_completed':
                this.handleStepCompleted(event);
                break;

            case 'step_failed':
                this.handleStepFailed(event);
                break;

            case 'step_output':
                this.handleStepOutput(event);
                break;

            case 'agent_memory_updated':
                this.handleAgentMemoryUpdated(event);
                break;

            default:
                console.log('Unknown workflow event:', event.type, event);
        }
    }

    handleWorkflowStarted(event) {
        this.updateWorkflowStatus('running');
        this.showNotification('Workflow started', 'info');
    }

    handleWorkflowCompleted(event) {
        this.updateWorkflowStatus('completed');
        this.showNotification('Workflow completed successfully!', 'success');
    }

    handleWorkflowFailed(event) {
        this.updateWorkflowStatus('failed');
        this.showNotification(`Workflow failed: ${event.data.error}`, 'error');
    }

    handleStepStarted(event) {
        this.updateStepInTimeline(event.stepId, { status: 'running', startTime: event.timestamp });
        this.updateCurrentStep(event);
        this.selectedStep = event.stepId;
    }

    handleStepCompleted(event) {
        this.updateStepInTimeline(event.stepId, {
            status: 'completed',
            endTime: event.timestamp,
            duration: event.data.duration,
            telemetry: event.data.telemetry
        });
        this.updateMetrics(event.data.telemetry);

        if (this.selectedStep === event.stepId) {
            this.updateCurrentStep(event);
        }
    }

    handleStepFailed(event) {
        this.updateStepInTimeline(event.stepId, {
            status: 'failed',
            endTime: event.timestamp,
            error: event.data.error
        });

        if (this.selectedStep === event.stepId) {
            this.updateCurrentStep(event);
        }

        this.showNotification(`Step failed: ${event.data.error}`, 'error');
    }

    handleStepOutput(event) {
        this.appendOutput(event.data.output);
        this.updateStepInTimeline(event.stepId, {
            hasOutput: true,
            lastOutput: event.data.output
        });
    }

    handleAgentMemoryUpdated(event) {
        // Update agent memory if currently selected
        const agentSelector = document.getElementById('agentSelector');
        if (agentSelector.value === event.agentId) {
            this.loadAgentMemory(event.agentId);
        }
    }

    updateWorkflowOverview(workflow) {
        if (!workflow) return;

        document.getElementById('workflowName').textContent = workflow.name || 'No workflow running';
        document.getElementById('workflowTemplate').textContent = workflow.template ?
            workflow.template.split('/').pop() : '-';

        const progress = workflow.totalSteps > 0 ?
            (workflow.completedSteps / workflow.totalSteps) * 100 : 0;

        document.getElementById('progressFill').style.width = `${progress}%`;
        document.getElementById('progressText').textContent =
            `${workflow.completedSteps}/${workflow.totalSteps} steps`;

        this.updateWorkflowStatus(workflow.status);
    }

    updateWorkflowStatus(status) {
        const statusElement = document.getElementById('workflowStatus');
        const statusBadge = statusElement.querySelector('.status-badge');

        statusBadge.className = `status-badge status-${status}`;
        statusBadge.textContent = status.charAt(0).toUpperCase() + status.slice(1);
    }

    updateTimeline(steps) {
        const timeline = document.getElementById('timeline');

        if (!steps || steps.length === 0) {
            timeline.innerHTML = `
                <div class="timeline-placeholder" id="timelinePlaceholder">
                    <div class="placeholder-content">
                        <div class="placeholder-icon">⏳</div>
                        <h3>Waiting for workflow to start...</h3>
                        <p>Steps will appear here as they begin execution.</p>
                    </div>
                </div>
            `;
            return;
        }

        timeline.innerHTML = steps.map((step, index) => this.createTimelineItem(step, index)).join('');

        // Add click handlers to timeline items
        timeline.querySelectorAll('.timeline-item').forEach((item, index) => {
            item.addEventListener('click', () => {
                this.selectStep(steps[index]);
            });
        });
    }

    createTimelineItem(step, index) {
        const statusIcon = this.getStatusIcon(step.status);
        const statusClass = step.status || 'pending';
        const isActive = this.selectedStep === step.id;

        return `
            <div class="timeline-item ${isActive ? 'active' : ''}" data-step-id="${step.id}">
                <div class="timeline-header">
                    <div class="timeline-title">
                        ${statusIcon} ${step.name || `Step ${index + 1}`}
                    </div>
                    <div class="timeline-meta">
                        <span class="status-badge status-${statusClass}">${statusClass}</span>
                        ${step.engine ? `<span>🔧 ${step.engine}</span>` : ''}
                        ${step.duration ? `<span>⏱️ ${this.formatDuration(step.duration)}</span>` : ''}
                    </div>
                </div>
                ${step.agentId ? `
                    <div class="timeline-content">
                        Agent: ${step.agentName || step.agentId}
                    </div>
                ` : ''}
                ${step.error ? `
                    <div class="timeline-content" style="color: var(--error-color);">
                        ❌ ${step.error}
                    </div>
                ` : ''}
                ${step.hasOutput && step.lastOutput ? `
                    <div class="timeline-output">
                        ${this.truncateText(step.lastOutput, 200)}
                    </div>
                ` : ''}
            </div>
        `;
    }

    updateStepInTimeline(stepId, updates) {
        const timelineItem = document.querySelector(`[data-step-id="${stepId}"]`);
        if (!timelineItem) return;

        // Update the step data in current workflow
        if (this.currentWorkflow) {
            const stepIndex = this.currentWorkflow.steps.findIndex(s => s.id === stepId);
            if (stepIndex >= 0) {
                Object.assign(this.currentWorkflow.steps[stepIndex], updates);
            }
        }

        // Re-render the specific timeline item
        const step = this.currentWorkflow?.steps.find(s => s.id === stepId);
        if (step) {
            const stepIndex = this.currentWorkflow.steps.indexOf(step);
            const newHtml = this.createTimelineItem(step, stepIndex);
            timelineItem.outerHTML = newHtml;

            // Re-add click handler
            const newItem = document.querySelector(`[data-step-id="${stepId}"]`);
            newItem.addEventListener('click', () => {
                this.selectStep(step);
            });
        }
    }

    selectStep(step) {
        this.selectedStep = step.id;
        this.updateCurrentStep(step);

        // Update active state in timeline
        document.querySelectorAll('.timeline-item').forEach(item => {
            item.classList.remove('active');
        });
        document.querySelector(`[data-step-id="${step.id}"]`)?.classList.add('active');
    }

    updateCurrentStep(step) {
        const detailsContainer = document.getElementById('currentStepDetails');

        if (!step || step.status === 'pending') {
            detailsContainer.innerHTML = `
                <div class="no-current-step">
                    <div class="no-step-icon">🔄</div>
                    <p>No step currently running</p>
                </div>
            `;
            return;
        }

        const telemetry = step.telemetry || {};

        detailsContainer.innerHTML = `
            <div class="step-info">
                <div class="step-info-item">
                    <label>Step:</label>
                    <span>${step.name || 'Unknown Step'}</span>
                </div>
                <div class="step-info-item">
                    <label>Agent:</label>
                    <span>${step.agentName || step.agentId || 'Unknown'}</span>
                </div>
                <div class="step-info-item">
                    <label>Engine:</label>
                    <span>${step.engine || 'Default'}</span>
                </div>
                <div class="step-info-item">
                    <label>Model:</label>
                    <span>${step.model || 'Default'}</span>
                </div>
                <div class="step-info-item">
                    <label>Status:</label>
                    <span class="status-badge status-${step.status}">${step.status}</span>
                </div>
                ${step.startTime ? `
                    <div class="step-info-item">
                        <label>Started:</label>
                        <span>${this.formatTime(step.startTime)}</span>
                    </div>
                ` : ''}
                ${step.endTime ? `
                    <div class="step-info-item">
                        <label>Ended:</label>
                        <span>${this.formatTime(step.endTime)}</span>
                    </div>
                ` : ''}
                ${step.duration ? `
                    <div class="step-info-item">
                        <label>Duration:</label>
                        <span>${this.formatDuration(step.duration)}</span>
                    </div>
                ` : ''}
                ${telemetry.cost ? `
                    <div class="step-info-item">
                        <label>Cost:</label>
                        <span>$${telemetry.cost.toFixed(4)}</span>
                    </div>
                ` : ''}
                ${telemetry.tokens ? `
                    <div class="step-info-item">
                        <label>Tokens:</label>
                        <span>${telemetry.tokens.input + telemetry.tokens.output} (${telemetry.tokens.input}in/${telemetry.tokens.output}out)</span>
                    </div>
                ` : ''}
                ${step.error ? `
                    <div class="step-info-item" style="color: var(--error-color);">
                        <label>Error:</label>
                        <span>${step.error}</span>
                    </div>
                ` : ''}
            </div>
        `;
    }

    updateAgents(steps) {
        const agentSelector = document.getElementById('agentSelector');
        const agents = new Set();

        steps.forEach(step => {
            if (step.agentId) {
                agents.add(step.agentId);
            }
        });

        const currentValue = agentSelector.value;
        agentSelector.innerHTML = '<option value="">Select an agent...</option>';

        Array.from(agents).sort().forEach(agentId => {
            const option = document.createElement('option');
            option.value = agentId;
            option.textContent = agentId;
            agentSelector.appendChild(option);
        });

        // Restore previous selection if still available
        if (agents.has(currentValue)) {
            agentSelector.value = currentValue;
        }
    }

    appendOutput(text) {
        if (!this.outputVisible) return;

        const outputElement = document.getElementById('liveOutput');

        // Remove placeholder if it exists
        const placeholder = outputElement.querySelector('.output-placeholder');
        if (placeholder) {
            placeholder.remove();
        }

        // Append new text
        outputElement.textContent += text;

        // Auto-scroll if enabled
        if (this.autoScroll) {
            this.scrollToBottom();
        }
    }

    clearOutput() {
        const outputElement = document.getElementById('liveOutput');
        outputElement.innerHTML = '<div class="output-placeholder"><p>Output cleared. Waiting for new output...</p></div>';
    }

    scrollToBottom() {
        const outputElement = document.getElementById('liveOutput');
        outputElement.scrollTop = outputElement.scrollHeight;
    }

    updateMetrics(telemetry) {
        if (!telemetry) return;

        if (telemetry.cost) {
            this.metrics.totalCost += telemetry.cost;
        }

        if (telemetry.tokens) {
            this.metrics.totalTokens += telemetry.tokens.input + telemetry.tokens.output;
        }

        this.metrics.completedSteps++;

        this.renderMetrics();
    }

    renderMetrics() {
        document.getElementById('totalCost').textContent = `$${this.metrics.totalCost.toFixed(4)}`;
        document.getElementById('totalTokens').textContent = this.metrics.totalTokens.toLocaleString();

        const avgDuration = this.metrics.completedSteps > 0 ?
            this.metrics.totalDuration / this.metrics.completedSteps : 0;
        document.getElementById('avgDuration').textContent = this.formatDuration(avgDuration);

        const totalSteps = this.metrics.completedSteps + this.metrics.failedSteps;
        const successRate = totalSteps > 0 ?
            (this.metrics.completedSteps / totalSteps) * 100 : 0;
        document.getElementById('successRate').textContent = `${successRate.toFixed(1)}%`;
    }

    async loadAgentMemory(agentId) {
        const memoryContent = document.getElementById('memoryContent');

        if (!agentId) {
            memoryContent.innerHTML = '<div class="memory-placeholder"><p>Select an agent to view their memory content...</p></div>';
            return;
        }

        try {
            const response = await fetch(`/api/agents/memory?agentId=${encodeURIComponent(agentId)}`);
            const data = await response.json();

            if (data.success && data.data) {
                memoryContent.innerHTML = `<pre>${this.escapeHtml(data.data.content)}</pre>`;
            } else {
                memoryContent.innerHTML = '<div class="memory-placeholder"><p>No memory content found for this agent.</p></div>';
            }
        } catch (error) {
            console.error('Failed to load agent memory:', error);
            memoryContent.innerHTML = '<div class="memory-placeholder"><p>Failed to load agent memory.</p></div>';
        }
    }

    async loadMetrics() {
        try {
            const response = await fetch('/api/telemetry');
            const data = await response.json();

            if (data.success && data.data) {
                // Calculate metrics from telemetry data
                let totalCost = 0;
                let totalTokens = 0;
                let totalDuration = 0;

                data.data.forEach(entry => {
                    if (entry.cost) totalCost += entry.cost;
                    if (entry.tokens) {
                        totalTokens += (entry.tokens.input || 0) + (entry.tokens.output || 0);
                    }
                    if (entry.duration) totalDuration += entry.duration;
                });

                this.metrics = {
                    totalCost,
                    totalTokens,
                    totalDuration,
                    completedSteps: data.data.filter(e => e.exitCode === 0).length,
                    failedSteps: data.data.filter(e => e.exitCode !== 0).length
                };

                this.renderMetrics();
            }
        } catch (error) {
            console.error('Failed to load metrics:', error);
        }
    }

    async loadInitialData() {
        try {
            // Load initial workflow state
            const response = await fetch('/api/workflow/state');
            const data = await response.json();

            if (data.success && data.data) {
                this.handleWorkflowState(data.data);
            }

            // Load initial metrics
            this.loadMetrics();
        } catch (error) {
            console.error('Failed to load initial data:', error);
        }
    }

    updateConnectionStatus(status, text) {
        const statusDot = document.getElementById('connectionStatus');
        const connectionText = document.getElementById('connectionText');

        statusDot.className = `status-dot ${status}`;
        connectionText.textContent = text;
    }

    showNotification(message, type = 'info') {
        // Simple notification - could be enhanced with a proper toast system
        console.log(`[${type.toUpperCase()}] ${message}`);
    }

    showError(message) {
        this.showNotification(message, 'error');
    }

    showModal(modalId) {
        document.getElementById(modalId).classList.add('active');
    }

    hideModal(modalId) {
        document.getElementById(modalId).classList.remove('active');
    }

    hideAllModals() {
        document.querySelectorAll('.modal.active').forEach(modal => {
            modal.classList.remove('active');
        });
    }

    // Utility functions
    getStatusIcon(status) {
        const icons = {
            pending: '⏳',
            running: '🔄',
            completed: '✅',
            failed: '❌',
            skipped: '⏭️'
        };
        return icons[status] || '⏳';
    }

    formatDuration(ms) {
        if (!ms) return '0s';

        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);

        if (hours > 0) {
            return `${hours}h ${minutes % 60}m`;
        } else if (minutes > 0) {
            return `${minutes}m ${seconds % 60}s`;
        } else {
            return `${seconds}s`;
        }
    }

    formatTime(timestamp) {
        return new Date(timestamp).toLocaleTimeString();
    }

    truncateText(text, maxLength) {
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength) + '...';
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Initialize the application when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new CodeMachineUI();
});