tickets_db = []

def save_ticket(ticket_id, query):
    tickets_db.append({
        "ticket_id": ticket_id,
        "query": query,
        "status": "Pending",
        "response": None
    })

def get_all_tickets():
    return tickets_db

def update_ticket(ticket_id, status):
    for t in tickets_db:
        if t["ticket_id"] == ticket_id:
            if status.lower() in ["done", "resolved"]:
                t["status"] = "Done"
            else:
                t["status"] = "Pending"

def add_response(ticket_id, response):
    for t in tickets_db:
        if t["ticket_id"] == ticket_id:
            t["response"] = response