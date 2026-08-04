# AI personal assitant chatbot

# AIM:
i want to build a chatbot using langgraph,
i want to open router api key,and use the fall back back model
mundu nanu project complete ga explain chastanu,nanu oka chatbot built chayali andhalo naa personal data vundali json format lo ,ee chatbot at a time 10 user use chasa laga vundali,aunthenction kuda vundali every use ki user name,password,vallu history vector db lo storage and vallu valla chat daggara ki vallaka vallaki prerious convesration ki vunadali.kani andhariki naa personal madha questions adigite valla ki ravali,naku tools calls vundali,history save avvali,history data fetch avvali.naku accurate results ravali,user question adinappadu first history check chasukuni thravtha llm lo ki valla ladha personal information valla anni decide avvali,if personal information madha question adigina appadu data laka pothey aa data required field anni ravali.naku model ani em vadaloo evvu ,naku history data every 10 days ki delete avvali.naku feedback ki add chayi thumsup and thumpsdown symbols if user thumsdowm press chastey user ki aa question mali run avvali but same rakodadu.if user thumpsup press chastey em avvakodadu,mali new question adinappadu user ki history lo save avvali.naku screen ki left lo naa history data vundali and centre  lo user question and chatbot answer,feedback buttons .bottom lo send button.ui same chat gpt or gemini ui laga vundali interface kuda naku alage kavali.and last lo project run cheseppudu run test chesi feedback adugu ,mali same question malli vadata chesi .eppadu naku every user conversation save avvali chache ai agent ki cheppina or no ai agent ki cheppina,aithaniki history lo save avvali and user ki show avvali,ai agent ki cheppina or no ai agent ki cheppina , aa don't know lo kuda save avvali .aa user ki aa user ga ne vundali history.naku feedback save chayavadhu.nanu json format lo knowledge base data istanu adi admin data. knowledge base lo data vundali if adigina question knowledge base lo laka pothey appady action required anni left lo kanipinchela cheyi.user profile ne postgre sql lo save chayi



nanu project built chadam anukutuna chat bot  using langgraph.ee project first step aunthencation and user profile .ee authencation user name and password tho vuntadi .okasare 10 user dhaka login ayya chance vundali project lo.user profile sql format store chayi.aa user ki aa user converstion separate ga undali.naku langgraph vadi routing cheyali.if user knowledga base data ayithe knowledge base nunchi ravali . user if questions history lo lke votey aa question ni history lo save chayi .user ki history lo show avvali .chat lo aa question accurate results ravali.naku interface lo left side lo user chat history vundali , centre lo user question and chatbot answer,feedback buttons.bottom lo send button.ui same chat gpt or gemini ui laga vundali interface kuda naku alage kavali.and last lo project run cheseppudu run test chesi feedback adugu ,mali same question malli vadata chesi .eppadu naku every user conversation save avvali chache ai agent ki cheppina or no ai agent ki cheppina,aithaniki history lo save avvali and user ki show avvali,ai agent ki cheppina or no ai agent ki cheppina , aa don't know lo kuda save avvali .aa user ki aa user ga ne vundali history.naku feedback save chayavadhu.nanu json format lo knowledge base data istanu adi admin data. knowledge base lo data vundali if adigina question knowledge base lo laka pothey appady action required anni left lo kanipinchela cheyi.user profile ne postgre sql lo save chayi

