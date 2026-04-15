// Image Compare App - Main JavaScript
class ImageCompareApp {
    constructor() {
        this.viewers = [];
        this.viewerCounter = 0;
        this.syncEnabled = true;
        this.globalZoom = 1;
        this.globalPan = { x: 0, y: 0 };
        this.isDragging = false;
        this.dragStart = { x: 0, y: 0 };
        this.lastPan = { x: 0, y: 0 };
        this.activeViewer = null;
        this.draggedViewer = null;
        this.dragOverViewer = null;

        this.init();
    }

    init() {
        this.bindEvents();
        this.addViewer(); // Add first viewer by default
        this.addViewer(); // Add second viewer by default
        this.loadImagesFromQuery();
    }

    bindEvents() {
        // Control buttons
        document.getElementById('add-viewer').addEventListener('click', () => this.addViewer());
        document.getElementById('reset-all').addEventListener('click', () => this.resetAllViews());
        document.getElementById('clear-all').addEventListener('click', () => this.clearAll());
        
        // Sync toggle
        document.getElementById('sync-zoom').addEventListener('change', (e) => {
            this.syncEnabled = e.target.checked;
            this.togglePerViewerControls();
        });

        // Zoom controls
        document.getElementById('zoom-in').addEventListener('click', () => this.zoomAll(1.2));
        document.getElementById('zoom-out').addEventListener('click', () => this.zoomAll(0.8));
        document.getElementById('fit-to-screen').addEventListener('click', () => this.fitAllToScreen());
        document.getElementById('actual-size').addEventListener('click', () => this.setAllToActualSize());

        // Global keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));

        // Global drop zone for the entire app
        document.addEventListener('dragover', (e) => {
            e.preventDefault();
            if (this.hasTransferType(e.dataTransfer.types, 'Files')) {
                e.dataTransfer.dropEffect = 'copy';
            }
        });

        document.addEventListener('drop', (e) => {
            e.preventDefault();
            this.handleGlobalDrop(e);
        });
    }

    addViewer() {
        this.viewerCounter++;
        const template = document.getElementById('viewer-template');
        const viewerEl = template.content.cloneNode(true);
        const viewerContainer = viewerEl.querySelector('.image-viewer');
        
        // Set viewer ID and number
        const viewerId = `viewer-${this.viewerCounter}`;
        viewerContainer.dataset.viewerId = viewerId;
        viewerContainer.draggable = true;
        viewerContainer.querySelector('.viewer-number').textContent = `Image #${this.viewerCounter}`;
        
        // Get elements
        const dropZone = viewerContainer.querySelector('.drop-zone');
        const viewerHeader = viewerContainer.querySelector('.viewer-header');
        const dropPrompt = viewerContainer.querySelector('.drop-prompt');
        const canvasContainer = viewerContainer.querySelector('.canvas-container');
        const canvas = viewerContainer.querySelector('.image-canvas');
        const fileInput = viewerContainer.querySelector('.file-input');
        const replaceBtn = viewerContainer.querySelector('.replace-btn');
        const removeBtn = viewerContainer.querySelector('.remove-btn');
        const viewerZoomControls = viewerContainer.querySelector('.viewer-zoom-controls');
        const zoomSlider = viewerContainer.querySelector('.viewer-zoom-slider');
        const zoomOutBtn = viewerContainer.querySelector('.zoom-out-btn');
        const zoomInBtn = viewerContainer.querySelector('.zoom-in-btn');
        const fitBtn = viewerContainer.querySelector('.fit-btn');
        const actualBtn = viewerContainer.querySelector('.actual-btn');
        viewerHeader.draggable = true;
        replaceBtn.draggable = true;
        removeBtn.draggable = true;

        // Store viewer data
        const viewer = {
            id: viewerId,
            element: viewerContainer,
            canvas: canvas,
            ctx: canvas.getContext('2d'),
            image: null,
            zoom: 1,
            pan: { x: 0, y: 0 },
            naturalWidth: 0,
            naturalHeight: 0,
            imageName: 'No image loaded',
            isPanelDragHandleActive: false
        };

        this.viewers.push(viewer);

        // Store zoom control elements
        viewer.zoomControls = viewerZoomControls;
        viewer.zoomSlider = zoomSlider;
        viewer.zoomLevelEl = viewerContainer.querySelector('.viewer-zoom-level');

        // Bind events for this viewer
        this.bindViewerEvents(viewer, dropZone, dropPrompt, canvasContainer, fileInput, replaceBtn, removeBtn);
        this.bindViewerZoomControls(viewer, zoomSlider, zoomOutBtn, zoomInBtn, fitBtn, actualBtn);
        this.bindViewerPanelDragEvents(viewer);

        // Show per-viewer controls if sync is disabled
        if (!this.syncEnabled && viewer.image) {
            viewerZoomControls.classList.remove('hidden');
        }

        // Add to grid
        document.getElementById('image-grid').appendChild(viewerContainer);
        
        // Update instructions visibility
        this.updateInstructions();
        this.renumberViewers();

        return viewer;
    }

