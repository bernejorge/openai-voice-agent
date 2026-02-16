import fastifyFactory from 'fastify';
import fastifyRawBody from 'fastify-raw-body';
import dotenv from 'dotenv';
import OpenAI from 'openai';
import { APIError, InvalidWebhookSignatureError } from 'openai/error';
import {
  OpenAIRealtimeSIP,
  RealtimeSession,
  type RealtimeItem,
  type RealtimeSessionOptions,
} from '@openai/agents/realtime';
import { agent } from './agent-hrf.js';
import { getInitialAgent } from './agent-hrf-multiple.js';
//import { agent } from './agent-hp.js'; // cambiar a este para usar el agente de HP
import type { CallCtx } from './interfaces/CallCtx.js';
import { SALUDO_INICIAL, SALUDO_INICIAL_HRF } from './prompt.js';
import { timestamp } from './agent-tools/tools-hp.js';
import { SilenceHandler } from './handlers/silence-handler.js';
import { DtmfDniHandler } from './handlers/dtmf-handler.js';

dotenv.config();

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_WEBHOOK_SECRET = process.env.OPENAI_WEBHOOK_SECRET;
const PORT = Number(process.env.PORT ?? 8000);

if (!OPENAI_API_KEY || !OPENAI_WEBHOOK_SECRET) {
  console.error(
    'Missing OPENAI_API_KEY or OPENAI_WEBHOOK_SECRET environment variables.',
  );
  process.exit(1);
}

const apiKey = OPENAI_API_KEY!;
const webhookSecret = OPENAI_WEBHOOK_SECRET!;

const openai = new OpenAI({
  apiKey,
  webhookSecret,
});