# work flow
                                START
                                  │
                                  ▼
                         User Login Request
                                  │
                                  ▼
                     Username + Password Check
                                  │
                                  ▼
                        JWT Token Verification
                                  │
                  ┌───────────────┴───────────────┐
                  │                               │
             Invalid Token                  Valid Token
                  │                               │
                  ▼                               ▼
          Return 401 Unauthorized          Load User Profile
                                                  │
                                                  ▼
                                         Load User Thread
                                                  │
                                                  ▼
                                           Rate Limiter
                                                  │
                                                  ▼
                                           Token Limiter
                                                  │
                                                  ▼
                                           Query Analyzer
                                                  │
                 ┌────────────────────────────────┼────────────────────────────┐
                 │                                │                            │
                 ▼                                ▼                            ▼
          History Analyzer                 Personal KB                 Tool Decision
                 │                                │                            │
                 │                                │          ┌─────────────────┼────────────────┐
                 │                                │          │                 │                │
                 │                                ▼          ▼                 ▼                ▼
                 │                       Personal JSON   Calculator        Weather       Web Search
                 │                                │          │                 │                │
                 └────────────────────────────────┴──────────┼─────────────────┘
                                                             │
                                                             ▼
                                                    Context Builder
                                                             │
                                                             ▼
                                                      LLM Manager
                                                             │
                                     ┌───────────────────────┴───────────────────────┐
                                     │                                               │
                               Primary Model                                   Fallback Model
                                     │                                               │
                                     └───────────────────────┬───────────────────────┘
                                                             │
                                                             ▼
                                                     Response Validator
                                                             │
                                                             ▼
                                                      Return Response
                                                             │
                                                             ▼
                                              Save Conversation (MongoDB)
                                                             │
                                                             ▼
                                              Generate Embedding
                                                             │
                                                             ▼
                                                 Save Vector Memory
                                                             │
                                                             ▼
                                                    Update Cache
                                                             │
                                                             ▼
                                                            END



# Recommended Request Pipeline
User Request
      │
      ▼
Authentication
      │
      ▼
Load User Profile
      │
      ▼
Load Thread
      │
      ▼
Load Recent History
      │
      ▼
Semantic Memory Search
      │
      ▼
Query Analyzer
      │
      ▼
Need Personal Data?
      │
      ├── Yes → Load Personal JSON
      │
      ├── Need Tool?
      │        ├── Calculator
      │        ├── Weather
      │        ├── Web Search
      │        └── Custom Tools
      │
      ▼
Context Builder
      │
      ▼
LLM
      │
      ▼
Fallback (if required)
      │
      ▼
Response
      │
      ▼
Save Chat
      │
      ▼
Create Embedding
      │
      ▼
Save Vector


# components and models 
| Component      | Technology                  |
| -------------- | --------------------------- |
| Backend        | FastAPI                     |
| AI Framework   | LangGraph                   |
| LLM            | OpenRouter                  |
| Embedding      | BAAI/bge-m3                 |
| Vector DB      | MongoDB Atlas Vector Search |
| Database       | MongoDB                     |
| Authentication | JWT                         |
| Password Hash  | bcrypt                      |
| Scheduler      | APScheduler                 |
| Cache          | Redis                       |
| Rate Limit     | SlowAPI                     |
| Logging        | LangFuse                    |
| frontend       | react                       |
| user profile   | sql database                |
------------------------------------------------



# authentication and authorization

                               USER
                                │
                                ▼
                    Enter Username & Password
                                │
                                ▼
                      FastAPI Authentication API
                                │
                                ▼
                     Validate Input (Pydantic)
                                │
                                ▼
                 Username Exists in MongoDB?
                      │                     │
                    NO                      YES
                     │                      │
                     ▼                      ▼
            Return "User Not Found"   Verify Password
                                          │
                              bcrypt.checkpw()
                                          │
                              ┌───────────┴───────────┐
                              │                       │
                         Password Wrong          Password Correct
                              │                       │
                              ▼                       ▼
                      Return 401 Error         Generate JWT Token
                                                      │
                                                      ▼
                                            Generate Refresh Token
                                                      │
                                                      ▼
                                           Store Session (Redis)
                                                      │
                                                      ▼
                                           Fetch User Profile
                                                      │
                                                      ▼
                                           Return Login Response
                                                      │
                                                      ▼
                                                 User Logged In




# lang chain nodes
START

↓

AuthenticationNode

↓

ThreadNode

↓

HistoryNode

↓

SemanticSearchNode

↓

QueryAnalyzerNode

↓

PersonalKnowledgeNode

↓

ToolRouterNode

↓

LLMNode

↓

FallbackNode

↓

ResponseValidatorNode

↓

SaveConversationNode

↓

EmbeddingNode

↓

SaveMemoryNode

↓

CacheNode

↓

END






# instructions

