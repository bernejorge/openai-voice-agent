import { RealtimeSession } from '@openai/agents/realtime'
import type { CallCtx } from './../interfaces/CallCtx.js';

export class SilenceHandler {

   private silenceTimeout: NodeJS.Timeout | null = null;
   private SILENCE_MS: number;
   private session: RealtimeSession<CallCtx>;
   private inToolCall: boolean = false;
   private silenceCounter = 0;

   constructor(session: RealtimeSession<CallCtx>, silenceMs: number) {
      this.session = session;
      this.SILENCE_MS = silenceMs;
   }


   // 🔹 Handlers que vamos a poder desuscribir luego
   private readonly onTransportEvent = (event: any) => {
      //console.log("EVENT →", event.type, event);

      if (event.type === "input_audio_buffer.dtmf_event_received") {
         //console.log("DTMF RECIBIDO →", event.event);
         this.stopSilenceTimer();
         this.startSilenceTimer();
      } else if (event.type === "input_audio_buffer.speech_started") {
         // el usuario comenzó a hablar → no es silencio
         this.stopSilenceTimer();
         this.silenceCounter = 0; // Resetear contador de silencio
         
      } else if (event.type === "output_audio_buffer.stopped") {
         // el agente terminó de hablar → comenzar el timer de silencio
         this.startSilenceTimer();
      }
   };

   private readonly onAgentStart = () => {
      // cuando el agente comienza una respuesta, parar el timer de silencio
      this.stopSilenceTimer();
   };

   private readonly onAudioInterrupted = () => {
      // usuario interrumpe al asistente → actividad humana
      this.stopSilenceTimer();
      this.silenceCounter = 0; // Resetear contador de silencio
      
   };

   public initialize() {

      // Suscribir a eventos
      this.session.transport.on("*", this.onTransportEvent);
      this.session.on("agent_start", this.onAgentStart);
      this.session.on("audio_interrupted", this.onAudioInterrupted);

      this.session.on("agent_tool_start", (toolEvent) => {
         // El agente empezó a usar una herramienta
         this.inToolCall = true;
         
      });

      this.session.on("agent_tool_end", () => {
         // El agente terminó de usar una herramienta
         this.inToolCall = false;
        
      });

   }

   private startSilenceTimer(): void {
      if (this.silenceTimeout) {
         clearTimeout(this.silenceTimeout);
      }
      this.silenceTimeout = setTimeout(() => {
         this.stopSilenceTimer();
         this.session.sendMessage("Se ha detectado un silencio prolongado. Informar al usuario de la situacion");
         this.silenceCounter++;
         
      }, this.SILENCE_MS);
   }
   private stopSilenceTimer() {
      if (this.silenceTimeout) {
         clearTimeout(this.silenceTimeout);
         this.silenceTimeout = null;
      }
   }

   public stop(): void {
      this.stopSilenceTimer();

      //Desuscribir listeners
      this.session.transport.off("*", this.onTransportEvent);
      this.session.off("agent_start", this.onAgentStart);
      this.session.off("audio_interrupted", this.onAudioInterrupted);
   }
}