    bindViewerEvents(viewer, dropZone, dropPrompt, canvasContainer, fileInput, replaceBtn, removeBtn) {
        // Drag and drop events
        dropPrompt.addEventListener('dragover', (e) => {
            if (!this.hasTransferType(e.dataTransfer.types, 'Files')) {
                return;
            }
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = 'copy';
            dropPrompt.classList.add('drag-over');
        });

        dropPrompt.addEventListener('dragleave', () => {
            dropPrompt.classList.remove('drag-over');
        });

        dropPrompt.addEventListener('drop', (e) => {
            if (!this.hasTransferType(e.dataTransfer.types, 'Files')) {
                return;
            }
            e.preventDefault();
            e.stopPropagation();
            dropPrompt.classList.remove('drag-over');
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                this.loadImage(viewer, files[0]);
            }
        });

        // File input
        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                this.loadImage(viewer, e.target.files[0]);
            }
        });

        // Replace button
        replaceBtn.addEventListener('click', () => {
            fileInput.click();
        });

        // Remove button
        removeBtn.addEventListener('click', () => {
            this.removeViewer(viewer);
        });

        // Mouse events for pan and zoom
        canvasContainer.addEventListener('mousedown', (e) => {
            if (!viewer.image) return;
            this.startPan(e, viewer);
        });

        canvasContainer.addEventListener('mousemove', (e) => {
            if (!viewer.image) return;
            this.pan(e, viewer);
        });

        canvasContainer.addEventListener('mouseup', () => {
            this.endPan();
        });

        canvasContainer.addEventListener('mouseleave', () => {
            this.endPan();
        });

        // Wheel zoom
        canvasContainer.addEventListener('wheel', (e) => {
            if (!viewer.image) return;
            e.preventDefault();
            
            const delta = e.deltaY > 0 ? 0.9 : 1.1;
            
            if (this.syncEnabled) {
                this.zoomAll(delta);
            } else {
                this.zoomViewer(viewer, delta);
            }
        }, { passive: false });
    }

    bindViewerPanelDragEvents(viewer) {
        const viewerEl = viewer.element;

        viewerEl.addEventListener('mousedown', (e) => {
            const isHeader = Boolean(e.target.closest('.viewer-header'));
            viewer.isPanelDragHandleActive = isHeader;
        });

        viewerEl.addEventListener('mouseup', () => {
            viewer.isPanelDragHandleActive = false;
        });

        viewerEl.addEventListener('dragstart', (e) => {
            // Only allow panel reordering when drag started from header area.
            if (!viewer.isPanelDragHandleActive) {
                e.preventDefault();
                return;
            }

            this.draggedViewer = viewer;
            viewerEl.classList.add('drag-source');
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('application/x-image-viewer', viewer.id);
            e.dataTransfer.setData('text/plain', viewer.id);
        });

        viewerEl.addEventListener('dragover', (e) => {
            if (!this.draggedViewer || this.draggedViewer === viewer) {
                return;
            }

            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = 'move';

            if (this.dragOverViewer !== viewer) {
                if (this.dragOverViewer) {
                    this.dragOverViewer.element.classList.remove('drag-target');
                }
                this.dragOverViewer = viewer;
                viewerEl.classList.add('drag-target');
            }
        });

        viewerEl.addEventListener('dragleave', (e) => {
            if (this.dragOverViewer !== viewer) {
                return;
            }

            const related = e.relatedTarget;
            if (related && viewerEl.contains(related)) {
                return;
            }

            viewerEl.classList.remove('drag-target');
            this.dragOverViewer = null;
        });

        viewerEl.addEventListener('drop', (e) => {
            if (!this.draggedViewer || this.draggedViewer === viewer) {
                return;
            }

            e.preventDefault();
            e.stopPropagation();
            this.swapViewers(this.draggedViewer, viewer);
            this.cleanupPanelDragState();
        });

        viewerEl.addEventListener('dragend', () => {
            this.cleanupPanelDragState();
        });
    }

    swapViewers(sourceViewer, targetViewer) {
        const sourceIndex = this.viewers.indexOf(sourceViewer);
        const targetIndex = this.viewers.indexOf(targetViewer);

        if (sourceIndex === -1 || targetIndex === -1 || sourceIndex === targetIndex) {
            return;
        }

        const grid = document.getElementById('image-grid');
        const sourceEl = sourceViewer.element;
        const targetEl = targetViewer.element;

        const placeholder = document.createElement('div');
        grid.replaceChild(placeholder, sourceEl);
        grid.replaceChild(sourceEl, targetEl);
        grid.replaceChild(targetEl, placeholder);

        [this.viewers[sourceIndex], this.viewers[targetIndex]] = [this.viewers[targetIndex], this.viewers[sourceIndex]];
        this.renumberViewers();
    }

    cleanupPanelDragState() {
        this.viewers.forEach((viewer) => {
            viewer.element.classList.remove('drag-source', 'drag-target');
            viewer.isPanelDragHandleActive = false;
        });
        this.draggedViewer = null;
        this.dragOverViewer = null;
    }

    hasTransferType(typeList, expectedType) {
        if (!typeList) {
            return false;
        }
        if (typeof typeList.contains === 'function') {
            return typeList.contains(expectedType);
        }
        return Array.from(typeList).includes(expectedType);
    }

    handleGlobalDrop(e) {
        const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
        
        if (files.length === 0) return;

        // Find empty viewers first
        const emptyViewers = this.viewers.filter(v => !v.image);
        
        // Load images into empty viewers or create new ones
        files.forEach((file, index) => {
            let targetViewer;
            
            if (index < emptyViewers.length) {
                targetViewer = emptyViewers[index];
            } else {
                targetViewer = this.addViewer();
            }
            
            this.loadImage(targetViewer, file);
        });
    }

    loadImage(viewer, file) {
        const reader = new FileReader();
        
        viewer.element.classList.add('loading');
        
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                this.applyLoadedImage(viewer, img, file.name);
            };
            img.src = e.target.result;
        };
        
        reader.readAsDataURL(file);
    }

    loadImageFromUrl(viewer, imageUrl) {
        viewer.element.classList.add('loading');
        const img = new Image();
        img.onload = () => {
            const filename = imageUrl.split('/').pop() || imageUrl;
            this.applyLoadedImage(viewer, img, filename);
        };
        img.onerror = () => {
            viewer.element.classList.remove('loading');
            console.error(`Failed to load image from URL: ${imageUrl}`);
        };
        img.src = imageUrl;
    }

    applyLoadedImage(viewer, img, imageName) {
        const dropPrompt = viewer.element.querySelector('.drop-prompt');

        viewer.image = img;
        viewer.naturalWidth = img.naturalWidth;
        viewer.naturalHeight = img.naturalHeight;
        viewer.imageName = imageName;

        // Update canvas size
        this.updateCanvasSize(viewer);

        // Initial render
        this.renderViewer(viewer);

        // Update UI
        dropPrompt.classList.add('hidden');
        this.updateViewerInfo(viewer);
        viewer.element.classList.remove('loading');

        // Show per-viewer controls if sync is disabled
        if (!this.syncEnabled && viewer.zoomControls) {
            viewer.zoomControls.classList.remove('hidden');
            this.updateViewerZoomSlider(viewer);
        }

        // If sync is enabled and this is the first image, fit to screen
        if (this.syncEnabled && this.viewers.filter(v => v.image).length === 1) {
            this.fitViewerToScreen(viewer);
            this.globalZoom = viewer.zoom;
            this.globalPan = { ...viewer.pan };
        }
    }

    loadImagesFromQuery() {
        const params = new URLSearchParams(window.location.search);
        const imageList = params.get('images');

        if (!imageList) {
            return;
        }

        const imageUrls = imageList.split(',').map((item) => item.trim()).filter(Boolean);

        while (this.viewers.length < imageUrls.length) {
            this.addViewer();
        }

        imageUrls.forEach((imageUrl, index) => {
            const targetViewer = this.viewers[index];
            this.loadImageFromUrl(targetViewer, imageUrl);
        });
    }

    updateCanvasSize(viewer) {
        const container = viewer.element.querySelector('.canvas-container');
        const rect = container.getBoundingClientRect();
        
        viewer.canvas.width = rect.width;
        viewer.canvas.height = rect.height;
        
        // Handle window resize
        const resizeObserver = new ResizeObserver(() => {
            const newRect = container.getBoundingClientRect();
            viewer.canvas.width = newRect.width;
            viewer.canvas.height = newRect.height;
            this.renderViewer(viewer);
        });
        
        resizeObserver.observe(container);
    }

    renderViewer(viewer) {
        if (!viewer.image) return;
        
        const ctx = viewer.ctx;
        const canvas = viewer.canvas;
        
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Calculate image position with zoom and pan
        const imgWidth = viewer.naturalWidth * viewer.zoom;
        const imgHeight = viewer.naturalHeight * viewer.zoom;
        const centerX = canvas.width / 2 + viewer.pan.x;
        const centerY = canvas.height / 2 + viewer.pan.y;
        
        const x = centerX - imgWidth / 2;
        const y = centerY - imgHeight / 2;
        
        // Disable smoothing for raw pixel comparison (nearest-neighbor interpolation)
        // Best for comparing super-resolution results and seeing actual feature differences
        ctx.imageSmoothingEnabled = false;
        
        // Draw image
        ctx.drawImage(viewer.image, x, y, imgWidth, imgHeight);
        
        // Update zoom level display
        this.updateZoomDisplay();
        
        // Update per-viewer zoom level if visible
        if (!this.syncEnabled && viewer.zoomLevelEl) {
            this.updateViewerZoomLevel(viewer);
        }
    }

    startPan(e, viewer) {
        this.isDragging = true;
        this.activeViewer = viewer;
        this.dragStart = { x: e.clientX, y: e.clientY };
        this.lastPan = { ...viewer.pan };
        viewer.element.querySelector('.canvas-container').style.cursor = 'grabbing';
    }

    pan(e, viewer) {
        if (!this.isDragging || this.activeViewer !== viewer) return;
        
        const dx = e.clientX - this.dragStart.x;
        const dy = e.clientY - this.dragStart.y;
        
        if (this.syncEnabled) {
            // Update global pan
            this.globalPan.x = this.lastPan.x + dx;
            this.globalPan.y = this.lastPan.y + dy;
            
            // Apply to all viewers with images
            this.viewers.forEach(v => {
                if (v.image) {
                    v.pan = { ...this.globalPan };
                    this.renderViewer(v);
                }
            });
        } else {
            viewer.pan.x = this.lastPan.x + dx;
            viewer.pan.y = this.lastPan.y + dy;
            this.renderViewer(viewer);
        }
    }

    endPan() {
        this.isDragging = false;
        this.activeViewer = null;
        this.viewers.forEach(v => {
            v.element.querySelector('.canvas-container').style.cursor = 'grab';
        });
    }

    zoomViewer(viewer, factor) {
        const newZoom = Math.max(0.1, Math.min(10, viewer.zoom * factor));
        viewer.zoom = newZoom;
        this.renderViewer(viewer);
        this.updateZoomDisplay();
        
        // Update per-viewer slider if visible
        if (!this.syncEnabled && viewer.zoomSlider) {
            viewer.zoomSlider.value = Math.round(newZoom * 100);
        }
    }

    zoomAll(factor) {
        const newZoom = Math.max(0.1, Math.min(10, this.globalZoom * factor));
        this.globalZoom = newZoom;
        
        this.viewers.forEach(viewer => {
            if (viewer.image) {
                viewer.zoom = newZoom;
                this.renderViewer(viewer);
            }
        });
        
        this.updateZoomDisplay();
    }

    fitViewerToScreen(viewer) {
        if (!viewer.image) return;
        
        const canvas = viewer.canvas;
        const padding = 40;
        const availableWidth = canvas.width - padding * 2;
        const availableHeight = canvas.height - padding * 2;
        
        const scaleX = availableWidth / viewer.naturalWidth;
        const scaleY = availableHeight / viewer.naturalHeight;
        
        viewer.zoom = Math.min(scaleX, scaleY, 1);
        viewer.pan = { x: 0, y: 0 };
        this.renderViewer(viewer);
    }

    fitAllToScreen() {
        this.globalZoom = null; // Will be set based on first viewer
        this.globalPan = { x: 0, y: 0 };
        
        let firstZoom = null;
        
        this.viewers.forEach(viewer => {
            if (viewer.image) {
                this.fitViewerToScreen(viewer);
                if (firstZoom === null) {
                    firstZoom = viewer.zoom;
                } else {
                    viewer.zoom = firstZoom;
                    this.renderViewer(viewer);
                }
            }
        });
        
        if (firstZoom !== null) {
            this.globalZoom = firstZoom;
        }
        
        this.updateZoomDisplay();
    }

    setAllToActualSize() {
        this.globalZoom = 1;
        this.globalPan = { x: 0, y: 0 };
        
        this.viewers.forEach(viewer => {
            if (viewer.image) {
                viewer.zoom = 1;
                viewer.pan = { x: 0, y: 0 };
                this.renderViewer(viewer);
            }
        });
        
        this.updateZoomDisplay();
    }

    resetAllViews() {
        this.fitAllToScreen();
    }

    removeViewer(viewer) {
        const index = this.viewers.indexOf(viewer);
        if (index > -1) {
            this.viewers.splice(index, 1);
            viewer.element.remove();
        }
        
        this.cleanupPanelDragState();
        this.renumberViewers();
        this.viewerCounter = this.viewers.length;
        
        this.updateInstructions();
    }

    clearAll() {
        this.viewers.forEach(viewer => viewer.element.remove());
        this.viewers = [];
        this.viewerCounter = 0;
        this.globalZoom = 1;
        this.globalPan = { x: 0, y: 0 };
        
        // Add two fresh viewers
        this.addViewer();
        this.addViewer();
        
        this.updateInstructions();
    }

    updateViewerInfo(viewer) {
        const nameEl = viewer.element.querySelector('.image-name');
        const dimsEl = viewer.element.querySelector('.image-dims');
        
        nameEl.textContent = viewer.imageName;
        if (viewer.image) {
            dimsEl.textContent = `${viewer.naturalWidth} × ${viewer.naturalHeight}`;
        } else {
            dimsEl.textContent = '';
        }
    }

    updateZoomDisplay() {
        const zoomLevelEl = document.getElementById('zoom-level');
        const zoom = this.syncEnabled ? this.globalZoom : (this.activeViewer?.zoom || 1);
        zoomLevelEl.textContent = `${Math.round(zoom * 100)}%`;
    }

    updateInstructions() {
        const instructions = document.getElementById('instructions');
        const hasImages = this.viewers.some(v => v.image);
        
        if (hasImages) {
            instructions.classList.add('hidden');
        } else {
            instructions.classList.remove('hidden');
        }
    }

    renumberViewers() {
        this.viewers.forEach((viewer, index) => {
            viewer.element.querySelector('.viewer-number').textContent = `Image #${index + 1}`;
        });
    }

    handleKeyDown(e) {
        // Zoom shortcuts
        if (e.key === '+' || e.key === '=') {
            e.preventDefault();
            this.zoomAll(1.2);
        } else if (e.key === '-' || e.key === '_') {
            e.preventDefault();
            this.zoomAll(0.8);
        } else if (e.key === '0') {
            e.preventDefault();
            this.fitAllToScreen();
        } else if (e.key === '1') {
            e.preventDefault();
            this.setAllToActualSize();
        }
    }

    bindViewerZoomControls(viewer, zoomSlider, zoomOutBtn, zoomInBtn, fitBtn, actualBtn) {
        // Zoom slider
        zoomSlider.addEventListener('input', (e) => {
            const percent = parseInt(e.target.value);
            const newZoom = percent / 100;
            this.setViewerZoom(viewer, newZoom);
        });

        // Zoom out button
        zoomOutBtn.addEventListener('click', () => {
            this.zoomViewer(viewer, 0.8);
            this.updateViewerZoomSlider(viewer);
        });

        // Zoom in button
        zoomInBtn.addEventListener('click', () => {
            this.zoomViewer(viewer, 1.2);
            this.updateViewerZoomSlider(viewer);
        });

        // Fit to screen button
        fitBtn.addEventListener('click', () => {
            this.fitViewerToScreen(viewer);
            this.updateViewerZoomSlider(viewer);
        });

        // Actual size button
        actualBtn.addEventListener('click', () => {
            this.setViewerZoom(viewer, 1);
            viewer.pan = { x: 0, y: 0 };
            this.renderViewer(viewer);
            this.updateViewerZoomSlider(viewer);
        });
    }

    setViewerZoom(viewer, zoom) {
        const newZoom = Math.max(0.1, Math.min(10, zoom));
        viewer.zoom = newZoom;
        this.renderViewer(viewer);
        this.updateViewerZoomLevel(viewer);
    }

    updateViewerZoomSlider(viewer) {
        if (viewer.zoomSlider) {
            viewer.zoomSlider.value = Math.round(viewer.zoom * 100);
        }
        this.updateViewerZoomLevel(viewer);
    }

    updateViewerZoomLevel(viewer) {
        if (viewer.zoomLevelEl) {
            viewer.zoomLevelEl.textContent = `${Math.round(viewer.zoom * 100)}%`;
        }
    }

    togglePerViewerControls() {
        this.viewers.forEach(viewer => {
            if (viewer.zoomControls) {
                if (this.syncEnabled) {
                    viewer.zoomControls.classList.add('hidden');
                } else if (viewer.image) {
                    viewer.zoomControls.classList.remove('hidden');
                    this.updateViewerZoomSlider(viewer);
                }
            }
        });

        // Update global zoom display
        this.updateZoomDisplay();
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.imageCompareApp = new ImageCompareApp();
});