1) multiple user can access at a time
2) rate limit 5 requests per minute per user
3) if message from tool is empty then retry
4) if message from LLM is empty then retry
5) if both fail then send error response
6) feedback should be 👍 or 👎
7) if feedback is 👍  then save in history
8) if feedback is 👎 then save in history and retry and change feedback to 👍
9) if user ask to retry then retry
10) if user ask to stop then stop
11) if user ask to exit then exit
12) chat convesration aa user ki aa user ki a vunadali
13) naku left lo if tools call ayithe aa tools call avutunayoo ravali
14) knowledge base lo data vundali if adigina question knowledge base lo laka pothey appady action required anni left lo kanipinchela cheyi 
15) 
| **Parameter**                |        **Recommended Value** |
| ---------------------------- | ---------------------------: |
| **Temperature**              |                      **0.2** |
| **Top_p**                    |                      **0.9** |
| **Similarity Threshold**     |                     **0.85** |
| **Semantic Cache Threshold** |                     **0.92** |
| **Top-K Retrieval**          |                        **5** |
| **Recent History Messages**  |                       **15** |
| **Max Input Tokens**         |                     **8000** |
| **Max Output Tokens**        |                     **1000** |
| **Frequency Penalty**        |                      **0.1** |
| **Presence Penalty**         |                      **0.0** |
| **Max Tool Calls**           |                        **3** |
| **Rate Limit**               |  **10 requests/minute/user** |
| **Concurrent Users**         |                       **10** |
| **History Retention**        |                  **10 Days** |
| **Redis Cache TTL**          |  **300 seconds (5 minutes)** |
| **Embedding Model**          |              **BAAI/bge-m3** |
| **Primary Model**            |     **GPT-5.5 (OpenRouter)** |
| **Fallback Model**           | **GPT-4o-mini (OpenRouter)** |

16) | **Node**                         | **Purpose**                           |
| -------------------------------- | ------------------------------------- |
| **AuthenticationNode**           | User login and session management     |
| **ThreadNode**                   | Manage conversation threads           |
| **HistoryNode**                  | Load conversation history             |
| **SemanticSearchNode**           | Retrieve similar past conversations   |
| **QueryAnalyzerNode**            | Analyze user query intent             |
| **PersonalKnowledgeNode**        | Load user-specific knowledge          |
| **ToolRouterNode**               | Determine which tools to call         |
| **LLMNode**                      | Generate response using AI model      |
| **FallbackNode**                 | Handle errors and generate fallback   |
| **ResponseValidatorNode**        | Validate and refine LLM response      |
| **SaveConversationNode**         | Save current interaction              |
| **EmbeddingNode**                | Create vector embeddings             |
| **SaveMemoryNode**               | Store semantic memory                 |
| **CacheNode**                    | Cache response for future use         |
17) user proflie will store in postgre sql
18) knowledge base will store in json file
19) feedback kuda chatgpt lo chupiostundoo ala vundali
20) main ga interface lo first auntencation avvali tharvatha a,chatbot open avvali,naku question and answer tappa inka em rakodadu output only anwer matrame vunadali.




# Tools in code
1) Ask user
2) fetch from memory
3) save into memory
4) calculator
5) weather
6) live wed search --python requests libary


# example 

ex1:User Input
Hi, how are you?
Output
Hello Raja! I'm doing well. How can I help you today?

ex2:
User Input
What is your creator's name?
personal_data.json
{
   "creator":"Raja Tirumalasetti",
   "college":"Sri Vasavi Institute",
   "experience":"GenAI Intern"
}

Output
My creator is Raja Tirumalasetti.


ex3:
User Input
What is your creator's favorite movie?
Output
I don't have that information.

Please provide the following details:

• Favorite Movie

ex4:
User Input
Calculate 256 × 45
Output
256 × 45 = 11,520

ex5:
User Input
What's the weather in Hyderabad?
Output
The current weather in Hyderabad is:

Temperature: 30°C
Condition: Cloudy
Humidity: 74%



# knowledge base data
{
  "personal_information": {
    "name": "Raja Tirumalasetti",
    "date_of_birth": "2003-12-27",
    "nationality": "Indian",
    "current_location": "Hyderabad, Telangana, India"
  },
  "education": {
    "degree": "Bachelor of Technology (B.Tech)",
    "branch": "Computer Science and Engineering",
    "college": "Sri Vasavi Institute of Engineering and Technology",
    "graduation_year": 2025,
    "cgpa": 7.99
  },
  "professional_information": {
    "current_role": "GenAI Intern",
    "company": "Talent Smart Soft Solutions",
    "experience_level": "Fresher",
    "career_goal": "Generative AI Engineer"
  }
}


