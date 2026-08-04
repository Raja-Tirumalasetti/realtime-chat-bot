import requests
import json
import sys

BASE_URL = "http://127.0.0.1:8000/api"

def run_tests():
    print("--- Starting Application Integration Tests ---")
    
    # 1. Register User
    user_payload = {
        "username": "raja_test_user_v2",
        "password": "TestPassword123!",
        "full_name": "Raja Tester"
    }
    resp = requests.post(f"{BASE_URL}/auth/register", json=user_payload)
    if resp.status_code != 200 and resp.status_code != 400:
        print(f"FAILED Register: {resp.status_code} {resp.text}")
        return False
        
    # 2. Login User
    login_payload = {
        "username": "raja_test_user_v2",
        "password": "TestPassword123!"
    }
    resp = requests.post(f"{BASE_URL}/auth/login", json=login_payload)
    if resp.status_code != 200:
        print(f"FAILED Login: {resp.status_code} {resp.text}")
        return False
    data = resp.json()
    token = data["access_token"]
    thread_id = data["default_thread_id"]
    headers = {"Authorization": f"Bearer {token}"}
    print(f"[OK] Authentication successful. Thread ID: {thread_id}")

    # 3. Test Creator Question (Personal KB Tool)
    print("\nTesting Query 1: What is your creator's name?")
    chat_resp1 = requests.post(f"{BASE_URL}/chat", json={"thread_id": thread_id, "message": "What is your creator's name?"}, headers=headers)
    assert chat_resp1.status_code == 200, f"Chat error: {chat_resp1.text}"
    msg1 = chat_resp1.json()["message"]
    print(f"Response: {msg1['content']}")
    print(f"Tools Used: {msg1['tools_used']}")
    assert "Raja Tirumalasetti" in msg1["content"], "Creator name mismatch!"
    assert "personal_kb" in msg1["tools_used"], "personal_kb tool missing!"
    print("[OK] Personal KB query passed.")

    # 4. Test Calculator Tool
    print("\nTesting Query 2: Calculate 256 * 45")
    chat_resp2 = requests.post(f"{BASE_URL}/chat", json={"thread_id": thread_id, "message": "Calculate 256 * 45"}, headers=headers)
    assert chat_resp2.status_code == 200, f"Chat error: {chat_resp2.text}"
    msg2 = chat_resp2.json()["message"]
    print(f"Response: {msg2['content']}")
    print(f"Tools Used: {msg2['tools_used']}")
    assert "11,520" in msg2["content"] or "11520" in msg2["content"], "Math calculation mismatch!"
    assert "calculator" in msg2["tools_used"], "calculator tool missing!"
    print("[OK] Calculator query passed.")

    # 5. Test Weather Tool
    print("\nTesting Query 3: What's the weather in Hyderabad?")
    chat_resp3 = requests.post(f"{BASE_URL}/chat", json={"thread_id": thread_id, "message": "What's the weather in Hyderabad?"}, headers=headers)
    assert chat_resp3.status_code == 200, f"Chat error: {chat_resp3.text}"
    msg3 = chat_resp3.json()["message"]
    print(f"Response: {msg3['content']}")
    print(f"Tools Used: {msg3['tools_used']}")
    assert "weather" in msg3["tools_used"], "weather tool missing!"
    print("[OK] Weather query passed.")

    # 6. Test Missing Personal KB Data (Action Required)
    print("\nTesting Query 4: What is your creator's favorite movie?")
    chat_resp4 = requests.post(f"{BASE_URL}/chat", json={"thread_id": thread_id, "message": "What is your creator's favorite movie?"}, headers=headers)
    assert chat_resp4.status_code == 200, f"Chat error: {chat_resp4.text}"
    msg4 = chat_resp4.json()["message"]
    print(f"Response: {msg4['content']}")
    print(f"Action Required: {msg4['action_required']}")
    assert msg4["action_required"] is not None, "Action required missing for unprovided detail!"
    print("[OK] Action Required handling passed.")

    # 7. Test Feedback Thumbs Down Auto-Retry
    print("\nTesting Query 5: Feedback Thumbs Down Auto-Retry")
    fb_resp = requests.post(f"{BASE_URL}/feedback", json={
        "message_id": msg1["id"],
        "thread_id": thread_id,
        "rating": "thumbs_down",
        "user_prompt": "What is your creator's name?"
    }, headers=headers)
    assert fb_resp.status_code == 200, f"Feedback error: {fb_resp.text}"
    fb_data = fb_resp.json()
    print(f"Feedback Status: {fb_data['status']}")
    assert fb_data["status"] == "regenerated", "Feedback regeneration failed!"
    print("[OK] Thumbs Down auto-retry passed.")

    print("\nALL APPLICATION INTEGRATION TESTS PASSED SUCCESSFULLY!")
    return True

if __name__ == "__main__":
    success = run_tests()
    if not success:
        sys.exit(1)
