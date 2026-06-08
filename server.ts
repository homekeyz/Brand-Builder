import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

// Body parsing middleware
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Lazy initializer for Google GenAI client
let aiClient: GoogleGenAI | null = null;
function getGeminiAI(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is required. Please make sure you have added your API Key in the Secrets panel or via the Paid Model Flow.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// 1. Endpoint to generate the consistent Brand Specification & Prompt templates
app.post("/api/brand/generate-spec", async (req, res) => {
  try {
    const { productName, productCategory, userDescription, styleTheme } = req.body;

    if (!productName || !userDescription) {
      return res.status(400).json({ error: "Product Name and Description are required." });
    }

    const ai = getGeminiAI();

    // Prompts instructing the model to generate the spec block, aesthetics, and 3 standard mediums.
    const prompt = `
      Create a brand brand-identity pack and tailored image generation prompts for the product: "${productName}".
      Category: ${productCategory || "Product"}
      Description from user: "${userDescription}"
      Desired visual theme/style: "${styleTheme || "Minimalist Modern"}"

      Your goal is to build a master visual concept for the product called the "Detailed Spec" (the consistency anchor).
      This detailed spec must paint an incredibly clear, specific picture of the product itself—its exact shape, colors, materials, branding, finishes, and visual textures.

      Then, generate highly detailed scenery prompts for three creative mediums to imagine how this exact product would look:
      1. billboard: A cinematic, widescreen outdoors scene featuring a giant billboard advertising this product in an urban center or highway at twilight.
      2. newspaper: A flat-lay photo of an old or modern newsprint newspaper flat on a wooden table, featuring a prominent black & white printed advertisement for this product.
      3. social_post: A crisp, professional, minimalist studio tabletop photo with elegant lightning, clean props, and soft-focus, optimized for an aesthetic Instagram product showcase.

      CRITICAL CONSTRAINTS:
      - There MUST be absolutely no people, no human figures, no hands, no faces, or limbs in ANY of the generated prompts or specifications.
      - The descriptions must be extremely visual, detailing materials, specular reflections, compositions, and atmospheric lighting.
      - Always include negative reinforcement such as "No people, vacant, empty of human presence" in the prompts themselves.
    `;

    const systemInstruction = `
      You are a world-class branding consultant, art director, and prompt-crafting expert.
      Your output must align with a highly detailed JSON schema.
      Crucially, ensure NO humans, hands, or people are mentioned anywhere and are explicitly barred from the scene prompts.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            productName: { type: Type.STRING },
            tagline: { 
              type: Type.STRING, 
              description: "A short, memorable tagline for the product brand." 
            },
            brandExplanation: { 
              type: Type.STRING, 
              description: "A professional design rationale explaining the aesthetic choices of the brand." 
            },
            detailedSpec: { 
              type: Type.STRING, 
              description: "The Consistency Anchor: A highly detailed 2-3 sentence visual description of the product's precise form, material, texture, lettering, color scheme, and detailing. Do NOT mention people or hands." 
            },
            brandAesthetic: { 
              type: Type.STRING, 
              description: "The visual aesthetic/color palette palette used, e.g., Pastel Mint & Natural Wood." 
            },
            mediums: {
              type: Type.OBJECT,
              properties: {
                billboard: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    aspectRatio: { type: Type.STRING },
                    prompt: { 
                      type: Type.STRING, 
                      description: "Detailed scenic prompt for 'gemini-2.5-flash-image'. Specify a widescreen cinematic shot (16:9) of a large outdoor billboard displaying the product with bold branding. Exclude people, include twilight or urban lights atmospheres." 
                    },
                    description: { type: Type.STRING }
                  },
                  required: ["title", "aspectRatio", "prompt", "description"]
                },
                newspaper: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    aspectRatio: { type: Type.STRING },
                    prompt: { 
                      type: Type.STRING, 
                      description: "Detailed scenic prompt for 'gemini-2.5-flash-image'. Specify a 3:4 monochrome newspaper print advertisement layout, displaying the product with halftone ink texture. Exclude people, include paper creases, desktop flatlay." 
                    },
                    description: { type: Type.STRING }
                  },
                  required: ["title", "aspectRatio", "prompt", "description"]
                },
                social_post: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    aspectRatio: { type: Type.STRING },
                    prompt: { 
                      type: Type.STRING, 
                      description: "Detailed scenic prompt for 'gemini-2.5-flash-image'. Specify a 1:1 square high-end minimalist studio product rendering with beautiful soft shadow play and premium texture layers. Exclude people." 
                    },
                    description: { type: Type.STRING }
                  },
                  required: ["title", "aspectRatio", "prompt", "description"]
                }
              },
              required: ["billboard", "newspaper", "social_post"]
            }
          },
          required: ["productName", "tagline", "brandExplanation", "detailedSpec", "brandAesthetic", "mediums"]
        }
      }
    });

    const textOutput = response.text;
    if (!textOutput) {
      throw new Error("Failed to generate brand specification.");
    }

    const data = JSON.parse(textOutput.trim());
    res.json(data);
  } catch (error: any) {
    console.error("Error generating brand spec:", error);
    res.status(500).json({ error: error.message || "An error occurred while generating the brand specification." });
  }
});

// 2. Endpoint to generate custom brand mediums (e.g. coffee cup wrapper, subway ad, etc.)
app.post("/api/brand/generate-custom-medium", async (req, res) => {
  try {
    const { productName, detailedSpec, brandAesthetic, mediumName, mediumDescription, aspectRatio } = req.body;

    if (!productName || !detailedSpec || !mediumName) {
      return res.status(400).json({ error: "Product details and custom medium name are required." });
    }

    const ai = getGeminiAI();

    const prompt = `
      We have an existing product: "${productName}"
      Its core visual consistency spec (Consistency Anchor) is: "${detailedSpec}"
      The brand aesthetic theme is: "${brandAesthetic}"

      We want to imagine this product on a new custom medium: "${mediumName}" (Description: "${mediumDescription || "Standard visual setting"}").
      The aspect ratio is "${aspectRatio || "1:1"}".

      Create an optimized image generation prompt for this medium.
      CRITICAL INSTRUCTIONS:
      - The prompt MUST include the detailed spec description to maintain perfect physical consistency of the product.
      - The prompt MUST strictly forbid any people or human limbs of any kind (e.g., no hands holding it, no portraits, completely vacant).
      - The description should be highly photorealistic, styled, and vivid.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            aspectRatio: { type: Type.STRING },
            prompt: { type: Type.STRING, description: "Highly detailed image generation prompt with beautiful lighting, texture descriptions, empty of people, containing the exact detailed spec of the product." },
            description: { type: Type.STRING, description: "A elegant description of what this custom medium is depicting." }
          },
          required: ["title", "aspectRatio", "prompt", "description"]
        }
      }
    });

    const textOutput = response.text;
    if (!textOutput) {
      throw new Error("Failed to generate custom medium.");
    }

    const data = JSON.parse(textOutput.trim());
    res.json(data);
  } catch (error: any) {
    console.error("Error generating custom medium:", error);
    res.status(500).json({ error: error.message || "An error occurred while building the custom medium prompt." });
  }
});