# files
LangGraph-MultiUser-Chatbot/
│
├── app/
│   ├── main.py
│   ├── config.py
│   ├── constants.py
│   ├── dependencies.py
│   └── lifespan.py
│
├── api/
│   ├── auth.py
│   ├── chatbot.py
│   ├── thread.py
│   ├── history.py
│   ├── feedback.py
│   ├── profile.py
│   └── health.py
│
├── graph/
│   ├── builder.py
│   ├── state.py
│   ├── router.py
│   ├── conditional_edges.py
│   ├── graph_config.py
│   │
│   ├── nodes/
│   │   ├── authentication_node.py
│   │   ├── profile_node.py
│   │   ├── thread_node.py
│   │   ├── history_node.py
│   │   ├── semantic_memory_node.py
│   │   ├── personal_data_node.py
│   │   ├── query_analyzer_node.py
│   │   ├── tool_router_node.py
│   │   ├── context_builder_node.py
│   │   ├── prompt_builder_node.py
│   │   ├── llm_node.py
│   │   ├── fallback_node.py
│   │   ├── response_validator_node.py
│   │   ├── save_chat_node.py
│   │   ├── embedding_node.py
│   │   ├── vector_store_node.py
│   │   ├── cache_node.py
│   │   └── feedback_node.py
│   │
│   └── prompts/
│       ├── system_prompt.txt
│       ├── tool_prompt.txt
│       └── response_prompt.txt
│
├── authentication/
│   ├── jwt_handler.py
│   ├── password.py
│   ├── middleware.py
│   └── auth_service.py
│
├── database/
│   ├── postgres.py
│   ├── mongodb.py
│   ├── redis.py
│   └── vector_store.py
│
├── models/
│   ├── postgres/
│   │   ├── user.py
│   │   ├── profile.py
│   │   └── preferences.py
│   │
│   └── mongodb/
│       ├── chat_history.py
│       ├── thread.py
│       ├── feedback.py
│       ├── vector_memory.py
│       └── personal_data.py
│
├── schemas/
│   ├── auth.py
│   ├── chat.py
│   ├── feedback.py
│   ├── history.py
│   ├── profile.py
│   └── thread.py
│
├── services/
│   ├── auth_service.py
│   ├── profile_service.py
│   ├── history_service.py
│   ├── thread_service.py
│   ├── feedback_service.py
│   ├── cache_service.py
│   ├── embedding_service.py
│   ├── vector_service.py
│   ├── semantic_search_service.py
│   ├── llm_service.py
│   └── prompt_service.py
│
├── llm/
│   ├── openrouter.py
│   ├── fallback.py
│   ├── model_router.py
│   └── token_manager.py
│
├── embeddings/
│   ├── embedding_model.py
│   ├── similarity.py
│   └── semantic_search.py
│
├── tools/
│   ├── calculator.py
│   ├── weather.py
│   ├── web_search.py
│   ├── date_time.py
│   ├── json_lookup.py
│   ├── email.py
│   └── tool_registry.py
│
├── memory/
│   ├── history_manager.py
│   ├── semantic_memory.py
│   ├── cache_manager.py
│   ├── memory_router.py
│   └── cleanup.py
│
├── personal_data/
│   ├── personal_data.json
│   └── loader.py
│
├── scheduler/
│   ├── delete_history.py
│   ├── delete_vectors.py
│   └── scheduler.py
│
├── feedback/
│   ├── analytics.py
│   ├── rating.py
│   └── report.py
│
├── middleware/
│   ├── authentication.py
│   ├── rate_limiter.py
│   ├── token_limiter.py
│   ├── logging.py
│   └── exception_handler.py
│
├── utils/
│   ├── helpers.py
│   ├── logger.py
│   ├── constants.py
│   ├── validators.py
│   └── response_formatter.py
│
├── tests/
│   ├── test_auth.py
│   ├── test_chat.py
│   ├── test_tools.py
│   ├── test_history.py
│   └── test_feedback.py
│
├── logs/
│   └── app.log
│
├── docker/
│   ├── Dockerfile
│   ├── docker-compose.yml
│   └── nginx.conf
│
├── .env
├── requirements.txt
├── README.md
├── .gitignore
└── LICENSE

