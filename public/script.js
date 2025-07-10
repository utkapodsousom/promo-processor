(() => {
    document.addEventListener('alpine:init', () => {
        Alpine.data('uploadStatus', () => ({
            zipUrl: '',
            success: false,
            loading: false,
            zipSelected: false,
            errorMessage: '',

            validateFile(event) {
                const file = event.target.files[0];
                const allowedTypes = ['zip'];

                if (!file) {
                    this.errorMessage = '';
                    this.zipSelected = false;
                    return;
                }

                const ext = file.name.split('.').pop().toLowerCase();
                if (!allowedTypes.includes(ext)) {
                    this.errorMessage =
                        'Invalid file type. Please upload a .zip file.';
                    event.target.value = ''; // clear the field
                    this.zipSelected = false;
                } else {
                    this.errorMessage = '';
                    this.zipSelected = true;
                }

                // update file name display
                const fileNameContainer = event.target
                    .closest('label')
                    ?.querySelector('.file-name');
                fileNameContainer.textContent = file
                    ? file.name
                    : 'No file chosen';
            },

            async submitUpload() {
                if (!this.zipSelected) return;

                const form = document.getElementById('uploadForm');
                const formData = new FormData(form);
                this.loading = true;

                Alpine.store('logStreamer')?.reconnect?.();

                try {
                    const response = await fetch('/upload', {
                        method: 'POST',
                        body: formData,
                    });

                    if (!response.ok) throw new Error('Upload failed');

                    const data = await response.json();

                    this.zipUrl = data.zipUrl;
                    this.success = true;

                    form.reset();
                    this.zipSelected = false;
                    document.querySelectorAll('.file-name').forEach((el) => {
                        el.textContent = 'No file chosen';
                    });
                } catch (err) {
                    console.error(`Upload error: ${err.message}`);
                } finally {
                    this.loading = false;
                }
            },
        }));

        Alpine.data('logStreamer', () => ({
            log: '',
            source: null,
            reconnectDelay: 2000,
            reconnectTimer: null,
            maxAttempts: 10,
            attemptCount: 0,

            async clearLogs() {
                this.log = '';
                try {
                    await fetch('/logs/clear', { method: 'POST' });
                } catch (err) {
                    this.log =
                        '[ERROR] Could not clear server log.\n' + this.log;
                }
            },

            connectLogStream() {
                if (this.source) {
                    this.source.close();
                }

                this.source = new EventSource('/events');
                this.attemptCount = 0;

                this.source.onmessage = (e) => {
                    this.log += e.data + '\n';
                    this.$nextTick(() => {
                        const el = this.$el.querySelector('pre');
                        el.scrollTop = el.scrollHeight;
                    });
                };

                this.source.onerror = () => {
                    this.log +=
                        '[WARN] Log stream disconnected. Reconnecting...\n';
                    this.source.close();
                    this.source = null;
                    this.scheduleReconnect();
                };
            },

            scheduleReconnect() {
                if (this.attemptCount >= this.maxAttempts) {
                    this.log += '[ERROR] Max reconnection attempts reached.\n';
                    return;
                }

                this.attemptCount++;
                this.reconnectTimer = setTimeout(() => {
                    this.connectLogStream();
                }, this.reconnectDelay);
            },

            init() {
                this.connectLogStream();
            },

            reconnect() {
                this.clearLogs();

                if (this.reconnectTimer) {
                    clearTimeout(this.reconnectTimer);
                }

                this.connectLogStream();
            },
        }));
    });

    const fileInputs = document.querySelectorAll('input[type="file"]');

    fileInputs.forEach((input) => {
        // Handle manual file selection
        input.addEventListener('change', () => {
            handleFileSelection(input);
        });

        const dropZone = input.closest('.file');
        if (dropZone) {
            dropZone.addEventListener('dragover', (e) => {
                e.preventDefault();
                dropZone.classList.add('drag-over');
            });

            dropZone.addEventListener('dragleave', () => {
                dropZone.classList.remove('drag-over');
            });

            dropZone.addEventListener('drop', (e) => {
                e.preventDefault();
                dropZone.classList.remove('drag-over');

                const file = e.dataTransfer.files[0];
                if (file && validateFileType(file, input.accept)) {
                    input.files = e.dataTransfer.files;
                    handleFileSelection(input);
                } else {
                    console.error(
                        'Invalid file type. Please upload a .zip file',
                    );
                }
            });
        }
    });

    /**
     * Validates the file type against the accept attribute.
     * @param {File} file
     * @param {string} acceptedTypes
     * @returns {boolean}
     */
    function validateFileType(file, acceptedTypes) {
        const validExts = acceptedTypes
            .split(',')
            .map((type) => type.trim().replace('.', '').toLowerCase());
        const fileExt = file.name.split('.').pop().toLowerCase();
        return validExts.includes(fileExt);
    }

    /**
     * Updates UI with selected file name
     * @param {HTMLInputElement} input
     */
    function handleFileSelection(input) {
        const fileNameContainer = input
            .closest('label')
            ?.querySelector('.file-name');
        if (!fileNameContainer) return;

        const files = Array.from(input.files);
        if (files.length > 0) {
            fileNameContainer.textContent = files.map((f) => f.name).join(', ');
        } else {
            fileNameContainer.textContent = 'No file chosen';
        }
    }
})();
