import type { RealtimeSession } from '@openai/agents/realtime';
import type { CallCtx } from './interfaces/CallCtx.js';


export type DniDtmfHandlerOptions = {
  /**
   * Hook opcional que se ejecuta cuando el usuario termina de ingresar el DNI
   * (cuando presiona '#').
   */
  onComplete?: (dni: string, session: RealtimeSession<CallCtx>) => void;

  /**
   * Prefijo para logs, por si querés distinguir handlers.
   */
  logPrefix?: string;
};

export class DniDtmfHandler {

   private session: RealtimeSession<CallCtx>;

   constructor(session: RealtimeSession<CallCtx>, options?: DniDtmfHandlerOptions) {
      this.session = session;
   }
}