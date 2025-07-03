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

                console.log('[UPLOAD RESPONSE]', data); // ← Debug
                this.zipUrl = data.zipUrl;
                this.success = true;

                form.reset();
            } catch (err) {
                alert(`Upload error: ${err.message}`);
            }
        },
    }));
});
