const API_BASE = process.env.NEXT_PUBLIC_API_BASE || '';

async function fetchJSON<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(error.detail || `API error ${res.status}`);
  }
  return res.json();
}

export async function previewScript(topic: string, language: string, imageB64: string) {
  return fetchJSON('/api/script-preview', {
    method: 'POST',
    body: JSON.stringify({ topic, language, image_b64: imageB64 }),
  });
}

export async function generateReel(payload: {
  topic: string;
  language: string;
  image_b64: string;
  voice_id?: string;
  custom_scenes?: unknown[];
}): Promise<{ job_id: string; message: string }> {
  return fetchJSON('/api/generate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getJobStatus(jobId: string) {
  return fetchJSON(`/api/status/${jobId}`);
}

export async function getVoices() {
  return fetchJSON<{ voices: unknown[] }>('/api/voices');
}

export function getDownloadUrl(jobId: string): string {
  return `${API_BASE}/api/download/${jobId}`;
}

/** Convert a File to base64 string, compressing it to bypass sessionStorage quotas */
export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        
        // Max dimensions to ensure base64 string safely fits in sessionStorage (~5MB limit)
        const MAX_DIM = 1280;
        if (width > height && width > MAX_DIM) {
          height *= MAX_DIM / width;
          width = MAX_DIM;
        } else if (height > MAX_DIM) {
          width *= MAX_DIM / height;
          height = MAX_DIM;
        }

        canvas.width = Math.floor(width);
        canvas.height = Math.floor(height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const result = reader.result as string;
          resolve(result.split(',')[1]);
          return;
        }

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        // Compress to 80% JPEG for significant size reduction and API compatibility
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        resolve(dataUrl.split(',')[1]);
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
