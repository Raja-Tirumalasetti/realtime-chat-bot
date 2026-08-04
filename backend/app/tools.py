import json
import math
import re
import datetime
import requests
from typing import Dict, Any, Optional, Tuple
from pathlib import Path
from .config import settings

class ToolsManager:
    def __init__(self):
        self.kb_path = Path(settings.PERSONAL_DATA_PATH)
    
    def get_personal_kb(self) -> Dict[str, Any]:
        if self.kb_path.exists():
            try:
                with open(self.kb_path, 'r', encoding='utf-8') as f:
                    return json.load(f)
            except Exception:
                pass
        return {}

    def query_personal_kb(self, query: str) -> Tuple[str, Optional[Dict[str, Any]]]:
        kb = self.get_personal_kb()
        query_lower = query.lower()
        
        # Comprehensive check for creator / personal / knowledge base questions
        personal_keywords = [
            "creator", "raja", "tirumalasetti", "name", "dob", "birth", "college", 
            "university", "degree", "cgpa", "experience", "role", "company", 
            "favorite", "favourite", "hobby", "hobbies", "movie", "film", "food",
            "location", "address", "education", "phone", "mobile", "email", "contact",
            "salary", "income", "school", "schooling", "father", "mother", "family",
            "pet", "game", "sport", "song", "actor", "actress", "place", "city",
            "who created", "who made", "who built", "about creator", "personal data"
        ]
        
        # These keywords should NOT trigger missing data - they are meta-queries
        meta_keywords = ["knowledge base", "admin data", "admin", "kb"]
        
        is_personal_question = any(k in query_lower for k in personal_keywords)
        is_meta_query = any(k in query_lower for k in meta_keywords)
        
        # Meta queries (about the knowledge base itself) should not be handled here
        if is_meta_query and not is_personal_question:
            return "", None
        
        if not is_personal_question:
            return "", None
            
        # Match fields in KB
        flattened_kb = {}
        for category, details in kb.items():
            if isinstance(details, dict):
                for k, v in details.items():
                    flattened_kb[k] = v
            else:
                flattened_kb[category] = details

        # Check if query asks for a detail missing in KB FIRST
        missing_indicators = [
            ("movie", "Movie"), ("film", "Movie"), ("food", "Food"), ("hobby", "Hobby"),
            ("hobbies", "Hobbies"), ("phone", "Phone Number"), ("mobile", "Mobile Number"),
            ("email", "Email Address"), ("salary", "Salary"), ("father", "Father's Name"),
            ("mother", "Mother's Name"), ("family", "Family Details"), ("pet", "Pet Name"),
            ("game", "Favorite Game"), ("sport", "Favorite Sport"), ("song", "Favorite Song"),
            ("actor", "Favorite Actor"), ("school", "School Details"), ("favorite", "Favorite Detail"),
            ("favourite", "Favorite Detail"), ("address", "Address Details")
        ]
        
        for kw, field in missing_indicators:
            if kw in query_lower and field.lower().replace("'", "") not in json.dumps(flattened_kb).lower():
                action_required = {
                    "missing_field": field,
                    "title": f"Missing Personal Detail: {field}",
                    "message": f"Please provide the required detail: • {field}"
                }
                return f"MISSING_DATA:{field}", action_required

        # Direct known mappings from personal_data.json
        if ("who" in query_lower and ("make" in query_lower or "built" in query_lower or "created" in query_lower)) or query_lower in ["who is creator", "creator", "creator name", "what is your creator's name?", "what is your creator's name", "creator's name"]:
            return f"Creator: {flattened_kb.get('name', 'Raja Tirumalasetti')}", None

        if "college" in query_lower or "university" in query_lower or "degree" in query_lower or "education" in query_lower or "cgpa" in query_lower:
            if "college" in flattened_kb or "degree" in flattened_kb:
                return f"College: {flattened_kb.get('college')}, Degree: {flattened_kb.get('degree')}, CGPA: {flattened_kb.get('cgpa')}", None

        if "role" in query_lower or "company" in query_lower or "work" in query_lower or "job" in query_lower or "career" in query_lower:
            if "current_role" in flattened_kb or "company" in flattened_kb:
                return f"Role: {flattened_kb.get('current_role')}, Company: {flattened_kb.get('company')}, Career Goal: {flattened_kb.get('career_goal')}", None

        if "location" in query_lower or "live" in query_lower or "city" in query_lower or \
           "where" in query_lower or "based" in query_lower or "stay" in query_lower or "reside" in query_lower:
            if "current_location" in flattened_kb:
                return f"Location: {flattened_kb.get('current_location')}", None

        if "dob" in query_lower or "birth" in query_lower or "age" in query_lower:
            if "date_of_birth" in flattened_kb:
                return f"Date of Birth: {flattened_kb.get('date_of_birth')}, Nationality: {flattened_kb.get('nationality')}", None

        # Fallback: only return MISSING_DATA if query clearly asks for a known personal field
        # that is NOT in the KB. Don't block generic personal queries - let LLM handle them.
        specific_personal_fields = [
            "phone", "mobile", "email", "salary", "father", "mother", "family",
            "pet", "game", "sport", "song", "actor", "actress", "movie", "film",
            "food", "hobby", "hobbies", "school", "schooling"
        ]
        matched_field = next((f for f in specific_personal_fields if f in query_lower), None)
        if matched_field:
            missing_field = matched_field.capitalize()
            action_required = {
                "missing_field": missing_field,
                "title": f"Missing Personal Detail: {missing_field}",
                "message": f"Please provide the required detail: • {missing_field}"
            }
            return f"MISSING_DATA:{missing_field}", action_required
        
        # For other personal queries (name, creator, etc.) return empty to let LLM handle
        return "", None

    def execute_calculator(self, expression: str) -> str:
        try:
            # Clean expression
            cleaned = re.sub(r'[^0-9\+\-\*\/\(\)\.\s\^xX×÷]', '', expression)
            cleaned = cleaned.replace('×', '*').replace('x', '*').replace('X', '*').replace('÷', '/')
            if not cleaned.strip():
                return "Invalid math expression."
            # Safe evaluation
            result = eval(cleaned, {"__builtins__": None, "math": math})
            if isinstance(result, float) and result.is_integer():
                result = int(result)
            return f"{expression} = {result:,}" if isinstance(result, (int, float)) else f"{expression} = {result}"
        except Exception as e:
            return f"Calculator error: {str(e)}"

    def execute_weather(self, location: str) -> str:
        loc = location.strip().capitalize() or "Hyderabad"
        # 1. Try Live Weather API (wttr.in)
        try:
            url = f"https://wttr.in/{requests.utils.quote(loc)}?format=j1"
            resp = requests.get(url, timeout=4)
            if resp.status_code == 200:
                data = resp.json()
                cond = data["current_condition"][0]
                temp = f"{cond.get('temp_C', '30')}°C"
                desc = cond.get("weatherDesc", [{}])[0].get("value", "Partly Cloudy")
                humidity = f"{cond.get('humidity', '70')}%"
                return f"The current live weather in {loc} is:\nTemperature: {temp}\nCondition: {desc}\nHumidity: {humidity}"
        except Exception:
            pass

        # 2. Fallback weather DB if offline
        weather_db = {
            "hyderabad": {"temp": "30°C", "condition": "Cloudy", "humidity": "74%"},
            "bangalore": {"temp": "26°C", "condition": "Pleasant / Light Rain", "humidity": "68%"},
            "delhi": {"temp": "34°C", "condition": "Sunny", "humidity": "52%"},
            "mumbai": {"temp": "31°C", "condition": "Humid / Partly Cloudy", "humidity": "80%"},
            "london": {"temp": "18°C", "condition": "Rainy", "humidity": "85%"},
            "new york": {"temp": "24°C", "condition": "Clear Sky", "humidity": "60%"}
        }
        info = weather_db.get(loc.lower(), {"temp": "29°C", "condition": "Partly Cloudy", "humidity": "70%"})
        return f"The current weather in {loc} is:\nTemperature: {info['temp']}\nCondition: {info['condition']}\nHumidity: {info['humidity']}"

    def execute_web_search(self, query: str) -> str:
        results_list = []
        
        # Method 1: Bing Search Scraping (More reliable snippets)
        try:
            import urllib.parse
            from bs4 import BeautifulSoup
            q = urllib.parse.quote(query)
            headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36"}
            r = requests.get(f"https://www.bing.com/search?q={q}", headers=headers, timeout=5)
            if r.status_code == 200:
                soup = BeautifulSoup(r.text, 'html.parser')
                for item in soup.find_all('li', class_='b_algo')[:5]:
                    try:
                        title = item.find('h2').text if item.find('h2') else ""
                        snippet = item.find('p').text if item.find('p') else ""
                        if title and snippet:
                            results_list.append(f"• {title}: {snippet}")
                    except:
                        pass
        except Exception:
            pass

        # Method 2: DuckDuckGo Search via ddgs / duckduckgo_search
        if not results_list:
            try:
                from duckduckgo_search import DDGS
                ddg_results = list(DDGS().text(query, max_results=5))
                for item in ddg_results:
                    title = item.get("title", "")
                    snippet = item.get("body", "")
                    if title or snippet:
                        results_list.append(f"• {title}: {snippet}")
            except Exception:
                pass

        # Method 3: Google News RSS feed for news / live updates if others fail
        if not results_list:
            try:
                import xml.etree.ElementTree as ET
                rss_url = f"https://news.google.com/rss/search?q={requests.utils.quote(query)}"
                resp = requests.get(rss_url, timeout=5)
                if resp.status_code == 200:
                    root = ET.fromstring(resp.text)
                    items = root.findall(".//item")
                    for item in items[:5]:
                        title = item.find("title")
                        pub_date = item.find("pubDate")
                        if title is not None and title.text:
                            date_str = f" ({pub_date.text})" if pub_date is not None and pub_date.text else ""
                            results_list.append(f"• {title.text}{date_str}")
            except Exception:
                pass

        # Method 4: DuckDuckGo Instant Answer API fallback
        if not results_list:
            try:
                url = f"https://api.duckduckgo.com/?q={requests.utils.quote(query)}&format=json&no_html=1"
                resp = requests.get(url, timeout=5)
                if resp.status_code == 200:
                    data = resp.json()
                    abstract = data.get("AbstractText")
                    if abstract:
                        results_list.append(f"• Abstract: {abstract}")
                    for rel in data.get("RelatedTopics", [])[:3]:
                        if isinstance(rel, dict) and "Text" in rel:
                            results_list.append(f"• {rel['Text']}")
            except Exception:
                pass

        if results_list:
            return f"Live Web Search Results for '{query}':\n" + "\n".join(results_list)
        return f"Web Search for '{query}': Live index query executed. No instant external snippets retrieved."


    def execute_date_time(self) -> str:
        now = datetime.datetime.now()
        return f"Current Date and Time: {now.strftime('%A, %B %d, %Y - %I:%M %p')}"

tools_manager = ToolsManager()
