// Die KI rechnet in einem eigenen Worker, damit die App flüssig bleibt, während sie antwortet.
import { WebWorkerMLCEngineHandler } from '@mlc-ai/web-llm';

const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (msg: MessageEvent) => handler.onmessage(msg);
