import os
import json
from fastapi import FastAPI
from pydantic import BaseModel
from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from groq import Groq

from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.document_loaders import TextLoader
from langchain_community.vectorstores import FAISS
from langchain_community.embeddings import HuggingFaceEmbeddings

from jira_service import create_ticket, get_ticket_status, get_ticket_comments
from database import save_ticket, get_all_tickets, update_ticket, add_response
from policy_manager import create_policy, update_policy, update_category

# ================= LOAD ENV =================
load_dotenv()
client = Groq(api_key=os.getenv("GROQ_API_KEY"))

vector_db = None

def load_vector_db():
    global vector_db

    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    file_path = os.path.join(BASE_DIR, "data", "policies.txt")

    loader = TextLoader(file_path, encoding="utf-8")
    documents = loader.load()

    splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=100)
    docs = splitter.split_documents(documents)

    embedding = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
    vector_db = FAISS.from_documents(docs, embedding)

load_vector_db()

app = FastAPI()

# ✅ CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# (Static serving removed to run React separately)

class Query(BaseModel):
    question: str

class CreatePolicyRequest(BaseModel):
    new_policy: str

class UpdatePolicyRequest(BaseModel):
    old: str
    new: str

class UpdateCategoryRequest(BaseModel):
    cat: str
    new: str

def ask_groq(context, question):
    system_prompt = (
        "You are an HR Policy Assistant for Rikalp Capital. "
        "Your job is to answer the user's question based strictly on the provided Context (which includes the handbook and resolved ticket answers).\n"
        "1. If the exact answer is explicitly written in the Context, provide a helpful and direct answer.\n"
        "2. If the Context does NOT contain the explicit answer to the user's specific scenario, you MUST evaluate the question category:\n"
        "   - If the question IS related to HR, employment, company rules, benefits, workplace environment (e.g., dependents, insurance, salary, leave, payroll), output exactly: HR_RELATED_NOT_FOUND\n"
        "   - If the question is NOT related to HR or employment (e.g., general knowledge, casual chat, programming, sports), output exactly: OUT_OF_SCOPE\n"
        "3. NEVER use outside general knowledge or make assumptions. Do not hallucinate standard corporate policies like 'pro-rata' unless explicitly stated in the Context."
    )
    response = client.chat.completions.create(
        model="llama-3.1-8b-instant",
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": f"Context:\n{context}\n\nQuestion: {question}"}
        ],
        temperature=0
    )
    return response.choices[0].message.content.strip()

# ================= CHAT =================
@app.post("/chat")
def chat(query: Query):
    global vector_db

    q = query.question
    results = vector_db.similarity_search(q, k=3)
    
    # Base context from FAISS
    context = "\n\n".join([d.page_content for d in results]) if results else ""
    
    # Append resolved ticket answers to the context
    resolved_tickets = [t for t in get_all_tickets() if t.get("status", "").lower() in ["done", "resolved"] and t.get("response")]
    if resolved_tickets:
        ticket_context = "\n".join([f"Q: {t['query']}\nA: {t['response']}" for t in resolved_tickets])
        context += f"\n\n[PAST RESOLVED TICKETS (Also Use This To Answer)]\n{ticket_context}"

    ans = ask_groq(context, q)

    if "HR_RELATED_NOT_FOUND" in ans or "i don’t have information" in ans.lower():
        # Valid HR question, but no info available
        return {"answer": "No info found. Raise ticket?", "action": "ask_ticket"}
    elif "OUT_OF_SCOPE" in ans:
        # Completely out of scope
        return {"answer": "Sorry, it's out of policy content. Please ask something related to HR policies.", "action": "none"}

    # Valid answer found!
    return {"answer": ans}

# ================= CREATE TICKET =================
@app.post("/create-ticket")
def create_user_ticket(query: Query):
    ticket_id = create_ticket(query.question, query.question)

    if ticket_id:
        save_ticket(ticket_id, query.question)
        return {"message": f"Ticket created: {ticket_id}"}

    return {"message": "Failed"}

# ================= GET TICKETS =================
@app.get("/tickets")
def tickets():
    return get_all_tickets()

# ================= SYNC TICKETS WITH JIRA =================
def process_policy_update(query, comment):
    global vector_db
    
    results = vector_db.similarity_search(query, k=3)
    context = "\n\n".join([d.page_content for d in results]) if results else ""

    system_prompt = (
        "You are an internal HR Policy Automation Engine. "
        "A user asked an HR question and HR resolved it with a comment. "
        "Your job is to read the comment and decide if the Policy Handbook needs to be updated. "
        "Return ONLY a raw JSON strictly formatted as one of the following based on your decision:\n\n"
        "If it introduces a totally new rule: {\"action\": \"CREATE\", \"data\": \"The new policy string\"}\n"
        "If it replaces an existing rule precisely in context: {\"action\": \"UPDATE\", \"old\": \"Exact old string from context\", \"new\": \"The updated rule\"}\n"
        "If it updates a category like Leave or WFH: {\"action\": \"CATEGORY\", \"cat\": \"Keyword matching line\", \"data\": \"New rule for those lines\"}\n"
        "If NO update is needed: {\"action\": \"NONE\"}\n\n"
        "Do not use markdown. Return raw JSON."
    )

    try:
        response = client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Context:\n{context}\n\nUser Question: {query}\nHR Resolution: {comment}"}
            ],
            temperature=0
        )
        content = response.choices[0].message.content.strip()
        data = json.loads(content)

        action = data.get("action", "NONE")
        if action == "CREATE":
            create_policy(data.get("data", ""))
            load_vector_db()
        elif action == "UPDATE":
            update_policy(data.get("old", ""), data.get("new", ""))
            load_vector_db()
        elif action == "CATEGORY":
            update_category(data.get("cat", ""), data.get("data", ""))
            load_vector_db()
    except Exception as e:
        print(f"Failed to process policy update: {e}")

@app.get("/sync")
def sync_tickets():
    tickets_list = get_all_tickets()
    for t in tickets_list:
        if t["status"] == "Pending":
            status = get_ticket_status(t["ticket_id"])
            if status:
                update_ticket(t["ticket_id"], status)
                # If resolved, fetch comment
                if status.lower() in ["done", "resolved"]:
                    comment = get_ticket_comments(t["ticket_id"])
                    if comment:
                        add_response(t["ticket_id"], comment)
                        # MAGIC: Automatically update policies based on this resolution!
                        process_policy_update(t["query"], comment)
    return {"message": "Sync successful"}

# ================= STATS =================
@app.get("/stats")
def stats():
    tickets = get_all_tickets()

    total = len(tickets)
    resolved = len([t for t in tickets if t["status"] == "Done"])
    pending = len([t for t in tickets if t["status"] == "Pending"])

    return {
        "total": total,
        "resolved": resolved,
        "pending": pending
    }

# ================= MANAGE POLICIES =================
@app.post("/policy/create")
def api_create_policy(req: CreatePolicyRequest):
    res = create_policy(req.new_policy)
    load_vector_db()
    return {"message": res}

@app.post("/policy/update")
def api_update_policy(req: UpdatePolicyRequest):
    res = update_policy(req.old, req.new)
    load_vector_db()
    return {"message": res}

@app.post("/policy/update-category")
def api_update_category(req: UpdateCategoryRequest):
    res = update_category(req.cat, req.new)
    load_vector_db()
    return {"message": res}