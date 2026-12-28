import { initLlama, type LlamaContext } from 'llama.rn';
import { isModelReady, modelPath } from './model';

let ctx: LlamaContext | null = null;
let loading: Promise<LlamaContext> | null = null;
let queue: Promise<unknown> = Promise.resolve();

const STOP = ['<|im_end|>', '<|endoftext|>', '\n'];

async function getContext(): Promise<LlamaContext> {
  if (ctx) return ctx;
  if (!loading) {
    loading = initLlama({ model: modelPath(), n_ctx: 512, n_gpu_layers: 0, use_mlock: false })
      .then((c) => (ctx = c))
      .finally(() => {
        loading = null;
      });
  }
  return loading;
}

/** Libera la memoria del modelo (unos cientos de MB). */
export async function unloadModel(): Promise<void> {
  const c = ctx;
  ctx = null;
  await c?.release().catch(() => {});
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Convierte la respuesta del modelo en una de las categorías reales, o null si no encaja con ninguna. */
export function matchCategory<T extends { name: string }>(answer: string, cats: T[]): T | null {
  const a = norm(answer);
  if (!a || a.startsWith('ninguna')) return null;
  return cats.find((c) => norm(c.name) === a) ?? cats.find((c) => a.includes(norm(c.name)) || norm(c.name).includes(a)) ?? null;
}

/**
 * Sugiere una categoría de la lista para el concepto. Devuelve null si no hay modelo, si falla
 * o si la respuesta no corresponde a ninguna categoría: nunca inventa una.
 */
export function suggestCategory<T extends { name: string }>(text: string, cats: T[]): Promise<T | null> {
  const run = async (): Promise<T | null> => {
    if (!text.trim() || cats.length === 0 || !(await isModelReady())) return null;
    try {
      const c = await getContext();
      const res = await c.completion({
        messages: [
          {
            role: 'system',
            content: 'Clasificas movimientos de dinero. Responde únicamente con el nombre exacto de una categoría de la lista, sin explicar nada. Si ninguna encaja, responde NINGUNA.',
          },
          { role: 'user', content: `Categorías: ${cats.map((x) => x.name).join(', ')}\nConcepto: ${text.trim()}` },
        ],
        n_predict: 12,
        temperature: 0,
        stop: STOP,
      });
      return matchCategory(res.text, cats);
    } catch {
      return null;
    }
  };
  // Las peticiones se ejecutan de una en una para no saturar el móvil.
  const next = queue.then(run, run);
  queue = next.catch(() => {});
  return next;
}
