import os

FILE = "data/policies.txt"

def read():
    if not os.path.exists(FILE):
        return ""
    with open(FILE, "r", encoding="utf-8") as f:
        return f.read()

def save(data):
    with open(FILE, "w", encoding="utf-8") as f:
        f.write(data)

def create_policy(new_policy):
    data = read()
    data += "\n\n" + new_policy
    save(data)
    return "Policy added"

def update_policy(old, new):
    data = read().replace(old, new)
    save(data)
    return "Policy updated"

def update_category(cat, new):
    lines = read().split("\n")
    updated = [new if cat.lower() in l.lower() else l for l in lines]
    save("\n".join(updated))
    return "Category updated"