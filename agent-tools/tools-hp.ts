// tools-hp.ts
// ------------------------------------------------------------
// Herramientas para la gestión de turnos en el Hospital Privado
// Compatibles con la Realtime API de OpenAI
// ------------------------------------------------------------
import { z } from "zod";
import { tool } from "@openai/agents/realtime";
import type { CallCtx } from "../interfaces/CallCtx.js";
import { estaEnHorarioAtencion } from "./../utils/horarios_atencion.js"

// Helper para obtener la fecha y hora en formato legible en español
export function timestamp(): string {
   try {
      return new Date().toLocaleString("es-AR");
   } catch {
      return new Date().toISOString();
   }
}

// ---------------- VALIDAR DNI ----------------
export const validarDni = tool({
   name: "validar_dni",
   description:
      "Valida que el número de DNI o documento del usuario se encuentre empadronado en el sistema. Devuelve el IdPersona y las coberturas disponibles del usuario.",
   parameters: z.object({
      dni: z.string().describe("Número de DNI o documento del usuario a validar."),
   }),
   execute: async (parameters) => {
      console.log(`[${timestamp()}] Validando DNI ${parameters.dni}...`);
      const url = `${process.env.BACKEND_URL}/turnoshp/validar-dni?dni=${parameters.dni}`;

      try {
         const response = await fetch(url, { headers: { "Content-Type": "application/json" } });
         if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

         const data = await response.json().catch(async () => ({ result: await response.text() }));

         if (Array.isArray(data.coberturas)) {
            const excluir = ["PARTICULAR", "APROSS"];
            data.coberturas = data.coberturas.filter(
               (cob: any) => !excluir.some((ex) => cob.nombre.includes(ex))
            );
         }

         return { success: true, data };
      } catch (error: any) {
         console.error("Error al validar DNI:", error.message);
         return { success: false, error: error.message };
      }
   },
});

// ---------------- BUSCAR SERVICIOS ----------------
export const hp_buscar_servicios = tool({
   name: "hp_buscar_servicios",
   description:
      "Busca servicios y prestaciones médicas del hospital según el texto de consulta.",
   parameters: z.object({
      consulta: z.string().describe("Texto con la consulta del usuario."),
   }),
   execute: async (parameters) => {
      console.log(`[${timestamp()}] hp_buscar_servicios:`, parameters);
      const url = `${process.env.BACKEND_URL}/turnoshp/buscar_servicio?inputText=${parameters.consulta}`;

      try {
         const response = await fetch(url, { headers: { "Content-Type": "application/json" } });
         if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

         const data = await response.json().catch(async () => ({ result: await response.text() }));
         return { success: true, data };
      } catch (error: any) {
         console.error("Error al buscar servicios:", error.message);
         return { success: false, error: error.message };
      }
   },
});


// ---------------- OBTENER CENTROS ----------------
export const hp_obtener_centros_para_el_servicio = tool({
   name: "hp_obtener_centros_para_el_servicio",
   description:
      "Recupera los centros de atención donde se realizan las prestaciones seleccionadas.",
   parameters: z.object({
      IdServicio: z.number(),
      IdPrestacion: z.number(),
   }),
   execute: async (parameters) => {
      console.log(`[${timestamp()}] hp_obtener_centros_para_el_servicio:`, parameters);
      const url = `${process.env.BACKEND_URL}/turnoshp/ObtenerCentroPorServiciosPrestacion?IdServicio=${parameters.IdServicio}&IdPrestacion=${parameters.IdPrestacion}`;

      try {
         const response = await fetch(url, { headers: { "Content-Type": "application/json" } });
         if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
         const data = await response.json();
         return { success: true, data };
      } catch (error: any) {
         console.error("Error al obtener centros:", error.message);
         return { success: false, error: error.message };
      }
   },
});

