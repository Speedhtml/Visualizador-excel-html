import { GITHUB_CONFIG } from '../firebase';

const API_BASE = 'https://api.github.com';

// Converte arquivo para base64
const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            const base64 = reader.result.split(',')[1];
            resolve(base64);
        };
        reader.onerror = error => reject(error);
    });
};

export const uploadFileToGitHub = async (file) => {
    try {
        const base64Content = await fileToBase64(file);
        const timestamp = new Date().getTime();
        const fileName = `${timestamp}_${file.name}`;
        const path = `excel-files/${fileName}`;

        const response = await fetch(`${API_BASE}/repos/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/contents/${path}`, {
            method: 'PUT',
            headers: {
                'Authorization': `token ${GITHUB_CONFIG.token}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                message: `Upload: ${file.name}`,
                content: base64Content,
                branch: GITHUB_CONFIG.branch
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || 'Erro ao fazer upload');
        }

        const result = await response.json();
        return {
            name: fileName,
            downloadUrl: result.content.download_url,
            path: path
        };
    } catch (error) {
        throw new Error(`Erro no upload: ${error.message}`);
    }
};

export const listFilesFromGitHub = async () => {
    try {
        const response = await fetch(`${API_BASE}/repos/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/contents/excel-files`, {
            headers: {
                'Authorization': `token ${GITHUB_CONFIG.token}`,
            }
        });

        if (!response.ok) {
            if (response.status === 404) {
                return [];
            }
            throw new Error('Erro ao listar arquivos');
        }

        const files = await response.json();
        return files
            .filter(file => file.type === 'file' && (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')))
            .map(file => ({
                name: file.name,
                downloadUrl: file.download_url,
                path: file.path
            }))
            .sort((a, b) => b.name.localeCompare(a.name));
    } catch (error) {
        throw new Error(`Erro ao listar arquivos: ${error.message}`);
    }
};

export const downloadFileFromGitHub = async (downloadUrl, retries = 3) => {
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(downloadUrl, {
                headers: {
                    'Cache-Control': 'no-cache',
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const arrayBuffer = await response.arrayBuffer();

            // Verifica se o arquivo não está vazio
            if (arrayBuffer.byteLength === 0) {
                throw new Error('Arquivo vazio recebido');
            }

            return arrayBuffer;
        } catch (error) {
            console.warn(`Tentativa ${i + 1} falhou:`, error.message);

            if (i === retries - 1) {
                throw new Error(`Erro no download após ${retries} tentativas: ${error.message}`);
            }

            await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
        }
    }
};

