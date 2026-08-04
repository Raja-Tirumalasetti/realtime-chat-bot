import json
import re
import httpx
from typing import Dict, Any, List, Optional, Tuple
from .config import settings
from .tools import tools_manager
from .db import (
    save_message,
    get_thread_messages,
    update_thread_title,
    get_user_by_id
)

class LangGraphEngine:
    def __init__(self):
        self.openrouter_key = settings.OPENROUTER_API_KEY

    async def call_openrouter(self, messages: List[Dict[str, str]], model: str = None) -> str:
        model_to_use = model or settings.PRIMARY_MODEL
        headers = {
            "Authorization": f"Bearer {self.openrouter_key}",
            "HTTP-Referer": "http://localhost:3000",
            "X-Title": "AI Personal Assistant Chatbot",
            "Content-Type": "application/json"
        }
        payload = {
            "model": model_to_use,
            "messages": messages,
            "temperature": 0.2,
            "max_tokens": 1000,
            "top_p": 0.9
        }
        
        # 4-tier fallback chain (all free models)
        fallback_chain = [
            settings.PRIMARY_MODEL,      # nvidia/nemotron-3-ultra-550b-a55b:free (1M ctx)
            settings.FALLBACK_MODEL_1,   # openai/gpt-oss-20b:free
            settings.FALLBACK_MODEL_2,   # google/gemma-4-31b-it:free
            settings.FALLBACK_MODEL_3,   # nvidia/nemotron-3-super-120b-a12b:free
        ]
        # If a specific model was requested, start from that model
        if model and model not in fallback_chain:
            fallback_chain.insert(0, model)
        
        async with httpx.AsyncClient(timeout=30.0) as client:
            for attempt_model in fallback_chain:
                try:
                    payload["model"] = attempt_model
                    resp = await client.post("https://openrouter.ai/api/v1/chat/completions", headers=headers, json=payload)
                    if resp.status_code == 200:
                        res_json = resp.json()
                        choices = res_json.get("choices", [])
                        if choices and "message" in choices[0]:
                            content = choices[0]["message"].get("content", "").strip()
                            if content:
                                if attempt_model != settings.PRIMARY_MODEL:
                                    print(f"[INFO] Used fallback model: {attempt_model}")
                                return content
                    print(f"[WARN] Model {attempt_model} failed (status: {resp.status_code}), trying next...")
                except Exception as e:
                    print(f"[WARN] Model {attempt_model} exception: {e}, trying next...")
        
        print("[ERROR] All fallback models exhausted — no valid response.")
        return ""


    async def process_user_message(
        self,
        user_id: str,
        thread_id: str,
        user_message: str,
        retry_prompt: Optional[str] = None
    ) -> Dict[str, Any]:
        
        tools_executed = []
        action_required = None
        user_info = get_user_by_id(user_id) or {"full_name": "User"}
        user_name = user_info.get("full_name") or user_info.get("username") or "Raja"

        # 1. Save User Message (if not a retry)
        if not retry_prompt:
            save_message(
                thread_id=thread_id,
                user_id=user_id,
                sender="user",
                content=user_message
            )

        # 2. Load History (recent 15 messages)
        all_messages = get_thread_messages(thread_id, user_id)
        if len(all_messages) <= 2:
            # First query in thread -> auto title
            clean_title = user_message[:30] + ("..." if len(user_message) > 30 else "")
            update_thread_title(thread_id, clean_title)

        recent_history = all_messages[-15:]

        # 3. Query Analyzer & Tool Detection
        query = (retry_prompt or user_message).strip()
        query_lower = query.lower()

        # Tool 1: Math Calculator
        calc_res = ""
        if any(op in query_lower for op in ["calculate", "+", "×", "*", "-", "/", "^", "square root"]) and re.search(r'\d+', query):
            calc_expr = re.sub(r'calculate\s*', '', query, flags=re.IGNORECASE).strip()
            calc_res = tools_manager.execute_calculator(calc_expr)
            tools_executed.append("calculator")

        # Tool 2: Weather
        weather_res = ""
        if "weather" in query_lower:
            loc_match = re.search(r'weather\s*(in|at|for)?\s*([a-zA-Z\s]+)', query, re.IGNORECASE)
            loc = loc_match.group(2).strip() if loc_match else "Hyderabad"
            weather_res = tools_manager.execute_weather(loc)
            tools_executed.append("weather")

        # Tool 3: Date & Time
        dt_res = ""
        if any(k in query_lower for k in ["what time", "current time", "time now", "what date", "current date", "today's date", "what day is"]):
            dt_res = tools_manager.execute_date_time()
            tools_executed.append("date_time")

        # Tool 4: Personal Knowledge Base Lookup
        kb_result, kb_action_req = tools_manager.query_personal_kb(query)
        kb_direct_answer = None  # Will hold direct KB answer if found (non-MISSING)
        if kb_result:
            tools_executed.append("personal_kb")
            if kb_action_req:
                # Missing data case — return immediately with action required
                action_required = kb_action_req
                field_name = kb_action_req.get("missing_field", "Detail")
                bot_content = f"I don't have that information.\n\nPlease provide the following details:\n\n• Favorite {field_name}" if "Favorite" not in field_name else f"I don't have that information.\n\nPlease provide the following details:\n\n• {field_name}"
                return save_message(
                    thread_id=thread_id,
                    user_id=user_id,
                    sender="assistant",
                    content=bot_content,
                    tools_used=tools_executed,
                    action_required=action_required
                )
            else:
                # Direct KB answer found — store it; we will bypass LLM for pure KB queries
                kb_direct_answer = kb_result

        # Tool 5: Live Web Search check
        # Skip web search if KB already has a direct answer (avoid redundant search)
        web_res = ""
        live_search_triggers = [
            "search", "latest", "news", "who is", "current", "today", 
            "live", "score", "price", "tell me about", "update", "info on"
        ]
        # "what is" / "where" / "when" removed from triggers — they often match personal KB queries
        # Always skip web search if KB already answered the query
        if any(k in query_lower for k in live_search_triggers) and not kb_direct_answer:
            web_res = tools_manager.execute_web_search(query)
            tools_executed.append("web_search")

        # 4. Standard OpenRouter LLM Call with Context
        system_instructions = f"""You are a highly intelligent, professional AI Personal Assistant created by Raja Tirumalasetti.
User Name: {user_name}

Instructions:
1. Always maintain a helpful, clear, and professional tone.
2. Format answers cleanly using GitHub markdown syntax where appropriate.
3. Keep responses direct and accurate. Avoid unnecessary repetition.
4. Do NOT make up, guess, or hallucinate answers when data is unverified or missing.
5. Do NOT ask reasoning questions or counter-questions to the user. State direct, concise, and factual answers.
"""
        
        context_data = []
        if calc_res: context_data.append(calc_res)
        if weather_res: context_data.append(weather_res)
        if dt_res: context_data.append(dt_res)
        if kb_result and not kb_action_req: context_data.append(kb_result)
        if web_res: context_data.append(web_res)

        # --- BYPASS LLM: If KB has a direct answer and no other tool data needed ---
        # This ensures location/education/role questions always return correct data
        # even if OpenRouter API is unavailable or quota-limited.
        if kb_direct_answer and not calc_res and not weather_res and not dt_res and not web_res:
            # Format the KB answer cleanly without LLM
            label_map = {
                "Location:": f"Raja Tirumalasetti is currently located in **{kb_direct_answer.replace('Location: ', '')}**.",
                "Creator:": f"The creator is **{kb_direct_answer.replace('Creator: ', '')}**.",
                "Date of Birth:": f"**Date of Birth:** {kb_direct_answer}",
                "College:": f"**Education Details:**\n{kb_direct_answer}",
                "Role:": f"**Professional Details:**\n{kb_direct_answer}",
            }
            bot_content = next(
                (v for k, v in label_map.items() if kb_direct_answer.startswith(k)),
                kb_direct_answer  # fallback: return raw KB string
            )
            return save_message(
                thread_id=thread_id,
                user_id=user_id,
                sender="assistant",
                content=bot_content,
                tools_used=tools_executed,
                action_required=None
            )

        if context_data:
            combined_context = "\n\n".join(context_data)
            system_instructions += f"""

[EXTERNAL TOOL & LIVE DATA CONTEXT]
The following factual data was retrieved for the user's query:
{combined_context}

Instructions for Context Data:
- ALWAYS incorporate this live data directly into your response.
- Answer accurately based on these retrieved details, prioritizing this context over your pre-trained knowledge.
"""

        messages = [{"role": "system", "content": system_instructions}]
        
        # Add conversation history
        for m in recent_history:
            if m["sender"] in ["user", "assistant"]:
                messages.append({"role": m["sender"], "content": m["content"]})
        
        # If retry prompt is provided, append retry instruction
        if retry_prompt:
            messages.append({"role": "user", "content": f"[RETRY REQUEST] Please provide a refined, alternate, and improved response for: {retry_prompt}"})

        bot_content = await self.call_openrouter(messages)

        # If LLM returned empty, fallback with KB data if available
        if not bot_content:
            if kb_direct_answer:
                bot_content = kb_direct_answer
            elif context_data:
                bot_content = "\n\n".join(context_data)
            else:
                bot_content = "I'm sorry, I couldn't process your request right now. Please try again."

        bot_msg = save_message(
            thread_id=thread_id,
            user_id=user_id,
            sender="assistant",
            content=bot_content,
            tools_used=tools_executed,
            action_required=action_required
        )
        return bot_msg

langgraph_engine = LangGraphEngine()