// ---------------- BUSCAR TURNOS ----------------
export const buscar_turnos = tool({
   name: "buscar_turnos",
   description:
      "Encuentra los primeros turnos disponibles a partir de una fecha para determinados días de la semana.",
   parameters: z.object({
      IdPersona: z.number(),
      IdCobertura: z.number(),
      IdServicio: z.number(),
      IdPrestacion: z.number(),
      IdCentroAtencion: z.number().nullable().optional(),
      fechaDesde: z.string().nullable().optional(),
      IdProfesional: z.number().nullable().optional(),
      DiasSemana: z.string().nullable().optional(),
      horaDesde: z.string().nullable().optional(),
      horaHasta: z.string().nullable().optional(),
   }),
   execute: async (parameters) => {
      console.log(`[${timestamp()}] buscar_turnos:`, parameters);
      const url = `${process.env.BACKEND_URL}/turnoshp/obtener_primeros_turnos_disponibles`;

      try {
         const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(parameters),
         });
         if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
         return { success: true, data: await response.json() };
      } catch (error: any) {
         console.error("Error al buscar turnos:", error.message);
         return { success: false, error: error.message };
      }
   },
});

// ---------------- ASIGNAR TURNO ----------------
export const asignar_turno = tool({
   name: "asignar_turno",
   description: "Asigna un turno a un paciente.",
   parameters: z.object({
      IdTurno: z.number(),
      IdPersona: z.number(),
      IdCobertura: z.number(),
      IdPrestacion: z.number(),
   }),
   execute: async (parameters) => {
      console.log(`[${timestamp()}] asignar_turno:`, parameters);
      const url = `${process.env.BACKEND_URL}/turnoshp/asignar`;

      try {
         const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(parameters),
         });
         if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
         return { success: true, data: await response.json() };
      } catch (error: any) {
         console.error("Error al asignar turno:", error.message);
         return { success: false, error: error.message };
      }
   },
});

// ---------------- BUSCAR PROFESIONAL ----------------
export const hp_buscar_profesional = tool({
   name: "hp_buscar_profesional",
   description: `Utiliza esta herramienta cuando el usuario quiera buscar un profesional por su nombre.
Devuelve los profesionales con los nombres más similares al valor pasado como parametro.`,
   parameters: z.object({
      nombreProfesional: z.string().describe("Nombre completo o parcial del profesional a buscar."),
   }),
   execute: async (parameters) => {
      console.log(`[${timestamp()}] hp_buscar_profesional:`, parameters);
      const url = `${process.env.BACKEND_URL}/getByProfesionalNameHP?inputText=Profesional: ${parameters.nombreProfesional}`;

      try {
         const response = await fetch(url, { headers: { "Content-Type": "application/json" } });

         if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

         const data = await response.json().catch(async () => ({ result: await response.text() }));
         return { success: true, data };
      } catch (error) {
         console.error("Error al buscar profesional:", error);
         return { success: false, error: (error as Error).message };
      }
   },
});

// ---------------- BUSCAR SERVICIOS y CENTROS ----------------
export const hp_buscar_servicios_y_centros = tool({
   name: "hp_buscar_servicios_y_centros",
   description: `Utiliza esta herramienta para recuperar los servicios que ofrece un profesional y en que centro de atención los ofrece. `,
   parameters: z.object({
      IdProfesional: z.number().describe("ID del profesional a consultar."),
   }),
   execute: async (parameters) => {
      console.log(`[${timestamp()}] hp_buscar_servicios_y_centros:`, parameters);
      const url = `${process.env.BACKEND_URL}/turnoshp/obtener-servicios-centros?IdProfesional=${parameters.IdProfesional}`;

      try {
         const response = await fetch(url, { headers: { "Content-Type": "application/json" } });

         if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

         const data = await response.json().catch(async () => ({ result: await response.text() }));
         return { success: true, data };
      } catch (error) {
         console.error("Error al buscar servicios y centros del profesional:", error);
         return { success: false, error: (error as Error).message };
      }

   },
});

// ---------------- BUSCAR PRESTACIONES ----------------
export const hp_buscar_prestaciones = tool({
   name: "hp_buscar_prestaciones",
   description: `Utiliza esta herramienta para obtener las prestaciones que ofrece un profesional o médico en un centro de atención, para un servicio determinado. Por ejemplo  Consulta Medica, Telemedicina, Colocacion de holter.`,
   parameters: z.object({
      IdProfesional: z.number().describe("ID del profesional a consultar."),
      IdCentroAtencion: z.number().describe("ID del centro de atención a consultar."),
      IdServicio: z.number().describe("ID del servicio a consultar."),
   }),
   execute: async (parameters) => {
      console.log(`[${timestamp()}] hp_buscar_prestaciones:`, parameters);
      const url = `${process.env.BACKEND_URL}/turnos/obtener-prestaciones`;

      const options = {
         method: 'POST',
         headers: {
            'Content-Type': 'application/json',
         },
         body: JSON.stringify({
            IdCentroAtencion: parameters.IdCentroAtencion, // El string con la información del cliente
            IdServicio: parameters.IdServicio,        // El string con la lista de productos
            IdProfesional: parameters.IdProfesional,
         })
      };

      try {
         const response = await fetch(url, options);
         if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

         const data = await response.json().catch(async () => ({ result: await response.text() }));
         return { success: true, data };
      } catch (error) {
         console.error("Error al buscar prestaciones del profesional:", error);
         return { success: false, error: (error as Error).message };
      }
   },
});

