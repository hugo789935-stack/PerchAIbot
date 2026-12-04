"""
PerchBot's last-resort model on Modal: Gemma 4 26B (reads images) behind vLLM's OpenAI-style API.

It scales to zero: Modal only bills while a container runs (it stays up 5 minutes after the last
request), so it costs nothing while NVIDIA / OpenRouter / Baseten answer. The first request after
a quiet spell waits for a cold start (about 6 minutes the first time, faster once the compiled kernels are cached).

  .modal-venv/bin/modal secret create perchbot-llm-key API_KEY=<random>   # once
  .modal-venv/bin/modal deploy scripts/modal_llm.py

  .modal-venv/bin/modal workspace proxy-tokens create --name perchbot-llm --json   # once: wk-… / ws-…

Then on the bot's server (.env):
  TEXT_AI_BASE_URL=https://<workspace>--perchbot-llm-serve.modal.run/v1
  TEXT_AI_MODEL=gemma-4-26b
  TEXT_AI_API_KEY=<the same random key>
  TEXT_AI_MODAL_KEY=<wk-… from the proxy token>
  TEXT_AI_MODAL_SECRET=<ws-… from the proxy token>
  TEXT_AI_VISION=true
  TEXT_AI_LABEL=Gemma 4 26B
"""
import os
import subprocess

import modal

MODEL = "google/gemma-4-26B-A4B-it"
SERVED = "gemma-4-26b"
PORT = 8000

# CUDA devel image: vLLM's FlashInfer kernels compile at start and need nvcc.
image = (
    modal.Image.from_registry("nvidia/cuda:12.8.1-devel-ubuntu22.04", add_python="3.12")
    .entrypoint([])
    .uv_pip_install("vllm", "huggingface_hub[hf_transfer]")
    .env({"HF_HUB_ENABLE_HF_TRANSFER": "1", "FLASHINFER_WORKSPACE_BASE": "/root/.cache/vllm/flashinfer"})
)
weights = modal.Volume.from_name("perchbot-hf-cache", create_if_missing=True)
# Compiled kernels and torch.compile output: kept so a cold start doesn't rebuild them every time.
compiled = modal.Volume.from_name("perchbot-vllm-cache", create_if_missing=True)
app = modal.App("perchbot-llm")


@app.function(
    image=image,
    gpu="A100-80GB",
    volumes={"/root/.cache/huggingface": weights, "/root/.cache/vllm": compiled},
    secrets=[modal.Secret.from_name("perchbot-llm-key")],
    scaledown_window=300,  # keep warm 5 minutes after the last request, then stop billing
    timeout=24 * 3600,
    max_containers=1,  # never more than one GPU at a time
)
@modal.concurrent(max_inputs=8)
# requires_proxy_auth: Modal turns away requests without the proxy token (Modal-Key / Modal-Secret) at
# its edge, so a stranger who finds the URL can't wake the GPU. vLLM still checks API_KEY behind it.
@modal.web_server(port=PORT, startup_timeout=20 * 60, requires_proxy_auth=True)
def serve():
    cmd = [
        "vllm", "serve", MODEL,
        "--served-model-name", SERVED,
        "--host", "0.0.0.0", "--port", str(PORT),
        "--api-key", os.environ["API_KEY"],
        "--max-model-len", "32768",
        "--gpu-memory-utilization", "0.92",
        "--limit-mm-per-prompt", '{"image": 4}',
        # The bot's answers call tools (docs search, prices...): Gemma 4's own call format → OpenAI tool_calls.
        "--enable-auto-tool-choice", "--tool-call-parser", "gemma4",
    ]
    subprocess.Popen(cmd)