async function main() {
  const fastify = fastifyFactory();
  await fastify.register(fastifyRawBody, {
    field: 'rawBody',
    global: false,
    encoding: 'utf8',
    runFirst: true,
    routes: ['/webhook'],
  });

  const activeCallTasks = new Map<string, Promise<void>>();
  const startingAgent = agent;

  //const startingAgent = authenticationAgent;
  // startingAgent.handoffDescription = "Agente especializado en gestionar turnos médicos en el Hospital Raul Angel Ferreyra";
  // authenticationAgent.handoffs = [startingAgent];
  // startingAgent.handoffs = [ authenticationAgent];

  // Reuse the same session options when accepting the call and when instantiating the session so
  // the SIP payload remains in sync with the live websocket session.
  const sessionOptions: Partial<RealtimeSessionOptions<CallCtx>> = {
    model: 'gpt-realtime',
    config: {
      tracing: {
        workflow_name: "Agente de Turnos HP",
        group_id: "turnos_hp_v1"
      },
      audio: {

        input: {
          format: 'pcm16',
          transcription: {
            model: 'gpt-4o-transcribe',
            language: 'es',
          },
          noiseReduction: {
            type: 'near_field',
          },
        
          turnDetection: { type: 'semantic_vad', interruptResponse: true },
        },
        output: {
          speed: 1.0,
          voice: "marin"
        },
      },
    },
  };

  async function acceptCall(callId: string): Promise<void> {
    try {
      // Build the initial session config using the agent data and session options
      const initialConfig = await OpenAIRealtimeSIP.buildInitialConfig<CallCtx>(
        startingAgent,
        sessionOptions

      );
      await openai.realtime.calls.accept(callId, initialConfig);
      console.info(`[${timestamp()}] Accepted call ${callId}`);
    } catch (error) {
      if (error instanceof APIError && error.status === 404) {
        console.warn(
          `Call ${callId} no longer exists when attempting accept. Skipping.`,
        );
        return;
      }
      throw error;
    }
  }

  function logHistoryItem(item: RealtimeItem): void {
    if (item.type !== 'message') {
      return;
    }

    if (item.role === 'user') {
      for (const content of item.content) {
        if (content.type === 'input_text' && content.text) {
          console.info(`Caller: ${content.text}`);
        } else if (content.type === 'input_audio' && content.transcript) {
          console.info(`Caller (audio transcript): ${content.transcript}`);
        }
      }
    } else if (item.role === 'assistant') {
      for (const content of item.content) {
        if (content.type === 'output_text' && content.text) {
          console.info(`Assistant (text): ${content.text}`);
        } else if (content.type === 'output_audio' && content.transcript) {
          console.info(`Assistant (audio transcript): ${content.transcript}`);
        }
      }
    }
  }

  async function observeCall(callId: string, sipHost?: string, from?: string): Promise<void> {
    const session = new RealtimeSession<CallCtx>(startingAgent, {
      transport: new OpenAIRealtimeSIP(),
      ...sessionOptions,
      context: { callId, sipHost, phoneNumber: from },
    });


    const silenceHandler = new SilenceHandler(session, 5000); // 5 segundos de silencio
    const dtmfHandler = new DtmfDniHandler(session);

    session.on('history_added', (item: RealtimeItem) => logHistoryItem(item));
    session.on('agent_handoff', (_context, fromAgent, toAgent) => {
      console.info(`Handing off from ${fromAgent.name} to ${toAgent.name}.`);
    });
    session.on('error', (event) => {
      console.error('Realtime session error:', event.error);
    });
    session.on('agent_tool_start', (toolEvent) => {
      const history = (toolEvent as any)?.context?.history ?? [];
      const last = history[history.length - 1];

      // Safely derive a tool name from the last history item (use any casts to avoid strict type errors)
      const nombre =
        (last as any)?.name ??
        (last as any)?.tool?.name ??
        (Array.isArray((last as any)?.content) &&
          (((last as any).content.find((c: any) => c.name) as any)?.name ??
            ((last as any).content.find((c: any) => c.text) as any)?.text)) ??
        'unknown';

      console.info(`Agent is starting to use tool: ${nombre}`);
    });

    session.on("audio_start", () => {


    })
    session.on("audio_stopped", () => {

    })




    try {
      await session.connect({ apiKey, callId });
      console.info(`[${timestamp()}] Attached to realtime call ${callId}`);

      session.transport.sendEvent({
        type: 'response.create',
        response: {
          //instructions: `Say exactly '${SALUDO_INICIAL}' now before continuing the conversation.`,
          instructions: `Say exactly '${SALUDO_INICIAL_HRF}' now before continuing the conversation.`,
        },
      });

      silenceHandler.initialize();
      dtmfHandler.initialize();

      // session.transport.on("input_audio_buffer.dtmf_event_received", (event) => {
      //     console.log("DTMF RECIBIDO →", event.event);
      // });

      // session.transport.on("conversation.item.input_audio_transcription.completed", (event) => {
      //   console.log("TRANSCRIPCIÓN DE LO QUE DIJO EL USUARIO →", event.transcript);
      // });

      await new Promise<void>((resolve) => {
        const handleDisconnect = () => {
          session.transport.off('disconnected', handleDisconnect);
          resolve();
        };
        session.transport.on('disconnected', handleDisconnect);
      });
    } catch (error) {
      console.error(`Error while observing call ${callId}:`, error);
    } finally {

      try {
        // session.removeAllListeners();
        // const n = session.rawListeners('agent_start').length;
        // console.info(`Number of 'agent_start' listeners: ${n}`);
        silenceHandler.stop();
        dtmfHandler.stop();
      } catch (e) {
        console.error("Error removing listeners:", e);
      }

      session.close();
      console.info(`[${timestamp()}] Call ${callId} ended`);
    }
  }

  fastify.post('/webhook', async (request, reply) => {
    const rawBody = (request as unknown as { rawBody?: string | Buffer })
      .rawBody;
    const payload =
      typeof rawBody === 'string' ? rawBody : rawBody?.toString('utf8');

    if (!payload) {
      reply
        .status(400)
        .send({ error: 'Missing raw body for webhook verification.' });
      return;
    }

    let event: Awaited<ReturnType<typeof openai.webhooks.unwrap>>;
    try {
      event = await openai.webhooks.unwrap(payload, request.headers);
    } catch (error) {
      if (error instanceof InvalidWebhookSignatureError) {
        console.warn('Invalid webhook signature.');
        reply.status(400).send({ error: 'Invalid webhook signature.' });
        return;
      }
      console.error('Failed to parse webhook payload.', error);
      reply.status(500).send({ error: 'Failed to parse webhook payload.' });
      return;
    }

    if (event.type === 'realtime.call.incoming') {

      const callId = event.data.call_id;

      const phoneNumber = event.data?.sip_headers?.filter((hdr) =>
        hdr.name.toLowerCase() === 'from',
      )[0]?.value || "unknown";

      if (!callId) {
        console.error('Test incoming call webhook.');
        reply.status(200).send({ ok: true });
        return;
      }

      try {
        //aceotar la llamada*******************
        await acceptCall(callId);
      } catch (error) {
        console.error(`Failed to accept call ${callId}:`, error);
        reply.status(500).send({ error: 'Failed to accept call.' });
        return;
      }

      if (!activeCallTasks.has(callId)) {
        const task = observeCall(callId, undefined, phoneNumber)
          .catch((error) => {
            console.error(
              `Unhandled error while observing call ${callId}:`,
              error,
            );
          })
          .finally(() => {
            activeCallTasks.delete(callId);
          });
        activeCallTasks.set(callId, task);
      } else {
        console.info(
          `Call ${callId} already being observed; skipping duplicate webhook.`,
        );
      }
    }

    reply.status(200).send({ ok: true });
  });

  fastify.get('/', async () => ({ status: 'ok' }));

  const shutdown = async () => {
    try {
      await fastify.close();
    } catch (error) {
      console.error('Error during shutdown.', error);
    } finally {
      process.exit(0);
    }
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  try {
    await fastify.listen({ host: '0.0.0.0', port: PORT });
    console.log(`Server listening on port ${PORT}`);
  } catch (error) {
    console.error('Failed to start server.', error);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('Failed to start server.', error);
  process.exit(1);
});
