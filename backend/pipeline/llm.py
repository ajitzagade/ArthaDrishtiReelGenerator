"""
LLM Pipeline: Uses Google Gemini to generate a structured 60-second script
with 8 scenes for a given financial topic in the selected language.
"""
import json
import re
import logging
from typing import Optional

import google.generativeai as genai

from config import get_settings
from models import GeneratedScript, Scene, Language

logger = logging.getLogger(__name__)
settings = get_settings()

# ─── Language Instruction Map ─────────────────────────────────────────────────
LANGUAGE_INSTRUCTIONS = {
    Language.marathi: (
        "Marathi (Devnagari script). Use natural, conversational Marathi "
        "as spoken in Pune/Mumbai. Avoid overly formal or archaic vocabulary."
    ),
    Language.hindi: (
        "Hindi (Devnagari script). Use clean, easy-to-understand Hindi "
        "as spoken in North India. Avoid heavy Urdu or Sanskritic vocabulary."
    ),
    Language.english: (
        "Indian English. Use a warm, friendly tone suitable for young Indian professionals."
    ),
}

SYSTEM_PROMPT = """You are an expert financial content creator and scriptwriter for ArthaDrishti, 
a trusted personal finance education brand. You create concise, engaging, educational reels 
about mutual funds, insurance, SIP, and personal finance for the Indian retail investor audience.

Your output must be a valid JSON object and nothing else. Do not include markdown fences, 
explanations, or any text outside the JSON structure."""

SCENE_SCHEMA = """
{
  "overview": "<one-sentence summary of the entire reel>",
  "scenes": [
    {
      "scene_number": 1,
      "start_time": 0.0,
      "end_time": 7.5,
      "title": "<short scene title in English>",
      "voiceover": "<voiceover text in the target language — aim for ~25-35 words>",
      "action_prompt": "<I2V English prompt: describe what the narrator (a professional Indian woman) is doing, gesturing, expressing — 1-2 sentences, present tense, no camera directions>",
      "overlay_description": "<describe text/emoji/graphic overlay for this scene — e.g., 'Animated piggy bank with coins dropping in'>",
    },
    ... (repeat for scenes 2 through 8)
  ]
}
"""

USER_PROMPT_TEMPLATE = """Create a 60-second educational reel script for ArthaDrishti about: "{topic}"

Requirements:
- Language: {language_instruction}
- Exactly 8 scenes, each 7.5 seconds long (scenes are indexed 1–8)
- Scene structure to follow:
  1. Hook — grab attention, ask a thought-provoking question
  2. Misconception — challenge a common myth or fear
  3. Solution — introduce the key concept/product
  4. Example — give a relatable concrete number-based example
  5. Growth — illustrate the long-term impact / compound growth
  6. Core Concept — name the underlying principle (e.g., "Power of Compounding")
  7. Call to Action — tell the viewer what to do right now
  8. Outro — invite them to follow ArthaDrishti for more
- Each voiceover should be natural, conversational, and ≤35 words
- Action prompts must always feature the narrator as "a professional Indian woman in business casual attire"
- Overlay descriptions should suggest simple, bold graphic elements (emojis, animated counters, icons)

Return ONLY the JSON object matching this exact schema:
{schema}
"""


def _build_prompt(topic: str, language: Language) -> str:
    return USER_PROMPT_TEMPLATE.format(
        topic=topic,
        language_instruction=LANGUAGE_INSTRUCTIONS[language],
        schema=SCENE_SCHEMA,
    )


def _parse_response(raw: str) -> dict:
    """Strip markdown fences if the model adds them despite instructions."""
    cleaned = re.sub(r"^```(?:json)?\s*", "", raw.strip(), flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned.strip())
    return json.loads(cleaned)


async def generate_script(topic: str, language: Language) -> GeneratedScript:
    """Call Gemini and return a validated GeneratedScript."""
    genai.configure(api_key=settings.google_api_key)

    model = genai.GenerativeModel(
        model_name="gemini-2.5-flash",
        system_instruction=SYSTEM_PROMPT,
        generation_config=genai.GenerationConfig(
            temperature=0.7,
            top_p=0.95,
            response_mime_type="application/json",
        ),
    )

    prompt = _build_prompt(topic, language)
    logger.info(f"Calling Gemini for topic='{topic}' language={language}")

    response = await model.generate_content_async(prompt)
    raw_text = response.text

    logger.debug(f"Gemini raw response: {raw_text[:500]}...")

    data = _parse_response(raw_text)
    scenes = [Scene(**s) for s in data["scenes"]]

    # Enforce correct timings regardless of what the model outputs
    for i, scene in enumerate(scenes):
        scene.start_time = round(i * 7.5, 2)
        scene.end_time = round((i + 1) * 7.5, 2)
        scene.scene_number = i + 1

    return GeneratedScript(overview=data.get("overview", ""), scenes=scenes)
