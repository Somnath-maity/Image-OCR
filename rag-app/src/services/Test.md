
● Clear Qdrant collections:

  # Delete documents collection
  curl -X DELETE http://localhost:6333/collections/documents

  # Delete chat_history collection
  curl -X DELETE http://localhost:6333/collections/chat_history

  ---
  Restart rag-app (recreates empty collections):

  # Stop with Ctrl+C, then restart
  node src/index.js

  ---
  Verify collections are empty:

  curl http://localhost:6333/collections/documents
  # Should show: "points_count": 0

  curl http://localhost:6333/collections/chat_history
  # Should show: "points_count": 0

  ---
  Now ingest fresh image:

  curl -X POST http://localhost:8000/ingest \
    -F "image=@/path/to/new-image.jpg"

  ---
  Then query:

  curl -X POST http://localhost:8000/query \
    -H "Content-Type: application/json" \
    -d '{"question": "What is shown?", "sessionId": "fresh-session"}'

  ---
  You're starting clean now.
 
 Test the full flow:

  # 1. Ingest an image (if not already done)
  curl -X POST http://localhost:8000/ingest \     -F "images=@image1.jpg"     -F "images=@img(2).jpg"    -F "images=@img(3).jpg"    -F "images=@img(4).jpg"     -F "images=@img(5).jpg"    -F "images=@img(6).jpg"

FOR POWERSHELL
curl.exe -X POST http://localhost:8000/ingest -F "images=@image.jpg" -F "images=@img2.jpg" -F "images=@img3.jpg" -F "images=@img4.jpg" -F "images=@img5.jpg" -F "images=@img6.jpg"             

  # 2. Query about that image
  curl -X POST http://localhost:8000/query \
    -H "Content-Type: application/json" \
    -d '{"question": "What is shown in the image?", "sessionId": "test-1"}'

    curl.exe -X POST http://localhost:8000/query \
    -H "Content-Type: application/json" \
    -d '{"question": "What is shown in the image?", "sessionId": "test-1"}'

  # 3. Follow-up question (tests chat history)
  curl -X POST http://localhost:8000/query \
    -H "Content-Type: application/json" \
    -d '{"question": "Tell me more about that", "sessionId": "test-1"}'