// 3. Endpoint to generate the image using Nano-Banana (gemini-2.5-flash-image)
app.post("/api/brand/generate-image", async (req, res) => {
  try {
    const { prompt, aspectRatio } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required for generating an image." });
    }

    const ai = getGeminiAI();

    // Inject strict negative instructions to prevent any people just in case
    const strictPrompt = `${prompt} Ensure the image is completely devoid of people, human figures, faces, or hands. Minimalist, high resolution, pristine scene composition.`;

    // Ensure valid aspect ratio (supported: "1:1", "3:4", "4:3", "9:16", "16:9")
    let finalAspectRatio = "1:1";
    const validRatios = ["1:1", "3:4", "4:3", "9:16", "16:9"];
    if (aspectRatio && validRatios.includes(aspectRatio)) {
      finalAspectRatio = aspectRatio;
    }

    console.log(`Generating image using 'gemini-2.5-flash-image' with prompt: "${strictPrompt}" and aspect ratio: "${finalAspectRatio}"`);

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image", // Nano-Banana
      contents: {
        parts: [
          {
            text: strictPrompt,
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: finalAspectRatio as any,
        }
      }
    });

    let base64Image = "";

    if (response.candidates && response.candidates[0]?.content?.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          base64Image = part.inlineData.data;
          break;
        }
      }
    }

    if (!base64Image) {
      // Sometimes it could return text error or blank, let's log everything
      console.error("Gemini Image generation did not return an inlineData part. Response structure: ", JSON.stringify(response));
      throw new Error("No image was returned by the Nano-Banana model. Please check your prompt description or API balance.");
    }

    const imageUrl = `data:image/png;base64,${base64Image}`;
    res.json({ imageUrl });

  } catch (error: any) {
    console.error("Error generating image:", error);
    res.status(500).json({ error: error.message || "An error occurred during image generation using the Nano-Banana model." });
  }
});

// Serve frontend assets
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express full-stack dev server listening at http://0.0.0.0:${PORT}`);
  });
}

startServer();
