import os
import json
from openai import OpenAI

client = OpenAI(
    base_url=os.getenv("OLLAMA_HOST", "http://localhost:11434") + "/v1",
    api_key="ollama"
)

PROMPT = """You are a document structure classifier.
Given a list of text blocks from a PDF (each with text, font size, bold flag), classify each block.

Return a JSON array where each item has:
- "text": the original text
- "type": one of "h1", "h2", "h3", "paragraph", "bullet", "table_row", "footer", "ignore"

Rules:
- Large bold text → h1 or h2
- Medium bold text → h3
- Text starting with -, *, • → bullet
- Short text at bottom of page → footer
- Normal body text → paragraph
- Repeated delimiter-separated values → table_row

Respond ONLY with valid JSON array, no explanation.

Blocks:
{blocks}
"""


def classify_blocks(blocks: list[dict]) -> list[dict]:
    if not blocks:
        return []

    # process in batches of 40 to stay within context
    results = []
    batch_size = 40

    for i in range(0, len(blocks), batch_size):
        batch = blocks[i:i + batch_size]
        simplified = [{"text": b["text"], "size": b["size"], "bold": b["bold"]} for b in batch]

        response = client.chat.completions.create(
            model="llama3.2",
            messages=[
                {"role": "user", "content": PROMPT.format(blocks=json.dumps(simplified, ensure_ascii=False))}
            ],
            temperature=0
        )

        raw = response.choices[0].message.content.strip()
        start = raw.find("[")
        end = raw.rfind("]") + 1

        try:
            classified = json.loads(raw[start:end])
        except (json.JSONDecodeError, ValueError):
            # fallback: mark everything as paragraph
            classified = [{"text": b["text"], "type": "paragraph"} for b in batch]

        results.extend(classified)

    return results