// ---------------- OBTERNR MIS PROXIMOS TURNO ----------------
export const hp_obtener_mis_proximos_turnos = tool({
   name: "hp_obtener_mis_proximos_turnos",
   description: `Utiliza esta herramienta para obtener los próximos turnos asignados a un paciente.`,
   parameters: z.object({
      IdPersona: z.number().describe("ID de la persona a consultar."),
   }),
   execute: async (parameters) => {
      console.log(`[${timestamp()}] hp_obtener_mis_proximos_turnos:`, parameters);
      
      const url = `${process.env.BACKEND_URL}/turnos/mis-turnos`;  
      
      const options = {
         method: 'POST',
         headers: {
            'Content-Type': 'application/json',
         },
         body: JSON.stringify({
            IdPersona: parameters.IdPersona
         })
      };

      try {
         const response = await fetch(url, options);
         if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
         const data = await response.json().catch(async () => ({ result: await response.text() }));
         return { success: true, data };
      } catch (error) {
         console.error("Error al obtener mis próximos turnos:", error);
         return { success: false, error: (error as Error).message }
      }
   }
});

// ---------------- ANULAR TURNO ----------------
export const anular_turno = tool({
   name: "anular_turno",
   description: "Anula un turno previamente asignado a un paciente.",
   parameters: z.object({
      IdTurno: z.number().describe("ID del turno a anular."),
      IdPersona: z.number().describe("ID de la persona que tiene el turno."),
   }),
   execute: async (parameters) => {
      console.log(`[${timestamp()}] anular_turno:`, parameters);
      const url = `${process.env.BACKEND_URL}/turnos/anular_turno`;

      const options = {
         method: 'POST',
         headers: {
            'Content-Type': 'application/json',
         },
         body: JSON.stringify({
            IdTurno: parameters.IdTurno,
            IdPersona: parameters.IdPersona
         })
      };

      try {
         const response = await fetch(url, options);
         if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

         const data = await response.json().catch(async () => ({ result: await response.text() }));
         return { success: true, data };
      } catch (error) {
         console.error("Error al anular el turno:", error);
         return { success: false, error: (error as Error).message };
      }
   },
});

// ---------------- TRANSFERIR LLAMADA ----------------
export const transferir_llamada = tool({
   name: "transferir_llamada",
   description: `Transfiere la llamada actual a un destino SIP configurado en el entorno.
Usar esta herramienta cuando el usuario solicita hablar con un operador humano o cuando se requiere derivar la llamada.`,
   parameters: z.object({
      motivo: z.string().describe("Motivo por el cual se transfiere la llamada."),
   }), // sin parámetros
    execute: async (parameters, ctx) => {
      const callId = (ctx?.context as CallCtx)?.callId;
      if (!callId) {
         return {
            success: false,
            error: "No hay callId disponible en el contexto de la llamada.",
         };
      };

      if( !estaEnHorarioAtencion() ) {
         return{
            success: false,
            message: "No es posible derivar la llamada fuera del horario de atención.",
         };
      };

      const targetUri = process.env.SIP_TRANSFER_TARGET;
      if (!targetUri) {
         return {
            success: false,
            message:
               "No es posible derivar la llamada en este momento. El destino de transferencia no está configurado.",
         };
      }

      const baseUrl = `https://api.openai.com/v1/realtime/calls/${encodeURIComponent(callId)}`;
      const headers = {
         Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
         "Content-Type": "application/json",
      };

      console.info(`👉 Motivo de la transferencia ${callId}: ${parameters.motivo}`);

      try {
         // ⏳ Esperar 5 segundos antes de transferir
         await new Promise((resolve) => setTimeout(resolve, 5000));

         // 1️⃣ Enviar la solicitud de transferencia (REFER)
         const referRes = await fetch(`${baseUrl}/refer`, {
            method: "POST",
            headers,
            body: JSON.stringify({ target_uri: targetUri }),
         });

         if (!referRes.ok) {
            const text = await referRes.text();
            return {
               success: false,
               message: `No se pudo derivar la llamada (HTTP ${referRes.status}).`,
               error: text,
            };
         }

         console.log(`✅ Llamada derivada correctamente a ${targetUri}`);
         
         // 2️⃣ Intentar finalizar la llamada en OpenAI (sin interrumpir si falla)
         try {
            setTimeout(async () => {
               const hangupRes = await fetch(`${baseUrl}/hangup`, {
                  method: "POST",
                  headers,
               });

               if (!hangupRes.ok) {
                  const text = await hangupRes.text();
                  console.warn(
                     `⚠️ No se pudo finalizar la llamada (HTTP ${hangupRes.status}).`,
                     text
                  );
               } else {
                  console.log(`📞 Llamada finalizada localmente tras la transferencia.`);
               }
            }, 1500);
         } catch (hangupError) {
            console.warn("⚠️ Error al intentar colgar la llamada:", hangupError);
         }

         return {
            success: true,
            message: `Llamada derivada correctamente a ${targetUri}. *No es necesario que hables para indicarle al usuario*.`,
         };
      } catch (error: any) {
         console.error("❌ Error al transferir la llamada:", error);
         return {
            success: false,
            message: "Error al intentar derivar la llamada.",
            error: error.message,
         };
      }
   },
});

