/**
 * Google Drive Service for Backup Uploads
 * Uses Google Identity Services (GIS) for OAuth2 and Google Drive API v3
 */

const GOOGLE_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const DISCOVERY_DOC = 'https://www.googleapis.com/discovery/v1/apis/drive/v3/rest';

class GoogleDriveService {
    constructor() {
        this.tokenClient = null;
        this.accessToken = null;
    }

    /**
     * Initialize Google Identity Services
     * @param {string} clientId - Your Google Client ID
     */
    init(clientId) {
        return new Promise((resolve, reject) => {
            if (typeof window === 'undefined') return resolve();

            const script = document.createElement('script');
            script.src = 'https://accounts.google.com/gsi/client';
            script.onload = () => {
                try {
                    this.tokenClient = window.google.accounts.oauth2.initTokenClient({
                        client_id: clientId,
                        scope: GOOGLE_DRIVE_SCOPE,
                        callback: (response) => {
                            if (response.error !== undefined) {
                                reject(response);
                            }
                            this.accessToken = response.access_token;
                            resolve(response);
                        },
                    });
                    resolve();
                } catch (err) {
                    reject(err);
                }
            };
            script.onerror = () => reject(new Error('Failed to load GIS script'));
            document.body.appendChild(script);
        });
    }

    /**
     * Request Access Token
     */
    authenticate() {
        return new Promise((resolve, reject) => {
            if (!this.tokenClient) {
                return reject(new Error('Google Drive Service not initialized'));
            }

            this.tokenClient.callback = (response) => {
                if (response.error !== undefined) {
                    return reject(response);
                }
                this.accessToken = response.access_token;
                resolve(response);
            };

            if (this.accessToken) {
                // Optionally check if token is still valid, but for simplicity we can just request again or use stored
                this.tokenClient.requestAccessToken({ prompt: '' });
            } else {
                this.tokenClient.requestAccessToken({ prompt: 'select_account' });
            }
        });
    }

    /**
     * Upload File to Google Drive
     * @param {Object} data - The JSON data to upload
     * @param {string} fileName - File name for Google Drive
     */
    async uploadFile(data, fileName) {
        if (!this.accessToken) {
            await this.authenticate();
        }

        const metadata = {
            name: fileName,
            mimeType: 'application/json',
        };

        const file = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const formData = new FormData();
        formData.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
        formData.append('file', file);

        const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${this.accessToken}`,
            },
            body: formData,
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error?.message || 'Failed to upload to Google Drive');
        }

        return await response.json();
    }

    /**
     * List Backup Files from Google Drive
     */
    async listFiles() {
        if (!this.accessToken) {
            await this.authenticate();
        }

        const query = "name contains 'saas-pwa-backup-' and mimeType = 'application/json'";
        const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&orderBy=createdTime desc&fields=files(id, name, createdTime)`;

        const response = await fetch(url, {
            headers: {
                Authorization: `Bearer ${this.accessToken}`,
            },
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error?.message || 'Failed to list files from Google Drive');
        }

        const data = await response.json();
        return data.files;
    }

    /**
     * Download File Content from Google Drive
     * @param {string} fileId - The ID of the file to download
     */
    async getFileContent(fileId) {
        if (!this.accessToken) {
            await this.authenticate();
        }

        const url = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;

        const response = await fetch(url, {
            headers: {
                Authorization: `Bearer ${this.accessToken}`,
            },
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error?.message || 'Failed to download file from Google Drive');
        }

        return await response.json();
    }
}

export const googleDriveService = new GoogleDriveService();
