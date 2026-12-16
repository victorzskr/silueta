# src/ai — motor de IA

- `engine.ts` — singleton `engine` (interfaz `Engine` de `src/types.ts`), `detectDevice()`, `MODEL_INFO`, `modelSizeMB(device)`.
  Importarlo no descarga nada: el worker (y transformers.js) se crea dentro de `load()`.
- `segment.worker.ts` — único módulo que importa `@huggingface/transformers` (queda en su propio chunk).
- `protocol.ts` — tipos de mensajes + constantes del modelo (sin dependencias pesadas).

## Modelo
`briaai/RMBG-1.4` (no gated; pesos ONNX en el Hub) vía el pipeline `background-removal`.

| Dispositivo | dtype | Fichero | Descarga |
|---|---|---|---|
| WebGPU | `fp16` | `onnx/model_fp16.onnx` | ~88 MB |
| WASM | `q8` | `onnx/model_quantized.onnx` | ~44 MB |

Los pesos se guardan en la Cache API del navegador (`env.useBrowserCache`), así que la descarga es única.
Si WebGPU falla al iniciar, en el calentamiento (máscara plana) o durante una inferencia, el worker cambia a WASM solo.
Los binarios WASM de onnxruntime-web los carga transformers.js desde jsDelivr (versión fijada por la librería).

El `config.json` de RMBG-1.4 declara `model_type: SegformerForSemanticSegmentation`, que el pipeline v4 rechaza;
el worker carga el config real y fuerza `model_type = 'isnet'` (arquitectura genérica de una entrada / una salida).

**Licencia:** RMBG-1.4 es de BRIA con licencia propia *no comercial* (`bria-rmbg-1.4`). Para uso comercial hay que
cambiar `MODEL_ID` en `protocol.ts` (p. ej. `Xenova/modnet`, Apache-2.0, ~7 MB, solo retratos).

## Protocolo (main ⇄ worker)
```
main → worker   { type:'load', device }                      { type:'run', id, image: ImageBitmap (transferido) }
worker → main   { type:'progress', progress 0..1, loadedBytes, totalBytes, device }   (~10/s, monótono)
                { type:'ready', device }
                { type:'result', id, mask: Uint8ClampedArray (transferido), width, height, ms }
                { type:'error', id?, code: 'download'|'init'|'inference'|'unknown', message }
```
El progreso agrega todos los ficheros con el evento `progress_total` de transformers.js v4.
El engine envía una *copia* del `ImageBitmap` (el original del llamador no se desprende) y traduce los errores a español.
