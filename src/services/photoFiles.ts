/**
 * Las fotos que el usuario elige se muestran de inmediato con un blob: URL.
 * Aquí guardamos el File original en memoria para subirlo al servidor cuando se sincronice
 * el viaje, y también permitimos rehidratar archivos recuperados de IndexedDB tras una recarga offline.
 */
const pendingFiles = new Map<string, File>();

export function trackedObjectURL(file: File): string {
    const url = URL.createObjectURL(file);
    pendingFiles.set(url, file);
    return url;
}

export function getTrackedFile(url: string): File | undefined {
    return pendingFiles.get(url);
}

export function isLocalBlobUrl(url?: string | null): boolean {
    return typeof url === 'string' && url.startsWith('blob:');
}

export function releaseTrackedFile(url: string): void {
    pendingFiles.delete(url);
    try {
        URL.revokeObjectURL(url);
    } catch {
        /* no pasa nada */
    }
}

export function clearTrackedFiles(): void {
    for (const url of [...pendingFiles.keys()]) {
        releaseTrackedFile(url);
    }
}
