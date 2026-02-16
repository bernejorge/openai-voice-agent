import { RealtimeSession, type RealtimeContextData } from "@openai/agents/realtime";
import type { CallCtx } from "./../interfaces/CallCtx.js";
import type { RunContext } from "@openai/agents";

export class HistoryLogsHandler {
   private readonly session: RealtimeSession<CallCtx>;
   private enabled: boolean = true;

   constructor(session: RealtimeSession<CallCtx>) {
      this.session = session;
   }

   startLogging() {
      this.enabled = true;
   }

   stopLogging() {
      this.enabled = false;
   }
   private readonly onSessionClose =() => {
      this.stopLogging();

      //
   }
}