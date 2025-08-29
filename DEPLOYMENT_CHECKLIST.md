# Deployment Checklist - Custom Questions Feature

## ✅ **Files to Deploy**

### Backend Files
- `backend/index.js` - Updated with custom questions support
- `backend/custom-questions.txt` - Your custom question bank (425 questions)
- `backend/add-question.js` - Helper script for adding questions
- `backend/CUSTOM_QUESTIONS_README.md` - Documentation

### Frontend Files
- `src/app/lobby/page.tsx` - Updated with custom questions UI controls

## 🚀 **Deployment Steps**

### 1. Backend Deployment
```bash
# Upload to your backend server:
- backend/index.js
- backend/custom-questions.txt
- backend/add-question.js (optional - for admin use)
- backend/CUSTOM_QUESTIONS_README.md (optional - for reference)
```

### 2. Frontend Deployment
```bash
# Upload to your frontend server:
- src/app/lobby/page.tsx
```

### 3. Environment Variables
- No new environment variables required
- Custom questions are loaded from the text file

## 🔧 **Post-Deployment Verification**

### 1. Check Custom Questions Load
```bash
curl https://your-backend-domain.com/custom-questions-info
```
Should return: `{"customQuestionCount":425,"customQuestionsLoaded":true,...}`

### 2. Test Custom Questions Feature
- Open your app
- Join as host
- Enable "Use custom questions" 
- Set ratio to 100%
- Start game
- Verify questions are from your custom bank

### 3. Test Mixed Questions
- Set ratio to 50%
- Verify mix of custom and API questions

## 📝 **Admin Features Available**

### Add New Questions
```bash
# On your server:
cd backend
node add-question.js
```

### Reload Questions (after editing file)
```bash
curl -X POST https://your-backend-domain.com/reload-custom-questions
```

### Check Question Status
```bash
curl https://your-backend-domain.com/custom-questions-info
```

## 🎯 **Key Features Deployed**

- ✅ Custom questions from text file
- ✅ Mix with API questions (configurable ratio)
- ✅ UI controls in lobby
- ✅ Random question selection
- ✅ Admin tools for managing questions
- ✅ No repetition from API questions

## 🔒 **Security Notes**

- Custom questions file is read-only for the app
- No user input validation needed (admin-only file editing)
- API endpoints are safe for production use

## 📊 **Performance**

- 425 questions load quickly on startup
- No impact on game performance
- Efficient random selection algorithm

