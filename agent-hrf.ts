import { RealtimeAgent } from '@openai/agents/realtime';
import {
   validarDni,
   hrf_buscar_servicios,
   hrf_obtener_centros_para_el_servicio,
   buscar_turnos,
   asignar_turno,
   hrf_buscar_profesional,
   hrf_buscar_servicios_y_centros,
   hrf_buscar_prestaciones,
   hrf_obtener_mis_proximos_turnos,
   anular_turno,
   hrf_obtener_todos_los_centros_atencion,
   hrf_informacion_general,
   hrf_fecha_hora_argentina
} from "./agent-tools/tools-hrf.js";
import { colgar_llamada, transferir_llamada} from "./agent-tools/tools-hp.js";
import { systemPrompt3, systemPromptHRF, systemPromptHRFDNIDIGITO, systemPromptHRFMultiple } from './prompt.js';
import type { CallCtx } from './interfaces/CallCtx.js';


export const agent = new RealtimeAgent<CallCtx>({
   name: "Agente de Turnos HP",
   instructions: systemPromptHRFDNIDIGITO,
   tools: [
      validarDni,
      hrf_buscar_servicios,
      //hrf_obtener_centros_para_el_servicio, //quitada por el momento
      buscar_turnos,
      asignar_turno,
      hrf_buscar_profesional,
      hrf_buscar_servicios_y_centros,
      hrf_buscar_prestaciones,
      hrf_obtener_mis_proximos_turnos,
      anular_turno,
      colgar_llamada,
      transferir_llamada,
      hrf_obtener_todos_los_centros_atencion,
      hrf_informacion_general,
      hrf_fecha_hora_argentina
   ]
});
