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
                    fileNameEls.forEach(el => {
                        el.textContent = 'No file chosen';
                    });
                } catch (err) {
                    alert(`Upload error: ${err.message}`);
                }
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
