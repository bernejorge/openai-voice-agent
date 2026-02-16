import { RealtimeAgent } from '@openai/agents/realtime';
import {
   validarDni,
   hp_buscar_servicios,
   hp_obtener_centros_para_el_servicio,
   buscar_turnos,
   asignar_turno,
   hp_buscar_profesional,
   hp_buscar_servicios_y_centros,
   hp_buscar_prestaciones,
   hp_obtener_mis_proximos_turnos,
   anular_turno,
   colgar_llamada,
   transferir_llamada  
} from "./agent-tools/tools-hp.js";
import { systemPrompt3 } from './prompt.js';


export type CallCtx = { callId: string; sipHost?: string };

export const agent = new RealtimeAgent<CallCtx>({
   name: "Agente de Turnos HP",
   instructions: systemPrompt3,
   tools: [
      validarDni,
      hp_buscar_servicios,
      hp_obtener_centros_para_el_servicio,
      buscar_turnos,
      asignar_turno,
      hp_buscar_profesional,
      hp_buscar_servicios_y_centros,
      hp_buscar_prestaciones,
      hp_obtener_mis_proximos_turnos,
      anular_turno,
      colgar_llamada,
      transferir_llamada
   ]
});
