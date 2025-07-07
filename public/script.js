(() => {
    const fileNameEls = document.querySelectorAll('.file-name');
    document.addEventListener('alpine:init', () => {
        Alpine.data('uploadStatus', () => ({
            zipUrl: '',
            success: false,

            async submitUpload() {
                const form = document.getElementById('uploadForm');
                const formData = new FormData(form);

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
                    document.querySelectorAll('.file-name').forEach((el) => {
                        el.textContent = 'No file chosen';
                    });
                } catch (err) {
                    console.error(`Upload error: ${err.message}`);
                }
            },
        }));

        Alpine.data('logStreamer', () => ({
            log: '',

            async clearLogs() {
                this.log = '';
                try {
                    await fetch('/logs/clear', { method: 'POST' });
                } catch (err) {
                    this.log =
                        '[ERROR] Could not clear server log.\n' + this.log;
                }
            },

            init() {
                const source = new EventSource('/events');

                source.onmessage = (e) => {
                    this.log += e.data + '\n';
                    this.$nextTick(() => {
                        const el = this.$el.querySelector('pre');
                        el.scrollTop = el.scrollHeight; // auto-scroll
                    });
                };

                source.onerror = () => {
                    this.log += '\n[Connection to log stream lost.]\n';
                    source.close();
                };
            },
        }));
    });

    const fileInputs = document.querySelectorAll('input[type="file"]');
    fileInputs.forEach((input) => {
        input.addEventListener('change', () => {
            const fileNameContainer = input
                .closest('label')
                ?.querySelector('.file-name');
            if (!fileNameContainer) return;

            const files = Array.from(input.files);
            if (files.length > 0) {
                fileNameContainer.textContent = files
                    .map((f) => f.name)
                    .join(', ');
            } else {
                fileNameContainer.textContent = 'No file chosen';
            }
        });
    });
})();