// ---------------- COLGAR LLAMADA ----------------
export const colgar_llamada = tool({
  name: "colgar_llamada",
  description: `Finaliza la llamada actual (hangup). Usar cuando la conversación ha terminado o el usuario lo solicita.`,
  parameters: z.object({
    reason: z.string().optional().describe("Motivo del corte (opcional)."),
  }),
  execute: async (_args, ctx) => {
    // Retornar una promesa que se resuelve después del timeout
    return new Promise((resolve) => {
      setTimeout(async () => {
        const callId = (ctx?.context as CallCtx)?.callId;
        if (!callId) {
          resolve({
            success: false,
            error: "No hay callId disponible en el contexto.",
          });
          return;
        }

        const url = `https://api.openai.com/v1/realtime/calls/${encodeURIComponent(callId)}/hangup`;

        try {
          const res = await fetch(url, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
            },
          });

          if (!res.ok) {
            const text = await res.text();
            resolve({
              success: false,
              error: `Error al colgar (${res.status}): ${text}`,
            });
            return;
          }

          console.log(`Llamada ${callId} finalizada correctamente.`);
          resolve({
            success: true,
            message: "Llamada finalizada correctamente.",
          });
        } catch (error: any) {
          console.error("Error al colgar la llamada:", error);
          resolve({
            success: false,
            error: error.message,
          });
        }
      }, 5000); // Espera 5 segundos antes de cortar
    });
  },
});

// ---------------- FECHA Y HORA ACTUAL DE ARGENTINA (UTC-3) ----------------
export const hp_fecha_hora_argentina = tool({
   name: "hp_fecha_hora_argentina",
   description:
      "Devuelve la fecha y hora actual de Argentina (UTC-3) en formato yyyy-MM-dd HH:mm:ss.",
   parameters: z.object({}),
   execute: async () => {
      try {
         const date = new Date();

         // Forzamos la zona horaria de Argentina
         const dateInArgentina = new Intl.DateTimeFormat("es-AR", {
            timeZone: "America/Argentina/Buenos_Aires",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false,
         })
            .formatToParts(date)
            .reduce((acc: any, part) => {
               acc[part.type] = part.value;
               return acc;
            }, {});

         // Armamos el formato solicitado: yyyy-MM-dd HH:mm:ss
         const fechaHoraArgentina = `${dateInArgentina.year}-${dateInArgentina.month}-${dateInArgentina.day} ${dateInArgentina.hour}:${dateInArgentina.minute}:${dateInArgentina.second}`;

         console.log(`[${timestamp()}] hp_fecha_hora_argentina ejecutada → ${fechaHoraArgentina}`);

         return {
            success: true,
            data: {
               fechaHoraArgentina,
               zona: "UTC-3",
            },
         };
      } catch (err: any) {
         console.error("Error en hp_fecha_hora_argentina:", err.message);
         return {
            success: false,
            error: err.message,
         };
      }
   },
});

