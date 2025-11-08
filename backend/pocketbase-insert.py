# Direct PocketBase User Creation Script
# Requires PocketBase to be running on localhost:8090

import requests
import json

POCKETBASE_URL = "http://localhost:8090"

# ข้อมูลตัวอย่าง 20 คน
users_data = [
    {"name": "Alice Johnson", "email": "66050001@example.com"},
    {"name": "Bob Smith", "email": "66050002@example.com"},
    {"name": "Carol Williams", "email": "66050003@example.com"},
    {"name": "David Brown", "email": "66050004@example.com"},
    {"name": "Emily Davis", "email": "66050005@example.com"},
    {"name": "Frank Miller", "email": "66050006@example.com"},
    {"name": "Grace Wilson", "email": "66050007@example.com"},
    {"name": "Henry Moore", "email": "66050008@example.com"},
    {"name": "Ivy Taylor", "email": "66050009@example.com"},
    {"name": "Jack Anderson", "email": "66050010@example.com"},
    {"name": "Kelly Thomas", "email": "66050011@example.com"},
    {"name": "Leo Jackson", "email": "66050012@example.com"},
    {"name": "Maya White", "email": "66050013@example.com"},
    {"name": "Noah Harris", "email": "66050014@example.com"},
    {"name": "Olivia Martin", "email": "66050015@example.com"},
    {"name": "Paul Thompson", "email": "66050016@example.com"},
    {"name": "Quinn Garcia", "email": "66050017@example.com"},
    {"name": "Ruby Martinez", "email": "66050018@example.com"},
    {"name": "Sam Robinson", "email": "66050019@example.com"},
    {"name": "Tina Clark", "email": "66050020@example.com"}
]

def create_user(user_data):
    """สร้างผู้ใช้ในคอลเลคชัน users"""
    url = f"{POCKETBASE_URL}/api/collections/users/records"
    
    payload = {
        "email": user_data["email"],
        "password": "test1234",
        "passwordConfirm": "test1234",
        "name": user_data["name"],
        "role": "student"
    }
    
    try:
        response = requests.post(url, json=payload, headers={'Content-Type': 'application/json'})
        if response.status_code == 200:
            print(f"✅ Created user: {user_data['email']} ({user_data['name']})")
            return response.json()
        else:
            print(f"⚠️ Failed to create {user_data['email']}: {response.text}")
            return None
    except Exception as e:
        print(f"❌ Error creating {user_data['email']}: {str(e)}")
        return None

def create_student(user_data):
    """สร้างนักเรียนในคอลเลคชัน students"""
    url = f"{POCKETBASE_URL}/api/collections/students/records"
    
    # แยก student_id จาก email
    student_id = user_data["email"].split('@')[0]
    
    payload = {
        "email": user_data["email"],
        "name": user_data["name"],
        "student_id": student_id,
        "password": "test1234",
        "passwordConfirm": "test1234"
    }
    
    try:
        response = requests.post(url, json=payload, headers={'Content-Type': 'application/json'})
        if response.status_code == 200:
            print(f"✅ Created student: {student_id} ({user_data['name']})")
            return response.json()
        else:
            print(f"⚠️ Failed to create student {student_id}: {response.text}")
            return None
    except Exception as e:
        print(f"❌ Error creating student {student_id}: {str(e)}")
        return None

def main():
    print("🚀 Starting sample data insertion...")
    print("📋 This will create 20 users with emails 66050001-66050020@example.com")
    print("🔐 All passwords will be: test1234")
    print("-" * 50)
    
    # สร้าง users
    print("Creating users...")
    for user_data in users_data:
        create_user(user_data)
    
    print("\n" + "-" * 50)
    
    # สร้าง students
    print("Creating students...")
    for user_data in users_data:
        create_student(user_data)
    
    print("\n🎉 Sample data insertion completed!")
    print("You can now login with any email (66050001@example.com to 66050020@example.com)")
    print("Password for all accounts: test1234")

if __name__ == "__main__":
    main()