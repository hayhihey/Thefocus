import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add a valid Gemini API key in Settings > Secrets to use AI generation.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function runStructuredJson<T>(params: {
  prompt: string;
  systemInstruction: string;
  schema: Record<string, unknown>;
  thinkingLevel?: 'minimal' | 'low' | 'medium';
}): Promise<T> {
  const ai = getGeminiClient();
  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    input: params.prompt,
    system_instruction: params.systemInstruction,
    generation_config: {
      thinking_level: params.thinkingLevel ?? 'low',
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: params.schema,
    },
    store: false,
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response. Please try again.');
  }
  return JSON.parse(rawText) as T;
}

function handleApiError(res: express.Response, err: unknown) {
  const message = err instanceof Error ? err.message : 'Unexpected server error while calling Gemini API.';
  const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
  res.status(status).json({ error: message });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY') });
  });

  // 1. Natural-language schedule & flexible goal parser
  app.post('/api/ai/parse-schedule', async (req, res) => {
    try {
      const { text, existingSummary } = req.body as { text?: string; existingSummary?: string };
      if (!text || typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'Please enter a natural-language task or goal description.' });
        return;
      }

      const result = await runStructuredJson({
        systemInstruction:
          'You are FocusFlow AI, an expert personal scheduler. Convert natural-language goals into concrete, realistic time-blocked flexible tasks. Never schedule over prayer times; indicate preferred windows when appropriate (post-fajr, morning, afternoon, evening, any).',
        prompt: `User request: "${text.trim()}"\nExisting schedule context: ${existingSummary || 'Standard weekday with 5 daily Salah anchors.'}\nReturn 1 to 5 structured flexible goals.`,
        schema: {
          type: 'object',
          properties: {
            goals: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  durationMinutes: { type: 'integer' },
                  priority: { type: 'string', enum: ['critical', 'high', 'medium', 'low'] },
                  category: {
                    type: 'string',
                    enum: ['quran', 'pharmacy', 'hardware', 'innovation', 'finance', 'leadership', 'work', 'personal'],
                  },
                  preferredWindow: {
                    type: 'string',
                    enum: ['post-fajr', 'morning', 'afternoon', 'evening', 'any'],
                  },
                  notes: { type: 'string' },
                  checklist: { type: 'array', items: { type: 'string' } },
                },
                required: ['title', 'durationMinutes', 'priority', 'category', 'preferredWindow', 'notes', 'checklist'],
              },
            },
            rationale: { type: 'string' },
          },
          required: ['goals', 'rationale'],
        },
      });

      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 2. Cross-App Share Inbox intelligent parser & router
  app.post('/api/ai/parse-inbox', async (req, res) => {
    try {
      const { content, sourceApp, preferredAction } = req.body as {
        content?: string;
        sourceApp?: string;
        preferredAction?: string;
      };
      if (!content || typeof content !== 'string' || !content.trim()) {
        res.status(400).json({ error: 'Provide text, a link, or a transcript to analyze.' });
        return;
      }

      const result = await runStructuredJson({
        systemInstruction:
          'You are FocusFlow AI Cross-App Capture Engine. Parse shared links, WhatsApp/Telegram messages, articles, PDF excerpts, or voice notes into an actionable route: either a scheduled task with alarm, a high-signal summary note, or a dual-track Learning Hub module (Classical Foundations + Modern Frontiers) with 2 flashcards.',
        prompt: `Source app: ${sourceApp || 'Clipboard'}\nPreferred route hint: ${preferredAction || 'auto'}\nCaptured content:\n${content.trim()}`,
        schema: {
          type: 'object',
          properties: {
            routeType: { type: 'string', enum: ['task', 'note', 'learning'] },
            title: { type: 'string' },
            summary: { type: 'string' },
            paretoPoints: { type: 'array', items: { type: 'string' } },
            durationMinutes: { type: 'integer' },
            priority: { type: 'string', enum: ['critical', 'high', 'medium', 'low'] },
            trackId: {
              type: 'string',
              enum: ['quran', 'pharmacy', 'hardware', 'innovation', 'finance', 'leadership', 'custom'],
            },
            classicalFoundation: { type: 'string' },
            modernFrontier: { type: 'string' },
            checklist: { type: 'array', items: { type: 'string' } },
            flashcards: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  front: { type: 'string' },
                  back: { type: 'string' },
                },
                required: ['front', 'back'],
              },
            },
          },
          required: [
            'routeType',
            'title',
            'summary',
            'paretoPoints',
            'durationMinutes',
            'priority',
            'trackId',
            'classicalFoundation',
            'modernFrontier',
            'checklist',
            'flashcards',
          ],
        },
      });

      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 3. "Learn Anything" Dual-Track Curriculum & 80/20 Pareto Generator
  app.post('/api/ai/generate-curriculum', async (req, res) => {
    try {
      const { topic, blockMinutes, goalDepth } = req.body as {
        topic?: string;
        blockMinutes?: number;
        goalDepth?: string;
      };
      if (!topic || typeof topic !== 'string' || !topic.trim()) {
        res.status(400).json({ error: 'Please enter a book title, discipline, or skill to generate a curriculum.' });
        return;
      }

      const minutes = Math.min(45, Math.max(25, Number(blockMinutes) || 35));
      const result = await runStructuredJson({
        systemInstruction:
          'You are FocusFlow AI Accelerated Learning Architect. Apply the 80/20 Pareto Principle and Dual-Track Synthesis: pair timeless Classical/Standard Foundations with Modern Developments & Frontiers. Slice the curriculum into focused 25-to-45-minute study blocks ready for timetable slotting, plus SM-2 flashcards and a Feynman Teach-It-Back prompt.',
        prompt: `Topic / Book / Skill: "${topic.trim()}"\nTarget study block duration: ${minutes} minutes\nDepth level: ${goalDepth || 'Practitioner mastery'}`,
        thinkingLevel: 'medium',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            subtitle: { type: 'string' },
            paretoCore20: { type: 'array', items: { type: 'string' } },
            classicalTitle: { type: 'string' },
            classicalPoints: { type: 'array', items: { type: 'string' } },
            modernTitle: { type: 'string' },
            modernPoints: { type: 'array', items: { type: 'string' } },
            studyBlocks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  durationMinutes: { type: 'integer' },
                  focusObjective: { type: 'string' },
                  checklist: { type: 'array', items: { type: 'string' } },
                },
                required: ['title', 'durationMinutes', 'focusObjective', 'checklist'],
              },
            },
            feynmanPrompt: { type: 'string' },
            flashcards: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  front: { type: 'string' },
                  back: { type: 'string' },
                },
                required: ['front', 'back'],
              },
            },
          },
          required: [
            'title',
            'subtitle',
            'paretoCore20',
            'classicalTitle',
            'classicalPoints',
            'modernTitle',
            'modernPoints',
            'studyBlocks',
            'feynmanPrompt',
            'flashcards',
          ],
        },
      });

      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 4. Feynman "Teach-It-Back" Evaluator
  app.post('/api/ai/evaluate-feynman', async (req, res) => {
    try {
      const { topic, explanation } = req.body as { topic?: string; explanation?: string };
      if (!topic || !explanation || explanation.trim().length < 15) {
        res.status(400).json({ error: 'Write at least a couple of sentences explaining the concept in plain language.' });
        return;
      }

      const result = await runStructuredJson({
        systemInstruction:
          'You are a rigorous Feynman technique coach. Evaluate a learner’s plain-English explanation for accuracy, simplicity, and hidden blind spots. Be concise, constructive, and concrete.',
        prompt: `Concept: "${topic}"\nLearner's explanation:\n"${explanation.trim()}"`,
        schema: {
          type: 'object',
          properties: {
            clarityScore: { type: 'integer' },
            verdict: { type: 'string' },
            strengths: { type: 'array', items: { type: 'string' } },
            gapsToClose: { type: 'array', items: { type: 'string' } },
            sharperAnalogy: { type: 'string' },
            recommendedRating: { type: 'string', enum: ['again', 'hard', 'good', 'easy'] },
          },
          required: ['clarityScore', 'verdict', 'strengths', 'gapsToClose', 'sharperAnalogy', 'recommendedRating'],
        },
      });

      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 5. Daily 5-Minute Radar Refresh
  app.post('/api/ai/radar-brief', async (req, res) => {
    try {
      const { domains } = req.body as { domains?: string[] };
      const domainList = Array.isArray(domains) && domains.length > 0
        ? domains
        : ['Clinical Pharmacy & Biologics', 'Embedded Hardware & RF Sensing', 'First-Principles Engineering & AI', 'Value Finance & Unit Economics'];

      const result = await runStructuredJson({
        systemInstruction:
          'You are FocusFlow AI Daily 5-Minute Radar editor. Synthesize crisp, high-signal executive briefs so the user stays cutting-edge across their disciplines without scrolling feeds. Each brief must connect a timeless classical principle to a concrete modern shift and an actionable 5-minute takeaway.',
        prompt: `Create 4 concise executive radar briefs covering: ${domainList.join(', ')}.`,
        schema: {
          type: 'object',
          properties: {
            briefs: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  domain: { type: 'string' },
                  headline: { type: 'string' },
                  readMinutes: { type: 'integer' },
                  signalSummary: { type: 'string' },
                  classicalAnchor: { type: 'string' },
                  actionableTakeaway: { type: 'string' },
                },
                required: ['domain', 'headline', 'readMinutes', 'signalSummary', 'classicalAnchor', 'actionableTakeaway'],
              },
            },
          },
          required: ['briefs'],
        },
      });

      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 7. Learn With Ease — 60-Second Concept Simplifier & Memory Hook Generator
  app.post('/api/ai/simplify-concept', async (req, res) => {
    try {
      const { concept, level } = req.body as { concept?: string; level?: 'simple' | 'practitioner' | 'exam' };
      if (!concept || typeof concept !== 'string' || !concept.trim()) {
        res.status(400).json({ error: 'Enter any topic, drug, circuit, or concept to simplify.' });
        return;
      }

      const depthLabel =
        level === 'simple'
          ? 'Explain Like I am 12 (zero jargon, everyday analogy)'
          : level === 'exam'
          ? 'Exam & Viva Mastery (high-yield mechanisms, traps, and crisp keywords)'
          : 'Practitioner Clarity (practical mental model + real-world use)';

      const result = await runStructuredJson({
        systemInstruction:
          'You are FocusFlow AI Easy-Learning Coach. Make complex concepts effortless to grasp in 60 seconds using crystal-clear plain language, a vivid real-world analogy, a memorable mnemonic/memory hook, 3 core 80/20 takeaways, and 1 instant active-recall flashcard.',
        prompt: `Concept: "${concept.trim()}"\nDepth mode: ${depthLabel}`,
        schema: {
          type: 'object',
          properties: {
            conceptTitle: { type: 'string' },
            oneLineCore: { type: 'string' },
            plainExplanation: { type: 'string' },
            vividAnalogy: { type: 'string' },
            memoryHook: { type: 'string' },
            cheatSheetBullets: { type: 'array', items: { type: 'string' } },
            flashcardFront: { type: 'string' },
            flashcardBack: { type: 'string' },
          },
          required: [
            'conceptTitle',
            'oneLineCore',
            'plainExplanation',
            'vividAnalogy',
            'memoryHook',
            'cheatSheetBullets',
            'flashcardFront',
            'flashcardBack',
          ],
        },
      });

      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 6. Idea Combinator (Track 4) & Negotiation Coach (Track 6)
  app.post('/api/ai/sandbox', async (req, res) => {
    try {
      const { mode, inputA, inputB } = req.body as { mode?: string; inputA?: string; inputB?: string };
      if (!inputA || !inputB) {
        res.status(400).json({ error: 'Provide both inputs for synthesis.' });
        return;
      }

      const isNegotiation = mode === 'negotiation';
      const result = await runStructuredJson({
        systemInstruction: isNegotiation
          ? 'You are an executive negotiation & strategic leadership coach combining classical strategy with modern BATNA/tactical empathy.'
          : 'You are a first-principles inventor applying TRIZ and cross-disciplinary synthesis to combine two domains into a concrete, technically grounded invention.',
        prompt: isNegotiation
          ? `Scenario: ${inputA}\nUser's drafted response: ${inputB}\nCritique leverage, BATNA protection, and offer an upgraded tactical response.`
          : `Combine Domain/Principle A: "${inputA}" with Domain/Constraint B: "${inputB}". Propose an original high-leverage product or engineering concept.`,
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            synthesis: { type: 'string' },
            keySteps: { type: 'array', items: { type: 'string' } },
            riskOrCountermove: { type: 'string' },
          },
          required: ['title', 'synthesis', 'keySteps', 'riskOrCountermove'],
        },
      });

      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 8. #19 PDF/Text Document & #20 YouTube/Lecture Transcript 80/20 Deconstructor
  app.post('/api/ai/deconstruct-document', async (req, res) => {
    try {
      const { title, content, sourceType } = req.body as {
        title?: string;
        content?: string;
        sourceType?: string;
      };
      if (!content || typeof content !== 'string' || content.trim().length < 20) {
        res.status(400).json({ error: 'Paste or upload at least a paragraph of document or transcript text.' });
        return;
      }
      const result = await runStructuredJson({
        systemInstruction:
          'You are FocusFlow AI Document & Lecture Deconstructor. Extract the high-leverage 20% Pareto core, pair Classical Principles with Modern Frontiers, slice into 25-45m study blocks, and generate 3 crisp SM-2 flashcards.',
        prompt: `Source type: ${sourceType || 'Document'}\nTitle: ${title || 'Uploaded Study Material'}\nContent excerpt:\n${content.slice(0, 12000)}`,
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            summary: { type: 'string' },
            paretoCore20: { type: 'array', items: { type: 'string' } },
            classicalAnchor: { type: 'string' },
            modernFrontier: { type: 'string' },
            studyBlocks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  durationMinutes: { type: 'integer' },
                  focusObjective: { type: 'string' },
                },
                required: ['title', 'durationMinutes', 'focusObjective'],
              },
            },
            flashcards: {
              type: 'array',
              items: {
                type: 'object',
                properties: { front: { type: 'string' }, back: { type: 'string' } },
                required: ['front', 'back'],
              },
            },
          },
          required: ['title', 'summary', 'paretoCore20', 'classicalAnchor', 'modernFrontier', 'studyBlocks', 'flashcards'],
        },
      });
      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 9. #29 Cross-Topic Analogy Engine
  app.post('/api/ai/cross-analogy', async (req, res) => {
    try {
      const { hardConcept, masteredDomain } = req.body as { hardConcept?: string; masteredDomain?: string };
      if (!hardConcept || !masteredDomain) {
        res.status(400).json({ error: 'Specify both the hard concept and your familiar domain.' });
        return;
      }
      const result = await runStructuredJson({
        systemInstruction:
          'You are a Cross-Disciplinary Learning Architect. Map a difficult new concept 1-to-1 onto a domain the learner already knows deeply, highlighting where the analogy holds and where it breaks down.',
        prompt: `Explain "${hardConcept.trim()}" using the mental models of "${masteredDomain.trim()}".`,
        schema: {
          type: 'object',
          properties: {
            headline: { type: 'string' },
            bridgeAnalogy: { type: 'string' },
            componentMapping: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  newConceptPart: { type: 'string' },
                  familiarEquivalent: { type: 'string' },
                },
                required: ['newConceptPart', 'familiarEquivalent'],
              },
            },
            whereAnalogyBreaks: { type: 'string' },
          },
          required: ['headline', 'bridgeAnalogy', 'componentMapping', 'whereAnalogyBreaks'],
        },
      });
      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 10. #35 Multi-Turn Negotiation Roleplay Simulator
  app.post('/api/ai/negotiation-turn', async (req, res) => {
    try {
      const { scenario, history, userMessage } = req.body as {
        scenario?: string;
        history?: Array<{ role: string; text: string }>;
        userMessage?: string;
      };
      if (!scenario || !userMessage) {
        res.status(400).json({ error: 'Provide the negotiation scenario and your response.' });
        return;
      }
      const transcript = (history ?? [])
        .map((m) => `${m.role.toUpperCase()}: ${m.text}`)
        .join('\n');
      const result = await runStructuredJson({
        systemInstruction:
          'You play BOTH a sharp realistic counterparty in a high-stakes negotiation AND a tactical coach (BATNA, calibrated questions, Voss tactical empathy). Reply in character, then score leverage (0-100) and give one crisp coaching cue.',
        prompt: `Scenario: ${scenario}\nPrior turns:\n${transcript || 'Opening turn'}\nUser said: "${userMessage.trim()}"`,
        schema: {
          type: 'object',
          properties: {
            counterpartyReply: { type: 'string' },
            leverageScore: { type: 'integer' },
            tacticalFeedback: { type: 'string' },
            suggestedNextQuestion: { type: 'string' },
          },
          required: ['counterpartyReply', 'leverageScore', 'tacticalFeedback', 'suggestedNextQuestion'],
        },
      });
      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 11. #12 Voice-Command Quick Reschedule
  app.post('/api/ai/voice-reschedule', async (req, res) => {
    try {
      const { transcript, existingGoals } = req.body as { transcript?: string; existingGoals?: string[] };
      if (!transcript || !transcript.trim()) {
        res.status(400).json({ error: 'Speak or type a reschedule instruction.' });
        return;
      }
      const result = await runStructuredJson({
        systemInstruction:
          'You parse quick spoken schedule adjustments into concrete actions around immovable Salah anchors. Return actionType (add, extend, defer, or move-window), targetKeyword, minutesDelta, preferredWindow, and confirmation summary.',
        prompt: `Spoken command: "${transcript.trim()}"\nCurrent goals: ${(existingGoals ?? []).join('; ')}`,
        schema: {
          type: 'object',
          properties: {
            actionType: { type: 'string', enum: ['add', 'extend', 'defer', 'move-window'] },
            targetKeyword: { type: 'string' },
            newTitle: { type: 'string' },
            minutesDelta: { type: 'integer' },
            preferredWindow: { type: 'string', enum: ['post-fajr', 'morning', 'afternoon', 'evening', 'any'] },
            confirmation: { type: 'string' },
          },
          required: ['actionType', 'targetKeyword', 'newTitle', 'minutesDelta', 'preferredWindow', 'confirmation'],
        },
      });
      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 12. #38 Research Paper Radar (arXiv / PubMed Frontier Feed)
  app.post('/api/ai/research-radar', async (req, res) => {
    try {
      const { niche } = req.body as { niche?: string };
      const topic = niche?.trim() || 'Clinical Pharmacology & Embedded WiFi CSI Edge ML';
      const result = await runStructuredJson({
        systemInstruction:
          'You synthesize high-signal recent research themes from PubMed/arXiv domains into structured practitioner briefs with methodology, practical impact, and 1 active-recall question.',
        prompt: `Synthesize 3 concise research frontier briefs for: "${topic}"`,
        schema: {
          type: 'object',
          properties: {
            papers: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  sourceIndex: { type: 'string' },
                  title: { type: 'string' },
                  keyFinding: { type: 'string' },
                  practicalImpact: { type: 'string' },
                  recallQuestion: { type: 'string' },
                  recallAnswer: { type: 'string' },
                },
                required: ['sourceIndex', 'title', 'keyFinding', 'practicalImpact', 'recallQuestion', 'recallAnswer'],
              },
            },
          },
          required: ['papers'],
        },
      });
      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 13. #41 WhatsApp/Telegram Bot & #45 Browser Extension Capture Webhook Queue
  const webhookInboxQueue: Array<{ id: string; sourceApp: string; text: string; url?: string; receivedAt: string }> = [];

  app.post('/api/capture/webhook', (req, res) => {
    const { sourceApp, text, rawText, url } = req.body as {
      sourceApp?: string;
      text?: string;
      rawText?: string;
      url?: string;
    };
    const bodyText = typeof text === 'string' && text.trim() ? text : rawText;
    if (!bodyText || typeof bodyText !== 'string' || !bodyText.trim()) {
      res.status(400).json({ error: 'Missing text payload for FocusFlow capture webhook.' });
      return;
    }
    const entry = {
      id: `wh-${Date.now()}`,
      sourceApp: sourceApp || 'Telegram',
      text: bodyText.trim().slice(0, 2000),
      url: typeof url === 'string' ? url.trim().slice(0, 500) : undefined,
      receivedAt: new Date().toISOString(),
    };
    webhookInboxQueue.unshift(entry);
    if (webhookInboxQueue.length > 50) webhookInboxQueue.pop();
    res.status(201).json({ ok: true, captured: entry });
  });

  app.get('/api/capture/webhook', (_req, res) => {
    const items = webhookInboxQueue.splice(0, webhookInboxQueue.length);
    res.json({ items });
  });

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(__dirname, 'dist/index.html'));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FocusFlow AI server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
