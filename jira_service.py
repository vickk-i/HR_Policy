import requests
from requests.auth import HTTPBasicAuth
import os
from dotenv import load_dotenv

load_dotenv()

JIRA_EMAIL = os.getenv("JIRA_EMAIL")
JIRA_API_TOKEN = os.getenv("JIRA_API_TOKEN")
JIRA_BASE_URL = os.getenv("JIRA_BASE_URL")
PROJECT_KEY = os.getenv("JIRA_PROJECT_KEY")

auth = HTTPBasicAuth(JIRA_EMAIL, JIRA_API_TOKEN)

headers = {
    "Accept": "application/json",
    "Content-Type": "application/json"
}

# ================= CREATE TICKET =================
def create_ticket(summary, description):
    url = f"{JIRA_BASE_URL}/rest/api/3/issue"

    payload = {
        "fields": {
            "project": {"key": PROJECT_KEY},
            "summary": summary,
            "description": {
                "type": "doc",
                "version": 1,
                "content": [
                    {
                        "type": "paragraph",
                        "content": [
                            {
                                "type": "text",
                                "text": description
                            }
                        ]
                    }
                ]
            },
            "issuetype": {"name": "Story"}
        }
    }

    response = requests.post(url, json=payload, headers=headers, auth=auth)

    if response.status_code == 201:
        return response.json()["key"]
    else:
        print("JIRA ERROR:", response.text)
        return None


# ================= GET STATUS =================
def get_ticket_status(ticket_id):
    url = f"{JIRA_BASE_URL}/rest/api/3/issue/{ticket_id}"

    response = requests.get(url, headers=headers, auth=auth)

    if response.status_code == 200:
        return response.json()["fields"]["status"]["name"]

    return None


# ================= GET COMMENTS =================
def get_ticket_comments(ticket_id):
    url = f"{JIRA_BASE_URL}/rest/api/3/issue/{ticket_id}/comment"

    response = requests.get(url, headers=headers, auth=auth)

    if response.status_code == 200:
        comments = response.json()["comments"]

        if comments:
            try:
                latest = comments[-1]["body"]["content"][0]["content"][0]["text"]
                return latest
            except:
                return "Resolved (comment format issue)"

    return None