import * as FS from 'expo-file-system/legacy';

/** Qwen2.5 1.5B Instruct, cuantizado a 4 bits (~1 GB). Gratuito y de código abierto (Apache 2.0). */
export const MODEL_URL = 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf';
export const MODEL_SIZE_LABEL = '1,1 GB';
const MIN_BYTES = 900 * 1024 * 1024;

const dir = () => `${FS.documentDirectory}ai/`;
export const modelPath = () => `${dir()}qwen2.5-1.5b-q4.gguf`;
const partPath = () => `${modelPath()}.part`;

export async function isModelReady(): Promise<boolean> {
  try {
    const info = await FS.getInfoAsync(modelPath());
    return info.exists && (info.size ?? 0) >= MIN_BYTES;
  } catch {
    return false;
  }
}

/** Descarga el modelo con progreso (0..1). Se escribe en un archivo temporal y solo se da por bueno si llega entero. */
export async function downloadModel(onProgress: (p: number) => void): Promise<void> {
  await FS.makeDirectoryAsync(dir(), { intermediates: true }).catch(() => {});
  await FS.deleteAsync(partPath(), { idempotent: true });
  const task = FS.createDownloadResumable(MODEL_URL, partPath(), {}, (e) => {
    if (e.totalBytesExpectedToWrite > 0) onProgress(e.totalBytesWritten / e.totalBytesExpectedToWrite);
  });
  const res = await task.downloadAsync();
  if (!res || res.status !== 200) {
    await FS.deleteAsync(partPath(), { idempotent: true });
    throw new Error('No se pudo descargar el modelo. Comprueba la conexión e inténtalo de nuevo.');
  }
  const info = await FS.getInfoAsync(partPath());
  if (!info.exists || (info.size ?? 0) < MIN_BYTES) {
    await FS.deleteAsync(partPath(), { idempotent: true });
    throw new Error('La descarga quedó incompleta. Inténtalo de nuevo.');
  }
  await FS.deleteAsync(modelPath(), { idempotent: true });
  await FS.moveAsync({ from: partPath(), to: modelPath() });
}

export async function deleteModel(): Promise<void> {
  await FS.deleteAsync(modelPath(), { idempotent: true });
  await FS.deleteAsync(partPath(), { idempotent: true });
}
