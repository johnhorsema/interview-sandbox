/* Generated from src/protocol.ts by npm run generate:client. Do not edit. */
export type ClientMessage =
  | {
      type: "session.configure";
      context: string;
      language?: "en" | "zh-Hant" | "zh-Hans";
    }
  | {
      type: "audio.start";
      requestId: string;
      format: "wav" | "mp3";
    }
  | {
      type: "audio.chunk";
      requestId: string;
      data: string;
    }
  | {
      type: "audio.commit";
      requestId: string;
    }
  | {
      type: "text.input";
      requestId: string;
      text: string;
    }
  | {
      type: "response.cancel";
      requestId: string;
    }
  | {
      type: "session.reset";
    };

export type ServerMessage =
  | {
      type: "session.ready";
      sessionId: string;
      protocolVersion: "2";
      models: {
        transcription: "fish-audio/transcribe-2-pro:free";
        response: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free";
        speech: "fish-audio/s3-pro:free";
      };
      audioFormats: ("wav" | "mp3")[];
      maxAudioBytes: number;
      maxChunkBytes: number;
    }
  | {
      type: "session.configured";
    }
  | {
      type: "audio.accepted";
      requestId: string;
    }
  | {
      type: "transcript.delta";
      requestId: string;
      delta: string;
    }
  | {
      type: "transcript.done";
      requestId: string;
      text: string;
    }
  | {
      type: "response.start";
      requestId: string;
      speaker?: {
        index: number;
        name?: string;
        seat?: string | null;
      };
    }
  | {
      type: "response.delta";
      requestId: string;
      delta: string;
    }
  | {
      type: "response.text.done";
      requestId: string;
      text: string;
    }
  | {
      type: "speech.start";
      requestId: string;
      segment: number;
      text: string;
      mimeType: "audio/mpeg";
    }
  | {
      type: "speech.chunk";
      requestId: string;
      segment: number;
      sequence: number;
      data: string;
    }
  | {
      type: "speech.end";
      requestId: string;
      segment: number;
    }
  | {
      type: "response.done";
      requestId: string;
    }
  | {
      type: "response.cancelled";
      requestId: string;
    }
  | {
      type: "session.reset";
    }
  | {
      type: "error";
      requestId?: string;
      code:
        | "INVALID_MESSAGE"
        | "INVALID_STATE"
        | "BUSY"
        | "AUDIO_TOO_LARGE"
        | "INVALID_AUDIO"
        | "UPSTREAM_ERROR"
        | "NOT_CONFIGURED"
        | "TIMEOUT";
      message: string;
    };

export interface Health {
  status: "ok";
  protocolVersion: "2";
}
